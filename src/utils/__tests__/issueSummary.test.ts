import { describe, expect, it } from 'vitest';
import { formatIssueSummary } from '../issueSummary';

describe('issue summary', () => {
  it('includes every requested field and preserves multiline descriptions', () => {
    expect(formatIssueSummary({
      title: 'Road damage',
      ward: 'S Ward',
      category: 'pothole',
      severity: 'high',
      status: 'in_progress',
      upvotes: 12,
      lat: 19.123456,
      lng: 72.987654,
      description: 'First line\nSecond line',
    })).toBe([
      'Issue: Road damage',
      '- Ward: S Ward',
      '- Category: pothole',
      '- Severity: high',
      '- Status: in progress',
      '- Upvotes: 12',
      '- Coordinates: 19.12346, 72.98765',
      '',
      'Description:',
      'First line',
      'Second line',
    ].join('\n'));
  });

  it('provides a fallback for every missing field', () => {
    expect(formatIssueSummary({}).match(/Unknown/g)).toHaveLength(8);
  });

  it('avoids undefined or invalid values for malformed input', () => {
    expect(formatIssueSummary({
      title: ' ',
      lat: NaN,
      lng: Infinity,
      upvotes: NaN,
    })).not.toMatch(/undefined|null|NaN|Infinity/);
  });

  it('preserves valid zero counts and coordinates', () => {
    expect(formatIssueSummary({ upvotes: 0, lat: 0, lng: 0 })).toContain(
      '- Upvotes: 0\n- Coordinates: 0.00000, 0.00000',
    );
  });

  it('does not display partial coordinates', () => {
    expect(formatIssueSummary({ lat: 19.1 })).toContain('- Coordinates: Unknown');
  });
});
