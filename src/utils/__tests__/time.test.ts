import { describe, expect, it } from 'vitest';
import { formatExactTimestamp, formatRelativeTimestamp } from '../time';

const now = Date.parse('2027-01-02T21:45:00Z');

describe('timestamp tooltips', () => {
  it('formats the exact time in IST across midnight', () => {
    expect(formatExactTimestamp('2027-01-02T18:45:00Z')).toBe('03 Jan 2027, 00:15 IST');
  });

  it('preserves an explicit timezone offset', () => {
    expect(formatExactTimestamp('2027-01-02T00:00:00+05:30')).toBe('02 Jan 2027, 00:00 IST');
  });

  it.each([
    ['2027-01-02T21:44:59Z', 'Just now'],
    ['2027-01-02T21:30:00Z', '15m ago'],
    ['2027-01-02T18:45:00Z', '3h ago'],
    ['2026-12-31T21:45:00Z', '2d ago'],
    ['2027-01-02T22:00:00Z', '03 Jan 2027, 03:30 IST'],
    ['15 mins ago', '15 mins ago'],
    ['', 'Unknown'],
  ])('formats relative label %s', (timestamp, expected) => {
    expect(formatRelativeTimestamp(timestamp, now)).toBe(expected);
  });

  it.each(['15 mins ago', 'not a date', '2027-01-02T00:00:00'])(
    'does not invent an exact time for %s',
    timestamp => {
      expect(formatExactTimestamp(timestamp)).toBeUndefined();
    },
  );
});
