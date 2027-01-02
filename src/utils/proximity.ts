import { CivicIssue, IssueCategory } from '../types/issue';

/**
 * Calculates the great-circle distance between two points on the Earth surface using the Haversine formula.
 * Returns distance in meters.
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(degrees: number): number {
  return degrees * (Math.PI / 180);
}

export interface ProximityCheckResult {
  hasNearby: boolean;
  nearestIssue?: CivicIssue;
  distanceMeters?: number;
}

/**
 * Checks if there is already a reported issue of the same category within 150 meters.
 */
export function checkProximityDuplicate(
  lat: number,
  lng: number,
  category: IssueCategory,
  existingIssues: CivicIssue[],
  thresholdMeters = 150
): ProximityCheckResult {
  let nearest: CivicIssue | undefined = undefined;
  let minDistance = Infinity;

  for (const issue of existingIssues) {
    if (issue.category !== category) continue;
    const dist = calculateDistanceMeters(lat, lng, issue.lat, issue.lng);
    if (dist < minDistance) {
      minDistance = dist;
      nearest = issue;
    }
  }

  if (minDistance <= thresholdMeters && nearest) {
    return {
      hasNearby: true,
      nearestIssue: nearest,
      distanceMeters: Math.round(minDistance)
    };
  }

  return { hasNearby: false };
}

/** Compare unrounded distances so a point just outside the radius stays out. */
export function nearbyIssues(selected: CivicIssue, candidates: readonly CivicIssue[]) {
  return candidates
    .filter(issue => issue.id !== selected.id && issue.status !== 'resolved')
    .map(issue => ({
      issue,
      meters: calculateDistanceMeters(selected.lat, selected.lng, issue.lat, issue.lng),
    }))
    // Allow floating-point drift at exactly 500 m (one micrometre).
    .filter(({ meters }) => meters <= 500 + 1e-6)
    .sort((a, b) => a.meters - b.meters)
    .slice(0, 5);
}
