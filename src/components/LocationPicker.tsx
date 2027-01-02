import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Check, MapPin, X } from 'lucide-react';
import { createDarkTileLayer, MUMBAI_CENTER } from '../utils/mapTiles';

interface Location {
  lat: number;
  lng: number;
}

interface LocationPickerProps {
  initialLocation: Location | null;
  onConfirm: (location: Location) => void;
  onCancel: () => void;
}

const PIN_ICON = L.divIcon({
  className: 'location-picker-pin',
  html: '<div style="background:#06b6d4;width:22px;height:22px;border-radius:50%;border:3px solid white;box-shadow:0 0 20px #06b6d4;"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 11]
});

export const LocationPicker: React.FC<LocationPickerProps> = ({ initialLocation, onConfirm, onCancel }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  // Draft selection: the report form only changes once it is confirmed.
  const [selected, setSelected] = useState<Location | null>(initialLocation);

  // A modal <dialog> makes the dashboard behind it inert. Must run before the map is created.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: initialLocation ? [initialLocation.lat, initialLocation.lng] : MUMBAI_CENTER,
      zoom: initialLocation ? 15 : 12
    });
    createDarkTileLayer().addTo(map);
    map.getContainer().style.cursor = 'crosshair';
    map.on('click', (e: L.LeafletMouseEvent) => {
      const { lat, lng } = e.latlng.wrap();
      setSelected({ lat, lng });
    });
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // The initial location only positions the map when it opens.
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;

    if (markerRef.current) {
      markerRef.current.setLatLng([selected.lat, selected.lng]);
    } else {
      markerRef.current = L.marker([selected.lat, selected.lng], { icon: PIN_ICON }).addTo(map);
    }
  }, [selected]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="location-picker-title"
      // Escape cancels the picker without reaching the dashboard's own shortcuts.
      onKeyDown={(e) => {
        if (e.key === 'Escape') e.stopPropagation();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onCancel();
      }}
      className="fixed inset-0 m-0 flex h-dvh w-screen max-h-none max-w-none flex-col bg-slate-950 p-0 text-slate-100"
    >
      <header className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
        <MapPin className="h-5 w-5 shrink-0 text-cyan-400" />
        <div>
          <h2 id="location-picker-title" className="text-sm font-bold">Select incident location</h2>
          <p className="text-xs text-slate-400">Click anywhere on the map to select the incident location.</p>
        </div>
      </header>

      <div ref={mapContainerRef} className="min-h-0 w-full flex-1" />

      <footer className="flex flex-col gap-3 border-t border-slate-800 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-300" aria-live="polite">
          {selected
            ? `Selected: ${selected.lat.toFixed(5)}, ${selected.lng.toFixed(5)}`
            : 'No location selected yet.'}
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-500 px-5 py-2.5 text-sm font-bold text-slate-100 hover:bg-slate-800 sm:flex-none"
          >
            <X className="h-4 w-4" /> Cancel
          </button>
          <button
            type="button"
            disabled={!selected}
            onClick={() => selected && onConfirm(selected)}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40 sm:flex-none"
          >
            <Check className="h-4 w-4" /> Confirm Location
          </button>
        </div>
      </footer>
    </dialog>
  );
};
