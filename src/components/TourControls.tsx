import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react';

interface TourControlsProps {
  index: number;
  total: number;
  playing: boolean;
  title: string;
  onPrevious: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onExit: () => void;
}

export const TourControls: React.FC<TourControlsProps> = ({
  index,
  total,
  playing,
  title,
  onPrevious,
  onNext,
  onTogglePlay,
  onExit
}) => {
  return (
    <div
      role="region"
      aria-label="Route inspection controls"
      className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md bg-slate-950/95 backdrop-blur-md border border-cyan-500/40 text-slate-100 px-3 py-2.5 rounded-2xl shadow-2xl"
    >
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onPrevious}
          disabled={index <= 0}
          aria-label="Previous inspection stop"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 text-cyan-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={playing ? 'Pause auto-tour' : 'Play auto-tour'}
          aria-pressed={playing}
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-cyan-700 border border-cyan-400 text-white hover:bg-cyan-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={index >= total - 1}
          aria-label="Next inspection stop"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 text-cyan-200 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1 px-1">
          <p className="text-[11px] font-bold text-cyan-200 tabular-nums" aria-live="polite">
            {total === 0 ? '0 / 0' : `${index + 1} / ${total}`}
          </p>
          <p className="text-[11px] text-slate-300 truncate">{title || 'No critical or high incidents to inspect'}</p>
        </div>
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit route inspection"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-slate-900 border border-slate-700 text-slate-200 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
