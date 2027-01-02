import type { CivicIssue } from '../types/issue';

export type ReportSaveResult = { ok: true } | { ok: false; error: string };

/** Persist a new report before displaying it as successfully submitted. */
export function persistReport(
  issues: CivicIssue[],
  key: string,
  getStorage: () => Pick<Storage, 'setItem'> = () => window.localStorage
): ReportSaveResult {
  try {
    getStorage().setItem(key, JSON.stringify(issues));
    return { ok: true };
  } catch (error) {
    const name = error && typeof error === 'object' && 'name' in error ? error.name : '';
    if (name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED') {
      return {
        ok: false,
        error: 'Browser storage is full. Try removing the uploaded photo or freeing storage, then submit again. Your draft is still here.'
      };
    }
    return {
      ok: false,
      error: 'Browser storage is unavailable. Enable local storage and try again. Your draft is still here.'
    };
  }
}
