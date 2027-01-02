import { INITIAL_ISSUES, MUMBAI_WARDS } from '../data/seedIssues';
import type { CivicIssue, IssueCategory, IssueStatus } from '../types/issue';
import { sanitizeImageUrl } from './sanitize';
import { TIMEFRAMES, type CategoryFilter, type Timeframe } from './viewState';

export const SNAPSHOT_HASH_PREFIX = '#snapshot=';
export const SNAPSHOT_VERSION = 1;
export const MAX_SNAPSHOT_HASH_LENGTH = 32_768;
export const MAX_SNAPSHOT_ISSUES = 50;
export const MAX_SNAPSHOT_JSON_BYTES = 128 * 1024;

const VALID_CATEGORIES: readonly IssueCategory[] = [
  'pothole',
  'waterlogging',
  'streetlight',
  'drainage',
  'garbage',
];
const VALID_CATEGORY_FILTERS: readonly CategoryFilter[] = ['all', ...VALID_CATEGORIES];
const VALID_STATUSES: readonly IssueStatus[] = [
  'reported',
  'verified',
  'dispatched',
  'in_progress',
  'resolved',
];
const VALID_SEVERITIES = ['low', 'medium', 'high', 'critical'] as const;
const VALID_SEVERITY_FILTERS = ['All', ...VALID_SEVERITIES] as const;

const SEED_IDS = new Set(INITIAL_ISSUES.map((issue) => issue.id));

export interface SnapshotFilterState {
  ward: string;
  category: CategoryFilter;
  timeframe: Timeframe;
  severity: string;
  searchQuery: string;
}

export interface SnapshotPayload {
  v: 1;
  issues: CivicIssue[];
  filters: SnapshotFilterState;
}

export type SnapshotEncodeResult =
  | { ok: true; hash: string; bytes: number; issueCount: number }
  | { ok: false; error: string };

export type SnapshotDecodeResult =
  | { ok: true; snapshot: SnapshotPayload }
  | { ok: false; error: string };

export const DEFAULT_SNAPSHOT_FILTERS: SnapshotFilterState = {
  ward: 'All Wards',
  category: 'all',
  timeframe: 'All',
  severity: 'All',
  searchQuery: '',
};

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(input: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(input)) return null;
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (input.length % 4)) % 4);
  try {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function compressBytes(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const stream = new CompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    await writer.write(new Uint8Array(bytes));
    await writer.close();
    const out = await new Response(stream.readable).arrayBuffer();
    return new Uint8Array(out);
  } catch {
    return null;
  }
}

async function decompressBytes(bytes: Uint8Array, maxBytes: number): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  try {
    const stream = new DecompressionStream('deflate-raw');
    const writer = stream.writable.getWriter();
    void writer.write(new Uint8Array(bytes)).then(() => writer.close()).catch(() => {});
    const reader = stream.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const merged = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return merged;
  } catch {
    return null;
  }
}

function normalizeFilters(raw: unknown): SnapshotFilterState {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SNAPSHOT_FILTERS };
  const obj = raw as Record<string, unknown>;
  const ward =
    typeof obj.ward === 'string' && (MUMBAI_WARDS as readonly string[]).includes(obj.ward)
      ? obj.ward
      : DEFAULT_SNAPSHOT_FILTERS.ward;
  const category =
    typeof obj.category === 'string' &&
    (VALID_CATEGORY_FILTERS as readonly string[]).includes(obj.category)
      ? (obj.category as CategoryFilter)
      : DEFAULT_SNAPSHOT_FILTERS.category;
  const timeframe =
    typeof obj.timeframe === 'string' && (TIMEFRAMES as readonly string[]).includes(obj.timeframe)
      ? (obj.timeframe as Timeframe)
      : DEFAULT_SNAPSHOT_FILTERS.timeframe;
  const severity =
    typeof obj.severity === 'string' &&
    (VALID_SEVERITY_FILTERS as readonly string[]).includes(obj.severity)
      ? obj.severity
      : DEFAULT_SNAPSHOT_FILTERS.severity;
  const searchQuery =
    typeof obj.searchQuery === 'string' ? obj.searchQuery.slice(0, 200) : '';
  return { ward, category, timeframe, severity, searchQuery };
}

function sanitizeIssue(raw: unknown): CivicIssue | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.id !== 'string' ||
    !obj.id.trim() ||
    obj.id.length > 100 ||
    typeof obj.title !== 'string' ||
    !obj.title.trim() ||
    typeof obj.description !== 'string' ||
    typeof obj.ward !== 'string' ||
    !obj.ward.trim() ||
    typeof obj.landmark !== 'string' ||
    typeof obj.reporter !== 'string' ||
    typeof obj.createdAt !== 'string' ||
    typeof obj.lat !== 'number' ||
    !Number.isFinite(obj.lat) ||
    obj.lat < -90 ||
    obj.lat > 90 ||
    typeof obj.lng !== 'number' ||
    !Number.isFinite(obj.lng) ||
    obj.lng < -180 ||
    obj.lng > 180 ||
    typeof obj.upvotes !== 'number' ||
    !Number.isFinite(obj.upvotes) ||
    obj.upvotes < 0
  ) {
    return null;
  }
  if (
    typeof obj.category !== 'string' ||
    !(VALID_CATEGORIES as readonly string[]).includes(obj.category)
  ) {
    return null;
  }
  if (
    typeof obj.status !== 'string' ||
    !(VALID_STATUSES as readonly string[]).includes(obj.status)
  ) {
    return null;
  }
  if (
    typeof obj.severity !== 'string' ||
    !(VALID_SEVERITIES as readonly string[]).includes(obj.severity)
  ) {
    return null;
  }

  const safeImageUrl =
    typeof obj.imageUrl === 'string' ? sanitizeImageUrl(obj.imageUrl) ?? undefined : undefined;

  return {
    id: obj.id.trim(),
    title: obj.title.trim().slice(0, 300),
    description: obj.description.slice(0, 2000),
    category: obj.category as IssueCategory,
    status: obj.status as IssueStatus,
    ward: obj.ward.trim(),
    landmark: obj.landmark.slice(0, 300),
    lat: obj.lat,
    lng: obj.lng,
    upvotes: Math.floor(obj.upvotes),
    createdAt: obj.createdAt,
    reporter: obj.reporter.slice(0, 120),
    severity: obj.severity as CivicIssue['severity'],
    ...(safeImageUrl ? { imageUrl: safeImageUrl } : {}),
    ...(typeof obj.assignedContributor === 'string'
      ? { assignedContributor: obj.assignedContributor.slice(0, 120) }
      : {}),
  };
}

/** Returns user-created/custom issues (excluding default seed IDs), stripped of large data URIs. */
export function extractCustomIssues(
  issues: readonly CivicIssue[],
  seedIds: ReadonlySet<string> = SEED_IDS
): CivicIssue[] {
  return issues
    .filter((issue) => !seedIds.has(issue.id))
    .slice(0, MAX_SNAPSHOT_ISSUES)
    .map((issue) => {
      if (issue.imageUrl && issue.imageUrl.toLowerCase().startsWith('data:')) {
        const { imageUrl: _omitted, ...rest } = issue;
        return rest;
      }
      return issue;
    });
}

export function hasSnapshotHash(hash: string): boolean {
  return typeof hash === 'string' && hash.startsWith(SNAPSHOT_HASH_PREFIX) && hash.length > SNAPSHOT_HASH_PREFIX.length;
}

export function buildSnapshotUrl(
  location: Pick<Location, 'origin' | 'pathname' | 'search'>,
  hash: string
): string {
  return `${location.origin}${location.pathname}${location.search}${hash}`;
}

/** Encodes custom issues and active filters into a URL-safe `#snapshot=...` hash. */
export async function encodeSnapshot(input: {
  issues: readonly CivicIssue[];
  filters?: Partial<SnapshotFilterState>;
  forceRaw?: boolean;
}): Promise<SnapshotEncodeResult> {
  if (input.issues.length > MAX_SNAPSHOT_ISSUES) {
    return {
      ok: false,
      error: `Snapshot supports at most ${MAX_SNAPSHOT_ISSUES} custom incidents.`,
    };
  }

  const sanitizedIssues: CivicIssue[] = [];
  for (const issue of input.issues) {
    const clean = sanitizeIssue(issue);
    if (clean) sanitizedIssues.push(clean);
  }

  const payload: SnapshotPayload = {
    v: SNAPSHOT_VERSION,
    issues: sanitizedIssues,
    filters: normalizeFilters(input.filters),
  };

  const json = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(json);
  if (rawBytes.byteLength > MAX_SNAPSHOT_JSON_BYTES) {
    return {
      ok: false,
      error: 'Snapshot data is too large to encode into a shareable link.',
    };
  }

  const compressed = input.forceRaw ? null : await compressBytes(rawBytes);
  const useCompressed = compressed !== null && compressed.byteLength < rawBytes.byteLength;
  const encoded = useCompressed
    ? `z.${toBase64Url(compressed)}`
    : `r.${toBase64Url(rawBytes)}`;
  const hash = `${SNAPSHOT_HASH_PREFIX}${encoded}`;

  if (hash.length > MAX_SNAPSHOT_HASH_LENGTH) {
    return {
      ok: false,
      error: 'Snapshot link exceeds the maximum safe URL length. Try sharing fewer custom incidents.',
    };
  }

  return {
    ok: true,
    hash,
    bytes: useCompressed ? compressed.byteLength : rawBytes.byteLength,
    issueCount: sanitizedIssues.length,
  };
}

/** Decodes and validates a `#snapshot=...` hash with size guards and graceful error handling. */
export async function decodeSnapshot(hash: string): Promise<SnapshotDecodeResult> {
  if (!hasSnapshotHash(hash)) {
    return { ok: false, error: 'No snapshot payload found in URL hash.' };
  }
  if (hash.length > MAX_SNAPSHOT_HASH_LENGTH) {
    return { ok: false, error: 'Shared snapshot link is too large and was rejected.' };
  }

  const token = hash.slice(SNAPSHOT_HASH_PREFIX.length);
  const dot = token.indexOf('.');
  if (dot !== 1) {
    return { ok: false, error: 'Shared snapshot link is malformed.' };
  }
  const mode = token[0];
  const encoded = token.slice(2);
  if (!encoded) {
    return { ok: false, error: 'Shared snapshot link is empty.' };
  }

  const bytes = fromBase64Url(encoded);
  if (!bytes) {
    return { ok: false, error: 'Shared snapshot link contains invalid encoding.' };
  }

  let jsonBytes: Uint8Array | null;
  if (mode === 'z') {
    jsonBytes = await decompressBytes(bytes, MAX_SNAPSHOT_JSON_BYTES);
    if (!jsonBytes) {
      return { ok: false, error: 'Shared snapshot link could not be decompressed or exceeds size limit.' };
    }
  } else if (mode === 'r') {
    if (bytes.byteLength > MAX_SNAPSHOT_JSON_BYTES) {
      return { ok: false, error: 'Shared snapshot payload exceeds size limit.' };
    }
    jsonBytes = bytes;
  } else {
    return { ok: false, error: 'Unsupported snapshot encoding format.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(new TextDecoder().decode(jsonBytes));
  } catch {
    return { ok: false, error: 'Shared snapshot link contains corrupted JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Shared snapshot payload is invalid.' };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.v !== SNAPSHOT_VERSION || !Array.isArray(obj.issues)) {
    return { ok: false, error: 'Unsupported or invalid snapshot schema version.' };
  }
  if (obj.issues.length > MAX_SNAPSHOT_ISSUES) {
    return { ok: false, error: `Shared snapshot exceeds the ${MAX_SNAPSHOT_ISSUES}-incident limit.` };
  }

  const validIssues: CivicIssue[] = [];
  for (const item of obj.issues) {
    const clean = sanitizeIssue(item);
    if (!clean) {
      return { ok: false, error: 'Shared snapshot contains an invalid incident record.' };
    }
    validIssues.push(clean);
  }

  return {
    ok: true,
    snapshot: {
      v: SNAPSHOT_VERSION,
      issues: validIssues,
      filters: normalizeFilters(obj.filters),
    },
  };
}

/** Merges imported snapshot issues into existing issues without duplicating existing IDs. */
export function mergeSnapshotIssues(
  existing: readonly CivicIssue[],
  incoming: readonly CivicIssue[]
): CivicIssue[] {
  const existingIds = new Set(existing.map((issue) => issue.id));
  const added = incoming.filter((issue) => !existingIds.has(issue.id));
  return [...added, ...existing];
}
