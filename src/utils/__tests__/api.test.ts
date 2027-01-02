import { describe, it, expect, vi } from 'vitest';
import { ApiError, createIssueApi, STORAGE_KEY } from '../api';
import { INITIAL_ISSUES } from '../../data/seedIssues';

function memory() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); } };
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const report = { id: 'new-report', title: 'Test', description: 'Test', category: 'pothole',
  status: 'reported', ward: 'L Ward (Kurla)', landmark: 'Station', lat: 19, lng: 72,
  reporter: 'Test', severity: 'high' } as const;

describe('optional issue API', () => {
  it('uses existing local storage with no configured URL and persists writes', async () => {
    const storage = memory();
    const fetcher = vi.fn();
    const api = createIssueApi('', storage, fetcher);
    expect(await api.load()).toHaveLength(12);
    await api.create(report);
    await api.status(report.id, 'verified');
    await api.upvote(report.id);
    const reopened = createIssueApi('', storage, fetcher);
    expect((await reopened.load()).find(i => i.id === report.id)).toMatchObject({ status: 'verified', upvotes: 2 });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('uses the backend without modifying the original local store', async () => {
    const storage = memory();
    const updated = { ...INITIAL_ISSUES[0], status: 'resolved' };
    const fetcher = vi.fn().mockResolvedValueOnce(json(INITIAL_ISSUES)).mockResolvedValueOnce(json(updated));
    const api = createIssueApi('http://api.test/', storage, fetcher);
    await api.load();
    expect((await api.status(updated.id, 'resolved'))[0].status).toBe('resolved');
    expect(fetcher.mock.calls[1][0]).toBe('http://api.test/issues/' + updated.id + '/status');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers the last successful server read on a fresh offline visit', async () => {
    const storage = memory();
    const serverIssue = { ...INITIAL_ISSUES[0], id: 'server-only' };
    const api = createIssueApi('http://api.test/', storage, vi.fn().mockResolvedValueOnce(json([serverIssue])));
    expect(await api.load()).toEqual([serverIssue]);
    const reopened = createIssueApi('http://api.test', storage, vi.fn().mockRejectedValue(new TypeError('offline')));
    expect(await reopened.load()).toEqual([serverIssue]);
    expect(reopened.mode()).toBe('offline');
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('recovers successful server creates and updates after a reload', async () => {
    const storage = memory();
    const created = { ...report, createdAt: new Date().toISOString(), upvotes: 1, comments: [] };
    const updated = { ...created, status: 'verified', upvotes: 2 };
    const fetcher = vi.fn().mockResolvedValueOnce(json([]))
      .mockResolvedValueOnce(json(created)).mockResolvedValueOnce(json(updated));
    const api = createIssueApi('http://api.test', storage, fetcher);
    await api.create(report);
    await api.status(report.id, 'verified');
    const offline = vi.fn().mockRejectedValue(new TypeError('offline'));
    expect(await createIssueApi('http://api.test', storage, offline).load()).toEqual([updated]);
    expect(storage.getItem(STORAGE_KEY)).toBeNull();
    // A different backend must not see this backend's cached report.
    expect((await createIssueApi('http://other.test', storage, offline).load())
      .some(i => i.id === report.id)).toBe(false);
  });

  it('keeps offline-only reports in the cache without adding them to the online list', async () => {
    const storage = memory();
    const unavailable = vi.fn().mockRejectedValue(new TypeError('offline'));
    await createIssueApi('http://api.test', storage, unavailable).create(report);
    const fresh = { ...INITIAL_ISSUES[0], status: 'resolved' };
    const online = createIssueApi('http://api.test', storage, vi.fn().mockResolvedValueOnce(json([fresh])));
    expect(await online.load()).toEqual([fresh]);
    const recovered = await createIssueApi('http://api.test', storage, unavailable).load();
    expect(recovered.find(i => i.id === fresh.id)).toEqual(fresh);
    expect(recovered.some(i => i.id === report.id)).toBe(true);
  });

  it('falls back on connection failure and persists offline edits', async () => {
    const storage = memory();
    const fetcher = vi.fn().mockRejectedValue(new TypeError('network'));
    const api = createIssueApi('http://api.test', storage, fetcher);
    await api.load();
    expect(api.mode()).toBe('offline');
    await api.create(report);
    expect((await createIssueApi('http://api.test', storage, fetcher).load()).some(i => i.id === report.id)).toBe(true);
  });

  it('falls back when a request times out', async () => {
    const fetcher = vi.fn((_url, init) => new Promise<Response>((_, reject) =>
      init.signal.addEventListener('abort', () => reject(new Error('timeout')))));
    const api = createIssueApi('http://api.test', memory(), fetcher, 5);
    expect(await api.load()).toHaveLength(12);
    expect(api.mode()).toBe('offline');
  });

  it('does not conceal HTTP errors with local writes', async () => {
    const storage = memory();
    const fetcher = vi.fn().mockResolvedValueOnce(json(INITIAL_ISSUES)).mockResolvedValueOnce(json({}, 422));
    const api = createIssueApi('http://api.test', storage, fetcher);
    await api.load();
    await expect(api.create(report)).rejects.toBeInstanceOf(ApiError);
    expect(api.mode()).toBe('server');
    expect(api.snapshot()).toHaveLength(12);
    expect(JSON.parse(storage.getItem(STORAGE_KEY + ':offline:http://api.test')!)).toEqual(INITIAL_ISSUES);
  });

  it('preserves the live snapshot when the server drops during a mutation', async () => {
    const serverIssue = { ...INITIAL_ISSUES[0], id: 'server-only' };
    const fetcher = vi.fn().mockResolvedValueOnce(json([serverIssue])).mockRejectedValueOnce(new TypeError('offline'));
    const api = createIssueApi('http://api.test', memory(), fetcher);
    await api.load();
    expect((await api.status(serverIssue.id, 'resolved'))[0].status).toBe('resolved');
    expect(api.mode()).toBe('offline');
  });

  it('keeps a stable voter identifier across reloads', async () => {
    const storage = memory();
    const fetcher = vi.fn().mockImplementation(async (_url, init) => json(init.method === 'GET' ? INITIAL_ISSUES : INITIAL_ISSUES[0]));
    for (let i = 0; i < 2; i++) {
      await createIssueApi('http://api.test', storage, fetcher).upvote(INITIAL_ISSUES[0].id);
    }
    expect(fetcher.mock.calls[1][1].body).toBe(fetcher.mock.calls[3][1].body);
  });

  it('keeps the local app usable when the global storage getter throws', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new DOMException('Storage blocked', 'SecurityError'); }
    });
    try {
      const api = createIssueApi('', undefined, vi.fn());
      expect(await api.load()).toHaveLength(12);
      expect((await api.create(report)).some(i => i.id === report.id)).toBe(true);
      expect(api.mode()).toBe('local');
    } finally {
      if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
      else Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });

  function interruptedBody() {
    return new Response(new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('['));
        controller.error(new TypeError('connection reset after headers'));
      }
    }), { status: 200 });
  }

  it('falls back when the initial response body is interrupted, and later saves work', async () => {
    const storage = memory();
    const fetcher = vi.fn().mockResolvedValueOnce(interruptedBody());
    const api = createIssueApi('http://api.test', storage, fetcher);
    expect(await api.load()).toHaveLength(12);
    expect(api.mode()).toBe('offline');
    expect((await api.create(report)).some(i => i.id === report.id)).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('falls back when a mutation response body is interrupted', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json(INITIAL_ISSUES)).mockResolvedValueOnce(interruptedBody());
    const api = createIssueApi('http://api.test', memory(), fetcher);
    expect((await api.status(INITIAL_ISSUES[0].id, 'resolved'))[0].status).toBe('resolved');
    expect(api.mode()).toBe('offline');
  });

  it('does not treat a complete malformed JSON response as a network failure', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json(INITIAL_ISSUES)).mockResolvedValueOnce(new Response('{bad JSON'));
    const api = createIssueApi('http://api.test', memory(), fetcher);
    await api.load();
    await expect(api.create(report)).rejects.toBeInstanceOf(ApiError);
    expect(api.mode()).toBe('server');
    expect(api.snapshot()).toHaveLength(12);
  });

  it('supports query filtering, getById, and health checks in server and local modes', async () => {
    const storage = memory();
    const localApi = createIssueApi('', storage, vi.fn());
    const localMatch = await localApi.query({ ward: 'L Ward (Kurla)', limit: 1 });
    expect(localMatch).toHaveLength(1);
    expect(localMatch[0].ward).toBe('L Ward (Kurla)');
    expect((await localApi.getById('issue-1'))?.id).toBe('issue-1');
    expect(await localApi.health()).toEqual({ status: 'ok', issues: 12 });

    const filtered = [INITIAL_ISSUES[1]];
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json(INITIAL_ISSUES))
      .mockResolvedValueOnce(json(filtered))
      .mockResolvedValueOnce(json(INITIAL_ISSUES[0]))
      .mockResolvedValueOnce(json({ status: 'ok', issues: 12 }));
    const serverApi = createIssueApi('http://api.test', storage, fetcher);

    const serverFiltered = await serverApi.query({ ward: 'L Ward (Kurla)', category: 'waterlogging', limit: 5, offset: 0 });
    expect(serverFiltered).toEqual(filtered);
    expect(fetcher.mock.calls[1][0]).toBe('http://api.test/issues?ward=L+Ward+%28Kurla%29&category=waterlogging&limit=5');
    expect(await serverApi.getById('issue-1')).toEqual(INITIAL_ISSUES[0]);
    expect(await serverApi.health()).toEqual({ status: 'ok', issues: 12 });
  });
});
