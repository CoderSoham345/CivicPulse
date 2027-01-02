import { describe, expect, it } from 'vitest';
import { createIssueStore, LEGACY_STORAGE_KEY, STORAGE_KEY, updateLocalIssue } from '../issueStore';
import { CivicIssue } from '../../types/issue';

const issue = (id: string, extra: Partial<CivicIssue> = {}) =>
  ({ id, title: id, upvotes: 1, comments: [], ...extra }) as CivicIssue;

function fakeStorage() {
  const data = new Map<string, string>();
  const storage = {
    full: false,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (storage.full) throw new Error('QuotaExceededError');
      data.set(key, value);
    }
  };
  return storage;
}

const add = (next: CivicIssue) => (list: CivicIssue[]) => [next, ...list];
const ids = (list: CivicIssue[]) => list.map(i => i.id).sort();

function twoTabs() {
  const storage = fakeStorage();
  const seed = [issue('seed')];
  const a = createIssueStore(() => storage, seed);
  const b = createIssueStore(() => storage, seed);
  return { storage, a, b, start: a.load() };
}

describe('issue store with two tabs', () => {
  it('keeps reports created in both tabs, even when one is out of date', () => {
    const { a, b, start } = twoTabs();
    a.apply(start, add(issue('from-a')));
    b.apply(start, add(issue('from-b')));

    expect(ids(a.load())).toEqual(['from-a', 'from-b', 'seed']);
  });

  it('applies upvotes and comments to the latest stored data', () => {
    const { a, b, start } = twoTabs();
    const upvote = (list: CivicIssue[]) => list.map(i => ({ ...i, upvotes: i.upvotes + 1 }));
    const comment = (id: string) => (list: CivicIssue[]) =>
      list.map(i => ({
        ...i,
        comments: [...(i.comments || []), { id, author: 'x', text: id, timestamp: 'now' }]
      }));

    a.apply(start, upvote);
    b.apply(start, upvote);
    a.apply(start, comment('c1'));
    b.apply(start, comment('c2'));

    expect(a.load()[0].upvotes).toBe(3);
    expect(a.load()[0].comments?.map(c => c.id)).toEqual(['c1', 'c2']);
  });

  it('reports a failed save and writes the change on the next one', () => {
    const { storage, a, b, start } = twoTabs();
    storage.full = true;
    const failed = a.apply(start, add(issue('unsaved')));
    expect(failed.saved).toBe(false);

    storage.full = false;
    b.apply(start, add(issue('from-b')));
    const retried = a.apply(failed.issues, add(issue('later')));

    expect(retried.saved).toBe(true);
    expect(ids(b.load())).toEqual(['from-b', 'later', 'seed', 'unsaved']);
  });

  it('loads reports saved in the old format', () => {
    const { storage, a } = twoTabs();
    storage.setItem(LEGACY_STORAGE_KEY, JSON.stringify([issue('old')]));

    expect(ids(a.load())).toEqual(['old']);
  });

  it('does not overwrite data from a newer schema version', () => {
    const { storage, a, start } = twoTabs();
    const newer = JSON.stringify({ version: 2, issues: [] });
    storage.setItem(STORAGE_KEY, newer);

    expect(a.apply(start, add(issue('x'))).saved).toBe(false);
    expect(storage.getItem(STORAGE_KEY)).toBe(newer);
  });
});

describe('updateLocalIssue', () => {
  it('updates user-created reports while preserving identity, votes, status, and comments', () => {
    const local: CivicIssue = {
      ...issue('local-1'),
      isUserCreated: true,
      upvotes: 7,
      status: 'verified',
      comments: [{ id: 'c1', author: '@u', text: 'kept', timestamp: 'Just now' }],
    };
    const seed = issue('seed-1');
    const updated = updateLocalIssue([local, seed], 'local-1', {
      title: 'Fixed title',
      description: 'Updated description',
      category: 'drainage',
      ward: 'K/East',
      severity: 'critical',
      lat: 19.1234,
      lng: 72.8765,
    });

    expect(updated[0].title).toBe('Fixed title');
    expect(updated[0].description).toBe('Updated description');
    expect(updated[0].category).toBe('drainage');
    expect(updated[0].ward).toBe('K/East');
    expect(updated[0].severity).toBe('critical');
    expect(updated[0].lat).toBe(19.1234);
    expect(updated[0].lng).toBe(72.8765);
    expect(updated[0].id).toBe('local-1');
    expect(updated[0].upvotes).toBe(7);
    expect(updated[0].status).toBe('verified');
    expect(updated[0].comments).toHaveLength(1);
    expect(updated[0].isUserCreated).toBe(true);
    expect(updated[1]).toEqual(seed);
  });

  it('refuses to edit non-user-created reports', () => {
    const seed = issue('seed-1');
    const result = updateLocalIssue([seed], 'seed-1', { title: 'Tampered' });
    expect(result[0].title).toBe(seed.title);
    expect(result[0].isUserCreated).toBeUndefined();
  });
});
