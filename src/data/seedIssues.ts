import { CivicIssue } from '../types/issue';
import seed from './seedIssues.json';

export const INITIAL_ISSUES: CivicIssue[] = seed.map(({ ageHours, ...issue }) => ({
  ...issue,
  createdAt: new Date(Date.now() - 3600000 * ageHours).toISOString(),
})) as CivicIssue[];

export const MUMBAI_WARDS = [
  'All Wards',
  'S Ward (Bhandup)',
  'S Ward (Powai)',
  'L Ward (Kurla)',
  'N Ward (Ghatkopar)',
  'T Ward (Mulund)',
  'K East (Andheri)'
];
