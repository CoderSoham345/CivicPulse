import { describe, expect, it } from 'vitest';
import { formatAccuracy, getGeolocationErrorMessage } from '../src/utils/geolocation';

describe('getGeolocationErrorMessage', () => {
  it('explains permission denied', () => {
    expect(getGeolocationErrorMessage(1)).toContain('permission was denied');
  });

  it('explains timeout', () => {
    expect(getGeolocationErrorMessage(3)).toContain('timed out');
  });

  it('falls back to unavailable for other codes', () => {
    expect(getGeolocationErrorMessage(2)).toContain('unavailable');
    expect(getGeolocationErrorMessage(99)).toContain('unavailable');
  });
});

describe('formatAccuracy', () => {
  it('formats metres', () => {
    expect(formatAccuracy(42.4)).toBe('±42 m');
  });

  it('formats kilometres', () => {
    expect(formatAccuracy(1500)).toBe('±1.5 km');
  });

  it('handles invalid values', () => {
    expect(formatAccuracy(Number.NaN)).toBe('accuracy unknown');
    expect(formatAccuracy(-5)).toBe('accuracy unknown');
  });
});
