import { describe, expect, it } from 'vitest';
import { issueTrend } from '../issueTrend';

const now = new Date('2027-01-02T12:00:00Z');

describe('Mumbai issue trend', () => {
  it('includes today and six prior local dates, counting each event on its own day', () => {
    const days = issueTrend([
      { createdAt: '2026-12-26T18:29:59Z', status: 'resolved', resolvedAt: '2027-01-01T18:30:00Z' },
      { createdAt: '2026-12-26T18:30:00Z', status: 'reported' },
      { createdAt: '2027-01-01T18:29:59Z', status: 'resolved', resolvedAt: '2027-01-02T07:00:00Z' },
    ], 7, now);
    expect(days).toHaveLength(7);
    expect(days[0]).toEqual({ label: '27 Dec', reported: 1, resolved: 0 });
    expect(days[1]).toMatchObject({ reported: 0, resolved: 0 });
    expect(days[5]).toEqual({ label: '1 Jan', reported: 1, resolved: 0 });
    expect(days[6]).toEqual({ label: '2 Jan', reported: 0, resolved: 2 });
  });

  it('never invents resolution times or counts reopened, invalid or future events', () => {
    const days = issueTrend([
      { createdAt: '2026-12-04T00:00:00Z', status: 'resolved' },
      { createdAt: 'invalid', status: 'resolved', resolvedAt: 'invalid' },
      { createdAt: '2026-12-03T00:00:00Z', status: 'verified', resolvedAt: now.toISOString() },
      { createdAt: '2027-01-03T00:00:00Z', status: 'reported' },
    ], 30, now);
    expect(days).toHaveLength(30);
    expect(days[0]).toEqual({ label: '4 Dec', reported: 1, resolved: 0 });
    expect(days.slice(1).every(day => !day.reported && !day.resolved)).toBe(true);
    expect(issueTrend([], 7, now).every(day => !day.reported && !day.resolved)).toBe(true);
  });
});
