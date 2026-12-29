import React, { useState, useEffect } from 'react';
import { CivicIssue, IssueCategory, IssueStatus } from './types/issue';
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

  const [activeTab, setActiveTab] = useState<string>('map');
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has('issue')) {
      const issueId = params.get('issue');
      return issueId && issues.some(issue => issue.id === issueId) ? issueId : null;
    }
    return issues[0]?.id || null;
  });
  const [searchQuery, setSearchQuery] = useState<string>(() => new URLSearchParams(window.location.search).get('q') || '');
  const [selectedWard, setSelectedWard] = useState<string>(() => {
    const ward = new URLSearchParams(window.location.search).get('ward');
    return ward && issues.some(issue => issue.ward === ward) ? ward : 'All Wards';
  });
  const [timeframe, setTimeframe] = useState<string>(() => {
    const value = new URLSearchParams(window.location.search).get('timeframe');
    return ['Last 24h', 'Last 7d', 'Last 30d'].includes(value || '') ? value! : 'All';
  });
  const [severityFilter, setSeverityFilter] = useState<string>(() => {
    const value = new URLSearchParams(window.location.search).get('severity');
    return ['critical', 'high', 'medium', 'low'].includes(value || '') ? value! : 'All';
  });
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<IssueCategory | 'all'>(() => {
    const value = new URLSearchParams(window.location.search).get('category');
    return ['pothole', 'waterlogging', 'streetlight', 'drainage', 'garbage'].includes(value || '')
      ? value as IssueCategory
      : 'all';
  });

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

  // Keep shareable map/filter state in the URL without adding history entries.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const values: Record<string, string> = {
      issue: selectedIssueId || '',
      q: searchQuery.trim(),
      ward: selectedWard === 'All Wards' ? '' : selectedWard,
      timeframe: timeframe === 'All' ? '' : timeframe,
      severity: severityFilter === 'All' ? '' : severityFilter,
      category: selectedCategoryFilter === 'all' ? '' : selectedCategoryFilter
    };

    Object.entries(values).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });

    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [selectedIssueId, searchQuery, selectedWard, timeframe, severityFilter, selectedCategoryFilter]);

  const selectedIssue = issues.find(i => i.id === selectedIssueId) || null;

  // Filter issues
  const filteredIssues = issues.filter(issue => {
    if (selectedWard !== 'All Wards' && issue.ward !== selectedWard) return false;
    if (severityFilter !== 'All' && issue.severity !== severityFilter) return false;
    if (selectedCategoryFilter !== 'all' && issue.category !== selectedCategoryFilter) return false;
    if (timeframe !== 'All') {
      const durationMs = timeframe === 'Last 24h' ? 24 * 60 * 60 * 1000
        : timeframe === 'Last 7d' ? 7 * 24 * 60 * 60 * 1000
          : 30 * 24 * 60 * 60 * 1000;
      const createdAt = Date.parse(issue.createdAt);
      if (!Number.isFinite(createdAt) || createdAt < Date.now() - durationMs) return false;
    }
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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans selection:bg-cyan-500 selection:text-slate-950 overflow-x-hidden">
      {/* Left Sidebar */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-slate-950">
        {/* Top Command Bar */}
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedWard={selectedWard}
          onWardChange={setSelectedWard}
          timeframe={timeframe}
          onTimeframeChange={setTimeframe}
          severityFilter={severityFilter}
          onSeverityChange={setSeverityFilter}
          onOpenReportModal={() => setIsReportModalOpen(true)}
        />

        {/* Dynamic View Body */}
        <div className="flex-1 p-6 space-y-6 overflow-y-auto">
          {activeTab === 'map' && (
            <>
              {/* Executive KPI Metric Row */}
              <KpiMetricRow issues={issues} />

              {/* Main Split Workspace (65% Spatial Map / 35% Analytics & Inspector) */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-8">
                  <IssueMap
                    issues={filteredIssues}
                    selectedIssueId={selectedIssueId}
                    onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
                    selectedCategoryFilter={selectedCategoryFilter}
                    onCategoryFilterChange={setSelectedCategoryFilter}
                    isPickingLocation={isPickingLocation}
                    onPickLocation={handlePickLocation}
                    pickedLocation={pickedLocation}
                  />
                </div>

                <div className="lg:col-span-4">
                  <DetailPanel
                    selectedIssue={selectedIssue}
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
            <IncidentFeedView
              issues={filteredIssues}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
              onJumpToMap={() => setActiveTab('map')}
            />
          )}
          {activeTab === 'leaderboards' && <WardLeaderboardView />}
          {activeTab === 'dispatch' && (
            <DispatchKanbanView
              issues={issues}
              onStatusChange={handleStatusChange}
              onSelectIssue={(issue) => setSelectedIssueId(issue.id)}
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
