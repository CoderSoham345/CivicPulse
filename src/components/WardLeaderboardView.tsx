import React from 'react';
import { Building2 } from 'lucide-react';
import { CivicIssue } from '../types/issue';
import { computeWardMetrics } from '../utils/wardMetrics';

interface WardLeaderboardViewProps {
  issues: CivicIssue[];
}

export const WardLeaderboardView: React.FC<WardLeaderboardViewProps> = ({ issues }) => {
  const wards = computeWardMetrics(issues);

  return (
    <div className="space-y-4 animate-fadeIn select-none">
      <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-6 shadow-2xl">
        <h2 className="text-lg font-black text-slate-100 mb-1 flex items-center gap-2">
          <Building2 className="w-5 h-5 text-cyan-400" /> Ward Resolution Leaderboards & Municipal Health
        </h2>
        <p className="text-xs text-slate-400 mb-6">
          Live municipal ward rankings computed from resolution rates, unresolved severity, and citizen upvotes.
        </p>

        <div className="space-y-3">
          {wards.map((w) => (
            <div key={w.ward} className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center border shadow-md ${
                  w.rank === 1 ? 'bg-amber-500/20 text-amber-400 border-amber-500/40' :
                  w.rank === 2 ? 'bg-slate-300/20 text-slate-200 border-slate-400/40' :
                  w.rank === 3 ? 'bg-amber-700/20 text-amber-600 border-amber-700/40' :
                  'bg-slate-900 text-slate-400 border-slate-800'
                }`}>
                  #{w.rank}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-200">{w.ward}</h3>
                  <p className="text-xs text-slate-400">
                    Lead Contributor: <strong className="text-cyan-400">{w.leadContributor}</strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-6 text-right">
                <div>
                  <span className="text-xs text-emerald-400 font-bold block">{w.resolved} Resolved</span>
                  <span className="text-[10px] text-slate-500">{w.pending} Pending</span>
                </div>
                <div className="px-3 py-1.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 rounded-xl text-xs font-black">
                  {w.healthScore}% Health
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
