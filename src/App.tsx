import React, { useState, useEffect, useTransition, useCallback, useRef } from 'react';
import { CivicIssue, IssueStatus } from './types/issue';
import { createIssueApi, newId, STORAGE_KEY } from './utils/api';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { KpiMetricRow } from './components/KpiMetricRow';
import { IssueMap } from './components/IssueMap';
import { DetailPanel } from './components/DetailPanel';
import { ReportModal } from './components/ReportModal';
import { LocationPicker } from './components/LocationPicker';
import { AnalyticsView } from './components/AnalyticsView';
import { IncidentFeedView } from './components/IncidentFeedView';
import { WardLeaderboardView } from './components/WardLeaderboardView';
import { DispatchKanbanView } from './components/DispatchKanbanView';
import { AuditPrView } from './components/AuditPrView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { matchesTimeframe, parseLoadingViewState, reconcileLoadedView, serializeViewState } from './utils/viewState';
import { withinViewport, type ViewportBounds } from './utils/viewport';

export default function App() {
  return (
    <ErrorBoundary onReset={() => localStorage.removeItem(STORAGE_KEY)}>
      <Dashboard />
    </ErrorBoundary>
  );
}

function Dashboard() {
  const [api] = useState(() => createIssueApi());
  const [issues, setIssues] = useState(api.snapshot);
  const [mode, setMode] = useState(api.mode);
  const [apiError, setApiError] = useState('');

  const isOnline = useOnlineStatus();
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isInspectorPending, startInspectorTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<string>('map');
  const [view, setView] = useState(() =>
    parseLoadingViewState(window.location.search, issues.map(issue => issue.id), isInitialLoading)
  );
  const [focusSelectedIssue, setFocusSelectedIssue] = useState(() =>
    new URLSearchParams(window.location.search).has('issue')
  );
  const { issueId: selectedIssueId, ward: selectedWard, category: categoryFilter, timeframe } = view;
  const setSelectedIssueId = (issueId: string | null) => {
    setFocusSelectedIssue(true);
    setView(previous => ({ ...previous, issueId, defaultIssue: false }));
  };
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('All');
  const [viewportBounds, setViewportBounds] = useState<ViewportBounds | null>(null);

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
  useEffect(() => {
    let active = true;
    api.load().then(result => {
      if (!active) return;
      setIssues(result);
      setMode(api.mode());
      setView(previous => reconcileLoadedView(previous, result.map(issue => issue.id)));
    }).catch(error => {
      if (active) {
        setApiError(String(error.message || error));
        setView(previous => reconcileLoadedView(previous, api.snapshot().map(issue => issue.id)));
      }
    }).finally(() => {
      if (active) setIsInitialLoading(false);
    });
    return () => { active = false; };
  }, [api]);

  // Replace rather than push so filter changes don't create extra history
  // entries; keep the rest of the URL (including its hash) intact.
  useEffect(() => {
    if (isInitialLoading) return;
    const location = window.location;
    const current = location.pathname + location.search + location.hash;
    const next = serializeViewState(location, view);
    if (current !== next) {
      window.history.replaceState(window.history.state, '', next);
    }
  }, [view, isInitialLoading]);

  useEffect(() => {
    const restoreView = () => {
      const restored = parseLoadingViewState(window.location.search, issues.map(issue => issue.id), isInitialLoading);
      setView(restored);
      setFocusSelectedIssue(true);
      setActiveTab('map');
    };
    window.addEventListener('popstate', restoreView);
    return () => window.removeEventListener('popstate', restoreView);
  }, [issues, isInitialLoading]);

  const selectedIssue = issues.find(i => i.id === selectedIssueId) || null;
  const inspectorOpener = useRef<HTMLElement | null>(null);

  const selectIssue = useCallback((issue: CivicIssue) => {
    inspectorOpener.current = document.activeElement as HTMLElement;
    startInspectorTransition(() => setSelectedIssueId(issue.id));
  }, [startInspectorTransition]);

  const closeInspector = () => {
    setSelectedIssueId(null);
    const el = inspectorOpener.current;
    if (el && el !== document.body && el.isConnected) el.focus();
    else document.getElementById('incident-search')?.focus();
  };

  // Filter issues
  const now = Date.now();
  const filteredIssues = issues.filter(issue => {
    if (!withinViewport(issue, viewportBounds)) return false;
    if (selectedWard !== 'All Wards' && issue.ward !== selectedWard) return false;
    if (severityFilter !== 'All' && issue.severity !== severityFilter) return false;
    if (!matchesTimeframe(issue.createdAt, timeframe, now)) return false;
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

  const applyMutation = async (operation: Promise<CivicIssue[]>) => {
    try {
      const result = await operation;
      setIssues(result);
      setMode(api.mode());
      setApiError('');
      return true;
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Unable to save issue.');
      return false;
    }
  };

  // The map applies the category itself so that its chip counts stay correct.
  const categoryIssues = filteredIssues.filter(
    issue => categoryFilter === 'all' || issue.category === categoryFilter
  );

  const resetFilters = () => {
    setView(previous => ({ ...previous, ward: 'All Wards', category: 'all', timeframe: 'All' }));
    setSeverityFilter('All');
    setSearchQuery('');
    setViewportBounds(null);
    // The Reset button unmounts, so move focus somewhere useful.
    document.getElementById('incident-search')?.focus();
  };

  const handleUpvote = (id: string) => { void applyMutation(api.upvote(id)); };
  const handleStatusChange = (id: string, status: IssueStatus) => {
    void applyMutation(api.status(id, status));
  };
  const handleAddComment = (id: string, text: string) =>
    applyMutation(api.comment(id, {
      id: newId('comment'), author: '@swoc_contributor', text, timestamp: 'Just now',
    }));
  const handleAddEvidenceUrl = (id: string, url: string) => applyMutation(api.evidence(id, url));

  const handleAddIssue = async (issueData: Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments' | 'assignedContributor'>) => {
    const id = newId('issue');
    if (!await applyMutation(api.create({ ...issueData, id }))) return false;
    setSelectedIssueId(id);
    setActiveTab('map');
    return true;
  };

  const closeLocationPicker = () => {
    setIsPickingLocation(false);
    setIsReportModalOpen(true);
  };

  const handleConfirmLocation = (location: { lat: number; lng: number }) => {
    setPickedLocation(location);
    closeLocationPicker();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.repeat) return;
      if (isReportModalOpen) return; // The report dialog owns Escape, including while saving.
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
      className="min-h-screen bg-slate-950 text-slate-100 flex max-md:flex-col max-md:[&>aside]:w-full font-sans selection:bg-cyan-500 selection:text-slate-950 overflow-x-hidden"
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
          isOnline={isOnline}
        />

        {/* Dynamic View Body */}
        <div className="flex-1 p-6 space-y-6 overflow-y-auto">
          {mode === 'offline' && <p role="status" className="text-sm text-amber-300">Backend unavailable. Changes are saved to this browser only; reload to reconnect. Offline changes are not synced automatically.</p>}
          {apiError && <p role="alert" className="text-sm text-red-300">{apiError}</p>}
          {activeTab === 'map' && (
            <>
              <h1 className="hidden print:block text-2xl font-black tracking-tight border-b pb-3">
                CivicPulse Ward Report
              </h1>

              <p className="hidden print:block text-xs font-semibold uppercase tracking-wider mb-2">
                City-wide summary (all wards)
              </p>

              {/* Executive KPI Metric Row */}
              <KpiMetricRow issues={categoryIssues} isLoading={isInitialLoading} scoped={!!viewportBounds || categoryFilter !== 'all' || selectedWard !== 'All Wards' || severityFilter !== 'All' || !!searchQuery.trim()} />

              {/* Main Split Workspace (65% Spatial Map / 35% Analytics & Inspector) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8">
                  <IssueMap
                    issues={filteredIssues}
                    allIssues={issues}
                    selectedIssueId={selectedIssueId}
                    selectedWard={selectedWard}
                    onSelectWard={ward => setView(previous => ({ ...previous, ward }))}
                    focusSelectedIssue={focusSelectedIssue}
                    selectedCategoryFilter={categoryFilter}
                    onCategoryChange={category => setView(previous => ({ ...previous, category }))}
                    onSelectIssue={selectIssue}
                    pickedLocation={pickedLocation}
                    isOnline={isOnline}
                    viewportBounds={viewportBounds}
                    onSearchArea={setViewportBounds}
                    onResetFilters={resetFilters}
                  />
                </div>

                <div className="lg:col-span-4">
                  <DetailPanel
                    visibleIssues={categoryIssues}
                    onSelectNearby={issue => startInspectorTransition(() => setSelectedIssueId(issue.id))}
                    selectedIssue={selectedIssue}
                    issues={issues}
                    isLoading={isInitialLoading || isInspectorPending}
                    onClose={closeInspector}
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
              {(viewportBounds || categoryFilter !== 'all') && (
                <div className="flex flex-wrap gap-3 items-center text-sm mb-4">
                  <span role="status">{categoryIssues.length} matching incidents{viewportBounds ? ' in searched area' : ''}{categoryFilter !== 'all' ? ' · ' + categoryFilter : ''}</span>
                  {viewportBounds && <button className="text-cyan-300 underline" onClick={() => setViewportBounds(null)}>Clear area filter</button>}
                  {categoryFilter !== 'all' && <button className="text-cyan-300 underline" onClick={() => setView(previous => ({ ...previous, category: 'all' }))}>Clear category filter</button>}
                </div>
              )}
              <IncidentFeedView
                issues={categoryIssues}
                categoryFilter={categoryFilter}
                onClearCategory={() => setView(previous => ({ ...previous, category: 'all' }))}
                onSelectIssue={selectIssue}
                onJumpToMap={() => setActiveTab('map')}
                onResetFilters={resetFilters}
              />
            </div>
          )}
          {activeTab === 'leaderboards' && <WardLeaderboardView issues={issues} />}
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

      {isPickingLocation && (
        <LocationPicker
          initialLocation={pickedLocation}
          onConfirm={handleConfirmLocation}
          onCancel={closeLocationPicker}
        />
      )}
    </div>
  );
}
