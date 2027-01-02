import { describe, expect, it } from 'vitest';
import { INITIAL_ISSUES } from '../../data/seedIssues';
import type { CivicIssue } from '../../types/issue';
import {
  MAX_SNAPSHOT_HASH_LENGTH,
  MAX_SNAPSHOT_ISSUES,
  SNAPSHOT_HASH_PREFIX,
  buildSnapshotUrl,
  decodeSnapshot,
  encodeSnapshot,
  extractCustomIssues,
  hasSnapshotHash,
  mergeSnapshotIssues,
} from '../snapshot';

const makeCustomIssue = (overrides: Partial<CivicIssue> = {}): CivicIssue => ({
  id: 'custom-issue-1',
  title: 'Waterlogging outside Dadar TT circle',
  description: 'Knee-deep rainwater blocking westbound lanes',
  category: 'waterlogging',
  status: 'reported',
  ward: 'L Ward (Kurla)',
  landmark: 'Dadar TT Circle',
  lat: 19.0178,
  lng: 72.8478,
  upvotes: 5,
  createdAt: '2026-12-30T10:00:00.000Z',
  reporter: '@citizen',
  severity: 'critical',
  ...overrides,
});

describe('snapshot encoding and decoding', () => {
  it('round-trips custom issues and active filters through compressed #snapshot= hash', async () => {
    const custom = makeCustomIssue({ imageUrl: 'https://example.com/flood.jpg' });
    const encoded = await encodeSnapshot({
      issues: [custom],
      filters: {
        ward: 'L Ward (Kurla)',
        category: 'waterlogging',
        timeframe: 'Last 7d',
        severity: 'critical',
        searchQuery: 'Dadar',
      },
    });

    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;
    expect(hasSnapshotHash(encoded.hash)).toBe(true);
    expect(encoded.issueCount).toBe(1);

    const decoded = await decodeSnapshot(encoded.hash);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.snapshot.issues).toEqual([custom]);
    expect(decoded.snapshot.filters).toEqual({
      ward: 'L Ward (Kurla)',
      category: 'waterlogging',
      timeframe: 'Last 7d',
      severity: 'critical',
      searchQuery: 'Dadar',
    });
  });

  it('supports raw base64url fallback encoding', async () => {
    const encoded = await encodeSnapshot({
      issues: [makeCustomIssue()],
      filters: { ward: 'All Wards' },
      forceRaw: true,
    });
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;
    expect(encoded.hash.startsWith(`${SNAPSHOT_HASH_PREFIX}r.`)).toBe(true);

    const decoded = await decodeSnapshot(encoded.hash);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.snapshot.issues).toHaveLength(1);
  });

  it('gracefully rejects malformed, truncated, oversized, or invalid hashes', async () => {
    expect((await decodeSnapshot('')).ok).toBe(false);
    expect((await decodeSnapshot('#other=123')).ok).toBe(false);
    expect((await decodeSnapshot(`${SNAPSHOT_HASH_PREFIX}not-valid`)).ok).toBe(false);
    expect((await decodeSnapshot(`${SNAPSHOT_HASH_PREFIX}r.!!!bad-base64!!!`)).ok).toBe(false);
    expect((await decodeSnapshot(`${SNAPSHOT_HASH_PREFIX}z.AAAA`)).ok).toBe(false);
    expect((await decodeSnapshot(`${SNAPSHOT_HASH_PREFIX}x.e30`)).ok).toBe(false);
    expect(
      (await decodeSnapshot(`${SNAPSHOT_HASH_PREFIX}r.${'A'.repeat(MAX_SNAPSHOT_HASH_LENGTH)}`)).ok
    ).toBe(false);
  });

  it('strips unsafe imageUrl schemes and enforces issue count limit', async () => {
    const encoded = await encodeSnapshot({
      issues: [makeCustomIssue({ imageUrl: 'javascript:alert(1)' })],
    });
    expect(encoded.ok).toBe(true);
    if (!encoded.ok) return;
    const decoded = await decodeSnapshot(encoded.hash);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;
    expect(decoded.snapshot.issues[0].imageUrl).toBeUndefined();

    const tooMany = Array.from({ length: MAX_SNAPSHOT_ISSUES + 1 }, (_, i) =>
      makeCustomIssue({ id: `custom-${i}` })
    );
    const rejected = await encodeSnapshot({ issues: tooMany });
    expect(rejected.ok).toBe(false);
  });

  it('extracts only custom issues and merges without duplicating existing IDs', () => {
    const customWithDataUrl = makeCustomIssue({
      id: 'custom-photo',
      imageUrl: 'data:image/jpeg;base64,/9j/4AAQ',
    });
    const extracted = extractCustomIssues([customWithDataUrl, ...INITIAL_ISSUES]);
    expect(extracted).toHaveLength(1);
    expect(extracted[0].id).toBe('custom-photo');
    expect(extracted[0].imageUrl).toBeUndefined();

    const merged = mergeSnapshotIssues(
      [makeCustomIssue({ id: 'custom-1', title: 'Local' })],
      [
        makeCustomIssue({ id: 'custom-1', title: 'Incoming Duplicate' }),
        makeCustomIssue({ id: 'custom-2', title: 'Brand New' }),
      ]
    );
    expect(merged.map((i) => i.id)).toEqual(['custom-2', 'custom-1']);
    expect(merged.find((i) => i.id === 'custom-1')?.title).toBe('Local');

    expect(
      buildSnapshotUrl(
        { origin: 'https://civicpulse.example', pathname: '/', search: '?ward=All' },
        '#snapshot=r.abc'
      )
    ).toBe('https://civicpulse.example/?ward=All#snapshot=r.abc');
  });
});
