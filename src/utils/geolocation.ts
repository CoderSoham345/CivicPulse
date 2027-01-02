/**
 * Helpers for the map's "Locate Me" control.
 * Error codes mirror GeolocationPositionError: 1 = permission denied,
 * 2 = position unavailable, 3 = timeout.
 */
export function getGeolocationErrorMessage(code: number): string {
  switch (code) {
    case 1:
      return 'Location permission was denied, so I cannot centre the map on you. You can allow location access in your browser settings and try again.';
    case 3:
      return 'Finding your location timed out. Please check your connection and try again.';
    case 2:
    default:
      return 'Your current location is unavailable right now. Please try again in a moment.';
  }
}

export function formatAccuracy(accuracyMeters: number): string {
  if (!Number.isFinite(accuracyMeters) || accuracyMeters < 0) return 'accuracy unknown';
  if (accuracyMeters >= 1000) return `±${(accuracyMeters / 1000).toFixed(1)} km`;
  return `±${Math.round(accuracyMeters)} m`;
}
