import React from 'react';
import { BackToTop } from './BackToTop';
 feat/5-export-incidents
import { CivicIssue, IssueCategory } from '../types/issue';
import { ClipboardList, MapPin, ThumbsUp, ShieldCheck, Download } from 'lucide-react';
import { downloadIssues } from '../utils/export';

import { CivicIssue } from '../types/issue';
import { ClipboardList, MapPin, ThumbsUp, ShieldCheck } from 'lucide-react';
import { EmptyState } from './EmptyState';
 main

interface IncidentFeedViewProps {
  issues: CivicIssue[];
  categoryFilter: IssueCategory | 'all';
  onClearCategory: () => void;
  onSelectIssue: (issue: CivicIssue) => void;
  onJumpToMap: () => void;
  onResetFilters: () => void;
}

export const IncidentFeedView: React.FC<IncidentFeedViewProps> = ({
  issues,
  categoryFilter,
  onClearCategory,
  onSelectIssue,
  onJumpToMap,
  onResetFilters
}) => {
  return (
    <div className="space-y-4 animate-fadeIn select-none">
      <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-6 shadow-2xl">
        <h2 className="text-lg font-black text-slate-100 mb-1 flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-cyan-400" /> Live Incident Feed & Contributor Logs
        </h2>
        <p className="text-xs text-slate-400 mb-6">Complete chronological list of all hyperlocal Mumbai civic incidents.</p>

        {categoryFilter !== 'all' && (
          <button type="button" onClick={onClearCategory} className="mb-3 text-xs font-bold text-cyan-400 hover:underline">
            Category: {categoryFilter} (clear)
          </button>
        )}

        <div className="flex gap-2 mb-4">
          {(['csv', 'json'] as const).map((format) => (
            <button
              key={format}
              type="button"
              disabled={issues.length === 0}
              onClick={() => downloadIssues(issues, format)}
              className="px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-bold text-slate-200 hover:border-cyan-500/50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition"
            >
              <Download className="w-3.5 h-3.5" /> Export {format.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          <EmptyState show={issues.length === 0} onReset={onResetFilters} />
          {issues.map((i) => (
            <div
              key={i.id}
              className="p-4 bg-slate-950 border border-slate-800/90 rounded-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4 hover:border-cyan-500/50 transition group"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400">
                    {i.category}
                  </span>
                  <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                    i.severity === 'critical' ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                  }`}>
                    {i.severity}
                  </span>
                  <span className="text-[10px] text-slate-400 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-cyan-400" /> {i.ward} • {i.landmark}
                  </span>
                </div>
                <h3 className="text-sm font-bold text-slate-200 group-hover:text-cyan-300 transition">
                  {i.title}
                </h3>
                <p className="text-xs text-slate-400 line-clamp-1">{i.description}</p>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="text-right text-xs">
                  <span className="text-cyan-400 font-bold block">▲ {i.upvotes} Upvotes</span>
                  <span className="text-slate-500 text-[10px] capitalize">{i.status.replace('_', ' ')}</span>
                </div>
                <button
                  onClick={() => {
                    onSelectIssue(i);
                    onJumpToMap();
                  }}
                  className="px-4 py-2 bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-cyan-500/25 transition"
                >
                  Inspect on Map
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
       <BackToTop /> 
    </div>
  );
};
