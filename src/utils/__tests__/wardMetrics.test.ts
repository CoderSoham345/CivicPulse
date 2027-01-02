import { describe, expect, it } from 'vitest';
import { CivicIssue } from '../../types/issue';
import { computeWardMetrics, getWardChoroplethColor } from '../wardMetrics';

const makeIssue = (overrides: Partial<CivicIssue>): CivicIssue => ({
  id: 'issue-1',
  title: 'Test issue',
  description: 'Desc',
  category: 'pothole',
  status: 'reported',
  ward: 'L Ward (Kurla)',
  landmark: 'LBS Marg',
  lat: 19.0726,
  lng: 72.8856,
  upvotes: 10,
  createdAt: '2026-01-01T00:00:00.000Z',
  reporter: '@tester',
  severity: 'medium',
  ...overrides,
});

describe('computeWardMetrics', () => {
  it('aggregates resolved, pending, and healthScore dynamically from issues', () => {
    const issues: CivicIssue[] = [
      makeIssue({ id: '1', ward: 'T Ward (Mulund)', status: 'resolved', severity: 'low' }),
      makeIssue({ id: '2', ward: 'L Ward (Kurla)', status: 'reported', severity: 'critical', upvotes: 120 }),
      makeIssue({ id: '3', ward: 'L Ward (Kurla)', status: 'in_progress', severity: 'critical', upvotes: 90 }),
    ];

    const metrics = computeWardMetrics(issues);
    const mulund = metrics.find((m) => m.ward === 'T Ward (Mulund)');
    const kurla = metrics.find((m) => m.ward === 'L Ward (Kurla)');

    expect(mulund).toBeDefined();
    expect(kurla).toBeDefined();
    expect(mulund!.resolved).toBe(1);
    expect(mulund!.pending).toBe(0);
    expect(kurla!.pending).toBe(2);
    expect(kurla!.criticalCount).toBe(2);
    expect(mulund!.healthScore).toBeGreaterThan(kurla!.healthScore);
    expect(metrics[0].rank).toBe(1);
  });

  it('increases health score when an issue is resolved', () => {
    const before = computeWardMetrics([
      makeIssue({ id: '1', ward: 'N Ward (Ghatkopar)', status: 'reported', severity: 'critical', upvotes: 80 }),
    ]).find((m) => m.ward === 'N Ward (Ghatkopar)')!;

    const after = computeWardMetrics([
      makeIssue({ id: '1', ward: 'N Ward (Ghatkopar)', status: 'resolved', severity: 'critical', upvotes: 80 }),
    ]).find((m) => m.ward === 'N Ward (Ghatkopar)')!;

    expect(after.healthScore).toBeGreaterThan(before.healthScore);
  });
});

describe('getWardChoroplethColor', () => {
  it('returns distinct semantic colors by health score and empty state', () => {
    expect(getWardChoroplethColor(100, 0)).toBe('#334155');
    expect(getWardChoroplethColor(85, 3)).toBe('#10b981');
    expect(getWardChoroplethColor(60, 3)).toBe('#06b6d4');
    expect(getWardChoroplethColor(40, 3)).toBe('#f59e0b');
    expect(getWardChoroplethColor(20, 3)).toBe('#f43f5e');
  });
});
