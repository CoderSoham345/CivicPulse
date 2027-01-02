import { MUMBAI_WARDS_GEOJSON } from '../data/mumbaiWardsGeo';
import { MUMBAI_WARDS } from '../data/seedIssues';
import { CivicIssue, IssueSeverity } from '../types/issue';

export interface WardMetric {
  rank: number;
  ward: string;
  total: number;
  resolved: number;
  pending: number;
  criticalCount: number;
  highCount: number;
  weightedSeverityScore: number;
  healthScore: number;
  leadContributor: string;
}

const SEVERITY_WEIGHT: Record<IssueSeverity, number> = {
  critical: 5,
  high: 3,
  medium: 2,
  low: 1,
};

const LEAD_BY_WARD: Record<string, string> = Object.fromEntries(
  MUMBAI_WARDS_GEOJSON.features.map((f) => [f.properties.name, f.properties.leadContributor])
);

/**
 * Aggregates civic issues per ward into live health scores, resolution counts,
 * and weighted severity metrics for leaderboards, analytics, and choropleth layers.
 */
export function computeWardMetrics(issues: CivicIssue[]): WardMetric[] {
  const knownWards = MUMBAI_WARDS.filter((w) => w !== 'All Wards');
  const wardSet = new Set<string>(knownWards);
  for (const issue of issues) {
    if (issue.ward && issue.ward !== 'All Wards') {
      wardSet.add(issue.ward);
    }
  }

  const rawMetrics: Omit<WardMetric, 'rank'>[] = Array.from(wardSet).map((ward) => {
    const wardIssues = issues.filter((i) => i.ward === ward);
    const total = wardIssues.length;
    const resolved = wardIssues.filter((i) => i.status === 'resolved').length;
    const pending = total - resolved;
    const criticalCount = wardIssues.filter((i) => i.status !== 'resolved' && i.severity === 'critical').length;
    const highCount = wardIssues.filter((i) => i.status !== 'resolved' && i.severity === 'high').length;

    const weightedSeverityScore = wardIssues.reduce((sum, issue) => {
      if (issue.status === 'resolved') return sum;
      return sum + SEVERITY_WEIGHT[issue.severity] + Math.min(5, issue.upvotes / 25);
    }, 0);

    let healthScore = 100;
    if (total > 0) {
      const resolutionRatio = resolved / total;
      const severityPenalty = Math.min(60, weightedSeverityScore * 3.5);
      healthScore = Math.round(Math.max(5, Math.min(100, resolutionRatio * 60 + (100 - severityPenalty) * 0.4)));
    }

    return {
      ward,
      total,
      resolved,
      pending,
      criticalCount,
      highCount,
      weightedSeverityScore: Math.round(weightedSeverityScore * 10) / 10,
      healthScore,
      leadContributor: LEAD_BY_WARD[ward] ?? 'SWoC Ward Lead',
    };
  });

  rawMetrics.sort((a, b) => {
    if (b.healthScore !== a.healthScore) return b.healthScore - a.healthScore;
    if (b.resolved !== a.resolved) return b.resolved - a.resolved;
    return a.pending - b.pending;
  });

  return rawMetrics.map((m, idx) => ({
    ...m,
    rank: idx + 1,
  }));
}

/**
 * Maps a ward health score (0-100) to a Leaflet polygon fill color.
 */
export function getWardChoroplethColor(healthScore: number, total: number): string {
  if (total === 0) return '#334155'; // Slate 700 (no incidents)
  if (healthScore >= 75) return '#10b981'; // Emerald 500
  if (healthScore >= 55) return '#06b6d4'; // Cyan 500
  if (healthScore >= 35) return '#f59e0b'; // Amber 500
  return '#f43f5e'; // Rose 500
}
