import { INITIAL_ISSUES } from '../data/seedIssues';
import type { CivicIssue, IssueCategory, IssueComment, IssueSeverity, IssueStatus } from '../types/issue';

export interface IssueQueryParams {
  ward?: string;
  category?: IssueCategory;
  severity?: IssueSeverity;
  status?: IssueStatus;
  q?: string;
  limit?: number;
  offset?: number;
}

export interface HealthResponse {
  status: 'ok';
  issues: number;
}

export interface WardStat {
  ward: string;
  total: number;
  resolved: number;
  pending: number;
  critical: number;
}

export const STORAGE_KEY = 'civicpulse_mumbai_command_center_v3';
export type ReportData = Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments' | 'assignedContributor'>;
type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;
type Mode = 'server' | 'local' | 'offline';

export function newId(prefix: string): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return prefix + '-' + Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

export class ApiError extends Error {}
class Unavailable extends Error {}

export function createIssueApi(
  baseUrl = import.meta.env.VITE_API_URL || '',
  storage?: StorageLike,
  fetcher: typeof fetch = fetch,
  timeout = 4000,
) {
  // Accessing the global getter itself can throw (sandboxed or private browser).
  // The API snapshot remains the in-memory store when no handle is available.
  let browserStorage = storage;
  if (browserStorage === undefined) {
    try { browserStorage = globalThis.localStorage; } catch { /* in-memory only */ }
  }
  const base = baseUrl.trim().replace(/\/+$/, '');
  const key = base ? STORAGE_KEY + ':offline:' + base : STORAGE_KEY;
  const read = (name: string) => {
    try {
      const raw = browserStorage?.getItem(name);
      const value = raw && JSON.parse(raw);
      return Array.isArray(value) ? value as CivicIssue[] : undefined;
    } catch {
      return undefined;
    }
  };
  let issues = read(key) ?? read(STORAGE_KEY) ?? INITIAL_ISSUES;
  let mode: Mode = base ? 'server' : 'local';
  let initialized: Promise<CivicIssue[]> | undefined;
  let queue = Promise.resolve();
  let voterId: string;
  try {
    voterId = browserStorage?.getItem(STORAGE_KEY + ':voter') || newId('voter');
    browserStorage?.setItem(STORAGE_KEY + ':voter', voterId);
  } catch {
    voterId = newId('voter');
  }

  function persist() {
    try { browserStorage?.setItem(key, JSON.stringify(issues)); } catch {
      // Private browsing or quota limits: keep the current in-memory session usable.
    }
  }

  async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      let response: Response;
      try {
        response = await fetcher(base + path, {
          method, signal: controller.signal,
          ...(body === undefined ? {} : {
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
          }),
        });
      } catch {
        throw new Unavailable('Backend unavailable');
      }
      if (!response.ok) {
        throw new ApiError('Backend rejected the request (HTTP ' + response.status + ').');
      }
      // Separately read the body and parse it: a rejected body read is
      // transport failure, while malformed JSON from a complete body is not.
      let raw: string;
      try {
        raw = await response.text();
      } catch {
        throw new Unavailable(controller.signal.aborted ? 'Backend timed out' : 'Backend response interrupted');
      }
      try {
        return JSON.parse(raw) as T;
      } catch {
        throw new ApiError('Backend returned an invalid response.');
      }
    } finally {
      clearTimeout(timer);
    }
  }

  function withOfflineReports() {
    // Keep reports created during an earlier offline session; the server
    // wins for shared IDs. Never write into the local-only storage key.
    const existing = read(key) ?? [];
    const ids = new Set(issues.map(issue => issue.id));
    return [...issues, ...existing.filter(issue => !ids.has(issue.id))];
  }

  function cacheServerSnapshot() {
    // Keep the online UI authoritative, but retain offline-only reports in
    // the backend-scoped cache for subsequent offline sessions.
    try { browserStorage?.setItem(key, JSON.stringify(withOfflineReports())); } catch {
      // Storage is best effort, just as it is for offline writes.
    }
  }

  function offline() {
    mode = 'offline';
    issues = withOfflineReports();
    persist();
  }

  function load() {
    return initialized ??= (async () => {
      if (mode === 'server') {
        try {
          const result = await request<CivicIssue[]>('/issues');
          if (!Array.isArray(result)) throw new ApiError('Invalid issue list.');
          issues = result;
          cacheServerSnapshot();
        } catch (error) {
          if (!(error instanceof Unavailable)) throw error;
          offline();
        }
      }
      return issues;
    })();
  }

  function mutate(path: string, method: string, body: unknown, local: () => void) {
    // Serialize writes so an older response cannot overwrite a newer operation.
    const result = queue.then(async () => {
      await load();
      if (mode === 'server') {
        try {
          const updated = await request<CivicIssue>(path, method, body);
          if (!updated || typeof updated.id !== 'string') throw new ApiError('Invalid issue response.');
          issues = issues.some(issue => issue.id === updated.id)
            ? issues.map(issue => issue.id === updated.id ? updated : issue)
            : [updated, ...issues];
          cacheServerSnapshot();
          return issues;
        } catch (error) {
          if (!(error instanceof Unavailable)) throw error;
          offline();
        }
      }
      local();
      persist();
      return issues;
    });
    queue = result.then(() => undefined, () => undefined);
    return result;
  }

  const update = (id: string, fn: (issue: CivicIssue) => CivicIssue) => {
    issues = issues.map(issue => issue.id === id ? fn(issue) : issue);
  };
  const path = (id: string, operation: string) => '/issues/' + encodeURIComponent(id) + '/' + operation;
  return {
    snapshot: () => issues,
    mode: () => mode,
    load,
    create(report: ReportData & { id: string }) {
      return mutate('/issues', 'POST', report, () => {
        issues = [{ ...report, createdAt: new Date().toISOString(), upvotes: 1,
          assignedContributor: 'SWoC Contributor Pool', comments: [] }, ...issues];
      });
    },
    status(id: string, status: IssueStatus) {
      return mutate(path(id, 'status'), 'PATCH', { status }, () => update(id, i => ({ ...i, status })));
    },
    upvote(id: string) {
      return mutate(path(id, 'upvote'), 'POST', { voterId }, () => update(id, i => ({ ...i, upvotes: i.upvotes + 1 })));
    },
    comment(id: string, comment: IssueComment) {
      return mutate(path(id, 'comments'), 'POST', comment, () => update(id, i => ({ ...i, comments: [...(i.comments ?? []), comment] })));
    },
    evidence(id: string, imageUrl: string) {
      return mutate(path(id, 'evidence'), 'PATCH', { imageUrl }, () => update(id, i => ({ ...i, imageUrl })));
    },
    async query(params: IssueQueryParams = {}): Promise<CivicIssue[]> {
      await load();
      const search = new URLSearchParams();
      if (params.ward && params.ward !== 'All Wards') search.set('ward', params.ward);
      if (params.category) search.set('category', params.category);
      if (params.severity) search.set('severity', params.severity);
      if (params.status) search.set('status', params.status);
      if (params.q?.trim()) search.set('q', params.q.trim());
      if (params.limit !== undefined) search.set('limit', String(params.limit));
      if (params.offset !== undefined && params.offset > 0) search.set('offset', String(params.offset));

      if (mode === 'server') {
        try {
          const qs = search.toString();
          const result = await request<CivicIssue[]>(qs ? `/issues?${qs}` : '/issues');
          if (!Array.isArray(result)) throw new ApiError('Invalid issue list.');
          return result;
        } catch (error) {
          if (!(error instanceof Unavailable)) throw error;
          offline();
        }
      }

      const qLower = params.q?.trim().toLowerCase();
      let filtered = issues.filter(issue => {
        if (params.ward && params.ward !== 'All Wards' && issue.ward !== params.ward) return false;
        if (params.category && issue.category !== params.category) return false;
        if (params.severity && issue.severity !== params.severity) return false;
        if (params.status && issue.status !== params.status) return false;
        if (qLower) {
          const matchesText =
            issue.title.toLowerCase().includes(qLower) ||
            issue.description.toLowerCase().includes(qLower) ||
            issue.landmark.toLowerCase().includes(qLower);
          if (!matchesText) return false;
        }
        return true;
      });
      const offset = params.offset ?? 0;
      if (offset > 0) filtered = filtered.slice(offset);
      if (params.limit !== undefined) filtered = filtered.slice(0, params.limit);
      return filtered;
    },
    async getById(id: string): Promise<CivicIssue | undefined> {
      await load();
      if (mode === 'server') {
        try {
          return await request<CivicIssue>('/issues/' + encodeURIComponent(id));
        } catch (error) {
          if (!(error instanceof Unavailable)) throw error;
          offline();
        }
      }
      return issues.find(issue => issue.id === id);
    },
    async health(): Promise<HealthResponse> {
      if (mode === 'server') {
        try {
          return await request<HealthResponse>('/health');
        } catch (error) {
          if (!(error instanceof Unavailable)) throw error;
          offline();
        }
      }
      return { status: 'ok', issues: issues.length };
    },
  };
}
