import type { CivicIssue, IssueStatus } from '../types/issue';

/** Toggles a single incident ID in the selection set. */
export function toggleSelection(selected: ReadonlySet<string>, id: string): Set<string> {
  const next = new Set(selected);
  if (next.has(id)) {
    next.delete(id);
  } else {
    next.add(id);
  }
  return next;
}

/**
 * Selects all visible IDs if not all are selected; otherwise clears all visible IDs
 * while leaving any non-visible selections untouched.
 */
export function toggleSelectAllVisible(
  selected: ReadonlySet<string>,
  visibleIds: readonly string[]
): Set<string> {
  if (visibleIds.length === 0) return new Set(selected);
  const allSelected = visibleIds.every((id) => selected.has(id));
  const next = new Set(selected);
  if (allSelected) {
    for (const id of visibleIds) next.delete(id);
  } else {
    for (const id of visibleIds) next.add(id);
  }
  return next;
}

/** Removes any selected IDs that are no longer in the visible incident list. */
export function pruneSelection(
  selected: ReadonlySet<string>,
  visibleIds: readonly string[]
): Set<string> {
  const visible = new Set(visibleIds);
  const next = new Set<string>();
  for (const id of selected) {
    if (visible.has(id)) next.add(id);
  }
  return next;
}

/** Applies a status update to all selected issues and reports how many changed. */
export function applyBatchStatusUpdate(
  issues: readonly CivicIssue[],
  selectedIds: ReadonlySet<string>,
  newStatus: IssueStatus
): { issues: CivicIssue[]; updatedCount: number } {
  let updatedCount = 0;
  const updated = issues.map((issue) => {
    if (!selectedIds.has(issue.id) || issue.status === newStatus) {
      return issue;
    }
    updatedCount += 1;
    return { ...issue, status: newStatus };
  });
  return { issues: updated, updatedCount };
}
