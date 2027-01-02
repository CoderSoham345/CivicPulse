import { useState } from 'react';
import type { CivicIssue } from '../types/issue';
import { issueTrend } from '../utils/issueTrend';

export function IssueTrendChart({ issues }: { issues: CivicIssue[] }) {
  const [period, setPeriod] = useState<7 | 30>(7);
  const days = issueTrend(issues, period);
  const peak = Math.max(1, ...days.map(day => Math.max(day.reported, day.resolved)));
  const lines = [
    { key: 'reported', label: 'Reported', color: 'text-cyan-400' },
    { key: 'resolved', label: 'Resolved', color: 'text-emerald-400' },
  ] as const;
  const marks = peak > 1 ? [peak, Math.floor(peak / 2), 0] : [1, 0];
  const hasData = days.some(day => day.reported || day.resolved);

  return (
    <section aria-label="Reported vs. resolved" className="mb-6 rounded-2xl border border-slate-800 bg-slate-950/80 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-sm font-bold text-slate-100">Reported vs. resolved</h3>
        <div role="group" aria-label="Trend period" className="flex rounded-lg bg-slate-900 p-1">
          {([7, 30] as const).map(n => (
            <button type="button" key={n} aria-pressed={period === n} aria-label={`Last ${n} days`}
              onClick={() => setPeriod(n)}
              className="rounded-md px-3 py-1.5 text-xs font-bold text-slate-400 hover:text-white aria-pressed:bg-cyan-400/15 aria-pressed:text-cyan-300">
              {n}D
            </button>
          ))}
        </div>
      </div>
      <div aria-live="polite" className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-300">
        {lines.map(({ key, label, color }) => (
          <span key={key} className="flex items-center gap-2">
            <span className={`w-5 border-t-2 ${color} ${key === 'resolved' ? 'border-dashed' : ''}`} />
            {label} <strong className={color}>{days.reduce((sum, day) => sum + day[key], 0)}</strong>
          </span>
        ))}
      </div>
      {hasData ? (
        <div aria-hidden="true" className="ml-9 mr-2 mt-6 text-[11px] tabular-nums text-slate-400">
          <div className="relative h-36 sm:h-44">
            {marks.map(value => (
              <div key={value} className="absolute w-full border-t border-slate-800" style={{ bottom: `${value / peak * 100}%` }}>
                <span className="absolute right-full mr-2 -translate-y-1/2">{value}</span>
              </div>
            ))}
            <svg className="absolute h-full w-full overflow-visible" viewBox="0 0 100 100" preserveAspectRatio="none">
              {lines.map(({ key, color }) => (
                <polyline key={key} fill="none" className={color} stroke="currentColor" strokeWidth="2.5"
                  strokeDasharray={key === 'resolved' ? '6 4' : undefined} strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                  points={days.map((day, i) => `${i * 100 / (period - 1)},${100 - day[key] * 100 / peak}`).join(' ')} />
              ))}
            </svg>
          </div>
          <div className="mt-2 flex justify-between">
            <span>{days[0].label}</span><span>{days[Math.floor(period / 2)].label}</span><span>{days[period - 1].label}</span>
          </div>
        </div>
      ) : <p className="py-8 text-center text-sm text-slate-400">No dated activity in the last {period} days.</p>}
      <p className="mt-4 text-xs text-slate-400">Mumbai time (IST). Resolutions without a recorded date are excluded.</p>
      {hasData && (
        <details className="mt-3 text-xs text-slate-300">
          <summary className="cursor-pointer text-cyan-300">Daily counts</summary>
          <table className="mt-2 w-full text-right tabular-nums">
            <thead><tr><th className="text-left">Date</th><th>Reported</th><th>Resolved</th></tr></thead>
            <tbody>
              {days.map(day => (
                <tr key={day.label} className="border-t border-slate-800">
                  <th scope="row" className="py-1 text-left font-normal">{day.label}</th>
                  <td>{day.reported}</td><td>{day.resolved}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </section>
  );
}
