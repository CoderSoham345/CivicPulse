import { MUMBAI_WARDS_GEOJSON, WardGeoFeature } from '../data/mumbaiWardsGeo';
import { calculateDistanceMeters } from './proximity';

/**
 * Ray-casting point-in-polygon check for a single GeoJSON linear ring ([lng, lat][]).
 */
export function isPointInRing(lat: number, lng: number, ring: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];

    const intersects =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;

    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Checks whether (lat, lng) lies inside a GeoJSON polygon (outer ring minus optional holes).
 */
export function isPointInPolygon(lat: number, lng: number, rings: [number, number][][]): boolean {
  if (rings.length === 0 || !isPointInRing(lat, lng, rings[0])) {
    return false;
  }
  for (let i = 1; i < rings.length; i++) {
    if (isPointInRing(lat, lng, rings[i])) {
      return false;
    }
  }
  return true;
}

/**
 * Computes the arithmetic centroid of a GeoJSON ring as { lat, lng }.
 */
export function getRingCentroid(ring: [number, number][]): { lat: number; lng: number } {
  if (ring.length === 0) return { lat: 19.1136, lng: 72.9062 };
  // Exclude duplicate closing vertex if present
  const count =
    ring.length > 1 &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.length - 1
      : ring.length;

  let sumLng = 0;
  let sumLat = 0;
  for (let i = 0; i < count; i++) {
    sumLng += ring[i][0];
    sumLat += ring[i][1];
  }
  return { lat: sumLat / count, lng: sumLng / count };
}

export interface WardMatchResult {
  ward: string;
  exactMatch: boolean;
}

/**
 * Resolves the Mumbai ward name for a (lat, lng) coordinate pair using point-in-polygon
 * containment, falling back to the nearest ward centroid if outside simplified borders.
 */
export function findWardByCoordinates(
  lat: number,
  lng: number,
  features: WardGeoFeature[] = MUMBAI_WARDS_GEOJSON.features
): WardMatchResult {
  for (const feature of features) {
    if (isPointInPolygon(lat, lng, feature.geometry.coordinates)) {
      return { ward: feature.properties.name, exactMatch: true };
    }
  }

  let nearestWard = features[0]?.properties.name ?? 'S Ward (Powai)';
  let minDistance = Infinity;

  for (const feature of features) {
    const centroid = getRingCentroid(feature.geometry.coordinates[0] ?? []);
    const dist = calculateDistanceMeters(lat, lng, centroid.lat, centroid.lng);
    if (dist < minDistance) {
      minDistance = dist;
      nearestWard = feature.properties.name;
    }
  }

  return { ward: nearestWard, exactMatch: false };
}
