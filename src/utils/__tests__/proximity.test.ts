import { describe, expect, it } from 'vitest';
import { INITIAL_ISSUES } from '../../data/seedIssues';
import { CivicIssue } from '../../types/issue';
import {
  calculateDistanceMeters,
  checkProximityDuplicate,
  checkTitleSimilarityDuplicate,
  tokenizeKeywords
} from '../proximity';

const baseIssue: CivicIssue = {
  id: 'issue-1',
  title: 'Crater Pothole',
  description: 'Deep pothole',
  category: 'pothole',
  status: 'reported',
  ward: 'S Ward (Bhandup)',
  landmark: 'Station Road',
  lat: 19.1417,
  lng: 72.9348,
  upvotes: 10,
  createdAt: '2026-01-01T00:00:00.000Z',
  reporter: '@tester',
  severity: 'high',
};

describe('calculateDistanceMeters', () => {
  it('returns 0 for identical coordinates', () => {
    expect(calculateDistanceMeters(19.1417, 72.9348, 19.1417, 72.9348)).toBe(0);
  });

  it('computes realistic distance between nearby Mumbai coordinates', () => {
    // ~111m per 0.001 deg latitude
    const dist = calculateDistanceMeters(19.1417, 72.9348, 19.1427, 72.9348);
    expect(dist).toBeGreaterThan(100);
    expect(dist).toBeLessThan(125);
  });
});

describe('checkProximityDuplicate', () => {
  it('detects a same-category issue within 150 meters', () => {
    const result = checkProximityDuplicate(19.1422, 72.9348, 'pothole', [baseIssue], 150);
    expect(result.hasNearby).toBe(true);
    expect(result.nearestIssue?.id).toBe('issue-1');
    expect(result.distanceMeters).toBeDefined();
  });

  it('ignores issues of a different category even at the exact same location', () => {
    const result = checkProximityDuplicate(19.1417, 72.9348, 'waterlogging', [baseIssue], 150);
    expect(result.hasNearby).toBe(false);
    expect(result.nearestIssue).toBeUndefined();
  });

  it('returns hasNearby false when outside threshold or list is empty', () => {
    expect(checkProximityDuplicate(19.0726, 72.8856, 'pothole', [baseIssue], 150)).toEqual({
      hasNearby: false,
    });
    expect(checkProximityDuplicate(19.1417, 72.9348, 'pothole', [], 150)).toEqual({
      hasNearby: false,
    });
  });
});

describe('tokenizeKeywords', () => {
  it('normalizes case, punctuation, plurals, and removes stopwords', () => {
    expect(tokenizeKeywords('Deep Crater-Sized Potholes near the Station Road!')).toEqual([
      'deep',
      'crater',
      'sized',
      'pothole',
      'station',
      'road'
    ]);
  });

  it('preserves short Mumbai acronyms like LBS and MG', () => {
    expect(tokenizeKeywords('Waterlogging on LBS Marg & MG Road')).toEqual([
      'waterlogging',
      'lbs',
      'marg',
      'mg',
      'road'
    ]);
  });
});

describe('checkTitleSimilarityDuplicate', () => {
  it('skips short draft titles under 4 characters to avoid false positives', () => {
    expect(checkTitleSimilarityDuplicate('', 'L Ward (Kurla)', INITIAL_ISSUES)).toEqual({
      hasSimilar: false
    });
    expect(checkTitleSimilarityDuplicate('LBS', 'L Ward (Kurla)', INITIAL_ISSUES)).toEqual({
      hasSimilar: false
    });
    expect(checkTitleSimilarityDuplicate('  Pot ', 'S Ward (Bhandup)', INITIAL_ISSUES)).toEqual({
      hasSimilar: false
    });
  });

  it('skips titles containing only stopwords', () => {
    expect(checkTitleSimilarityDuplicate('in the near on', 'L Ward (Kurla)', INITIAL_ISSUES)).toEqual({
      hasSimilar: false
    });
  });

  it('detects landmark + keyword overlap in the same ward (e.g., "LBS Marg pothole")', () => {
    const result = checkTitleSimilarityDuplicate('LBS Marg pothole', 'L Ward (Kurla)', INITIAL_ISSUES);
    expect(result.hasSimilar).toBe(true);
    expect(result.similarIssue?.id).toBe('issue-2');
    expect(result.matchedKeywords).toEqual(expect.arrayContaining(['lbs', 'marg']));
  });

  it('detects fuzzy typo matches for longer keywords in the same ward', () => {
    const result = checkTitleSimilarityDuplicate(
      'Waterloging on LBS Marg',
      'L Ward (Kurla)',
      INITIAL_ISSUES
    );
    expect(result.hasSimilar).toBe(true);
    expect(result.similarIssue?.id).toBe('issue-2');
  });

  it('matches landmark keywords when title wording differs in the same ward', () => {
    const result = checkTitleSimilarityDuplicate(
      'Drainage blockage at MG Road',
      'N Ward (Ghatkopar)',
      INITIAL_ISSUES
    );
    expect(result.hasSimilar).toBe(true);
    expect(result.similarIssue?.id).toBe('issue-4');
  });

  it('does not match issues in a different ward', () => {
    const result = checkTitleSimilarityDuplicate('LBS Marg pothole', 'S Ward (Powai)', INITIAL_ISSUES);
    expect(result.hasSimilar).toBe(false);
  });

  it('ignores resolved issues when checking for active duplicates', () => {
    const result = checkTitleSimilarityDuplicate(
      'Unattended Garbage Pile Mulund West Market',
      'T Ward (Mulund)',
      INITIAL_ISSUES
    );
    expect(result.hasSimilar).toBe(false);
  });

  it('does not trigger false positives on generic ward/direction names alone', () => {
    const result = checkTitleSimilarityDuplicate(
      'Broken streetlight in Kurla West',
      'L Ward (Kurla)',
      INITIAL_ISSUES
    );
    expect(result.hasSimilar).toBe(false);
  });

  it('does not trigger on an unrelated single generic category keyword against long titles', () => {
    expect(
      checkTitleSimilarityDuplicate('Pothole', 'S Ward (Bhandup)', INITIAL_ISSUES)
    ).toEqual({ hasSimilar: false });
    expect(
      checkTitleSimilarityDuplicate('Pothole near lake', 'S Ward (Bhandup)', INITIAL_ISSUES)
    ).toEqual({ hasSimilar: false });
  });

  it('ranks higher-overlap matches above weaker matches and breaks ties by upvotes', () => {
    const candidates: CivicIssue[] = [
      {
        ...baseIssue,
        id: 'low-votes',
        title: 'Broken footpath near Station Road',
        landmark: 'East Gate',
        upvotes: 5
      },
      {
        ...baseIssue,
        id: 'high-votes',
        title: 'Broken footpath near Station Road',
        landmark: 'West Gate',
        upvotes: 42
      }
    ];

    const result = checkTitleSimilarityDuplicate(
      'Broken footpath Station Road',
      'S Ward (Bhandup)',
      candidates
    );
    expect(result.hasSimilar).toBe(true);
    expect(result.similarIssue?.id).toBe('high-votes');
  });
});
