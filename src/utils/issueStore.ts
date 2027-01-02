import { CivicIssue } from '../types/issue';

export const STORAGE_KEY = 'civicpulse_mumbai_issues';
export const LEGACY_STORAGE_KEY = 'civicpulse_mumbai_command_center_v3';
const BACKUP_KEY = `${STORAGE_KEY}_unreadable`;
const SCHEMA_VERSION = 1;

export type IssueChange = (issues: CivicIssue[]) => CivicIssue[];
export type LocalIssueEditableFields = Pick<
  CivicIssue,
  'title' | 'description' | 'category' | 'ward' | 'landmark' | 'severity' | 'lat' | 'lng' | 'imageUrl' | 'reporter'
>;
type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Updates only user-created local reports, preserving identity, votes, status, and comments. */
export function updateLocalIssue(
  issues: CivicIssue[],
  id: string,
  patch: Partial<LocalIssueEditableFields>
): CivicIssue[] {
  return issues.map(issue => {
    if (issue.id !== id || !issue.isUserCreated) return issue;
    return {
      ...issue,
      ...patch,
      id: issue.id,
      createdAt: issue.createdAt,
      upvotes: issue.upvotes,
      status: issue.status,
      comments: issue.comments,
      isUserCreated: true,
    };
  });
}

/** Keeps every issue and comment from both lists. `preferred` wins on other fields. */
export function mergeIssues(preferred: CivicIssue[], other: CivicIssue[]): CivicIssue[] {
  const others = new Map(other.map(issue => [issue.id, issue]));
  const known = new Set(preferred.map(issue => issue.id));

  const merged = preferred.map(issue => {
    const match = others.get(issue.id);
    if (!match) return issue;
    const comments = issue.comments || [];
    const commentIds = new Set(comments.map(comment => comment.id));
    return {
      ...issue,
      upvotes: Math.max(issue.upvotes, match.upvotes),
      comments: [...comments, ...(match.comments || []).filter(c => !commentIds.has(c.id))]
    };
  });

  return [...other.filter(issue => !known.has(issue.id)), ...merged];
}

export function createIssueStore(getStorage: () => KeyValueStorage, seed: CivicIssue[]) {
  // True while this tab holds changes that could not be written.
  let unsaved = false;

  // Returns null when nothing usable is stored.
  const read = (): CivicIssue[] | null => {
    try {
      const raw = getStorage().getItem(STORAGE_KEY);
      if (raw) {
        const data = JSON.parse(raw);
        return data?.version === SCHEMA_VERSION && Array.isArray(data.issues) ? data.issues : null;
      }
      const legacy = JSON.parse(getStorage().getItem(LEGACY_STORAGE_KEY) || 'null');
      return Array.isArray(legacy) && legacy.length > 0 ? legacy : null;
    } catch (e) {
      console.error('Failed to load issues', e);
      return null;
    }
  };

  const write = (issues: CivicIssue[]) => {
    try {
      const storage = getStorage();
      const raw = storage.getItem(STORAGE_KEY);
      if (raw) {
        let version: unknown;
        try {
          version = JSON.parse(raw)?.version;
        } catch {
          storage.setItem(BACKUP_KEY, raw);
          version = SCHEMA_VERSION;
        }
        // Never overwrite data written by a newer version of the app.
        if (typeof version === 'number' && version > SCHEMA_VERSION) return false;
      }
      storage.setItem(STORAGE_KEY, JSON.stringify({ version: SCHEMA_VERSION, issues }));
      return true;
    } catch (e) {
      console.error('Failed to save issues', e);
      return false;
    }
  };

  // The latest stored data, without losing anything this tab has not saved yet.
  const latest = (current: CivicIssue[]) => {
    const stored = read();
    if (!stored) return current;
    return unsaved ? mergeIssues(current, stored) : stored;
  };

  return {
    load: () => read() ?? seed,
    sync: latest,
    apply(current: CivicIssue[], change: IssueChange) {
      const issues = change(latest(current));
      unsaved = !write(issues);
      return { issues, saved: !unsaved };
    }
  };
}
