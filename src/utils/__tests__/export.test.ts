import { describe, it, expect } from 'vitest';
import { issuesToCsv, issuesToJson, exportFileName } from '../export';
import { CivicIssue } from '../../types/issue';

const issue: CivicIssue = {
  id: '1', title: 'Pothole, "deep"', description: 'line one\nline two', category: 'pothole',
  status: 'reported', ward: 'L Ward (Kurla)', landmark: 'कुर्ला', lat: -19.07, lng: 72.88,
  upvotes: 3, createdAt: '2026-12-29T10:00:00.000Z', reporter: '=1+1', severity: 'high',
};

describe('incident export', () => {
  it('escapes commas, quotes and line breaks', () => {
    const csv = issuesToCsv([issue]);
    expect(csv).toContain('"Pothole, ""deep"""');
    expect(csv).toContain('"line one\nline two"');
  });
  it('neutralises formulas but keeps negative numbers', () => {
    const csv = issuesToCsv([issue]);
    expect(csv).toContain("'=1+1");
    expect(csv).toContain(',-19.07,');
  });
  it('keeps non-English text and round-trips JSON', () => {
    expect(issuesToCsv([issue])).toContain('कुर्ला');
    expect(JSON.parse(issuesToJson([issue]))).toEqual([issue]);
  });
  it('handles an empty list', () => {
    expect(issuesToCsv([]).split('\r\n')).toHaveLength(1);
    expect(issuesToJson([])).toBe('[]');
  });
  it('puts the date in the file name', () => {
    expect(exportFileName('csv', new Date(2026, 0, 5))).toBe('civicpulse-incidents-2026-01-05.csv');
  });
});
