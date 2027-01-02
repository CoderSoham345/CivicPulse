import type { IssueStatus } from '../types/issue';

export const DISPATCH_STAGE_ORDER: readonly IssueStatus[] = [
  'reported',
  'verified',
  'dispatched',
  'in_progress',
  'resolved',
] as const;

export const DISPATCH_STAGE_LABELS: Record<IssueStatus, string> = {
  reported: 'Reported',
  verified: 'Verified',
  dispatched: 'Dispatched',
  in_progress: 'In Progress',
  resolved: 'Resolved',
};

/**
 * Type guard validating whether an arbitrary string (e.g. from drag-and-drop dataTransfer)
 * is a supported IssueStatus.
 */
export function isValidIssueStatus(value: string): value is IssueStatus {
  return (DISPATCH_STAGE_ORDER as readonly string[]).includes(value);
}

/**
 * Returns the adjacent dispatch stage in the given direction, or null if at a boundary.
 */
export function getAdjacentStage(
  current: IssueStatus,
  direction: 'prev' | 'next'
): IssueStatus | null {
  const idx = DISPATCH_STAGE_ORDER.indexOf(current);
  if (idx === -1) return null;
  const targetIdx = direction === 'next' ? idx + 1 : idx - 1;
  return DISPATCH_STAGE_ORDER[targetIdx] ?? null;
}
