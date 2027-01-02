import { expect, test } from 'vitest';
import { INITIAL_ISSUES } from '../src/data/seedIssues';
import { nearbyIssues } from '../src/utils/proximity';

const origin = { ...INITIAL_ISSUES[0], id: 'origin', lat: 0, lng: 0 };
function north(meters: number) {
  return { ...origin, id: String(meters), status: 'reported' as const, lat: meters / 6371000 * 180 / Math.PI };
}

test('includes 500m but rejects points just beyond it before rounding', () => {
  expect(nearbyIssues(origin, [north(500.1), north(500)]).map(row => row.issue.id)).toEqual(['500']);
});

test('excludes the same ID and resolved incidents, allowing an empty result', () => {
  expect(nearbyIssues(origin, [{ ...origin }, { ...north(20), status: 'resolved' }])).toEqual([]);
});

test('keeps co-located reports and returns only the nearest five in distance order', () => {
  const candidates = [400, 100.4, 100.2, 50, 300, 0].map(north);
  expect(nearbyIssues(origin, candidates).map(row => row.issue.id))
    .toEqual(['0', '50', '100.2', '100.4', '300']);
});
