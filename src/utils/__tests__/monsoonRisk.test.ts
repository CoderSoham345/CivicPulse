import { describe, expect, it } from 'vitest';
import type { IssueCategory, IssueSeverity } from '../../types/issue';
import { matchesMonsoonRisk } from '../monsoonRisk';

describe('Monsoon Mode risk filter', () => {
  const categories: IssueCategory[] = ['pothole', 'waterlogging', 'streetlight', 'drainage', 'garbage'];
  const severities: IssueSeverity[] = ['low', 'medium', 'high', 'critical'];

  for (const category of categories) {
    for (const severity of severities) {
      it(`filters ${category} / ${severity}`, () => {
        const expected = ['waterlogging', 'drainage'].includes(category)
          && ['high', 'critical'].includes(severity);
        expect(matchesMonsoonRisk({ category, severity })).toBe(expected);
      });
    }
  }
});
