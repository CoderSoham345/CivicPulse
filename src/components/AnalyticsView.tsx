import React from 'react';
import { IssueTrendChart } from './IssueTrendChart';
import { CivicIssue } from '../types/issue';
import { BarChart3 } from 'lucide-react';
import { computeWardMetrics } from '../utils/wardMetrics';

interface AnalyticsViewProps {
  issues: CivicIssue[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({ issues }) => {
  const total = issues.length;
  const resolved = issues.filter(i => i.status === 'resolved').length;
  const critical = issues.filter(i => i.severity === 'critical').length;
  const high = issues.filter(i => i.severity === 'high').length;

  const categoryBreakdown = {
    pothole: issues.filter(i => i.category === 'pothole').length,
    waterlogging: issues.filter(i => i.category === 'waterlogging').length,
    streetlight: issues.filter(i => i.category === 'streetlight').length,
    drainage: issues.filter(i => i.category === 'drainage').length,
    garbage: issues.filter(i => i.category === 'garbage').length,
  };

  const wardMetrics = computeWardMetrics(issues);

  const getHealthGradient = (score: number): string => {
    if (score >= 75) return 'from-emerald-500 to-teal-500';
    if (score >= 55) return 'from-cyan-500 to-blue-500';
    if (score >= 35) return 'from-amber-500 to-orange-500';
    return 'from-rose-500 to-purple-500';
  };

  return (
    <div className="space-y-6 animate-fadeIn select-none">
      <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-6 shadow-2xl">
        <h2 className="text-lg font-black text-slate-100 mb-1 flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-cyan-400" /> Mumbai Spatial Telemetry & Ward Analytics
        </h2>
        <p className="text-xs text-slate-400 mb-6">Detailed breakdown across all municipal wards for SWoC '27 open-source contributors.</p>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
            <span className="text-xs text-slate-400 block mb-1">Total Tracked Incidents</span>
            <span className="text-2xl font-black text-cyan-400">{total}</span>
          </div>
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
            <span className="text-xs text-slate-400 block mb-1">Resolved & Closed</span>
            <span className="text-2xl font-black text-emerald-400">{resolved}</span>
          </div>
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
            <span className="text-xs text-slate-400 block mb-1">Critical Hazards</span>
            <span className="text-2xl font-black text-rose-400">{critical}</span>
          </div>
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl">
            <span className="text-xs text-slate-400 block mb-1">High Severity</span>
            <span className="text-2xl font-black text-amber-400">{high}</span>
          </div>
        </div>

        <IssueTrendChart issues={issues} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category Breakdown Card */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">Category Distribution</h3>
            <div className="space-y-3">
              {Object.entries(categoryBreakdown).map(([cat, count]) => {
                const percentage = Math.round((count / (total || 1)) * 100);
                const wardMetrics = computeWardMetrics(issues);

  const getHealthGradient = (score: number): string => {
    if (score >= 75) return 'from-emerald-500 to-teal-500';
    if (score >= 55) return 'from-cyan-500 to-blue-500';
    if (score >= 35) return 'from-amber-500 to-orange-500';
    return 'from-rose-500 to-purple-500';
  };

  return (
                  <div key={cat}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-slate-300 capitalize font-medium">{cat}</span>
                      <span className="text-cyan-400 font-bold">{count} incidents ({percentage}%)</span>
                    </div>
                    <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                      <div className="bg-gradient-to-r from-cyan-500 to-blue-600 h-full rounded-full" style={{ width: `${percentage}%` }}></div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Ward Health Summary Card */}
          <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-200">Ward Health Index</h3>
            <div className="space-y-3">
              {wardMetrics.map((w) => (
                <div key={w.ward}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-medium">{w.ward}</span>
                    <span className="text-emerald-400 font-bold">{w.healthScore}% Health Score</span>
                  </div>
                  <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className={`bg-gradient-to-r ${getHealthGradient(w.healthScore)} h-full rounded-full transition-all`}
                      style={{ width: `${w.healthScore}%` }}
                    ></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
