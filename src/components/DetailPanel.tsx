 feat/48-copy-ward-coordinates
import React, { useState, useEffect } from 'react';
import { X, ThumbsUp, MapPin, Calendar, User, ShieldCheck, CheckCircle2, Clock, MessageSquare, Plus, Send, AlertTriangle, Link2, Check, Copy, ExternalLink } from 'lucide-react';

import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { X, ThumbsUp, MapPin, Calendar, User, ShieldCheck, CheckCircle2, Clock, MessageSquare, Plus, Send, AlertTriangle, Link2, Check } from 'lucide-react';
 main
import { CivicIssue, IssueStatus } from '../types/issue';
import { InspectorSkeleton } from './Skeleton';
import { computeWardMetrics } from '../utils/wardMetrics';

import { Construction, Waves, Lightbulb, Droplets, Trash2 } from 'lucide-react';
import { nearbyIssues } from '../utils/proximity';
import { formatIssueSummary } from '../utils/issueSummary';

const categoryIcons = {
  pothole: Construction,
  waterlogging: Waves,
  streetlight: Lightbulb,
  drainage: Droplets,
  garbage: Trash2,
};

interface DetailPanelProps {
  visibleIssues: CivicIssue[];
  onSelectNearby: (issue: CivicIssue) => void;
  selectedIssue: CivicIssue | null;
  issues?: CivicIssue[];
  isLoading?: boolean;
  onClose: () => void;
  onUpvote: (id: string) => void;
  onStatusChange: (id: string, newStatus: IssueStatus) => void;
  onAddComment: (issueId: string, text: string) => Promise<boolean>;
  onAddEvidenceUrl: (issueId: string, url: string) => Promise<boolean>;
}

const STATUS_ICONS: Record<IssueStatus, React.ReactNode> = {
  reported: <AlertTriangle className="w-3.5 h-3.5 text-slate-400" />,
  verified: <ShieldCheck className="w-3.5 h-3.5 text-cyan-400" />,
  dispatched: <Clock className="w-3.5 h-3.5 text-blue-400" />,
  in_progress: <Clock className="w-3.5 h-3.5 text-amber-400" />,
  resolved: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
};

function formatReportedDate(createdAt: string): string {
  const parsed = new Date(createdAt);
  if (Number.isNaN(parsed.getTime())) {
    return createdAt || 'Unknown';
  }
  return parsed.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const DetailPanel: React.FC<DetailPanelProps> = ({
  selectedIssue,
  visibleIssues,
  onSelectNearby,
  issues = [],
  isLoading = false,
  onClose,
  onUpvote,
  onStatusChange,
  onAddComment,
  onAddEvidenceUrl
}) => {
  const nearby = React.useMemo(
    () => selectedIssue ? nearbyIssues(selectedIssue, visibleIssues) : [],
    [selectedIssue, visibleIssues]
  );
  const [newComment, setNewComment] = useState('');
  const commentRevision = useRef(0);
  const savingComment = useRef(false);
  const [isSavingComment, setIsSavingComment] = useState(false);
  const [showEvidenceInput, setShowEvidenceInput] = useState(false);
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const evidenceRevision = useRef(0);
  const savingEvidence = useRef(false);
  const [isSavingEvidence, setIsSavingEvidence] = useState(false);
  const [showDiscussion, setShowDiscussion] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [copyResult, setCopyResult] = useState<{ issueId: string; target: 'link' | 'coordinates' | 'summary'; copied: boolean } | null>(null);

  // Reset image error state when selected issue changes
  useEffect(() => {
    setImageError(false);
  }, [selectedIssue?.id, selectedIssue?.imageUrl]);

 fix/navigation-a11y-14

 feat/48-copy-ward-coordinates
  // Clear the copy message after a short time

 fix/52-error-boundary

 fix/main-merge-leftovers

 feat/pwa-offline-support

 fix/38-accessible-incident-feed
  

 feat/15-photo-upload-preview

  // Invalidate pending draft cleanup before the next incident can be edited.
  useLayoutEffect(() => {
    commentRevision.current += 1;
    evidenceRevision.current += 1;
    setEvidenceUrl('');
    setShowEvidenceInput(false);
  }, [selectedIssue?.id]);
 main

 main
 main
 main
 main
 main
  // Clear the share message after a short time
 main
  useEffect(() => {
    if (!copyResult) return;
    const timer = setTimeout(() => setCopyResult(null), 2000);
    return () => clearTimeout(timer);
  }, [copyResult]);

 feat/15-photo-upload-preview
  // Escape is handled centrally by App so dialogs take precedence.

 fix/navigation-a11y-14
  // Escape key clears selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);
 fix/main-merge-leftovers

 fix/52-error-boundary

 feat/48-copy-ward-coordinates

 fix/38-accessible-incident-feed

 feat/pwa-offline-support


  // Escape is handled centrally by App so dialogs take precedence.
 main
 main
 main
 main
 main
 main
 main

  if (isLoading) {
    return <InspectorSkeleton />;
  }

  if (!selectedIssue) {
    return (
      <div className="space-y-5 select-none">
        {/* Ward Health Leaderboard Card when no issue is selected */}
        <div className="print:hidden bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-5 shadow-2xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
              Ward Health & Resolution Leaderboard
            </h3>
            <span className="text-[10px] text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-500/20 font-semibold">
              SWoC Metrics
            </span>
          </div>

          <div className="space-y-3">
            {computeWardMetrics(issues).slice(0, 4).map((w) => {
              const barColor =
                w.healthScore >= 75
                  ? 'from-emerald-500 to-teal-500'
                  : w.healthScore >= 55
                    ? 'from-cyan-500 to-blue-500'
                    : w.healthScore >= 35
                      ? 'from-amber-500 to-orange-500'
                      : 'from-rose-500 to-purple-500';
              const textColor =
                w.healthScore >= 75
                  ? 'text-emerald-400'
                  : w.healthScore >= 55
                    ? 'text-cyan-400'
                    : w.healthScore >= 35
                      ? 'text-amber-400'
                      : 'text-rose-400';
              return (
                <div key={w.ward}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-semibold">{w.ward}</span>
                    <span className={`${textColor} font-bold`}>{w.healthScore}% health</span>
                  </div>
                  <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className={`bg-gradient-to-r ${barColor} h-full rounded-full transition-all`}
                      style={{ width: `${w.healthScore}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Empty State Inspector Card */}
        <div className="bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 rounded-2xl p-6 text-center text-slate-400 shadow-xl flex flex-col items-center justify-center min-h-[300px]">
          <div className="w-12 h-12 rounded-2xl bg-slate-800 flex items-center justify-center mb-3 text-cyan-400 border border-slate-700 shadow-inner">
            <MapPin className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-slate-200 mb-1">No Incident Selected</h4>
          <p className="text-xs text-slate-500 max-w-xs">
            Click any pin on the Mumbai spatial map or choose an incident from the feed to inspect telemetry, timeline status, and contributor dispatches.
          </p>
        </div>
      </div>
    );
  }

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || savingComment.current) return;
    const submittedRevision = commentRevision.current;
    savingComment.current = true;
    setIsSavingComment(true);
    try {
      if (await onAddComment(selectedIssue.id, newComment.trim())
          && commentRevision.current === submittedRevision) {
        setNewComment('');
      }
    } finally {
      savingComment.current = false;
      setIsSavingComment(false);
    }
  };

  const handleEvidenceSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evidenceUrl.trim() || savingEvidence.current) return;
    const submittedRevision = evidenceRevision.current;
    savingEvidence.current = true;
    setIsSavingEvidence(true);
    try {
      if (await onAddEvidenceUrl(selectedIssue.id, evidenceUrl.trim())
          && evidenceRevision.current === submittedRevision) {
        setEvidenceUrl('');
        setShowEvidenceInput(false);
      }
    } finally {
      savingEvidence.current = false;
      setIsSavingEvidence(false);
    }
  };

  const latitude = selectedIssue.lat.toFixed(5);
  const longitude = selectedIssue.lng.toFixed(5);
  const coordinates = `${latitude}, ${longitude}`;

  const handleCopy = async (target: 'link' | 'coordinates' | 'summary') => {
    const issueId = selectedIssue.id;
    const text = target === 'coordinates'
      ? coordinates
      : target === 'summary'
        ? formatIssueSummary(selectedIssue)
        : window.location.origin + window.location.pathname + '?issue=' + issueId;
    try {
      await navigator.clipboard.writeText(text);
      setCopyResult({ issueId, target, copied: true });
    } catch {
      setCopyResult({ issueId, target, copied: false });
    }
  };

  const feedback = copyResult?.issueId === selectedIssue.id ? copyResult : null;
  const shareMessage = feedback?.target === 'link' ? feedback : null;
  const summaryMessage = feedback?.target === 'summary' ? feedback : null;
  const coordinateMessage = feedback?.target === 'coordinates' ? feedback : null;

  const stages: { status: IssueStatus; label: string }[] = [
    { status: 'reported', label: 'Reported' },
    { status: 'verified', label: 'Verified' },
    { status: 'dispatched', label: 'Dispatched' },
    { status: 'in_progress', label: 'In Progress' },
    { status: 'resolved', label: 'Resolved' }
  ];

  const currentStageIndex = stages.findIndex(s => s.status === selectedIssue.status);
  const hasUploadedImage = Boolean(selectedIssue.imageUrl?.trim() && !imageError);

  return (
    <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-5 shadow-2xl space-y-4 select-none">
      {/* Header */}
      <div className="flex items-start justify-between pb-3 border-b border-slate-800">
        <div className="min-w-0 space-y-1.5 pr-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-400 border border-cyan-500/30">
              {selectedIssue.category}
            </span>
            <span className={`text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${
              selectedIssue.severity === 'critical' ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' :
              selectedIssue.severity === 'high' ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' :
              'bg-blue-500/20 text-blue-400 border-blue-500/30'
            }`}>
              {selectedIssue.severity}
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700 flex items-center gap-1">
              {STATUS_ICONS[selectedIssue.status]} {selectedIssue.status.replace('_', ' ')}
            </span>
          </div>
          <h3 aria-live="polite" className="text-sm font-black text-slate-100 leading-snug">
            {selectedIssue.title}
          </h3>
          <div className="hidden print:flex flex-wrap gap-x-6 gap-y-1 text-xs pt-1">
            <span>
              <strong className="font-semibold">Incident ID:</strong> {selectedIssue.id}
            </span>
            <span>
              <strong className="font-semibold">Reported:</strong> {formatReportedDate(selectedIssue.createdAt)}
            </span>
          </div>
        </div>
        <div className="print:hidden flex items-center gap-1 shrink-0">
          <span
            role="status"
            className={`text-[10px] font-semibold ${(summaryMessage ?? shareMessage)?.copied ? 'text-emerald-400' : 'text-rose-400'}`}
          >
            {shareMessage && (shareMessage.copied ? 'Link copied!' : 'Could not copy link')}
            {summaryMessage && (summaryMessage.copied ? 'Copied!' : 'Could not copy summary')}
          </span>
          <button
            type="button"
            onClick={() => handleCopy('summary')}
            title="Copy issue summary"
            className="px-2 py-1.5 text-[10px] font-semibold text-slate-300 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            Copy Summary
          </button>
          <button
            type="button"
            onClick={() => handleCopy('link')}
            aria-label="Copy link to this incident"
            title="Copy link"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            {shareMessage?.copied ? <Check className="w-5 h-5 text-emerald-400" /> : <Link2 className="w-5 h-5" />}
          </button>
 feat/48-copy-ward-coordinates
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
 fix/main-merge-leftovers


 fix/38-accessible-incident-feed
        </div>
        <button
          onClick={onClose}
          aria-label="Close inspector"
          className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition shrink-0"
        >
          <X className="w-5 h-5" />
        </button>

          <button
            onClick={onClose}
            aria-label="Close inspector"
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
 feat/pwa-offline-support

 feat/15-photo-upload-preview

 fix/navigation-a11y-14

 main
 main

 main
 main
      </div>

      <p className="text-xs text-slate-400 flex items-center gap-2">
        <span className="text-cyan-400 font-medium">📍 {selectedIssue.ward} • {selectedIssue.landmark}</span>
      </p>

      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-300">
        <span className="select-text font-mono">{coordinates}</span>
        <button
          type="button"
          aria-label="Copy coordinates"
          title="Copy coordinates"
          onClick={() => handleCopy('coordinates')}
          className="print:hidden rounded-lg p-2 hover:bg-slate-800 hover:text-white"
        >
          {coordinateMessage?.copied
            ? <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
            : <Copy className="h-4 w-4" aria-hidden="true" />}
        </button>
        <a
          href={`https://www.google.com/maps?q=${latitude},${longitude}`}
          target="_blank"
          rel="noopener noreferrer"
          className="print:hidden inline-flex items-center gap-1 text-cyan-400 hover:underline"
        >
          Open in Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
        <span role="status" className={coordinateMessage?.copied ? 'text-emerald-400' : 'text-rose-400'}>
          {coordinateMessage && (coordinateMessage.copied ? 'Copied' : 'Could not copy coordinates')}
        </span>
      </div>

      {/* Photo Evidence Container with Rounded Corners, Hidden Overflow, Glass Border, and Fallback State */}
      <div
        className={`relative rounded-2xl overflow-hidden border border-white/10 aspect-video shadow-2xl bg-slate-950 flex flex-col items-center justify-center ${
          hasUploadedImage ? 'print-evidence-photo' : 'print:hidden'
        }`}
      >
        {hasUploadedImage ? (
          <img
            src={selectedIssue.imageUrl}
            alt={selectedIssue.title}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover hover:scale-105 transition duration-500"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-amber-950/70 via-slate-900 to-slate-950 flex flex-col items-center justify-center p-6 text-center">
            {/* Dark asphalt texture simulation pattern */}
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#f59e0b_1px,transparent_1px)] [background-size:16px_16px]"></div>
            <div className="relative z-10 p-3 bg-amber-500/20 border border-amber-500/40 rounded-2xl text-amber-400 mb-2 shadow-lg animate-pulse">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <span className="relative z-10 text-xs font-black text-amber-300 tracking-wider uppercase mb-1">
              ⚠️ SEVERE ROAD DAMAGE
            </span>
            <span className="relative z-10 text-[11px] text-slate-300 font-medium">
              Evidence Photo: {selectedIssue.landmark} ({selectedIssue.ward})
            </span>
          </div>
        )}

        {/* Persistent Translucent Top-Right Badge */}
        <div className="print:hidden absolute top-3 right-3 z-20 px-3 py-1 bg-slate-950/85 backdrop-blur-md rounded-xl text-[10px] text-emerald-400 border border-emerald-500/30 font-bold flex items-center gap-1.5 shadow-xl">
          <ShieldCheck className="w-3.5 h-3.5" /> ✓ SWoC Verified Evidence
        </div>
      </div>

      <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
        {selectedIssue.description}
      </p>

      {nearby.length > 0 && (
        <section aria-label="Nearby issues within 500m" className="space-y-1 print:hidden">
          <h4 className="text-xs font-bold text-slate-300">Nearby issues within 500m</h4>
          {nearby.map(({ issue, meters }) => {
            const Icon = categoryIcons[issue.category];
            return (
              <button
                key={issue.id}
                type="button"
                onClick={() => onSelectNearby(issue)}
                className="flex w-full items-center gap-2 rounded-lg bg-slate-900 px-2 py-2 text-left text-xs hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400"
              >
                <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-cyan-400" />
                <span className="sr-only">{issue.category}: </span>
                <span className="flex-1 truncate">{issue.title}</span>
                <span className="shrink-0 text-slate-300">{Math.round(meters)}m away</span>
              </button>
            );
          })}
        </section>
      )}

      {/* Upvote Severity Bar & Button */}
      <div className="flex items-center justify-between p-3.5 bg-slate-950/90 rounded-2xl border border-slate-800 shadow-lg">
        <div>
          <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">Priority Rating</span>
          <span className="text-sm font-black text-cyan-400">▲ {selectedIssue.upvotes} Citizens Upvoted</span>
        </div>
        <button
          onClick={() => onUpvote(selectedIssue.id)}
          className="print:hidden px-4.5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/30 transition flex items-center gap-1.5 active:scale-95"
        >
          <ThumbsUp className="w-4 h-4" /> Upvote Severity (+1)
        </button>
      </div>

      {/* Horizontal Resolution Pipeline (5-step tracker) */}
      <div className="print:hidden space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Resolution Progress Pipeline
          </span>
          <span className="text-[10px] text-cyan-400 font-mono">Stage {currentStageIndex + 1} of 5</span>
        </div>
        <div className="grid grid-cols-5 gap-1.5">
          {stages.map((stg, idx) => {
            const isCompleted = idx <= currentStageIndex;
            const isCurrent = idx === currentStageIndex;
            return (
              <button
                key={stg.status}
                onClick={() => onStatusChange(selectedIssue.id, stg.status)}
                title={`Advance to ${stg.label}`}
                className={`p-2 rounded-xl border text-center transition flex flex-col justify-between group ${
                  isCurrent
                    ? 'bg-cyan-600/30 border-cyan-400 text-cyan-300 shadow-md shadow-cyan-600/20'
                    : isCompleted
                    ? 'bg-slate-950 border-slate-700 text-slate-300 hover:bg-slate-800'
                    : 'bg-slate-950/40 border-slate-800/80 text-slate-600 hover:text-slate-400'
                }`}
              >
                <span className="text-[9px] font-bold block truncate">{stg.label}</span>
                <span className={`w-2 h-2 rounded-full mx-auto mt-1 ${isCompleted ? 'bg-cyan-400' : 'bg-slate-700'}`}></span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Footer: [+ Add Evidence Photo] and [Discuss (12)] */}
      <div className="print:hidden pt-3 border-t border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => { evidenceRevision.current += 1; setShowEvidenceInput(value => !value); }}
            className="flex-1 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-cyan-400" /> + Add Evidence Photo
          </button>
          <button
            onClick={() => setShowDiscussion(!showDiscussion)}
            className="flex-1 py-2.5 bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800 rounded-xl text-xs font-semibold transition flex items-center justify-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5 text-blue-400" /> Discuss ({selectedIssue.comments?.length || 12})
          </button>
        </div>

        {/* Evidence Input Expand */}
        {showEvidenceInput && (
          <form onSubmit={handleEvidenceSubmit} className="flex gap-2 animate-fadeIn">
            <input
              type="url"
              value={evidenceUrl}
              onChange={(e) => { evidenceRevision.current += 1; setEvidenceUrl(e.target.value); }}
              placeholder="Paste photo URL..."
              className="flex-1 px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-slate-200"
            />
            <button type="submit" disabled={isSavingEvidence} className="disabled:opacity-50 px-4 py-2 bg-cyan-600 text-white rounded-xl text-xs font-bold">
              {isSavingEvidence ? 'Saving…' : 'Save'}
            </button>
          </form>
        )}

        {/* Discussion Thread Expand */}
        {showDiscussion && (
          <div className="space-y-3 bg-slate-950/85 p-3.5 rounded-xl border border-slate-800 animate-fadeIn">
            <div className="max-h-40 overflow-y-auto space-y-2 pr-1">
              {(!selectedIssue.comments || selectedIssue.comments.length === 0) ? (
                <p className="text-[11px] text-slate-500 text-center py-2">No discussion comments yet. Start the conversation!</p>
              ) : (
                selectedIssue.comments.map(c => (
                  <div key={c.id} className="p-2.5 bg-slate-900 border border-slate-800/80 rounded-xl text-xs space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 font-semibold">
                      <span className="text-cyan-400">{c.author}</span>
                      <span>{c.timestamp}</span>
                    </div>
                    <p className="text-slate-300 text-[11px]">{c.text}</p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleCommentSubmit} className="flex gap-2">
              <input
                type="text"
                value={newComment}
                onChange={(e) => { commentRevision.current += 1; setNewComment(e.target.value); }}
                placeholder="Write SWoC contributor note..."
                className="flex-1 px-3.5 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-500"
              />
              <button type="submit" disabled={isSavingComment} aria-label="Send comment" className="disabled:opacity-50 px-3.5 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-bold flex items-center gap-1">
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
