import React, { useState, useEffect, useTransition, useRef } from 'react';
import { CivicIssue, IssueStatus } from './types/issue';
import { INITIAL_ISSUES } from './data/seedIssues';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { KpiMetricRow } from './components/KpiMetricRow';
import { IssueMap } from './components/IssueMap';
import { DetailPanel } from './components/DetailPanel';
import { ReportModal } from './components/ReportModal';
import { AnalyticsView } from './components/AnalyticsView';
import { IncidentFeedView } from './components/IncidentFeedView';
import { WardLeaderboardView } from './components/WardLeaderboardView';
import { DispatchKanbanView } from './components/DispatchKanbanView';
import { AuditPrView } from './components/AuditPrView';
import { parseViewState, serializeViewState } from './utils/viewState';

const STORAGE_KEY = 'civicpulse_mumbai_command_center_v3';

export default function App() {
  const [issues, setIssues] = useState<CivicIssue[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Failed to load issues', e);
    }
    return INITIAL_ISSUES;
  });

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isInspectorPending, startInspectorTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<string>('map');
  const [view, setView] = useState(() =>
    parseViewState(window.location.search, issues.map(issue => issue.id))
  );
  const [focusSelectedIssue, setFocusSelectedIssue] = useState(() =>
    new URLSearchParams(window.location.search).has('issue')
  );
  const { issueId: selectedIssueId, ward: selectedWard, category, timeframe } = view;
  const setSelectedIssueId = (issueId: string | null) => {
    setFocusSelectedIssue(true);
    setView(previous => ({ ...previous, issueId }));
  };
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('All');

  const feedRegionRef = useRef<HTMLDivElement>(null);
  const shouldFocusFeedRef = useRef(false);

  const handleSkipToFeed = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();

    if (activeTab === 'feed') {
      feedRegionRef.current?.focus();
      return;
    }

    shouldFocusFeedRef.current = true;
    setActiveTab('feed');
  };

  useEffect(() => {
    if (activeTab === 'feed' && shouldFocusFeedRef.current) {
      shouldFocusFeedRef.current = false;
      feedRegionRef.current?.focus();
    }
  }, [activeTab]);

  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [isPickingLocation, setIsPickingLocation] = useState<boolean>(false);
  const [pickedLocation, setPickedLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(issues));
    } catch (e) {
      console.error('Failed to save issues', e);
    }
  }, [issues]);

  useEffect(() => {
    setIsInitialLoading(false);
  }, []);

  // Replace rather than push so filter changes don't create extra history
  // entries; keep the rest of the URL (including its hash) intact.
  useEffect(() => {
    const location = window.location;
    const current = location.pathname + location.search + location.hash;
    const next = serializeViewState(location, view);
    if (current !== next) {
      window.history.replaceState(window.history.state, '', next);
    }
  }, [view]);

  useEffect(() => {
    const restoreView = () => {
      const restored = parseViewState(window.location.search, issues.map(issue => issue.id));
      setView(restored);
      setFocusSelectedIssue(true);
      setActiveTab('map');
    };
    window.addEventListener('popstate', restoreView);
    return () => window.removeEventListener('popstate', restoreView);
  }, [issues]);

  const selectedIssue = issues.find(i => i.id === selectedIssueId) || null;
  const inspectorOpener = useRef<HTMLElement | null>(null);

  const selectIssue = (issue: CivicIssue) => {
  inspectorOpener.current = document.activeElement as HTMLElement;
  startInspectorTransition(() => setSelectedIssueId(issue.id));
};

const closeInspector = () => {
  setSelectedIssueId(null);
  const el = inspectorOpener.current;
  if (el && el !== document.body && el.isConnected) el.focus();
  else document.getElementById('incident-search')?.focus();
};

  // Filter issues
  const filteredIssues = issues.filter(issue => {
    if (selectedWard !== 'All Wards' && issue.ward !== selectedWard) return false;
    if (severityFilter !== 'All' && issue.severity !== severityFilter) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      const matchTitle = issue.title.toLowerCase().includes(q);
      const matchDesc = issue.description.toLowerCase().includes(q);
      const matchWard = issue.ward.toLowerCase().includes(q);
      const matchLandmark = issue.landmark?.toLowerCase().includes(q);
      if (!matchTitle && !matchDesc && !matchWard && !matchLandmark) return false;
    }
    return true;
  });

  const commonCategory =
    filteredIssues.length > 0 &&
    filteredIssues.every(issue => issue.category === filteredIssues[0].category)
      ? filteredIssues[0].category
      : '';

  const resultAnnouncement = (() => {
    const count = filteredIssues.length;
    const issueType = [
      severityFilter !== 'All' ? severityFilter : '',
      commonCategory
    ].filter(Boolean).join(' ');

    const noun = count === 1 ? 'issue' : 'issues';
    const description = issueType ? `${issueType} ${noun}` : noun;
    const wardContext = selectedWard !== 'All Wards' ? ` in ${selectedWard}` : '';
    const searchContext = searchQuery.trim()
      ? ` matching "${searchQuery.trim()}"`
      : '';

    if (count === 0) {
      const filters = [
        severityFilter !== 'All' ? `${severityFilter} severity` : '',
        selectedWard !== 'All Wards' ? selectedWard : '',
        searchQuery.trim() ? `matching "${searchQuery.trim()}"` : ''
      ].filter(Boolean).join(', ');

      return filters
        ? `No issues found for ${filters}.`
        : 'No issues found.';
    }

    return `Showing ${count} ${description}${wardContext}${searchContext}.`;
  })();
  const handleUpvote = (id: string) => {
    setIssues(prev =>
      prev.map(i => (i.id === id ? { ...i, upvotes: i.upvotes + 1 } : i))
    );
  };

  const handleStatusChange = (id: string, newStatus: IssueStatus) => {
    setIssues(prev =>
      prev.map(i => (i.id === id ? { ...i, status: newStatus } : i))
    );
  };

  const handleAddComment = (issueId: string, text: string) => {
    setIssues(prev =>
      prev.map(i => {
        if (i.id !== issueId) return i;
        const newComment = {
          id: `comment-${Date.now()}`,
          author: '@swoc_contributor',
          text,
          timestamp: 'Just now'
        };
        return {
          ...i,
          comments: [...(i.comments || []), newComment]
        };
      })
    );
  };

  const handleAddEvidenceUrl = (issueId: string, url: string) => {
    setIssues(prev =>
      prev.map(i => (i.id === issueId ? { ...i, imageUrl: url } : i))
    );
  };

  const handleAddIssue = (issueData: Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments'>) => {
    const newId = `issue-${Date.now()}`;
    const newIssue: CivicIssue = {
      ...issueData,
      id: newId,
      upvotes: 1,
      createdAt: new Date().toISOString(),
      assignedContributor: 'SWoC Contributor Pool',
      comments: []
    };
    setIssues(prev => [newIssue, ...prev]);
    setSelectedIssueId(newId);
    setActiveTab('map');
  };

  const handlePickLocation = (lat: number, lng: number) => {
    setPickedLocation({ lat, lng });
    setIsPickingLocation(false);
    setIsReportModalOpen(true);
  };
    useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.repeat) return;

      if (isReportModalOpen) return setIsReportModalOpen(false);
      if (isPickingLocation) {
        setIsPickingLocation(false);
        return setIsReportModalOpen(true);
      }
      const el = e.target as HTMLElement;
      if (el.matches('input, textarea, select')) return el.blur();
      if (activeTab === 'map' && selectedIssueId) closeInspector();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  return (
    <div
      data-print-map={activeTab === 'map' ? 'true' : undefined}
      className="min-h-screen bg-slate-950 text-slate-100 flex font-sans selection:bg-cyan-500 selection:text-slate-950 overflow-x-hidden"
    >
      <a
        href="#incident-feed"
        onClick={handleSkipToFeed}
        aria-controls="incident-feed"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-cyan-400 focus:px-4 focus:py-3 focus:font-bold focus:text-slate-950 focus:shadow-xl"
      >
        Skip to Incident Feed
      </a>
      {/* Left Sidebar */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-950">
        {/* Top Command Bar */}
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedWard={selectedWard}
          onWardChange={ward => setView(previous => ({ ...previous, ward }))}
          timeframe={timeframe}
          onTimeframeChange={timeframe => setView(previous => ({ ...previous, timeframe }))}
          severityFilter={severityFilter}
          onSeverityChange={setSeverityFilter}
          onOpenReportModal={() => setIsReportModalOpen(true)}
          resultAnnouncement={resultAnnouncement}
        />

        {/* Dynamic View Body */}
        <div className="flex-1 p-6 space-y-6 overflow-y-auto">
          {activeTab === 'map' && (
            <>
              <h1 className="hidden print:block text-2xl font-black tracking-tight border-b pb-3">
                CivicPulse Ward Report
              </h1>

              <p className="hidden print:block text-xs font-semibold uppercase tracking-wider mb-2">
                City-wide summary (all wards)
              </p>

              {/* Executive KPI Metric Row */}
              <KpiMetricRow issues={issues} isLoading={isInitialLoading} />

              {/* Main Split Workspace (65% Spatial Map / 35% Analytics & Inspector) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8">
                  <IssueMap
                    issues={filteredIssues}
                    selectedIssueId={selectedIssueId}
                    focusSelectedIssue={focusSelectedIssue}
                    selectedCategoryFilter={category}
                    onCategoryChange={category => setView(previous => ({ ...previous, category }))}
                    onSelectIssue={selectIssue}
                    isPickingLocation={isPickingLocation}
                    onPickLocation={handlePickLocation}
                    pickedLocation={pickedLocation}
                  />
                </div>

                <div className="lg:col-span-4">
                  <DetailPanel
                    selectedIssue={selectedIssue}
                    isLoading={isInitialLoading || isInspectorPending}
                    onClose={() => setSelectedIssueId(null)}
                    onUpvote={handleUpvote}
                    onStatusChange={handleStatusChange}
                    onAddComment={handleAddComment}
                    onAddEvidenceUrl={handleAddEvidenceUrl}
                  />
                </div>
              </div>
            </>
          )}

          {activeTab === 'analytics' && <AnalyticsView issues={issues} />}
          {activeTab === 'feed' && (
            <div
              id="incident-feed"
              ref={feedRegionRef}
              role="region"
              aria-label="Incident feed"
              tabIndex={-1}
            >
              <IncidentFeedView
                issues={filteredIssues}
                onSelectIssue={selectIssue}
                onJumpToMap={() => setActiveTab('map')}
              />
            </div>
          )}
          {activeTab === 'leaderboards' && <WardLeaderboardView />}
          {activeTab === 'dispatch' && (
            <DispatchKanbanView
              issues={issues}
              onStatusChange={handleStatusChange}
              onSelectIssue={selectIssue}
              onJumpToMap={() => setActiveTab('map')}
            />
          )}
          {activeTab === 'audit' && <AuditPrView />}
        </div>
      </div>

      {/* Report Modal */}
      <ReportModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        onAddIssue={handleAddIssue}
        existingIssues={issues}
        isPickingLocation={isPickingLocation}
        setIsPickingLocation={setIsPickingLocation}
        pickedLocation={pickedLocation}
        setPickedLocation={setPickedLocation}
      />
    </div>
  );
}
