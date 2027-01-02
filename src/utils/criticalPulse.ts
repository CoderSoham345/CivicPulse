import type { CivicIssue } from '../types/issue';

/** Unresolved critical incidents get the radar pulse; resolved ones stay quiet. */
export function shouldPulseCriticalPin(issue: Pick<CivicIssue, 'severity' | 'status'>): boolean {
  return issue.severity === 'critical' && issue.status !== 'resolved';
}
