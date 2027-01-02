import React from 'react';
import { Eye, Download, X, Share2, AlertTriangle } from 'lucide-react';
import type { SnapshotPayload } from '../utils/snapshot';

interface SnapshotBannerProps {
  snapshot: SnapshotPayload | null;
  error: string | null;
  isPreviewing: boolean;
  onPreview: () => void;
  onImport: () => void;
  onDismiss: () => void;
}

export const SnapshotBanner: React.FC<SnapshotBannerProps> = ({
  snapshot,
  error,
  isPreviewing,
  onPreview,
  onImport,
  onDismiss,
}) => {
  if (!snapshot && !error) return null;

  if (error) {
    return (
      <div
        role="alert"
        className="mx-6 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-xs text-rose-200"
      >
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-900/60 px-2.5 py-1 font-semibold text-rose-100 hover:bg-rose-800/70 transition"
        >
          <X className="h-3.5 w-3.5" /> Dismiss
        </button>
      </div>
    );
  }

  if (!snapshot) return null;

  return (
    <div
      role="region"
      aria-label="Shared snapshot"
      className="mx-6 mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cyan-500/40 bg-cyan-950/40 px-4 py-3 text-xs text-cyan-100"
    >
      <div className="flex items-center gap-2.5">
        <Share2 className="h-4 w-4 shrink-0 text-cyan-400" />
        <span>
          <strong>Shared Snapshot Detected:</strong> {snapshot.issues.length} custom{' '}
          {snapshot.issues.length === 1 ? 'incident' : 'incidents'}
          {snapshot.filters.ward !== 'All Wards' ? ` • ${snapshot.filters.ward}` : ''}
          {isPreviewing ? ' (Previewing)' : ''}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-slate-900/80 px-3 py-1.5 font-semibold text-cyan-200 hover:bg-cyan-900/50 transition"
        >
          <Eye className="h-3.5 w-3.5" /> {isPreviewing ? 'Exit Preview' : 'Preview'}
        </button>
        <button
          type="button"
          onClick={onImport}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 font-bold text-white hover:bg-cyan-500 transition"
        >
          <Download className="h-3.5 w-3.5" /> Import
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss shared snapshot"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5 font-semibold text-slate-300 hover:text-white transition"
        >
          <X className="h-3.5 w-3.5" /> Dismiss
        </button>
      </div>
    </div>
  );
};
