import React, { useState } from 'react';
import { CivicIssue, IssueStatus } from '../types/issue';
import { Kanban, ArrowLeft, ArrowRight, GripVertical } from 'lucide-react';
import {
  DISPATCH_STAGE_LABELS,
  DISPATCH_STAGE_ORDER,
  getAdjacentStage,
  isValidIssueStatus,
} from '../utils/dispatchStages';

interface DispatchKanbanViewProps {
  issues: CivicIssue[];
  onStatusChange: (id: string, newStatus: IssueStatus) => void;
  onSelectIssue: (issue: CivicIssue) => void;
  onJumpToMap: () => void;
}

const COLUMN_STYLES: Record<IssueStatus, string> = {
  reported: 'border-slate-700 text-slate-300',
  verified: 'border-cyan-500/40 text-cyan-400',
  dispatched: 'border-blue-500/40 text-blue-400',
  in_progress: 'border-amber-500/40 text-amber-400',
  resolved: 'border-emerald-500/40 text-emerald-400',
};

export const DispatchKanbanView: React.FC<DispatchKanbanViewProps> = ({
  issues,
  onStatusChange,
  onSelectIssue,
  onJumpToMap,
}) => {
  const [draggedIssueId, setDraggedIssueId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<IssueStatus | null>(null);

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, issueId: string) => {
    setDraggedIssueId(issueId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', issueId);
  };

  const handleDragEnd = () => {
    setDraggedIssueId(null);
    setDragOverStatus(null);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>, status: IssueStatus) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverStatus !== status) {
      setDragOverStatus(status);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>, targetStatus: IssueStatus) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || draggedIssueId;
    setDraggedIssueId(null);
    setDragOverStatus(null);

    if (!droppedId) return;
    const issue = issues.find((i) => i.id === droppedId);
    if (!issue || issue.status === targetStatus) return;

    onStatusChange(droppedId, targetStatus);
  };

  return (
    <div className="space-y-4 animate-fadeIn select-none">
      <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-6 shadow-2xl">
        <h2 className="text-lg font-black text-slate-100 mb-1 flex items-center gap-2">
          <Kanban className="w-5 h-5 text-cyan-400" /> Dispatch &amp; Resolution Kanban Pipeline
        </h2>
        <p className="text-xs text-slate-400 mb-6">
          Drag cards across columns or use the stage controls to advance civic incidents.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {DISPATCH_STAGE_ORDER.map((status) => {
            const colIssues = issues.filter((i) => i.status === status);
            const isDropTarget = dragOverStatus === status;
            const label = DISPATCH_STAGE_LABELS[status];

            return (
              <div
                key={status}
                onDragOver={(e) => handleDragOver(e, status)}
                onDragLeave={() => setDragOverStatus((prev) => (prev === status ? null : prev))}
                onDrop={(e) => handleDrop(e, status)}
                aria-label={`${label} column`}
                className={`bg-slate-950 border rounded-2xl p-3 flex flex-col min-h-[450px] transition ${
                  isDropTarget
                    ? 'border-cyan-400 bg-cyan-950/20 shadow-lg shadow-cyan-500/10'
                    : 'border-slate-800'
                }`}
              >
                <div
                  className={`pb-2.5 mb-3 border-b flex items-center justify-between text-xs font-bold uppercase tracking-wider ${COLUMN_STYLES[status]}`}
                >
                  <span>{label}</span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-900 text-slate-300 font-mono text-[10px]">
                    {colIssues.length}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5 overflow-y-auto">
                  {colIssues.map((issue) => {
                    const prevStage = getAdjacentStage(issue.status, 'prev');
                    const nextStage = getAdjacentStage(issue.status, 'next');
                    const isDragging = draggedIssueId === issue.id;

                    return (
                      <div
                        key={issue.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, issue.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => {
                          onSelectIssue(issue);
                          onJumpToMap();
                        }}
                        className={`p-3 bg-slate-900 border rounded-xl space-y-2 hover:border-cyan-500/40 transition cursor-grab active:cursor-grabbing ${
                          isDragging
                            ? 'opacity-50 border-cyan-400'
                            : 'border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className="flex items-center gap-1.5">
                            <GripVertical aria-hidden="true" className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                            <span className="text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400">
                              {issue.category}
                            </span>
                          </div>
                          <span className="text-[10px] text-cyan-400 font-bold">▲ {issue.upvotes}</span>
                        </div>
                        <h4 className="text-xs font-bold text-slate-200 line-clamp-2">{issue.title}</h4>
                        <p className="text-[10px] text-slate-400 truncate">📍 {issue.ward}</p>

                        {/* Accessible per-card stage controls */}
                        <div
                          className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1.5"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            disabled={!prevStage}
                            aria-label={`Move ${issue.title} back to ${prevStage ? DISPATCH_STAGE_LABELS[prevStage] : 'previous stage'}`}
                            onClick={() => prevStage && onStatusChange(issue.id, prevStage)}
                            className="p-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-35 disabled:cursor-not-allowed transition"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>

                          <select
                            aria-label={`Stage for ${issue.title}`}
                            value={issue.status}
                            onChange={(e) => {
                              const next = e.target.value;
                              if (isValidIssueStatus(next) && next !== issue.status) {
                                onStatusChange(issue.id, next);
                              }
                            }}
                            className="flex-1 min-w-0 bg-slate-950 border border-slate-800 rounded-lg px-1.5 py-1 text-[10px] font-semibold text-slate-300 focus:outline-none focus:border-cyan-500"
                          >
                            {DISPATCH_STAGE_ORDER.map((stage) => (
                              <option key={stage} value={stage}>
                                {DISPATCH_STAGE_LABELS[stage]}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={!nextStage}
                            aria-label={`Advance ${issue.title} to ${nextStage ? DISPATCH_STAGE_LABELS[nextStage] : 'next stage'}`}
                            onClick={() => nextStage && onStatusChange(issue.id, nextStage)}
                            className="p-1 rounded-lg bg-slate-950 border border-slate-800 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-35 disabled:cursor-not-allowed transition"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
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
    </div>
  );
};
