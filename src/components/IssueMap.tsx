import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CivicIssue, IssueCategory } from '../types/issue';
import { Radio, Layers, Flame, MapPin } from 'lucide-react';

interface IssueMapProps {
  issues: CivicIssue[];
  selectedIssueId: string | null;
  onSelectIssue: (issue: CivicIssue) => void;
  selectedCategoryFilter: IssueCategory | 'all';
  onCategoryFilterChange: (category: IssueCategory | 'all') => void;
  isPickingLocation: boolean;
  onPickLocation: (lat: number, lng: number) => void;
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
  onSelectIssue,
  selectedCategoryFilter,
  onCategoryFilterChange,
  isPickingLocation,
  onPickLocation,
  pickedLocation
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const heatmapLayerRef = useRef<L.LayerGroup | null>(null);
  const pickedMarkerRef = useRef<L.Marker | null>(null);

  const [mapStyle, setMapStyle] = useState<'dark' | 'satellite' | 'heatmap'>('dark');

  const apiKey = import.meta.env.VITE_MAP_API_KEY || 'T7nf6Xv8AjTAihJA5Zad';

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const mumbaiCoords: [number, number] = [19.1136, 72.9062];
    const map = L.map(mapContainerRef.current, {
      center: mumbaiCoords,
      zoom: 12,
      zoomControl: false
    });

    // Primary MapTiler dark vector tile with CARTO fallback
    const tileUrl = `https://api.maptiler.com/maps/streets-v2-dark/256/{z}/{x}/{y}.png?key=${apiKey}`;
    const tileLayer = L.tileLayer(tileUrl, {
      attribution: '&copy; MapTiler &copy; OpenStreetMap contributors',
      maxZoom: 19,
      errorTileUrl: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    });

    tileLayer.on('tileerror', () => {
      // Graceful fallback to CARTO dark tiles
      tileLayer.setUrl('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png');
    });

    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;

    L.control.zoom({ position: 'topright' }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = layerGroup;

    const heatGroup = L.layerGroup().addTo(map);
    heatmapLayerRef.current = heatGroup;

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [apiKey]);

  // Handle Map Style Switcher (Dark / Satellite / Heatmap)
  useEffect(() => {
    const tileLayer = tileLayerRef.current;
    if (!tileLayer) return;

    if (mapStyle === 'satellite') {
      tileLayer.setUrl(`https://api.maptiler.com/maps/hybrid/256/{z}/{x}/{y}.jpg?key=${apiKey}`);
    } else {
      tileLayer.setUrl(`https://api.maptiler.com/maps/streets-v2-dark/256/{z}/{x}/{y}.png?key=${apiKey}`);
    }
  }, [mapStyle, apiKey]);

  // Handle Map click for location picking
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    map.off('click');
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (isPickingLocation) {
        onPickLocation(e.latlng.lat, e.latlng.lng);
      }
    });

    if (isPickingLocation) {
      map.getContainer().style.cursor = 'crosshair';
    } else {
      map.getContainer().style.cursor = '';
    }
  }, [isPickingLocation, onPickLocation]);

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

  useEffect(() => {
    const map = mapInstanceRef.current;
    const selectedIssue = issues.find(issue => issue.id === selectedIssueId);
    if (map && selectedIssue) {
      map.setView([selectedIssue.lat, selectedIssue.lng], Math.max(map.getZoom(), 14), { animate: false });
    }
  }, [selectedIssueId]);

  // Render markers & heatmap circles
  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    const heatGroup = heatmapLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layerGroup || !heatGroup || !map) return;

    layerGroup.clearLayers();
    heatGroup.clearLayers();

    const filtered = issues.filter(i => selectedCategoryFilter === 'all' || i.category === selectedCategoryFilter);

    filtered.forEach((issue) => {
      const isSelected = issue.id === selectedIssueId;
      const color = CATEGORY_COLORS[issue.category] || '#06b6d4';
      const radius = Math.max(8, Math.min(22, 8 + issue.upvotes / 3));

      // Heatmap view soft density circle
      if (mapStyle === 'heatmap' || issue.severity === 'critical') {
        const heatCircle = L.circle([issue.lat, issue.lng], {
          radius: issue.severity === 'critical' ? 800 : 400,
          color: color,
          fillColor: color,
          fillOpacity: 0.25,
          weight: 1
        });
        heatGroup.addLayer(heatCircle);
      }

      const circleMarker = L.circleMarker([issue.lat, issue.lng], {
        radius: isSelected ? radius + 5 : radius,
        fillColor: color,
        color: isSelected ? '#ffffff' : color,
        weight: isSelected ? 3 : 1.5,
        opacity: 1,
        fillOpacity: isSelected ? 0.95 : 0.85
      });

      const popupContent = `
        <div style="font-family: inherit; min-width: 220px; padding: 4px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
            <span style="font-size: 10px; text-transform: uppercase; font-weight: 700; color: ${color};">${issue.category}</span>
            <span style="font-size: 10px; padding: 2px 6px; border-radius: 9999px; background: rgba(255,255,255,0.1); color: #cbd5e1;">${issue.status}</span>
          </div>
          <h4 style="font-size: 13px; font-weight: 600; color: #f8fafc; margin: 0 0 4px 0;">${issue.title}</h4>
          <p style="font-size: 11px; color: #94a3b8; margin: 0 0 6px 0;">📍 ${issue.ward} • ${issue.landmark}</p>
          <div style="display: flex; justify-content: space-between; font-size: 11px; border-top: 1px solid rgba(255,255,255,0.1); pt: 4px;">
            <span style="color: #38bdf8; font-weight: 600;">▲ ${issue.upvotes} upvotes</span>
            <span style="color: #64748b;">Click to inspect</span>
          </div>
        </div>
      `;

      circleMarker.bindTooltip(
        `<div style="background: rgba(15, 23, 42, 0.95); color: #f8fafc; padding: 5px 10px; border-radius: 8px; font-size: 11px; border: 1px solid rgba(6, 182, 212, 0.4); font-weight: 600; box-shadow: 0 4px 12px rgba(0,0,0,0.5);">
          📍 ${issue.title} • ${issue.upvotes} ▲ • ${issue.severity.toUpperCase()}
        </div>`,
        { direction: 'top', offset: [0, -6] }
      );

      circleMarker.bindPopup(popupContent);

      circleMarker.on('click', () => {
        onSelectIssue(issue);
        map.setView([issue.lat, issue.lng], Math.max(map.getZoom(), 14), { animate: true });
      });

      layerGroup.addLayer(circleMarker);
    });
  }, [issues, selectedIssueId, onSelectIssue, selectedCategoryFilter, mapStyle]);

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

        {/* View Mode Switcher */}
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setMapStyle('dark')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${mapStyle === 'dark' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Dark GIS
            </button>
            <button
              onClick={() => setMapStyle('satellite')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${mapStyle === 'satellite' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Hybrid Satellite
            </button>
            <button
              onClick={() => setMapStyle('heatmap')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${mapStyle === 'heatmap' ? 'bg-cyan-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Heatmap View
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Chips Bar */}
      <div className="px-5 py-2.5 bg-slate-950/80 border-b border-slate-800/80 flex items-center gap-2 overflow-x-auto scrollbar-none">
        <span className="text-[10px] uppercase font-bold text-slate-500 mr-1">Filter:</span>
        {[
          { key: 'all', label: 'All Incidents', count: categoryCounts.all },
          { key: 'pothole', label: 'Potholes', count: categoryCounts.pothole },
          { key: 'waterlogging', label: 'Waterlogging', count: categoryCounts.waterlogging },
          { key: 'streetlight', label: 'Streetlights', count: categoryCounts.streetlight },
          { key: 'drainage', label: 'Drainage', count: categoryCounts.drainage },
          { key: 'garbage', label: 'Garbage', count: categoryCounts.garbage },
        ].map((cat) => {
          const isActive = selectedCategoryFilter === cat.key;
          return (
            <button
              key={cat.key}
              aria-pressed={isActive}
              onClick={() => onCategoryFilterChange(cat.key as IssueCategory | 'all')}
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

        {isPickingLocation && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-35 bg-cyan-600/95 backdrop-blur-md text-white px-5 py-2.5 rounded-full shadow-2xl border border-cyan-300/50 text-xs font-bold flex items-center gap-2 animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping"></span>
            Click anywhere on the Mumbai map to place your incident pin
          </div>
        )}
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
