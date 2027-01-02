import { CivicIssue } from '../types/issue';

export interface LatLng {
  lat: number;
  lng: number;
}

/** Mumbai map centre, used when no inspection pin is selected. */
export const MUMBAI_CENTER: LatLng = { lat: 19.1136, lng: 72.9062 };

const EARTH_RADIUS_M = 6371000;

export function distanceMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function isInspectionCandidate(issue: CivicIssue): boolean {
  const priority = issue.severity === 'critical' || issue.severity === 'high';
  return priority && issue.status !== 'resolved';
}

/**
 * Nearest-neighbour inspection order over active unresolved Critical/High issues.
 * Starts at the selected pin when that pin is one of the candidates; otherwise
 * starts from the candidate nearest to the map centre.
 */
export function buildInspectionRoute(
  issues: CivicIssue[],
  selectedIssueId: string | null,
  mapCenter: LatLng = MUMBAI_CENTER
): CivicIssue[] {
  const candidates = issues.filter(isInspectionCandidate);
  if (candidates.length === 0) return [];

  const selected = selectedIssueId
    ? candidates.find(issue => issue.id === selectedIssueId)
    : undefined;

  const remaining = [...candidates];
  const route: CivicIssue[] = [];
  let cursor: LatLng;

  if (selected) {
    route.push(selected);
    remaining.splice(remaining.findIndex(issue => issue.id === selected.id), 1);
    cursor = selected;
  } else {
    cursor = mapCenter;
  }

  while (remaining.length > 0) {
    let bestIndex = 0;
    let bestDistance = distanceMeters(cursor, remaining[0]);
    for (let i = 1; i < remaining.length; i++) {
      const distance = distanceMeters(cursor, remaining[i]);
      if (distance < bestDistance || (distance === bestDistance && remaining[i].id < remaining[bestIndex].id)) {
        bestIndex = i;
        bestDistance = distance;
      }
    }
    const [next] = remaining.splice(bestIndex, 1);
    route.push(next);
    cursor = next;
  }

  return route;
}
