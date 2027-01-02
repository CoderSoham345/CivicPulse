import { describe, expect, it } from 'vitest';
import {
  DISPATCH_STAGE_ORDER,
  getAdjacentStage,
  isValidIssueStatus,
} from '../dispatchStages';

describe('dispatchStages', () => {
  it('defines all 5 resolution pipeline stages in order', () => {
    expect(DISPATCH_STAGE_ORDER).toEqual([
      'reported',
      'verified',
      'dispatched',
      'in_progress',
      'resolved',
    ]);
  });

  it('computes next and previous stages and returns null at boundaries', () => {
    expect(getAdjacentStage('reported', 'prev')).toBeNull();
    expect(getAdjacentStage('reported', 'next')).toBe('verified');
    expect(getAdjacentStage('verified', 'prev')).toBe('reported');
    expect(getAdjacentStage('in_progress', 'next')).toBe('resolved');
    expect(getAdjacentStage('resolved', 'next')).toBeNull();
  });

  it('validates issue status strings safely', () => {
    expect(isValidIssueStatus('dispatched')).toBe(true);
    expect(isValidIssueStatus('in_progress')).toBe(true);
    expect(isValidIssueStatus('archived')).toBe(false);
    expect(isValidIssueStatus('')).toBe(false);
  });
});
