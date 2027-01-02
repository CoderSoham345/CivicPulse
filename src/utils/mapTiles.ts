import L from 'leaflet';

export const MUMBAI_CENTER: [number, number] = [19.1136, 72.9062];
export const MAP_API_KEY = import.meta.env.VITE_MAP_API_KEY || 'T7nf6Xv8AjTAihJA5Zad';
export const DARK_TILE_URL = `https://api.maptiler.com/maps/streets-v2-dark/256/{z}/{x}/{y}.png?key=${MAP_API_KEY}`;

const FALLBACK_TILE_URL = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';

/** Primary MapTiler dark tiles with a CARTO fallback. */
export function createDarkTileLayer(): L.TileLayer {
  const tileLayer = L.tileLayer(DARK_TILE_URL, {
    attribution: '&copy; MapTiler &copy; OpenStreetMap contributors',
    maxZoom: 19,
    errorTileUrl: FALLBACK_TILE_URL
  });

  tileLayer.on('tileerror', () => {
    tileLayer.setUrl(FALLBACK_TILE_URL);
  });

  return tileLayer;
}
