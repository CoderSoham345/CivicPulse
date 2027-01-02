import { MUMBAI_WARDS } from '../data/seedIssues';
import type { IssueCategory } from '../types/issue';

export const TIMEFRAMES = ['All', 'Last 24h', 'Last 7d', 'Last 30d'] as const;
export type Timeframe = (typeof TIMEFRAMES)[number];
export type CategoryFilter = IssueCategory | 'all';

const CATEGORY_FILTERS: readonly CategoryFilter[] = [
  'all', 'pothole', 'waterlogging', 'streetlight', 'drainage', 'garbage'
];

const TIMEFRAME_MS: Record<Exclude<Timeframe, 'All'>, number> = {
  'Last 24h': 24 * 60 * 60 * 1000,
  'Last 7d': 7 * 24 * 60 * 60 * 1000,
  'Last 30d': 30 * 24 * 60 * 60 * 1000
};

export interface IssueViewState {
  issueId: string | null;
  ward: string;
  category: CategoryFilter;
  timeframe: Timeframe;
}

function readOption<T extends string>(
  value: string | null,
  options: readonly T[],
  fallback: T
): T {
  return options.find(option => option === value) ?? fallback;
}

export function parseViewState(search: string, issueIds: readonly string[]): IssueViewState {
  const params = new URLSearchParams(search);
  const issue = params.get('issue');

  // An absent issue keeps the original default inspector. An empty or unknown
  // issue explicitly leaves the inspector closed, including after a reload.
  return {
    issueId: issue === null ? issueIds[0] ?? null : issueIds.find(id => id === issue && id !== '') ?? null,
    ward: readOption(params.get('ward'), MUMBAI_WARDS, 'All Wards'),
    category: readOption(params.get('category'), CATEGORY_FILTERS, 'all'),
    timeframe: readOption(params.get('timeframe'), TIMEFRAMES, 'All')
  };
}

// Keep unresolved deep links while the initial server list is still loading.
export type LoadingViewState = IssueViewState & { defaultIssue: boolean };

export function parseLoadingViewState(
  search: string, issueIds: readonly string[], loading: boolean
): LoadingViewState {
  const view = parseViewState(search, issueIds);
  const requested = new URLSearchParams(search).get('issue');
  return {
    ...view,
    issueId: loading && requested !== null ? requested || null : view.issueId,
    defaultIssue: loading && requested === null
  };
}

export function reconcileLoadedView(view: LoadingViewState, issueIds: readonly string[]): LoadingViewState {
  return {
    ...view,
    issueId: view.defaultIssue ? issueIds[0] ?? null
      : view.issueId !== null && issueIds.includes(view.issueId) ? view.issueId : null,
    defaultIssue: false
  };
}

export function serializeViewState(
  location: Pick<Location, 'pathname' | 'search' | 'hash'>,
  view: IssueViewState
): string {
  const params = new URLSearchParams(location.search);
  params.set('issue', view.issueId ?? '');

  for (const [key, value, fallback] of [
    ['ward', view.ward, 'All Wards'],
    ['category', view.category, 'all'],
    ['timeframe', view.timeframe, 'All']
  ]) {
    if (value === fallback) params.delete(key);
    else params.set(key, value);
  }

  const search = params.toString();
  return location.pathname + (search ? '?' + search : '') + location.hash;
}

export function matchesTimeframe(
  createdAt: string,
  timeframe: Timeframe,
  now = Date.now()
): boolean {
  if (timeframe === 'All') return true;
  const timestamp = Date.parse(createdAt);
  if (Number.isNaN(timestamp) || timestamp > now) return false;
  return timestamp >= now - TIMEFRAME_MS[timeframe];
}
