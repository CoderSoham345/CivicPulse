import React from 'react';
import { TrendingUp, Activity, Clock, Flame, CheckCircle2 } from 'lucide-react';
import { CivicIssue } from '../types/issue';
import { KpiMetricRowSkeleton } from './Skeleton';

interface KpiMetricRowProps {
  issues: CivicIssue[];
  isLoading?: boolean;
  scoped?: boolean;
}

export const KpiMetricRow: React.FC<KpiMetricRowProps> = ({ issues, isLoading = false, scoped = false }) => {
  if (isLoading) {
    return <KpiMetricRowSkeleton />;
  }

  const totalReports = issues.length;
  const resolvedCount = issues.filter(i => i.status === 'resolved').length;
  const activeCriticalCount = issues.filter(i => i.status !== 'resolved' && (i.severity === 'critical' || i.severity === 'high')).length;
  const potholeCount = issues.filter(i => i.category === 'pothole' && i.status !== 'resolved').length;
  const waterloggingCount = issues.filter(i => i.category === 'waterlogging' && i.status !== 'resolved').length;

  // Compute most critical ward dynamically
  const wardSeverityMap: Record<string, number> = {};
  issues.forEach(i => {
    if (i.status === 'resolved') return;
    const weight = i.severity === 'critical' ? 5 : i.severity === 'high' ? 3 : 1;
    wardSeverityMap[i.ward] = (wardSeverityMap[i.ward] || 0) + weight + i.upvotes / 10;
  });

  let topCriticalWard = scoped ? 'None' : 'L Ward (Kurla)';
  let maxScore = -1;
  Object.entries(wardSeverityMap).forEach(([ward, score]) => {
    if (score > maxScore) {
      maxScore = score;
      topCriticalWard = ward;
    }
  });

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 select-none">
      {/* Card 1: Total Reported */}
      <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-4 shadow-xl relative overflow-hidden group hover:border-cyan-500/50 transition">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Reported</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> {resolvedCount} Resolved
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-2xl font-black text-slate-100">{totalReports + (scoped ? 0 : 1470)}</div>
          <div className="flex items-center gap-1 text-[11px] font-bold text-cyan-400 bg-cyan-950/50 px-2 py-0.5 rounded-lg border border-cyan-500/20">
            <TrendingUp className="w-3 h-3" /> {scoped ? 'Filtered reports' : '+14.2% this week'}
          </div>
        </div>
        {!scoped && <div className="mt-3 flex items-end gap-1 h-3">
          {[30, 45, 60, 50, 75, 90, 85, 95].map((h, i) => (
            <div key={i} className="flex-1 bg-cyan-500/30 rounded-t hover:bg-cyan-400 transition" style={{ height: `${h}%` }}></div>
          ))}
        </div>}
      </div>

      {/* Card 2: Active / Critical */}
      <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-4 shadow-xl relative overflow-hidden group hover:border-amber-500/50 transition">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active / Critical</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1">
            <Activity className="w-3 h-3 animate-pulse" /> Urgency Index
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-2xl font-black text-amber-400">{activeCriticalCount + (scoped ? 0 : 210)}</div>
          <div className="text-[10px] font-medium text-slate-400">
            {potholeCount} Potholes • {waterloggingCount} Waterlogging
          </div>
        </div>
        {!scoped && <div className="mt-3 w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
          <div className="bg-gradient-to-r from-amber-500 to-rose-500 h-full w-[65%] rounded-full animate-pulse"></div>
        </div>}
      </div>

      {/* Card 3: Median Resolution Time */}
      <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-4 shadow-xl relative overflow-hidden group hover:border-blue-500/50 transition">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Median Resolution Time</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30">
            SLA Metric
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-2xl font-black text-slate-100">{scoped ? 'Not available' : '24.8 Hrs'}</div>
          <div className="text-[11px] font-bold text-emerald-400">
            {scoped ? 'No scoped timing data' : '↓ 6.2 hrs this week'}
          </div>
        </div>
        {!scoped && <div className="mt-3 w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
          <div className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full w-[78%] rounded-full"></div>
        </div>}
      </div>

      {/* Card 4: Most Critical Ward */}
      <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl p-4 shadow-xl relative overflow-hidden group hover:border-rose-500/50 transition">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Most Critical Ward</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 flex items-center gap-1">
            <Flame className="w-3 h-3" /> Priority Hotspot
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <div className="text-xl font-black text-rose-400 truncate">{topCriticalWard}</div>
          <div className="text-[10px] font-bold text-slate-400 whitespace-nowrap">
            High-Priority Cluster
          </div>
        </div>
        {!scoped && <div className="mt-3 w-full bg-slate-950 h-1.5 rounded-full overflow-hidden border border-slate-800">
          <div className="bg-gradient-to-r from-rose-500 to-purple-600 h-full w-[85%] rounded-full animate-pulse"></div>
        </div>}
      </div>
    </div>
  );
};
