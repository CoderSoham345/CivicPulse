import React from "react";
import {
  Map,
  BarChart3,
  ClipboardList,
  Building2,
  Kanban,
  GitPullRequest,
  Flame,
  X,
} from "lucide-react";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isOpen,
  onClose,
}) => {
  const navItems = [
    { id: "map", label: "Spatial Live Map", icon: Map, badge: "Live" },
    { id: "analytics", label: "Ward Analytics", icon: BarChart3 },
    {
      id: "feed",
      label: "Live Incident Feed",
      icon: ClipboardList,
      count: "12",
    },
    { id: "leaderboards", label: "Ward Leaderboards", icon: Building2 },
    { id: "dispatch", label: "Dispatch & Resolutions", icon: Kanban },
    {
      id: "audit",
      label: "Audit & PR Review",
      icon: GitPullRequest,
      badge: "SWoC",
    },
  ];

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-50 w-68 bg-slate-950 border-r border-slate-800/80 flex flex-col shrink-0 select-none transform transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${
        isOpen ? "translate-x-0" : "-translate-x-full"
      }`}
    >
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/80 flex items-center gap-3">
        <div className="relative">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-cyan-500/20 text-white font-black text-xl">
            ⚡
          </div>
          <div className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-950 animate-pulse"></div>
        </div>
        <div>
          <h2 className="text-base font-extrabold tracking-tight text-slate-100 flex items-center gap-1.5">
            CivicPulse
          </h2>
          <span className="text-[10px] font-semibold text-cyan-400 tracking-wider uppercase bg-cyan-950/50 px-2 py-0.5 rounded-md border border-cyan-500/20">
            SWoC '27 • Open Source
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation menu"
          className="ml-auto p-2 text-slate-400 hover:text-white md:hidden"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Items */}
      <nav
        aria-label="Command Center"
        className="flex-1 p-3 space-y-1.5 overflow-y-auto"
      >
        <div className="px-3 pb-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
          Command Center
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                setActiveTab(item.id);
                onClose();
              }}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-xs font-semibold transition group focus-visible:ring-2 focus-visible:ring-cyan-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                isActive
                  ? "bg-gradient-to-r from-cyan-600/25 to-blue-600/20 text-cyan-300 border-l-4 border-l-cyan-400 border border-cyan-500/30 shadow-lg shadow-cyan-500/10"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent"
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  aria-hidden="true"
                  className={`w-4 h-4 transition ${isActive ? "text-cyan-400" : "text-slate-400 group-hover:text-slate-300"}`}
                />
                <span>{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase ${isActive ? "bg-cyan-950 text-cyan-100" : "bg-slate-900 text-slate-200"}`}
                >
                  {item.badge}
                </span>
              )}
              {item.count && (
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${isActive ? "bg-cyan-950 text-cyan-100" : "bg-slate-900 text-slate-200"}`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Contributor Card */}
      <div className="p-3.5 m-3 bg-gradient-to-b from-slate-900/90 to-slate-950 border border-slate-800/90 rounded-2xl shadow-xl">
        <div className="flex items-center gap-2 mb-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
            <Flame className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-bold text-slate-200">
            SWoC '27 Contribution
          </span>
        </div>
        <div className="space-y-1.5 text-[11px] text-slate-400">
          <div className="flex justify-between">
            <span>Contributors</span>
            <strong className="text-cyan-400">48 Active</strong>
          </div>
          <div className="flex justify-between">
            <span>Pull Requests</span>
            <strong className="text-emerald-400">142 Merged</strong>
          </div>
          <div className="flex justify-between">
            <span>Dev Branch</span>
            <strong className="text-indigo-400 font-mono text-[10px]">
              feat/spatial-gis
            </strong>
          </div>
        </div>
        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400">
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>{" "}
            Live Sync
          </span>
          <span className="text-cyan-400 font-medium">Mumbai Node</span>
        </div>
      </div>
    </aside>
  );
};
