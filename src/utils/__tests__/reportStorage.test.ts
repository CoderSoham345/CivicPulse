import { describe, expect, it, vi } from 'vitest';
import type { CivicIssue } from '../../types/issue';
import { persistReport } from '../reportStorage';

const issue: CivicIssue = {
  id: 'new-report',
  title: 'Road damage',
  description: 'New report',
  status: 'reported',
  category: 'pothole',
  severity: 'high',
  ward: 'S Ward',
  landmark: 'Station',
  lat: 19.1136,
  lng: 72.9062,
  reporter: '@tester',
  upvotes: 1,
  createdAt: '2026-12-31T00:00:00Z',
  imageUrl: 'data:image/jpeg;base64,AA=='
};

describe('report persistence', () => {
  it('stores the compressed data URL without changing the issue schema', () => {
    const setItem = vi.fn();
    expect(persistReport([issue], 'reports', () => ({ setItem }))).toEqual({ ok: true });
    expect(JSON.parse(setItem.mock.calls[0][1])).toEqual([issue]);
    expect(setItem.mock.calls[0][0]).toBe('reports');
  });

  it('reports quota exhaustion rather than claiming the report was saved', () => {
    const setItem = vi.fn(() => { throw new DOMException('Storage full', 'QuotaExceededError'); });
    const result = persistReport([issue], 'reports', () => ({ setItem }));
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining('storage is full') });
    expect(result).toMatchObject({ error: expect.stringContaining('Your draft is still here') });
  });

  it('handles a blocked localStorage getter', () => {
    const result = persistReport([issue], 'reports', () => { throw new DOMException('Blocked', 'SecurityError'); });
    expect(result).toMatchObject({ ok: false, error: expect.stringContaining('storage is unavailable') });
  });
});
