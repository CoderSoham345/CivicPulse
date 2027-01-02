import { useCallback, useEffect, useState } from 'react';
import type { CivicIssue } from '../types/issue';
import {
  buildSnapshotUrl,
  decodeSnapshot,
  encodeSnapshot,
  extractCustomIssues,
  hasSnapshotHash,
  type SnapshotFilterState,
  type SnapshotPayload,
} from '../utils/snapshot';

export function useSnapshotLink() {
  const [incomingSnapshot, setIncomingSnapshot] = useState<SnapshotPayload | null>(null);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);
  const [isPreviewing, setIsPreviewing] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    if (!hasSnapshotHash(hash)) return;

    let cancelled = false;
    void decodeSnapshot(hash).then((result) => {
      if (cancelled) return;
      if (result.ok) {
        setIncomingSnapshot(result.snapshot);
        setSnapshotError(null);
      } else {
        setIncomingSnapshot(null);
        setSnapshotError(result.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const clearHash = useCallback(() => {
    if (window.location.hash) {
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}`
      );
    }
  }, []);

  const dismissSnapshot = useCallback(() => {
    setIncomingSnapshot(null);
    setSnapshotError(null);
    setIsPreviewing(false);
    clearHash();
  }, [clearHash]);

  const togglePreview = useCallback(() => {
    setIsPreviewing((prev) => !prev);
  }, []);

  const copyShareUrl = useCallback(
    async (issues: readonly CivicIssue[], filters: Partial<SnapshotFilterState>) => {
      const customIssues = extractCustomIssues(issues);
      const encoded = await encodeSnapshot({ issues: customIssues, filters });
      if (!encoded.ok) return encoded;

      const url = buildSnapshotUrl(window.location, encoded.hash);
      try {
        await navigator.clipboard.writeText(url);
        return { ok: true as const, url, issueCount: encoded.issueCount };
      } catch {
        return {
          ok: false as const,
          error: 'Could not copy snapshot link to clipboard.',
        };
      }
    },
    []
  );

  return {
    incomingSnapshot,
    snapshotError,
    isPreviewing,
    togglePreview,
    dismissSnapshot,
    copyShareUrl,
  };
}
