import React from 'react';
import { ShieldCheck, ThumbsUp, MapPin, Calendar, User, ArrowRight, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import { CivicIssue, IssueStatus } from '../types/issue';
import { RelativeTimestamp } from './RelativeTimestamp';

interface AnalyticsInspectorProps {
  selectedIssue: CivicIssue | null;
  onUpvote: (id: string) => void;
  onStatusChange: (id: string, newStatus: IssueStatus) => void;
}

export const AnalyticsInspector: React.FC<AnalyticsInspectorProps> = ({
  selectedIssue,
  onUpvote,
  onStatusChange
}) => {
  // Fallback to a default issue if none selected
  const issue = selectedIssue || {
    id: 'default-featured',
    title: 'Deep Crater-Sized Potholes near Bhandup Station Road',
    description: 'Critical road damage spanning both lanes causing severe traffic gridlock and two-wheeler accidents during peak morning rush.',
    category: 'pothole',
    status: 'in_progress',
    ward: 'S Ward (Bhandup)',
    lat: 19.1417,
    lng: 72.9348,
    upvotes: 142,
    createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    imageUrl: 'https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=800&q=80',
    reporter: '@samir_k',
    assignedContributor: 'Rohan Mehta (SWoC Lead)',
    severity: 'critical'
  };

  const stages = [
    { label: 'Reported', time: '10:30 AM', completed: true },
    { label: 'Verified', time: '11:15 AM', completed: true },
    { label: 'Dispatched', time: '1:45 PM', completed: true },
    { label: 'In Progress', time: 'Active', completed: issue.status === 'in_progress' || issue.status === 'resolved' }
  ];

  return (
    <div className="flex flex-col gap-5 select-none">
      {/* Upper Card: Ward-Wise Issue Distribution & Health Score */}
      <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">
            Ward-Wise Issue Distribution & Health Score
          </h3>
          <span className="text-[10px] text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded border border-cyan-500/20 font-semibold">
            Live Telemetry
          </span>
        </div>

        <div className="space-y-3">
          {/* S Ward */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">S Ward (Powai / Bhandup)</span>
              <span className="text-cyan-400 font-bold">80% resolved</span>
            </div>
            <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
              <div className="bg-gradient-to-r from-cyan-500 to-blue-500 h-full w-[80%] rounded-full"></div>
            </div>
          </div>

          {/* L Ward */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">L Ward (Kurla)</span>
              <span className="text-emerald-400 font-bold">88% resolved</span>
            </div>
            <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
              <div className="bg-gradient-to-r from-emerald-500 to-teal-500 h-full w-[88%] rounded-full"></div>
            </div>
          </div>

          {/* N Ward */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">N Ward (Ghatkopar)</span>
              <span className="text-amber-400 font-bold">40% resolved</span>
            </div>
            <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
              <div className="bg-gradient-to-r from-amber-500 to-orange-500 h-full w-[40%] rounded-full"></div>
            </div>
          </div>

          {/* K East Ward */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">K East Ward (Andheri)</span>
              <span className="text-rose-400 font-bold">28% resolved</span>
            </div>
            <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
              <div className="bg-gradient-to-r from-rose-500 to-purple-500 h-full w-[28%] rounded-full"></div>
            </div>
          </div>
        </div>
      </div>

      {/* Lower Card: Featured High-Severity Issue (Selected Pin) */}
      <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
              🕳️ {issue.category}
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30">
              CRITICAL
            </span>
            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
              IN PROGRESS
            </span>
          </div>
          <span className="text-[10px] text-slate-500 font-mono">ID: #{issue.id}</span>
        </div>

        <div>
          <h3 className="text-sm font-black text-slate-100 mb-1 leading-snug">
            {issue.title}
          </h3>
          <p className="text-[11px] text-slate-400 flex items-center gap-2">
            <span className="text-cyan-400 font-medium">📍 {issue.ward}</span>
            <span>•</span>
            <span>Reported by <strong className="text-slate-300">{issue.reporter}</strong></span>
            <span>•</span>
            <RelativeTimestamp value={issue.createdAt} />
          </p>
        </div>

        {/* Photo Evidence Thumbnail */}
        {issue.imageUrl && (
          <div className="rounded-xl overflow-hidden border border-slate-800 aspect-video relative shadow-inner">
            <img
              src={issue.imageUrl}
              alt={issue.title}
              className="w-full h-full object-cover hover:scale-105 transition duration-500"
            />
            <div className="absolute top-2 right-2 px-2.5 py-1 bg-slate-950/80 backdrop-blur-md rounded-lg text-[10px] text-emerald-400 border border-emerald-500/30 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" /> Verified by SWoC Lead
            </div>
          </div>
        )}

        <p className="text-xs text-slate-300 leading-relaxed bg-slate-950/60 p-3 rounded-xl border border-slate-800/80">
          {issue.description}
        </p>

        {/* Upvote Bar & Tactile Button */}
        <div className="flex items-center justify-between p-3 bg-slate-950/80 rounded-xl border border-slate-800">
          <div>
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block font-semibold">Priority Rating</span>
            <span className="text-sm font-black text-cyan-400">▲ {issue.upvotes} Upvotes (Top 1% Priority)</span>
          </div>
          <button
            onClick={() => onUpvote(issue.id)}
            className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition flex items-center gap-1.5 active:scale-95"
          >
            <ThumbsUp className="w-3.5 h-3.5" /> Upvote Severity (+1)
          </button>
        </div>

        {/* Stage Progress Tracker */}
        <div className="pt-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-2.5">
            Incident Dispatch Timeline
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {stages.map((stage, idx) => (
              <div
                key={idx}
                className={`p-2 rounded-xl border text-center flex flex-col justify-between ${
                  stage.completed
                    ? 'bg-cyan-950/30 border-cyan-500/40 text-cyan-300'
                    : 'bg-slate-950/40 border-slate-800 text-slate-500'
                }`}
              >
                <span className="text-[10px] font-bold block truncate">{stage.label}</span>
                <span className="text-[9px] text-slate-400 font-mono mt-1">{stage.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
