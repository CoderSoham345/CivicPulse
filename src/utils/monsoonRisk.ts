import type { CivicIssue } from '../types/issue';

export function matchesMonsoonRisk(issue: Pick<CivicIssue, 'category' | 'severity'>): boolean {
  return (issue.category === 'waterlogging' || issue.category === 'drainage')
    && (issue.severity === 'high' || issue.severity === 'critical');
}
