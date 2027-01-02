import React from 'react';
import { RotateCcw, SearchX } from 'lucide-react';

interface EmptyStateProps {
  show: boolean;
  onReset: () => void;
  className?: string;
}

// The status region stays mounted so screen readers announce the card when it appears.
export const EmptyState: React.FC<EmptyStateProps> = ({ show, onReset, className }) => (
  <div role="status" className={className}>
    {show && (
      <div className="pointer-events-auto w-full max-w-sm mx-auto flex flex-col items-center gap-3 rounded-2xl border border-slate-700/60 bg-slate-900/70 p-6 text-center shadow-2xl backdrop-blur-xl">
        <SearchX className="w-8 h-8 text-cyan-400" aria-hidden="true" />
        <p className="text-sm font-bold text-slate-100">No incidents match these filters</p>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-cyan-500/25 transition hover:from-cyan-400 hover:to-blue-500"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Reset Filters
        </button>
      </div>
    )}
  </div>
);
