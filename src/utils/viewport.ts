export interface ViewportBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export function withinViewport(point: { lat: number; lng: number }, bounds: ViewportBounds | null): boolean {
  if (!bounds) return true;
  if (!Number.isFinite(point.lat) || !Number.isFinite(point.lng)) return false;
  if (point.lat < bounds.south || point.lat > bounds.north) return false;
  const span = bounds.east - bounds.west;
  if (span >= 360) return true;
  // Leaflet can expose longitudes beyond ±180 when the map wraps.
  const offset = ((point.lng - bounds.west) % 360 + 360) % 360;
  return offset <= ((span % 360 + 360) % 360);
}

export function groupNearby<T>(items: readonly T[], project: (item: T) => { x: number; y: number }, radius = 44): T[][] {
  const groups: { center: { x: number; y: number }; items: T[] }[] = [];
  for (const item of items) {
    const point = project(item);
    let closest: typeof groups[number] | undefined;
    let distance = radius;
    for (const group of groups) {
      const candidate = Math.hypot(group.center.x - point.x, group.center.y - point.y);
      if (candidate <= distance) {
        closest = group;
        distance = candidate;
      }
    }
    if (closest) closest.items.push(item);
    else groups.push({ center: point, items: [item] });
  }
  return groups.map(group => group.items);
}
