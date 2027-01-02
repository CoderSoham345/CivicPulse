 feat/8-viewport-clustering
import React, { useState, useEffect, useTransition, useCallback } from 'react';

 feat/5-export-incidents
import React, { useState, useEffect, useTransition } from 'react';
import { CivicIssue, IssueCategory, IssueStatus } from './types/issue';

import React, { useState, useEffect, useTransition, useRef } from 'react';
 main
import { CivicIssue, IssueStatus } from './types/issue';
 fix/43-multi-tab

 feat/13-optional-fastapi-backend
import { createIssueApi, newId } from './utils/api';

 main
import { INITIAL_ISSUES } from './data/seedIssues';
 fix/52-error-boundary
import { ErrorBoundary } from './components/ErrorBoundary';

 main
 main
 main
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { matchesMonsoonRisk } from './utils/monsoonRisk';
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
 feat/15-photo-upload-preview
import { parseViewState, serializeViewState } from './utils/viewState';
 fix/43-multi-tab
import { useIssues } from './utils/useIssues';

export default function App() {
  const { issues, updateIssues, saveFailed } = useIssues();

 feat/pwa-offline-support
import { useOnlineStatus } from './hooks/useOnlineStatus';

import { persistReport } from './utils/reportStorage';

 feat/13-optional-fastapi-backend
import { parseLoadingViewState, reconcileLoadedView, serializeViewState } from './utils/viewState';

import { matchesTimeframe, parseViewState, serializeViewState } from './utils/viewState';

import { withinViewport, type ViewportBounds } from './utils/viewport';
 main
 main

const STORAGE_KEY = 'civicpulse_mumbai_command_center_v3';
 main

export default function App() {
 fix/52-error-boundary
  return (
    <ErrorBoundary onReset={() => localStorage.removeItem(STORAGE_KEY)}>
      <Dashboard />
    </ErrorBoundary>
  );
}

function Dashboard() {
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

  const [api] = useState(() => createIssueApi());
  const [issues, setIssues] = useState(api.snapshot);
  const [mode, setMode] = useState(api.mode);
  const [apiError, setApiError] = useState('');
 main
 main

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
  const [monsoonMode, setMonsoonMode] = useState(false);
feat/8-viewport-clustering
  const [viewportBounds, setViewportBounds] = useState<ViewportBounds | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<IssueCategory | 'all'>('all');
 main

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

 fix/43-multi-tab

  useEffect(() => {
    if (activeTab === 'feed' && shouldFocusFeedRef.current) {
      shouldFocusFeedRef.current = false;
      feedRegionRef.current?.focus();
    }
  }, [activeTab]);

  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [isPickingLocation, setIsPickingLocation] = useState<boolean>(false);
  const [pickedLocation, setPickedLocation] = useState<{ lat: number; lng: number } | null>(null);

 main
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
 feat/8-viewport-clustering
  const selectIssue = useCallback((issue: CivicIssue) => {
    startInspectorTransition(() => setSelectedIssueId(issue.id));
  }, [startInspectorTransition]);

  const inspectorOpener = useRef<HTMLElement | null>(null);

  const selectIssue = (issue: CivicIssue) => {
    inspectorOpener.current = document.activeElement as HTMLElement;
    startInspectorTransition(() => setSelectedIssueId(issue.id));
  };

 feat/13-optional-fastapi-backend
  const closeInspector = () => {
    setSelectedIssueId(null);
    const el = inspectorOpener.current;
    if (el && el !== document.body && el.isConnected) el.focus();
    else document.getElementById('incident-search')?.focus();
  };

const closeInspector = () => {
  setSelectedIssueId(null);
  const el = inspectorOpener.current;
  if (el && el !== document.body && el.isConnected) el.focus();
  else document.getElementById('incident-search')?.focus();
};
 main
 main

  // Monsoon Mode overrides category and severity without changing saved selections.
  const effectiveCategoryFilter = monsoonMode ? 'all' as const : categoryFilter;
  // Filter issues
  const now = Date.now();
  const filteredIssues = issues.filter(issue => {
    if (!withinViewport(issue, viewportBounds)) return false;
    if (selectedWard !== 'All Wards' && issue.ward !== selectedWard) return false;
    if (monsoonMode) {
      if (!matchesMonsoonRisk(issue)) return false;
    } else if (severityFilter !== 'All' && issue.severity !== severityFilter) return false;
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

 fix/38-accessible-incident-feed
  const commonCategory =
    filteredIssues.length > 0 &&
    filteredIssues.every(issue => issue.category === filteredIssues[0].category)
      ? filteredIssues[0].category
      : '';

  const resultAnnouncement = (() => {
    const count = filteredIssues.length;
    const issueType = [
      monsoonMode ? 'high or critical monsoon' : severityFilter !== 'All' ? severityFilter : '',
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
        monsoonMode ? 'high or critical waterlogging and drainage' : severityFilter !== 'All' ? `${severityFilter} severity` : '',
        selectedWard !== 'All Wards' ? selectedWard : '',
        searchQuery.trim() ? `matching "${searchQuery.trim()}"` : ''
      ].filter(Boolean).join(', ');

      return filters
        ? `No issues found for ${filters}.`
        : 'No issues found.';
    }

    return `Showing ${count} ${description}${wardContext}${searchContext}.`;
  })();

 feat/13-optional-fastapi-backend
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

 feat/8-viewport-clustering
  const categoryIssues = filteredIssues.filter(issue => effectiveCategoryFilter === 'all' || issue.category === effectiveCategoryFilter);

 feat/5-export-incidents
  // The map applies the category itself so that its chip counts stay correct.
  const feedIssues = filteredIssues.filter(
    issue => effectiveCategoryFilter === 'all' || issue.category === effectiveCategoryFilter
  );

  cost resetFilters = () => {
    setView(previous => ({ ...previous, ward: 'All Wards', category: 'all', timeframe: 'All' }));
    setMonsoonMode(false);
    setSeverityFilter('All');
    setSearchQuery('');
    // The Reset button unmounts, so move focus somewhere useful.
    document.getElementById('incident-search')?.focus();
  };
 main
 main

 main
  const handleUpvote = (id: string) => {
    updateIssues(prev =>
      prev.map(i => (i.id === id ? { ...i, upvotes: i.upvotes + 1 } : i))
    );
  };

  const handleStatusChange = (id: string, newStatus: IssueStatus) => {
    updateIssues(prev =>
      prev.map(i => (i.id === id ? { ...i, status: newStatus } : i))
    );
  };

  const handleAddComment = (issueId: string, text: string) => {
    updateIssues(prev =>
      prev.map(i => {
        if (i.id !== issueId) return i;
        const newComment = {
          id: `comment-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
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
 main
  };

 fix/43-multi-tab
  const handleAddEvidenceUrl = (issueId: string, url: string) => {
    updateIssues(prev =>
      prev.map(i => (i.id === issueId ? { ...i, imageUrl: url } : i))
    );

  const handleUpvote = (id: string) => { void applyMutation(api.upvote(id)); };
  const handleStatusChange = (id: string, status: IssueStatus) => {
    void applyMutation(api.status(id, status));
 main
  };
  const handleAddComment = (id: string, text: string) =>
    applyMutation(api.comment(id, {
      id: newId('comment'), author: '@swoc_contributor', text, timestamp: 'Just now',
    }));
  const handleAddEvidenceUrl = (id: string, url: string) => applyMutation(api.evidence(id, url));

 feat/15-photo-upload-preview
  const handleAddIssue = (issueData: Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments'>) => {
    const newId = `issue-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const newIssue: CivicIssue = {
      ...issueData,
      id: newId,
      upvotes: 1,
      createdAt: new Date().toISOString(),
      assignedContributor: 'SWoC Contributor Pool',
      comments: []
    };
 fix/43-multi-tab
    updateIssues(prev => [newIssue, ...prev]);

    const nextIssues = [newIssue, ...issues];
    const result = persistReport(nextIssues, STORAGE_KEY);
    if (result.ok === false) return result;

    setIssues(nextIssues);
 main
    setSelectedIssueId(newId);
    setActiveTab('map');
    return result;

  const handleAddIssue = async (issueData: Omit<CivicIssue, 'id' | 'createdAt' | 'upvotes' | 'comments' | 'assignedContributor'>) => {
    const id = newId('issue');
    if (!await applyMutation(api.create({ ...issueData, id }))) return false;
    setSelectedIssueId(id);
    setActiveTab('map');
    return true;
 main
  };

 fix/location-picker
  const closeLocationPicker = () => {

  const handlePickLocation = useCallback((lat: number, lng: number) => {
    setPickedLocation({ lat, lng });
 main
    setIsPickingLocation(false);
    setIsReportModalOpen(true);
 feat/8-viewport-clustering
  }, []);

  };
 fix/location-picker
  const handleConfirmLocation = (location: { lat: number; lng: number }) => {
    setPickedLocation(location);
    closeLocationPicker();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.repeat) return;
      if (isReportModalOpen) return setIsReportModalOpen(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || e.isComposing || e.repeat) return;
 main

      if (isReportModalOpen) return; // The report dialog owns Escape, including while saving.
 main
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
          onSeverityChange={severity => {
            setMonsoonMode(false);
            setSeverityFilter(severity);
          }}
          monsoonMode={monsoonMode}
          onMonsoonModeChange={setMonsoonMode}
          onOpenReportModal={() => setIsReportModalOpen(true)}
 fix/38-accessible-incident-feed
          resultAnnouncement={resultAnnouncement}

          isOnline={isOnline}
 main
        />

        {saveFailed && (
          <p role="alert" className="mx-6 mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600">
            Your latest change could not be saved in this browser. It will be lost if you close or reload this tab.
          </p>
        )}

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
              <KpiMetricRow issues={categoryIssues} isLoading={isInitialLoading} scoped={monsoonMode || !!viewportBounds || effectiveCategoryFilter !== 'all' || selectedWard !== 'All Wards' || severityFilter !== 'All' || !!searchQuery.trim()} />

              {/* Main Split Workspace (65% Spatial Map / 35% Analytics & Inspector) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8">
                  <IssueMap
                    issues={filteredIssues}
                    allIssues={monsoonMode ? issues.filter(matchesMonsoonRisk) : issues}
                    selectedIssueId={selectedIssueId}
                    selectedWard={selectedWard}
                    onSelectWard={ward => setView(previous => ({ ...previous, ward }))}
                    focusSelectedIssue={focusSelectedIssue}
                    selectedCategoryFilter={effectiveCategoryFilter}
                    onCategoryChange={category => {
                      setMonsoonMode(false);
                      setView(previous => ({ ...previous, category }));
                    }}
                    onSelectIssue={selectIssue}
                    pickedLocation={pickedLocation}
 feat/pwa-offline-support
                    isOnline={isOnline}

 feat/8-viewport-clustering
                    viewportBounds={viewportBounds}
                    onSearchArea={setViewportBounds}

 feat/5-export-incidents
                    selectedCategoryFilter={effectiveCategoryFilter}
                    onCategoryChange={category => {
                      setMonsoonMode(false);
                      setCategoryFilter(category);
                    }}

                    onResetFilters={resetFilters}
 main
 main
 main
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
 fix/38-accessible-incident-feed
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

 feat/8-viewport-clustering
            <>
              {(monsoonMode || viewportBounds || effectiveCategoryFilter !== 'all') && (
                <div className="flex flex-wrap gap-3 items-center text-sm">
                  <span role="status">{categoryIssues.length} matching incidents{viewportBounds ? ' in searched area' : ''}{monsoonMode ? ' · Monsoon Mode' : effectiveCategoryFilter !== 'all' ? ' · ' + effectiveCategoryFilter : ''}</span>
                  {viewportBounds && <button className="text-cyan-300 underline" onClick={() => setViewportBounds(null)}>Clear area filter</button>}
                  {effectiveCategoryFilter !== 'all' && <button className="text-cyan-300 underline" onClick={() => setView(previous => ({ ...previous, category: 'all' }))}>Clear category filter</button>}
                </div>
              )}
              <IncidentFeedView
                issues={categoryIssues}
                onSelectIssue={selectIssue}
                onJumpToMap={() => setActiveTab('map')}
              />
            </>

            <IncidentFeedView
              issues={feedIssues}
              categoryFilter={effectiveCategoryFilter}
              onClearCategory={() => setCategoryFilter('all')}
              onSelectIssue={selectIssue}
              onJumpToMap={() => setActiveTab('map')}
              onResetFilters={resetFilters}
            />
 main
 main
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
