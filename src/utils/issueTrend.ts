import type { CivicIssue } from '../types/issue';

const dayMs = 86_400_000;
// Mumbai stays at UTC+05:30. Index by local calendar day, independent of the viewer's zone.
const mumbaiDay = (ms: number) => Math.floor((ms + 330 * 60_000) / dayMs);
const label = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

export function issueTrend(
  issues: Pick<CivicIssue, 'createdAt' | 'resolvedAt' | 'status'>[],
  period: 7 | 30,
  now = new Date(),
) {
  const first = mumbaiDay(now.getTime()) - period + 1;
  const days = Array.from({ length: period }, (_, i) => ({
    label: label.format((first + i) * dayMs), reported: 0, resolved: 0,
  }));

  for (const issue of issues) {
    const report = days[mumbaiDay(Date.parse(issue.createdAt)) - first];
    if (report) report.reported++;
    if (issue.status === 'resolved' && issue.resolvedAt) {
      const resolution = days[mumbaiDay(Date.parse(issue.resolvedAt)) - first];
      if (resolution) resolution.resolved++;
    }
  }
  return days;
}
