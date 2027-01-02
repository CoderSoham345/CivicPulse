import { expect, test } from 'vitest';
import { INITIAL_ISSUES } from '../src/data/seedIssues';
import { buildInspectionRoute, isInspectionCandidate } from '../src/utils/inspectionRoute';
import type { CivicIssue } from '../src/types/issue';

const base = INITIAL_ISSUES[0];

function issue(id: string, lat: number, lng: number, extra: Partial<CivicIssue> = {}): CivicIssue {
  return { ...base, id, lat, lng, severity: 'critical', status: 'reported', ...extra };
}

test('keeps only unresolved critical and high incidents', () => {
  expect(isInspectionCandidate(issue('a', 19, 72, { severity: 'critical' }))).toBe(true);
  expect(isInspectionCandidate(issue('b', 19, 72, { severity: 'high', status: 'dispatched' }))).toBe(true);
  expect(isInspectionCandidate(issue('c', 19, 72, { severity: 'medium' }))).toBe(false);
  expect(isInspectionCandidate(issue('d', 19, 72, { severity: 'critical', status: 'resolved' }))).toBe(false);
});

test('orders stops by nearest neighbour from the selected pin', () => {
  const selected = issue('start', 19.10, 72.90);
  const near = issue('near', 19.101, 72.90, { severity: 'high' });
  const far = issue('far', 19.20, 72.90);
  const mid = issue('mid', 19.12, 72.90);
  const route = buildInspectionRoute([far, mid, near, selected], 'start');
  expect(route.map(item => item.id)).toEqual(['start', 'near', 'mid', 'far']);
});

test('starts from the candidate nearest the map centre when nothing is selected', () => {
  const centre = { lat: 19.0, lng: 72.8 };
  const close = issue('close', 19.001, 72.8);
  const farther = issue('farther', 19.05, 72.8);
  const route = buildInspectionRoute([farther, close], null, centre);
  expect(route.map(item => item.id)).toEqual(['close', 'farther']);
});

test('returns an empty route when no unresolved critical or high incidents remain', () => {
  expect(buildInspectionRoute([
    issue('low', 19, 72, { severity: 'low' }),
    issue('done', 19, 72, { status: 'resolved' })
  ], null)).toEqual([]);
});
