import React, { useEffect, useMemo, useState } from 'react';
import { CivicIssue, IssueStatus } from '../types/issue';
import { Kanban, ShieldCheck, Clock, CheckCircle2, X, CheckSquare } from 'lucide-react';
import {
  pruneSelection,
  toggleSelectAllVisible,
  toggleSelection,
} from '../utils/dispatchBatch';

interface DispatchKanbanViewProps {
  issues: CivicIssue[];
  onStatusChange: (id: string, newStatus: IssueStatus) => void;
  onBatchStatusChange?: (ids: string[], newStatus: IssueStatus) => void;
  onSelectIssue: (issue: CivicIssue) => void;
  onJumpToMap: () => void;
}

export const DispatchKanbanView: React.FC<DispatchKanbanViewProps> = ({
  issues,
  onStatusChange,
  onBatchStatusChange,
  onSelectIssue,
  onJumpToMap
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [announcement, setAnnouncement] = useState('');

  const visibleIds = useMemo(() => issues.map((issue) => issue.id), [issues]);

  useEffect(() => {
    setSelectedIds((prev) => {
      const pruned = pruneSelection(prev, visibleIds);
      return pruned.size === prev.size ? prev : pruned;
    });
  }, [visibleIds]);

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));

  const handleToggleOne = (id: string) => {
    setSelectedIds((prev) => toggleSelection(prev, id));
  };

  const handleToggleAllVisible = () => {
    setSelectedIds((prev) => toggleSelectAllVisible(prev, visibleIds));
  };

  const handleBatchUpdate = (newStatus: IssueStatus, label: string) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    if (onBatchStatusChange) {
      onBatchStatusChange(ids, newStatus);
    } else {
      for (const id of ids) {
        onStatusChange(id, newStatus);
      }
    }

    setAnnouncement(
      `Updated ${ids.length} ${ids.length === 1 ? 'incident' : 'incidents'} to ${label}.`
    );
    setSelectedIds(new Set());
  };

  const columns: { status: IssueStatus; label: string; color: string }[] = [
    { status: 'reported', label: 'Reported', color: 'border-slate-700 text-slate-300' },
    { status: 'verified', label: 'Verified', color: 'border-cyan-500/40 text-cyan-400' },
    { status: 'dispatched', label: 'Dispatched', color: 'border-blue-500/40 text-blue-400' },
    { status: 'in_progress', label: 'In Progress', color: 'border-amber-500/40 text-amber-400' },
    { status: 'resolved', label: 'Resolved', color: 'border-emerald-500/40 text-emerald-400' },
  ];

  return (
    <div className="space-y-4 animate-fadeIn select-none pb-20">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>

      <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="text-lg font-black text-slate-100 mb-1 flex items-center gap-2">
              <Kanban className="w-5 h-5 text-cyan-400" /> Dispatch & Resolution Kanban Pipeline
            </h2>
            <p className="text-xs text-slate-400">
              Select incidents to batch-update dispatch stages or click a card to inspect on the map.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-200 cursor-pointer hover:border-cyan-500/40 transition">
              <input
                type="checkbox"
                checked={allVisibleSelected}
                onChange={handleToggleAllVisible}
                disabled={visibleIds.length === 0}
                aria-label="Select All Visible"
                className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-cyan-500 cursor-pointer"
              />
              <span>Select All Visible ({visibleIds.length})</span>
            </label>
            {selectedIds.size > 0 && (
              <span className="text-xs font-bold text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 px-2.5 py-1 rounded-full">
                {selectedIds.size} selected
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {columns.map((col) => {
            const colIssues = issues.filter(i => i.status === col.status);
            return (
              <div key={col.status} className="bg-slate-950 border border-slate-800 rounded-2xl p-3 flex flex-col min-h-[450px]">
                <div className={`pb-2.5 mb-3 border-b flex items-center justify-between text-xs font-bold uppercase tracking-wider ${col.color}`}>
                  <span>{col.label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 font-mono text-[10px]">
                    {colIssues.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto">
                  {colIssues.map((issue) => {
                    const isSelected = selectedIds.has(issue.id);
                    return (
                      <div
                        key={issue.id}
                        className={`p-3 bg-slate-900 border rounded-xl space-y-2 transition cursor-pointer ${
                          isSelected
                            ? 'border-cyan-400/80 ring-1 ring-cyan-500/40 bg-slate-900/95'
                            : 'border-slate-800 hover:border-cyan-500/40'
                        }`}
                        onClick={() => {
                          onSelectIssue(issue);
                          onJumpToMap();
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onClick={(e) => e.stopPropagation()}
                              onChange={() => handleToggleOne(issue.id)}
                              aria-label={`Select ${issue.title}`}
                              className="h-3.5 w-3.5 shrink-0 rounded border-slate-600 bg-slate-950 accent-cyan-500 cursor-pointer"
                            />
                            <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 truncate">
                              {issue.category}
                            </span>
                          </div>
                          <span className="text-[10px] text-cyan-400 font-bold shrink-0">▲ {issue.upvotes}</span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-200 line-clamp-2">{issue.title}</h4>
                        <p className="text-[10px] text-slate-400 truncate">📍 {issue.ward}</p>
                      </div>
                    );
                  })}
                  {colIssues.length === 0 && (
                    <div className="h-full flex items-center justify-center text-[11px] text-slate-600 py-12">
                      No incidents in this stage
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {selectedIds.size > 0 && (
        <div
          role="region"
          aria-label="Bulk dispatch actions"
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex flex-wrap items-center gap-2.5 rounded-2xl border border-cyan-500/40 bg-slate-900/95 backdrop-blur-xl px-4 py-3 shadow-2xl shadow-cyan-950/60"
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-100 pr-2 border-r border-slate-700">
            <CheckSquare className="w-4 h-4 text-cyan-400" />
            {selectedIds.size} selected
          </span>
          <button
            type="button"
            onClick={() => handleBatchUpdate('verified', 'Verified')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-600/20 border border-cyan-500/40 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-600/30 transition"
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Mark Verified
          </button>
          <button
            type="button"
            onClick={() => handleBatchUpdate('dispatched', 'Dispatched')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600/20 border border-blue-500/40 px-3 py-1.5 text-xs font-bold text-blue-300 hover:bg-blue-600/30 transition"
          >
            <Clock className="w-3.5 h-3.5" /> Mark Dispatched
          </button>
          <button
            type="button"
            onClick={() => handleBatchUpdate('resolved', 'Resolved')}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/20 border border-emerald-500/40 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-600/30 transition"
          >
            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
          </button>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white transition"
          >
            <X className="w-3.5 h-3.5" /> Clear Selection
          </button>
        </div>
      )}
    </div>
  );
};
