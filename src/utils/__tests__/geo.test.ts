import { describe, expect, it } from 'vitest';
import { INITIAL_ISSUES } from '../../data/seedIssues';
import { findWardByCoordinates } from '../geo';

describe('findWardByCoordinates', () => {
  it('matches every seed issue coordinate to its declared ward via polygon containment', () => {
    for (const issue of INITIAL_ISSUES) {
      const result = findWardByCoordinates(issue.lat, issue.lng);
      expect(result.ward).toBe(issue.ward);
      expect(result.exactMatch).toBe(true);
    }
  });

  it('falls back to nearest ward centroid when coordinates are outside simplified borders', () => {
    // Slightly south of L Ward (Kurla)
    const result = findWardByCoordinates(19.040, 72.880);
    expect(result.exactMatch).toBe(false);
    expect(result.ward).toBe('L Ward (Kurla)');
  });
});
