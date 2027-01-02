import { describe, expect, it } from 'vitest';
 feat/13-optional-fastapi-backend
import { parseViewState, serializeViewState, TIMEFRAMES, parseLoadingViewState, reconcileLoadedView } from '../viewState';

import { matchesTimeframe, parseViewState, serializeViewState, TIMEFRAMES } from '../viewState';
 main
import { MUMBAI_WARDS } from '../../data/seedIssues';

const ids = ['issue-1', 'issue-2', 'issue special/?'];
const location = (search = '', hash = '') => ({ pathname: '/dashboard', search, hash });

describe('deep-linked view state', () => {
  it('retains the default first inspector when no issue is specified', () => {
    expect(parseViewState('', ids)).toEqual({
      issueId: 'issue-1', ward: 'All Wards', category: 'all', timeframe: 'All'
    });
    expect(parseViewState('', []).issueId).toBeNull();
  });

  it('loads a valid selected incident and all encoded filters', () => {
    expect(parseViewState(
      '?issue=issue-2&ward=L%20Ward%20%28Kurla%29&category=waterlogging&timeframe=Last+24h', ids
    )).toEqual({
      issueId: 'issue-2', ward: 'L Ward (Kurla)', category: 'waterlogging', timeframe: 'Last 24h'
    });
  });

  it('rejects unknown issue IDs and invalid enum values independently', () => {
    expect(parseViewState('?issue=nope&ward=not-a-ward&category=other&timeframe=never', ids)).toEqual({
      issueId: null, ward: 'All Wards', category: 'all', timeframe: 'All'
    });
    expect(parseViewState('?issue=nope&category=drainage', ids).category).toBe('drainage');
  });

  it('keeps a closed inspector closed on serialization and reload', () => {
    const view = parseViewState('?issue=', ids);
    expect(view.issueId).toBeNull();
    const path = serializeViewState(location('?issue=issue-2'), view);
    expect(path).toBe('/dashboard?issue=');
    expect(parseViewState(new URL(path, 'https://example.test').search, ids).issueId).toBeNull();
  });

  it('preserves unrelated query parameters, repeats, pathname and fragment', () => {
    const view = {
      ...parseViewState('?issue=issue-2&category=waterlogging', ids),
      ward: 'L Ward (Kurla)',
      timeframe: 'Last 7d' as const
    };
    const path = serializeViewState(location('?tag=one&tag=two&ward=invalid&issue=old', '#section'), view);
    const url = new URL(path, 'https://example.test');
    expect(url.pathname).toBe('/dashboard');
    expect(url.hash).toBe('#section');
    expect(url.searchParams.getAll('tag')).toEqual(['one', 'two']);
    expect(url.searchParams.getAll('issue')).toEqual(['issue-2']);
    expect(parseViewState(url.search, ids)).toEqual(view);
  });

  it('removes reset filters and normalizes duplicate known parameters', () => {
    const view = parseViewState('?issue=issue-1', ids);
    const path = serializeViewState(location('?issue=issue-1&issue=issue-2&ward=x&category=x&timeframe=x&extra=1'), view);
    const params = new URL(path, 'https://example.test').searchParams;
    expect(params.getAll('issue')).toEqual(['issue-1']);
    expect(params.has('ward')).toBe(false);
    expect(params.has('category')).toBe(false);
    expect(params.has('timeframe')).toBe(false);
    expect(params.get('extra')).toBe('1');
  });

  it('round trips every supported ward, category and timeframe combination', () => {
    for (const ward of MUMBAI_WARDS) {
      for (const category of ['all', 'pothole', 'waterlogging', 'streetlight', 'drainage', 'garbage'] as const) {
        for (const timeframe of TIMEFRAMES) {
          const view = { issueId: 'issue-2', ward, category, timeframe };
          const path = serializeViewState(location('?extra=1', '#section'), view);
          expect(parseViewState(new URL(path, 'https://example.test').search, ids)).toEqual(view);
        }
      }
    }
  });

  it.each(TIMEFRAMES)('round trips timeframe %s and special issue IDs', timeframe => {
    const view = {
      ...parseViewState('', ids),
      issueId: 'issue special/?',
      timeframe
    };
    const path = serializeViewState(location(), view);
    expect(parseViewState(new URL(path, 'https://example.test').search, ids)).toEqual(view);
  });
});

 feat/13-optional-fastapi-backend

describe('initial API view reconciliation', () => {
  it('preserves changed filters and an explicitly selected incident', () => {
    const initial = parseLoadingViewState('', ids, true);
    const changed = { ...initial, ward: 'L Ward (Kurla)', category: 'waterlogging' as const,
      timeframe: 'Last 7d' as const, issueId: ids[1], defaultIssue: false };
    expect(reconcileLoadedView(changed, ids)).toEqual(changed);
  });

  it('preserves a server-only deep link and filters after popstate', () => {
    const restored = parseLoadingViewState('?issue=server-only&category=garbage', ids, true);
    expect(reconcileLoadedView(restored, ['server-only'])).toMatchObject({
      issueId: 'server-only', category: 'garbage', defaultIssue: false
    });
  });

  it('validates stale selections but does not reopen an explicitly closed inspector', () => {
    const restored = parseLoadingViewState('?issue=missing&category=pothole', ids, true);
    expect(reconcileLoadedView(restored, ids)).toMatchObject({ issueId: null, category: 'pothole' });
    const closed = { ...parseLoadingViewState('', ids, true), issueId: null, defaultIssue: false };
    expect(reconcileLoadedView(closed, ids).issueId).toBeNull();
  });

  it('uses the first server incident only when no explicit selection was made', () => {
    const initial = parseLoadingViewState('', ids, true);
    expect(reconcileLoadedView(initial, ['first-server']).issueId).toBe('first-server');
    expect(reconcileLoadedView(initial, []).issueId).toBeNull();
  });

describe('matchesTimeframe', () => {
  const now = Date.parse('2026-06-15T12:00:00.000Z');
  const isoOffset = (ms: number) => new Date(now + ms).toISOString();
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;

  it('always returns true for All, including invalid and future dates', () => {
    expect(matchesTimeframe(isoOffset(-365 * day), 'All', now)).toBe(true);
    expect(matchesTimeframe(isoOffset(day), 'All', now)).toBe(true);
    expect(matchesTimeframe('not-a-date', 'All', now)).toBe(true);
    expect(matchesTimeframe('', 'All', now)).toBe(true);
  });

  it.each([
    ['Last 24h', day],
    ['Last 7d', 7 * day],
    ['Last 30d', 30 * day]
  ] as const)('filters %s with inclusive lower boundary', (timeframe, duration) => {
    expect(matchesTimeframe(isoOffset(0), timeframe, now)).toBe(true);
    expect(matchesTimeframe(isoOffset(-duration + 1), timeframe, now)).toBe(true);
    expect(matchesTimeframe(isoOffset(-duration), timeframe, now)).toBe(true);
    expect(matchesTimeframe(isoOffset(-duration - 1), timeframe, now)).toBe(false);
  });

  it.each(['Last 24h', 'Last 7d', 'Last 30d'] as const)(
    'excludes invalid and future timestamps for %s',
    timeframe => {
      expect(matchesTimeframe('invalid', timeframe, now)).toBe(false);
      expect(matchesTimeframe('', timeframe, now)).toBe(false);
      expect(matchesTimeframe(isoOffset(1), timeframe, now)).toBe(false);
      expect(matchesTimeframe(isoOffset(hour), timeframe, now)).toBe(false);
    }
  );
 main
});
