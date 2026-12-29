import React, { useRef, useEffect } from 'react';
import { Search, MapPin, Calendar, AlertCircle, PlusCircle, Bell } from 'lucide-react';
import { MUMBAI_WARDS } from '../data/seedIssues';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedWard: string;
  onWardChange: (ward: string) => void;
  timeframe: string;
  onTimeframeChange: (t: string) => void;
  severityFilter: string;
  onSeverityChange: (s: string) => void;
  onOpenReportModal: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  searchQuery,
  onSearchChange,
  selectedWard,
  onWardChange,
  timeframe,
  onTimeframeChange,
  severityFilter,
  onSeverityChange,
  onOpenReportModal
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Cmd+K shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80 px-6 py-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 select-none">
      {/* Title & Live System Status */}
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg font-black text-slate-100 tracking-tight">
            Civic Intelligence Command Center
          </h1>
          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm">
            <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            SYSTEM ONLINE • 24 WARDS ACTIVE
          </span>
        </div>
        <p className="text-xs text-slate-400 font-medium">
          Hyperlocal Mumbai Civic Issue, Pothole & Waterlogging Tracker
        </p>
      </div>

      {/* Center Search & Filters */}
      <div className="flex items-center gap-2.5 flex-wrap xl:flex-nowrap">
        {/* Search Input with ⌘K */}
        <div className="relative min-w-[280px] flex-1 xl:flex-initial">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            ref={searchInputRef}
            type="text"
            aria-label="Search incidents, wards, and landmarks"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search incidents, wards, landmarks... (⌘K)"
            className="w-full pl-10 pr-14 py-2 bg-slate-900/90 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-400 focus:outline-none focus:border-cyan-400 focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition shadow-inner"
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700 font-mono">
            ⌘K
          </span>
        </div>

        {/* Ward Dropdown */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300">
          <MapPin className="w-3.5 h-3.5 text-cyan-400 mr-2 shrink-0" />
          <select
            aria-label="Filter by ward"
            value={selectedWard}
            onChange={(e) => onWardChange(e.target.value)}
            className="bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 rounded cursor-pointer text-slate-100"
          >
            <option value="All Wards">All Mumbai Wards (24)</option>
            <option value="S Ward (Bhandup)">S Ward (Bhandup)</option>
            <option value="S Ward (Powai)">S Ward (Powai)</option>
            <option value="L Ward (Kurla)">L Ward (Kurla)</option>
            <option value="N Ward (Ghatkopar)">N Ward (Ghatkopar)</option>
            <option value="T Ward (Mulund)">T Ward (Mulund)</option>
            <option value="K East (Andheri)">K East (Andheri)</option>
          </select>
        </div>

        {/* Timeframe Filter */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300">
          <Calendar className="w-3.5 h-3.5 text-blue-400 mr-2 shrink-0" />
          <select
            aria-label="Filter by timeframe"
            value={timeframe}
            onChange={(e) => onTimeframeChange(e.target.value)}
            className="bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 rounded cursor-pointer text-slate-100"
          >
            <option value="All">All Time</option>
            <option value="Last 24h">Last 24h</option>
            <option value="Last 7d">Last 7d</option>
            <option value="Last 30d">Last 30d</option>
          </select>
        </div>

        {/* Severity Filter */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 mr-2 shrink-0" />
          <select
            aria-label="Filter by severity"
            value={severityFilter}
            onChange={(e) => onSeverityChange(e.target.value)}
            className="bg-transparent focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 rounded cursor-pointer text-slate-100"
          >
            <option value="All">Severity: All</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
      </div>

      {/* Right Actions: Report button, Notifications, Avatar */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenReportModal}
          className="px-4 py-2 bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition flex items-center gap-2 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          <PlusCircle className="w-4 h-4" /> Report New Incident
        </button>

        <div className="relative">
          <button type="button" aria-label="Notifications" className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950">
            <Bell className="w-4 h-4" />
          </button>
          <span aria-hidden="true" className="absolute top-1.5 right-1.5 w-2 h-2 bg-cyan-400 rounded-full animate-ping"></span>
        </div>

        <div className="w-9 h-9 rounded-xl overflow-hidden border border-slate-700 shadow-md">
          <img
            src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80"
            alt="User avatar"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </header>
  );
};
