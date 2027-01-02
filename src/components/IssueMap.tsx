import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { CivicIssue } from '../types/issue';
import type { CategoryFilter } from '../utils/viewState';
import { Radio, Layers, Flame, MapPin, WifiOff, Crosshair, Map as MapIcon } from 'lucide-react';
import { getHeatmapPoints, WeightedHeatmapLayer } from '../utils/heatmap';
import { buildIssuePopupHtml, buildIssueTooltipHtml, escapeHtml } from '../utils/sanitize';
import { MUMBAI_WARDS_GEOJSON, WardFeatureProperties } from '../data/mumbaiWardsGeo';
import { computeWardMetrics, getWardChoroplethColor } from '../utils/wardMetrics';
import { EmptyState } from './EmptyState';
import { groupNearby, type ViewportBounds } from '../utils/viewport';
import { formatAccuracy, getGeolocationErrorMessage } from '../utils/geolocation';
import { buildInspectionRoute } from '../utils/inspectionRoute';
import { TourControls } from './TourControls';
import { MAP_API_KEY } from '../utils/mapTiles';

interface IssueMapProps {
  issues: CivicIssue[];
  allIssues?: CivicIssue[];
  selectedIssueId: string | null;
  selectedWard?: string;
  onSelectWard?: (ward: string) => void;
  focusSelectedIssue: boolean;
  selectedCategoryFilter: CategoryFilter;
  onCategoryChange: (category: CategoryFilter) => void;
  onSelectIssue: (issue: CivicIssue) => void;
  isPickingLocation: boolean;
  onPickLocation: (lat: number, lng: number) => void;
  pickedLocation?: { lat: number; lng: number } | null;
  isOnline?: boolean;
  viewportBounds: ViewportBounds | null;
  onSearchArea: (bounds: ViewportBounds | null) => void;
  onResetFilters: () => void;
}

const matchesCategory = (issue: CivicIssue, filter: CategoryFilter) =>
  filter === 'all' || issue.category === filter;

const MUMBAI_CENTER: [number, number] = [19.1136, 72.9062];

const CATEGORY_COLORS: Record<string, string> = {
  pothole: '#f59e0b',     // Amber
  waterlogging: '#2563eb', // Electric Blue
  streetlight: '#eab308',  // Soft Yellow
  drainage: '#a855f7',     // Violet
  garbage: '#10b981'       // Emerald
};

export const IssueMap: React.FC<IssueMapProps> = ({
  issues,
  allIssues,
  selectedIssueId,
  selectedWard = 'All Wards',
  onSelectWard,
  focusSelectedIssue,
  selectedCategoryFilter,
  onCategoryChange,
  onSelectIssue,
  isPickingLocation,
  onPickLocation,
  pickedLocation,
  isOnline = true,
  viewportBounds,
  onSearchArea,
  onResetFilters
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const wardGeoLayerRef = useRef<L.GeoJSON<WardFeatureProperties> | null>(null);
  const heatmapLayerRef = useRef<WeightedHeatmapLayer | null>(null);
  const pickedMarkerRef = useRef<L.Marker | null>(null);
  const userLocationLayerRef = useRef<L.LayerGroup | null>(null);
  const tourLayerRef = useRef<L.LayerGroup | null>(null);
  const tileFallbackAttemptedRef = useRef(false);
  const isOnlineRef = useRef(isOnline);
  const wasOfflineRef = useRef(!isOnline);
  const activeTileUrlRef = useRef<string | null>(null);

  const [areaChanged, setAreaChanged] = useState(false);
  const [zoom, setZoom] = useState(12);
  const initialBounds = useRef(viewportBounds);
  const [mapStyle, setMapStyle] = useState<'dark' | 'satellite'>('dark');
  const [displayMode, setDisplayMode] = useState<'pins' | 'heatmap' | 'both'>('both');
  const [tilesUnavailable, setTilesUnavailable] = useState(false);
  const [showWardChoropleth, setShowWardChoropleth] = useState<boolean>(true);
  const [isLocating, setIsLocating] = useState(false);
  const [locationToast, setLocationToast] = useState<string | null>(null);

  // Auto-dismiss the location toast; it never blocks the map.
  useEffect(() => {
    if (!locationToast) return;
    const timer = window.setTimeout(() => setLocationToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [locationToast]);

  const apiKey = MAP_API_KEY;
  const getTileUrl = (style: 'dark' | 'satellite') =>
    style === 'satellite'
      ? `https://api.maptiler.com/maps/hybrid/256/{z}/{x}/{y}.jpg?key=${apiKey}`
      : `https://api.maptiler.com/maps/streets-v2-dark/256/{z}/{x}/{y}.png?key=${apiKey}`;

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: MUMBAI_CENTER,
      zoom: 12,
      zoomControl: false
    });

    // Primary MapTiler dark vector tile with single graceful CARTO fallback
    const tileUrl = getTileUrl('dark');
    activeTileUrlRef.current = tileUrl;
    const tileLayer = L.tileLayer(tileUrl, {
      attribution: '&copy; MapTiler &copy; OpenStreetMap contributors',
      maxZoom: 19,
    });

    tileLayer.on('tileload', () => {
      setTilesUnavailable(false);
    });

    tileLayer.on('tileerror', () => {
      if (!isOnlineRef.current) {
        setTilesUnavailable(true);
        return;
      }
      if (!tileFallbackAttemptedRef.current) {
        tileFallbackAttemptedRef.current = true;
        const fallbackUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
        activeTileUrlRef.current = fallbackUrl;
        tileLayer.setUrl(fallbackUrl);
        return;
      }
      setTilesUnavailable(true);
    });

    tileLayer.addTo(map);
    tileLayerRef.current = tileLayer;

    L.control.zoom({ position: 'topright' }).addTo(map);

    const layerGroup = L.layerGroup().addTo(map);
    markersLayerRef.current = layerGroup;

    const heatLayer = new WeightedHeatmapLayer().addTo(map);
    heatmapLayerRef.current = heatLayer;

    if (initialBounds.current) {
      const { south, west, north, east } = initialBounds.current;
      map.fitBounds([[south, west], [north, east]], { animate: false });
    }
    setZoom(map.getZoom());
    map.on('moveend', () => {
      setZoom(map.getZoom());
      setAreaChanged(true);
    });
    mapInstanceRef.current = map;

    return () => {
      userLocationLayerRef.current?.remove();
      userLocationLayerRef.current = null;
      wardGeoLayerRef.current?.remove();
      wardGeoLayerRef.current = null;
      map.remove();
      mapInstanceRef.current = null;
      tileLayerRef.current = null;
      activeTileUrlRef.current = null;
    };
  }, [apiKey]);

  // Synchronize base map style and connectivity state without duplicate setUrl() calls
  useEffect(() => {
    isOnlineRef.current = isOnline;
    if (!isOnline) {
      wasOfflineRef.current = true;
      setTilesUnavailable(true);
      return;
    }

    const tileLayer = tileLayerRef.current;
    if (!tileLayer) return;

    const reconnecting = wasOfflineRef.current;
    wasOfflineRef.current = false;

    const nextUrl = getTileUrl(mapStyle);
    tileFallbackAttemptedRef.current = false;
    setTilesUnavailable(false);

    if (activeTileUrlRef.current !== nextUrl) {
      activeTileUrlRef.current = nextUrl;
      tileLayer.setUrl(nextUrl);
    } else if (reconnecting) {
      tileLayer.redraw();
    }
  }, [isOnline, mapStyle, apiKey]);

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

  // Render Mumbai Ward GeoJSON Choropleth Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (wardGeoLayerRef.current) {
      wardGeoLayerRef.current.remove();
      wardGeoLayerRef.current = null;
    }

    if (!showWardChoropleth) return;

    const metricsByWard = new Map(
      computeWardMetrics(allIssues ?? issues).map((m) => [m.ward, m])
    );

    const geoLayer = L.geoJSON<WardFeatureProperties>(
      MUMBAI_WARDS_GEOJSON as GeoJSON.FeatureCollection<GeoJSON.Polygon, WardFeatureProperties>,
      {
        style: (feature) => {
          const wardName = feature?.properties?.name ?? '';
          const metric = metricsByWard.get(wardName);
          const isSelected = selectedWard === wardName;
          const color = getWardChoroplethColor(metric?.healthScore ?? 100, metric?.total ?? 0);
          return {
            color: isSelected ? '#ffffff' : color,
            weight: isSelected ? 2.5 : 1.5,
            opacity: isSelected ? 0.95 : 0.65,
            fillColor: color,
            fillOpacity: isSelected ? 0.28 : 0.14,
            dashArray: isSelected ? undefined : '4 4',
          };
        },
        onEachFeature: (feature, layer) => {
          const wardName = feature.properties.name;
          const metric = metricsByWard.get(wardName);
          const health = metric?.healthScore ?? 100;
          const resolved = metric?.resolved ?? 0;
          const pending = metric?.pending ?? 0;

          layer.bindTooltip(
            `<div style="background: rgba(15, 23, 42, 0.95); color: #f8fafc; padding: 6px 10px; border-radius: 8px; font-size: 11px; border: 1px solid rgba(6, 182, 212, 0.35);">
              <div style="font-weight: 700; color: #38bdf8;">${escapeHtml(wardName)}</div>
              <div>Health: <strong>${health}%</strong> • ${resolved} resolved • ${pending} pending</div>
            </div>`,
            { sticky: true }
          );

          layer.on('click', (e: L.LeafletMouseEvent) => {
            if (isPickingLocation) return;
            L.DomEvent.stopPropagation(e);
            if (onSelectWard) {
              onSelectWard(selectedWard === wardName ? 'All Wards' : wardName);
            }
          });
        },
      }
    ).addTo(map);

    geoLayer.bringToBack();
    wardGeoLayerRef.current = geoLayer;
  }, [allIssues, issues, showWardChoropleth, selectedWard, onSelectWard, isPickingLocation]);

  // Render filtered pins and weighted heatmap points.
  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    const heatLayer = heatmapLayerRef.current;
    const map = mapInstanceRef.current;
    if (!layerGroup || !heatLayer || !map) return;

    layerGroup.clearLayers();

    const filtered = issues.filter(i => matchesCategory(i, selectedCategoryFilter));
    heatLayer.setPoints(displayMode === 'pins' ? [] : getHeatmapPoints(filtered));

    if (displayMode === 'heatmap') return;

    const groups = groupNearby(filtered, issue => map.project([issue.lat, issue.lng], zoom));
    groups.forEach(group => {
      if (group.length > 1) {
        const center: L.LatLngTuple = [
          group.reduce((sum, issue) => sum + issue.lat, 0) / group.length,
          group.reduce((sum, issue) => sum + issue.lng, 0) / group.length
        ];
        const label = group.length + (zoom >= map.getMaxZoom() ? ' incidents; inspect list' : ' incidents; zoom in to inspect');
        const icon = L.divIcon({
          className: 'incident-cluster',
          html: '<span style="display:grid;place-items:center;width:38px;height:38px;border:2px solid #67e8f9;border-radius:50%;background:#164e63;color:white;font-size:14px;font-weight:700;box-shadow:0 0 12px #0891b2">' + group.length + '</span>',
          iconSize: [38, 38], iconAnchor: [19, 19]
        });
        const marker = L.marker(center, { icon, title: label, alt: label, keyboard: true, bubblingMouseEvents: false });
        marker.on('add', () => {
          const element = marker.getElement();
          if (!element) return;
          element.setAttribute('aria-label', label);
          element.addEventListener('keydown', (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            event.stopPropagation();
            marker.fire('click');
          });
        });
        marker.on('click', () => {
          if (isPickingLocation) { onPickLocation(center[0], center[1]); return; }
          if (map.getZoom() < map.getMaxZoom()) {
            map.setView(center, Math.min(map.getMaxZoom(), map.getZoom() + 2));
          } else {
            // Coincident pins cannot separate by zooming; offer every incident.
            const list = document.createElement('div');
            group.forEach(issue => {
              const button = document.createElement('button');
              button.type = 'button';
              button.className = 'block text-left text-cyan-300 underline p-1';
              button.textContent = issue.title;
              button.addEventListener('click', () => { onSelectIssue(issue); map.closePopup(); });
              list.append(button);
            });
            L.popup().setLatLng(center).setContent(list).openOn(map);
          }
        });
        layerGroup.addLayer(marker);
        return;
      }
      const issue = group[0];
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
  }, [issues, selectedIssueId, onSelectIssue, selectedCategoryFilter, displayMode, zoom, isPickingLocation, onPickLocation]);

  // A restored or externally selected issue is focused once its map exists.
  // If filters hide it, keep the inspector open without panning to a hidden
  // marker. It will be focused when the matching marker becomes visible.
  const selectedMapIssue = issues.find(issue =>
    issue.id === selectedIssueId && matchesCategory(issue, selectedCategoryFilter)
  );
  const focusId = selectedMapIssue?.id;
  const focusLat = selectedMapIssue?.lat;
  const focusLng = selectedMapIssue?.lng;
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusSelectedIssue || !focusId || focusLat === undefined || focusLng === undefined) return;
    map.setView([focusLat, focusLng], Math.max(map.getZoom(), 14), {
      animate: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    });
  }, [focusSelectedIssue, focusId, focusLat, focusLng]);

  // "Locate Me": jump to the user's current position with an accuracy circle.
  const handleLocateMe = () => {
    const map = mapInstanceRef.current;
    if (!map || isLocating) return;
    if (!('geolocation' in navigator)) {
      setLocationToast('Location is not supported by this browser, so I cannot centre the map on you.');
      return;
    }
    setIsLocating(true);
    setLocationToast(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setIsLocating(false);
        const { latitude, longitude, accuracy } = position.coords;
        userLocationLayerRef.current?.remove();
        const layer = L.layerGroup();
        L.circle([latitude, longitude], {
          radius: accuracy,
          color: '#38bdf8',
          weight: 1,
          opacity: 0.7,
          fillColor: '#38bdf8',
          fillOpacity: 0.15,
          interactive: false
        }).addTo(layer);
        L.circleMarker([latitude, longitude], {
          radius: 8,
          color: '#ffffff',
          weight: 2,
          fillColor: '#2563eb',
          fillOpacity: 0.9
        })
          .bindTooltip(`Your location (${formatAccuracy(accuracy)})`, { direction: 'top', offset: [0, -6] })
          .addTo(layer);
        layer.addTo(map);
        userLocationLayerRef.current = layer;
        map.flyTo([latitude, longitude], Math.max(map.getZoom(), 15), { duration: 1.2 });
      },
      (error) => {
        setIsLocating(false);
        setLocationToast(getGeolocationErrorMessage(error.code));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  };

  const [tourActive, setTourActive] = useState(false);
  const [tourIndex, setTourIndex] = useState(0);
  const [tourPlaying, setTourPlaying] = useState(false);
  const [tourRoute, setTourRoute] = useState<CivicIssue[]>([]);

  const clearTourLayer = () => {
    tourLayerRef.current?.remove();
    tourLayerRef.current = null;
  };

  const exitTour = () => {
    setTourActive(false);
    setTourPlaying(false);
    setTourIndex(0);
    setTourRoute([]);
    clearTourLayer();
  };

  const startTour = () => {
    const map = mapInstanceRef.current;
    const center = map
      ? { lat: map.getCenter().lat, lng: map.getCenter().lng }
      : undefined;
    const route = buildInspectionRoute(issues, selectedIssueId, center);
    setTourRoute(route);
    setTourIndex(0);
    setTourPlaying(false);
    setTourActive(true);
    if (route[0]) onSelectIssue(route[0]);
  };

  const goToStop = (nextIndex: number) => {
    if (nextIndex < 0 || nextIndex >= tourRoute.length) return;
    setTourIndex(nextIndex);
    onSelectIssue(tourRoute[nextIndex]);
  };

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!tourActive || !map) {
      clearTourLayer();
      return;
    }
    clearTourLayer();
    const layer = L.layerGroup();
    const points = tourRoute.map(issue => [issue.lat, issue.lng] as [number, number]);
    if (points.length > 1) {
      L.polyline(points, {
        color: '#67e8f9',
        weight: 3,
        opacity: 0.85,
        dashArray: '6 8',
        interactive: false
      }).addTo(layer);
    }
    tourRoute.forEach((issue, index) => {
      L.circleMarker([issue.lat, issue.lng], {
        radius: index === tourIndex ? 9 : 6,
        color: '#ecfeff',
        weight: 2,
        fillColor: index === tourIndex ? '#0891b2' : '#155e75',
        fillOpacity: 0.95,
        interactive: false
      })
        .bindTooltip(String(index + 1), { permanent: true, direction: 'center', className: 'inspection-stop-label' })
        .addTo(layer);
    });
    layer.addTo(map);
    tourLayerRef.current = layer;
    const stop = tourRoute[tourIndex];
    if (stop) {
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      map.flyTo([stop.lat, stop.lng], Math.max(map.getZoom(), 14), {
        duration: reduceMotion ? 0 : 1.1,
        animate: !reduceMotion
      });
    }
    return () => {
      layer.remove();
      if (tourLayerRef.current === layer) tourLayerRef.current = null;
    };
  }, [tourActive, tourRoute, tourIndex]);

  useEffect(() => {
    if (!tourActive || !tourPlaying || tourRoute.length === 0) return;
    if (tourIndex >= tourRoute.length - 1) {
      setTourPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = tourIndex + 1;
      setTourIndex(next);
      onSelectIssue(tourRoute[next]);
    }, 2800);
    return () => window.clearTimeout(timer);
  }, [tourActive, tourPlaying, tourIndex, tourRoute, onSelectIssue]);

  const handleResetToMumbai = () => {
    mapInstanceRef.current?.flyTo(MUMBAI_CENTER, 12, { duration: 1.2 });
  };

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
            {isOnline ? (
              <>
                <Radio className="w-4 h-4 text-cyan-400 animate-pulse" /> Mumbai Live Spatial Map & Density Hotspots
              </>
            ) : (
              <>
                <WifiOff className="w-4 h-4 text-amber-400" /> Mumbai Spatial Map (Offline Local Data)
              </>
            )}
          </h2>
          <p className="text-[11px] text-slate-400">
            {isOnline
              ? 'MapTiler dark vector & hybrid tiles with zero-setup CARTO fallback'
              : 'Live map tiles unavailable offline — incident pins and local data remain usable'}
          </p>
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
          <button
            type="button"
            aria-pressed={showWardChoropleth}
            onClick={() => setShowWardChoropleth((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border inline-flex items-center gap-1.5 ${
              showWardChoropleth
                ? 'bg-cyan-600/20 text-cyan-300 border-cyan-500/40 shadow'
                : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" /> Wards
          </button>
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

        {(!isOnline || tilesUnavailable) && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute bottom-4 left-4 right-4 sm:right-auto sm:max-w-md z-30 bg-slate-950/90 backdrop-blur-md border border-amber-500/40 text-amber-200 px-3.5 py-2.5 rounded-xl shadow-2xl text-[11px] flex items-start gap-2.5"
          >
            <WifiOff className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-amber-300">
                {isOnline ? 'Live map tiles temporarily unavailable' : 'You are offline — live map tiles unavailable'}
              </p>
              <p className="text-slate-300 leading-snug mt-0.5">
                Locally saved incident pins, heatmap density, and report tools remain usable.
              </p>
            </div>
          </div>
        )}


        {!isPickingLocation && (areaChanged || viewportBounds) && (
          <div className="absolute top-3 left-3 right-12 z-30 flex flex-wrap items-center gap-2 pointer-events-none">
            {areaChanged && (
              <button type="button" className="pointer-events-auto bg-cyan-700 hover:bg-cyan-600 text-white text-xs font-bold px-3 py-2 rounded-xl shadow border border-cyan-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                onClick={() => {
                  const bounds = mapInstanceRef.current?.getBounds();
                  if (!bounds) return;
                  onSearchArea({ south: bounds.getSouth(), west: bounds.getWest(), north: bounds.getNorth(), east: bounds.getEast() });
                  setAreaChanged(false);
                }}>
                Search this area
              </button>
            )}
            {viewportBounds && (
              <button type="button" className="pointer-events-auto bg-slate-900 text-cyan-200 px-3 py-2 text-xs rounded-xl shadow border border-slate-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
                onClick={() => { onSearchArea(null); setAreaChanged(false); }}>Clear area filter</button>
            )}
          </div>
        )}

        <EmptyState
          show={!isPickingLocation && !issues.some(i => matchesCategory(i, selectedCategoryFilter))}
          onReset={onResetFilters}
          className="absolute inset-0 z-20 flex items-center p-4 pointer-events-none"
        />
        {!tourActive && !isPickingLocation && (
          <button
            type="button"
            onClick={startTour}
            aria-label="Start route inspection of critical and high incidents"
            className="absolute top-3 right-3 z-30 inline-flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md hover:bg-slate-800 text-cyan-200 text-xs font-bold px-3 py-2 rounded-xl shadow-2xl border border-cyan-500/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            Inspect route
          </button>
        )}
        {tourActive && (
          <TourControls
            index={tourIndex}
            total={tourRoute.length}
            playing={tourPlaying}
            title={tourRoute[tourIndex]?.title ?? ''}
            onPrevious={() => goToStop(tourIndex - 1)}
            onNext={() => goToStop(tourIndex + 1)}
            onTogglePlay={() => setTourPlaying(playing => !playing)}
            onExit={exitTour}
          />
        )}

        {/* Floating locate / reset controls */}
        <div className="absolute bottom-10 right-4 z-30 flex flex-col items-end gap-2">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={isLocating}
            aria-label="Locate me: centre the map on my current location"
            className="inline-flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md hover:bg-slate-800 disabled:opacity-60 disabled:cursor-wait text-cyan-200 text-xs font-bold px-3 py-2 rounded-xl shadow-2xl border border-cyan-500/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            <Crosshair className={`w-4 h-4 ${isLocating ? 'animate-spin' : ''}`} />
            {isLocating ? 'Locating…' : 'Locate Me'}
          </button>
          <button
            type="button"
            onClick={handleResetToMumbai}
            aria-label="Reset to Mumbai Center"
            className="inline-flex items-center gap-1.5 bg-slate-950/90 backdrop-blur-md hover:bg-slate-800 text-slate-300 text-[11px] font-semibold px-3 py-1.5 rounded-xl shadow-2xl border border-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
          >
            Reset to Mumbai Center
          </button>
        </div>
        {locationToast && (
          <div
            role="status"
            aria-live="polite"
            className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2rem)] max-w-sm bg-slate-950/95 backdrop-blur-md border border-amber-500/40 text-amber-100 px-3.5 py-2.5 rounded-xl shadow-2xl text-[11px] flex items-start gap-2"
          >
            <p className="flex-1 leading-snug">{locationToast}</p>
            <button
              type="button"
              onClick={() => setLocationToast(null)}
              aria-label="Dismiss location message"
              className="shrink-0 text-amber-300 hover:text-white font-bold px-1"
            >
              ×
            </button>
          </div>
        )}
        {isPickingLocation && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-35 bg-cyan-600/95 backdrop-blur-md text-white px-5 py-2.5 rounded-full shadow-2xl border border-cyan-300/50 text-xs font-bold flex items-center gap-2 animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-white animate-ping"></span>
            Click anywhere on the Mumbai map to place your incident pin
          </div>
        )}
      </div>

      {/* Bottom Live Ticker Strip */}
      <div className="px-4 py-2.5 bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-3">
        <span
          className={`px-2 py-0.5 rounded font-bold uppercase tracking-wider text-[9px] border shrink-0 ${
            isOnline
              ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30'
              : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
          }`}
        >
          {isOnline ? 'Live Ticker' : 'Local Data'}
        </span>
        <span className="truncate text-slate-300">
          {issues.length ? '• Recent Incident: ' + issues[0].title + ' reported at ' + issues[0].ward + ' (' + issues[0].landmark + ')' : 'No incidents match the filters.'} • SWoC Contributor branch active.
        </span>
      </div>
    </div>
  );
};
