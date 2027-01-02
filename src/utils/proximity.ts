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

export interface TitleSimilarityResult {
  hasSimilar: boolean;
  similarIssue?: CivicIssue;
  similarityScore?: number;
  matchedKeywords?: string[];
}

const DEFAULT_MIN_TITLE_LENGTH = 4;
const MIN_COMBINED_SIMILARITY = 0.48;
const MIN_SINGLE_TOKEN_DICE = 0.45;

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'at',
  'behind',
  'by',
  'causing',
  'for',
  'from',
  'in',
  'is',
  'issue',
  'it',
  'near',
  'new',
  'of',
  'on',
  'onto',
  'opposite',
  'or',
  'outside',
  'problem',
  'report',
  'the',
  'to',
  'ward',
  'with'
]);

const DIRECTIONAL_WORDS = new Set(['east', 'north', 'south', 'west']);

function normalizeToken(token: string): string {
  if (token.length > 4 && token.endsWith('ies')) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.length > 3 && token.endsWith('s') && !token.endsWith('ss')) {
    return token.slice(0, -1);
  }
  return token;
}

export function tokenizeKeywords(text: string): string[] {
  const seen = new Set<string>();
  const rawTokens = text.toLowerCase().split(/[^a-z0-9]+/);
  for (const raw of rawTokens) {
    if (raw.length < 2) continue;
    const normalized = normalizeToken(raw);
    if (normalized.length < 2 || STOP_WORDS.has(normalized)) continue;
    seen.add(normalized);
  }
  return Array.from(seen);
}

function boundedEditDistance(a: string, b: string, maxDist: number): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const curr = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const val = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
      curr.push(val);
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
    for (let j = 0; j < curr.length; j++) prev[j] = curr[j];
  }
  return prev[b.length];
}

function tokenSimilarity(a: string, b: string): number {
  if (a === b) return 1;
  const minLen = Math.min(a.length, b.length);
  const maxLen = Math.max(a.length, b.length);
  if (minLen >= 5) {
    let prefixLen = 0;
    while (prefixLen < minLen && a[prefixLen] === b[prefixLen]) {
      prefixLen += 1;
    }
    if (prefixLen >= 5 && maxLen - prefixLen <= 3) {
      return 0.8;
    }
  }
  if (minLen < 6) return 0;
  const maxDist = minLen >= 8 ? 2 : 1;
  const dist = boundedEditDistance(a, b, maxDist);
  if (dist > maxDist) return 0;
  return Math.max(0.75, 1 - dist / maxLen);
}

function bestTokenMatch(draftToken: string, targets: string[], scale: number): number {
  let best = 0;
  for (const target of targets) {
    const sim = tokenSimilarity(draftToken, target);
    if (sim > best) best = sim;
    if (best === 1) break;
  }
  return best * scale;
}

/**
 * Checks whether a draft report title shares enough keywords with an existing
 * open issue in the same ward to suggest upvoting the existing issue instead.
 */
export function checkTitleSimilarityDuplicate(
  draftTitle: string,
  ward: string,
  existingIssues: CivicIssue[],
  minTitleLength = DEFAULT_MIN_TITLE_LENGTH
): TitleSimilarityResult {
  const trimmedTitle = draftTitle.trim();
  const normalizedWard = ward.trim().toLowerCase();
  if (trimmedTitle.length < minTitleLength || !normalizedWard) {
    return { hasSimilar: false };
  }

  const draftTokens = tokenizeKeywords(trimmedTitle);
  if (draftTokens.length === 0) {
    return { hasSimilar: false };
  }

  const wardTokens = new Set(tokenizeKeywords(ward));
  const normalizedDraft = draftTokens.join(' ');

  let bestIssue: CivicIssue | undefined;
  let bestScore = 0;
  let bestKeywords: string[] = [];

  for (const issue of existingIssues) {
    if (issue.status === 'resolved') continue;
    if (issue.ward.trim().toLowerCase() !== normalizedWard) continue;

    const titleTokens = tokenizeKeywords(issue.title);
    const landmarkTokens = tokenizeKeywords(issue.landmark || '');
    if (titleTokens.length === 0 && landmarkTokens.length === 0) continue;

    let matchedWeightSum = 0;
    let totalMatchedCount = 0;
    let distinctiveMatchCount = 0;
    let landmarkMatchedCount = 0;
    const matchedKeywords: string[] = [];

    for (const draftToken of draftTokens) {
      const titleWeight = bestTokenMatch(draftToken, titleTokens, 1);
      const landmarkWeight =
        titleWeight === 0 ? bestTokenMatch(draftToken, landmarkTokens, 0.85) : 0;
      const rawWeight = Math.max(titleWeight, landmarkWeight);
      if (rawWeight <= 0) continue;

      if (titleWeight === 0 && landmarkWeight > 0) {
        landmarkMatchedCount += 1;
      }

      totalMatchedCount += 1;
      const isContextToken = wardTokens.has(draftToken) || DIRECTIONAL_WORDS.has(draftToken);
      if (isContextToken) {
        // Ward/direction names alone should not flag unrelated issues in the same ward.
        matchedWeightSum += rawWeight * 0.5;
      } else {
        distinctiveMatchCount += 1;
        matchedWeightSum += rawWeight;
        matchedKeywords.push(draftToken);
      }
    }

    if (distinctiveMatchCount === 0) continue;

    const draftCoverage = matchedWeightSum / draftTokens.length;
    const candidateCount = Math.max(1, titleTokens.length + landmarkMatchedCount);
    const diceScore = (2 * matchedWeightSum) / (draftTokens.length + candidateCount);
    let combinedScore = 0.55 * draftCoverage + 0.45 * diceScore;

    const normalizedCandidate = titleTokens.join(' ');
    if (
      draftTokens.length >= 2 &&
      normalizedDraft.length >= 6 &&
      normalizedCandidate.length >= 6 &&
      (normalizedCandidate.includes(normalizedDraft) || normalizedDraft.includes(normalizedCandidate))
    ) {
      combinedScore = Math.max(combinedScore, 0.85);
    }

    const passesThreshold =
      (totalMatchedCount >= 2 && combinedScore >= MIN_COMBINED_SIMILARITY) ||
      (draftTokens.length === 1 && diceScore >= MIN_SINGLE_TOKEN_DICE) ||
      combinedScore >= 0.85;

    if (!passesThreshold) continue;

    if (
      combinedScore > bestScore ||
      (combinedScore === bestScore && bestIssue && issue.upvotes > bestIssue.upvotes)
    ) {
      bestScore = combinedScore;
      bestIssue = issue;
      bestKeywords = matchedKeywords;
    }
  }

  if (!bestIssue) {
    return { hasSimilar: false };
  }

  return {
    hasSimilar: true,
    similarIssue: bestIssue,
    similarityScore: Number(bestScore.toFixed(3)),
    matchedKeywords: bestKeywords
  };
}
