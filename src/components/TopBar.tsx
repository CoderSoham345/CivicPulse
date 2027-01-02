 fix/38-accessible-incident-feed
import React, { useRef, useEffect, useState } from 'react';
import { Search, MapPin, Calendar, AlertCircle, PlusCircle, Bell } from 'lucide-react';

import React, { useRef, useEffect } from 'react';
import { Search, MapPin, Calendar, AlertCircle, PlusCircle, Bell, WifiOff } from 'lucide-react';
 main
import { MUMBAI_WARDS } from '../data/seedIssues';
import { TIMEFRAMES, type Timeframe } from '../utils/viewState';
import { X } from 'lucide-react';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedWard: string;
  onWardChange: (ward: string) => void;
  timeframe: Timeframe;
  onTimeframeChange: (t: Timeframe) => void;
  severityFilter: string;
  onSeverityChange: (s: string) => void;
  monsoonMode: boolean;
  onMonsoonModeChange: (enabled: boolean) => void;
  onOpenReportModal: () => void;
 fix/38-accessible-incident-feed
  resultAnnouncement: string;

  isOnline?: boolean;
 main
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
  monsoonMode,
  onMonsoonModeChange,
  onOpenReportModal,
 fix/38-accessible-incident-feed
  resultAnnouncement

  isOnline = true
 main
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [announcement, setAnnouncement] = useState('');
  const previousAnnouncementRef = useRef(resultAnnouncement);

  // Cmd+K shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (document.querySelector('[role="dialog"]')) return;
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Debounce announcements so rapid filter changes don't interrupt users.
  useEffect(() => {
    if (previousAnnouncementRef.current === resultAnnouncement) return;

    previousAnnouncementRef.current = resultAnnouncement;

    const timeoutId = window.setTimeout(() => {
      setAnnouncement(resultAnnouncement);
    }, 300);

    return () => window.clearTimeout(timeoutId);
  }, [resultAnnouncement]);

  return (
    <header className="bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80 px-6 py-4 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 select-none">
      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </p>
      {/* Title & Live System Status */}
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-lg font-black text-slate-100 tracking-tight">
            Civic Intelligence Command Center
          </h1>
 feat/pwa-offline-support
          {isOnline ? (
            <span
              role="status"
              aria-live="polite"
              title="Browser reports network connectivity. Incident data is stored locally."
              className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              ONLINE • 24 WARDS
            </span>
          ) : (
            <span
              role="status"
              aria-live="polite"
              title="No internet connection. Viewing and editing locally stored reports."
              className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 shadow-sm"
            >
              <WifiOff className="w-3 h-3 text-amber-400 shrink-0" />
              OFFLINE MODE • LOCAL DATA
            </span>
          )}

          <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-500/30 flex items-center gap-1.5 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            SYSTEM ONLINE • 24 WARDS ACTIVE
          </span>
 main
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
            id="incident-search"
            aria-label="Search incidents, wards, landmarks"
            aria-keyshortcuts="Control+k Meta+k"
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search incidents, wards, landmarks... (⌘K)"
            className="w-full pl-10 pr-14 py-2 bg-slate-900/90 border border-slate-800 rounded-xl text-xs text-slate-200 placeholder-slate-400 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 focus:border-cyan-500 transition shadow-inner"
          />
          {searchQuery.length > 0 ? (
            <button
              type="button"
              aria-label="Clear search"
              title="Clear search"
              onClick={() => {
                onSearchChange('');
                searchInputRef.current?.focus();
              }}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
            >
              <X aria-hidden="true" className="w-4 h-4" />
            </button>
          ) : (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-slate-800 text-slate-200 px-1.5 py-0.5 rounded border border-slate-700 font-mono">
              ⌘K
            </span>
          )}
        </div>

        {/* Ward Dropdown */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300">
          <MapPin className="w-3.5 h-3.5 text-cyan-400 mr-2 shrink-0" />
          <select
            aria-label="Filter by ward"
            value={selectedWard}
            onChange={(e) => onWardChange(e.target.value)}
            className="bg-transparent focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 cursor-pointer text-slate-200"
          >
            {MUMBAI_WARDS.map(ward => (
              <option key={ward} value={ward}>
                {ward === 'All Wards' ? 'All Mumbai Wards (24)' : ward}
              </option>
            ))}
          </select>
        </div>

        {/* Timeframe Filter */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300">
          <Calendar className="w-3.5 h-3.5 text-blue-400 mr-2 shrink-0" />
          <select
            aria-label="Filter by timeframe"
            value={timeframe}
            onChange={(e) => {
              const value = TIMEFRAMES.find(timeframe => timeframe === e.target.value);
              if (value) onTimeframeChange(value);
            }}
            className="bg-transparent focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 cursor-pointer text-slate-200"
          >
            {TIMEFRAMES.map(timeframe => (
              <option key={timeframe} value={timeframe}>
                {timeframe === 'All' ? 'All Time' : timeframe}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          aria-pressed={monsoonMode}
          onClick={() => onMonsoonModeChange(!monsoonMode)}
          title="Show high and critical waterlogging and drainage incidents"
          className={`rounded-full border px-3 py-2 text-xs font-bold transition focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${monsoonMode
            ? 'border-cyan-400 bg-cyan-400/20 text-cyan-200'
            : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-slate-100'}`}
        >
          Monsoon Mode
        </button>

        {/* Severity Filter */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-300">
          <AlertCircle className="w-3.5 h-3.5 text-rose-400 mr-2 shrink-0" />
          <select
            aria-label="Filter by severity"
            value={monsoonMode ? 'monsoon' : severityFilter}
            onChange={(e) => onSeverityChange(e.target.value)}
            className="bg-transparent focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 cursor-pointer text-slate-200"
          >
            {monsoonMode && <option value="monsoon" disabled>High / Critical</option>}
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
          onClick={onOpenReportModal}
          id="report-incident-btn"
          className="px-4 py-2 bg-gradient-to-r from-cyan-800 via-blue-700 to-indigo-700 hover:from-cyan-700 hover:to-indigo-600 text-white font-bold text-xs rounded-xl shadow-lg shadow-cyan-500/25 transition flex items-center gap-2 active:scale-95 focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
        >
          <PlusCircle className="w-4 h-4" /> Report New Incident
        </button>

        <div className="relative">
          <button
            aria-label="Notifications"
            className="p-2.5 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 hover:text-white transition focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950"
          >
            <Bell aria-hidden="true" className="w-4 h-4" />
          </button>
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-cyan-400 rounded-full animate-ping"></span>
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
