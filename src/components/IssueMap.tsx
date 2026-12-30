import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CivicIssue } from '../types/issue';
import type { CategoryFilter } from '../utils/viewState';
import { Radio, Layers, Flame, MapPin } from 'lucide-react';
import { createDarkTileLayer, DARK_TILE_URL, MAP_API_KEY, MUMBAI_CENTER } from '../utils/mapTiles';
import { getHeatmapPoints, WeightedHeatmapLayer } from '../utils/heatmap';
import { buildIssuePopupHtml, buildIssueTooltipHtml } from '../utils/sanitize';

interface IssueMapProps {
  issues: CivicIssue[];
  selectedIssueId: string | null;
  focusSelectedIssue: boolean;
  selectedCategoryFilter: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  onSelectIssue: (issue: CivicIssue) => void;
  pickedLocation?: { lat: number; lng: number } | null;
}

const CATEGORY_COLORS: Record<string, string> = {
  pothole: '#f59e0b',     // Amber
  waterlogging: '#2563eb', // Electric Blue
  streetlight: '#eab308',  // Soft Yellow
  drainage: '#a855f7',     // Violet
  garbage: '#10b981'       // Emerald
};

export const IssueMap: React.FC<IssueMapProps> = ({
  issues,
  selectedIssueId,
  focusSelectedIssue,
  selectedCategoryFilter,
  onCategoryChange,
  onSelectIssue,
  pickedLocation
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatmapLayerRef = useRef<WeightedHeatmapLayer | null>(null);
  const pickedMarkerRef = useRef<L.Marker | null>(null);

  const [mapStyle, setMapStyle] = useState<'dark' | 'satellite'>('dark');
  const [displayMode, setDisplayMode] = useState<'pins' | 'heatmap' | 'both'>('both');

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: MUMBAI_CENTER,
      zoom: 12,
      zoomControl: false
    });

    const tileLayer = createDarkTileLayer();
    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;

    L.control.zoom({ position: 'topright' }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = layerGroup;

    const heatLayer = new WeightedHeatmapLayer().addTo(map);
    heatmapLayerRef.current = heatLayer;

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Handle base map style (Dark / Satellite)
  useEffect(() => {
    const tileLayer = tileLayerRef.current;
    if (!tileLayer) return;

    if (mapStyle === 'satellite') {
      tileLayer.setUrl(`https://api.maptiler.com/maps/hybrid/256/{z}/{x}/{y}.jpg?key=${MAP_API_KEY}`);
    } else {
      tileLayer.setUrl(DARK_TILE_URL);
    }
  }, [mapStyle]);

  // Handle picked marker preview
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (pickedMarkerRef.current) {
      pickedMarkerRef.current.remove();
      pickedMarkerRef.current = null;
    }

    if (pickedLocation) {
      const pulseIcon = L.divIcon({
        className: 'custom-pulse-marker',
        html: `<div style="background-color: #06b6d4; width: 22px; height: 22px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 20px #06b6d4; animation: pulse 1.5s infinite;"></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 11]
      });

      const marker = L.marker([pickedLocation.lat, pickedLocation.lng], { icon: pulseIcon }).addTo(map);
      marker.bindPopup(`<div style="color: #0f172a; font-weight: 600;">Picked Incident Location</div>`).openPopup();
      pickedMarkerRef.current = marker;
      map.setView([pickedLocation.lat, pickedLocation.lng], 15, { animate: true });
    }
  }, [pickedLocation]);

  // Render filtered pins and weighted heatmap points.
  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    const heatLayer = heatmapLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layerGroup || !heatLayer || !map) return;

    layerGroup.clearLayers();

    const filtered = issues.filter(i => selectedCategoryFilter === 'all' || i.category === selectedCategoryFilter);
    heatLayer.setPoints(displayMode === 'pins' ? [] : getHeatmapPoints(filtered));

    if (displayMode === 'heatmap') return;

    filtered.forEach((issue) => {
      const isSelected = issue.id === selectedIssueId;
      const color = CATEGORY_COLORS[issue.category] || '#06b6d4';
      const radius = Math.max(8, Math.min(22, 8 + issue.upvotes / 3));

      const circleMarker = L.circleMarker([issue.lat, issue.lng], {
        radius: isSelected ? radius + 5 : radius,
        fillColor: color,
        color: isSelected ? '#ffffff' : color,
        weight: isSelected ? 3 : 1.5,
        opacity: 1,
        fillOpacity: isSelected ? 0.95 : 0.85
      });

      const popupContent = buildIssuePopupHtml(issue, color);

      circleMarker.bindTooltip(
        buildIssueTooltipHtml(issue),
        { direction: 'top', offset: [0, -6] }
      );

      circleMarker.bindPopup(popupContent);

      circleMarker.on('click', () => {
        onSelectIssue(issue);
        if (issue.id === selectedIssueId) {
          map.setView([issue.lat, issue.lng], Math.max(map.getZoom(), 14), { animate: true });
        }
      });

      layerGroup.addLayer(circleMarker);
    });
  }, [issues, selectedIssueId, onSelectIssue, selectedCategoryFilter, displayMode]);

  // A restored or externally selected issue is focused once its map exists.
  // If filters hide it, keep the inspector open without panning to a hidden
  // marker. It will be focused when the matching marker becomes visible.
  const selectedMapIssue = issues.find(issue =>
    issue.id === selectedIssueId &&
    (selectedCategoryFilter === 'all' || issue.category === selectedCategoryFilter)
  );
  const focusId = selectedMapIssue?.id;
  const focusLat = selectedMapIssue?.lat;
  const focusLng = selectedMapIssue?.lng;
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusSelectedIssue || !focusId || focusLat === undefined || focusLng === undefined) return;
    map.setView([focusLat, focusLng], Math.max(map.getZoom(), 14), { animate: false });
  }, [focusSelectedIssue, focusId, focusLat, focusLng]);

  const categoryCounts = {
    all: issues.length,
    pothole: issues.filter(i => i.category === 'pothole').length,
    waterlogging: issues.filter(i => i.category === 'waterlogging').length,
    streetlight: issues.filter(i => i.category === 'streetlight').length,
    drainage: issues.filter(i => i.category === 'drainage').length,
    garbage: issues.filter(i => i.category === 'garbage').length,
  };

  return (
    <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-800/90 rounded-2xl shadow-2xl flex flex-col overflow-hidden h-[640px]">
      {/* Map Header & Controls */}
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-950/40">
        <div>
          <h2 className="text-sm font-extrabold text-slate-100 flex items-center gap-2">
            <Radio className="w-4 h-4 text-cyan-400 animate-pulse" /> Mumbai Live Spatial Map & Density Hotspots
          </h2>
          <p className="text-[11px] text-slate-400">MapTiler dark vector & hybrid tiles with zero-setup CARTO fallback</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800" aria-label="Base map">
            <button
              aria-pressed={mapStyle === 'dark'}
              onClick={() => setMapStyle('dark')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${mapStyle === 'dark' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Dark GIS
            </button>
            <button
              aria-pressed={mapStyle === 'satellite'}
              onClick={() => setMapStyle('satellite')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${mapStyle === 'satellite' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Hybrid Satellite
            </button>
          </div>
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800" role="group" aria-label="Incident layer display">
            {([
              { key: 'pins', label: 'Pins', Icon: MapPin },
              { key: 'heatmap', label: 'Heatmap', Icon: Flame },
              { key: 'both', label: 'Both', Icon: Layers }
            ] as const).map(({ key, label, Icon }) => (
              <button
                key={key}
                type="button"
                aria-pressed={displayMode === key}
                onClick={() => setDisplayMode(key)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1 ${displayMode === key ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Category Filter Chips Bar */}
      <div className="px-5 py-2.5 bg-slate-950/80 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <span className="text-[10px] uppercase font-bold text-slate-500 mr-1">Filter:</span>
        {([
          { key: 'all', label: 'All Incidents', count: categoryCounts.all },
          { key: 'pothole', label: 'Potholes', count: categoryCounts.pothole },
          { key: 'waterlogging', label: 'Waterlogging', count: categoryCounts.waterlogging },
          { key: 'streetlight', label: 'Streetlights', count: categoryCounts.streetlight },
          { key: 'drainage', label: 'Drainage', count: categoryCounts.drainage },
          { key: 'garbage', label: 'Garbage', count: categoryCounts.garbage },
        ] as const).map((cat) => {
          const isActive = selectedCategoryFilter === cat.key;
          return (
            <button
              key={cat.key}
              aria-pressed={isActive}
              onClick={() => onCategoryChange(cat.key)}
              className={`px-3 py-1 rounded-xl text-xs font-medium whitespace-nowrap transition border flex items-center gap-1.5 ${
                isActive
                  ? 'bg-cyan-600 text-white border-cyan-400 shadow-md shadow-cyan-600/30'
                  : 'bg-slate-900 text-slate-400 border-slate-800 hover:bg-slate-800 hover:text-slate-200'
              }`}
            >
              <span>{cat.label}</span>
              <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${isActive ? 'bg-cyan-700 text-white' : 'bg-slate-950 text-slate-500'}`}>
                {cat.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Leaflet Map Canvas */}
      <div className="relative flex-1 w-full bg-slate-950">
        <div ref={mapContainerRef} className="w-full h-full z-10" />
      </div>

      {/* Bottom Live Ticker Strip */}
      <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-3">
        <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-400 font-bold uppercase tracking-wider text-[9px] border border-cyan-500/30 shrink-0">
          Live Ticker
        </span>
        <span className="truncate text-slate-300">
          • Recent Incident: {issues[0]?.title} reported at {issues[0]?.ward} ({issues[0]?.landmark}) • SWoC Contributor branch active.
        </span>
      </div>
    </div>
  );
};
