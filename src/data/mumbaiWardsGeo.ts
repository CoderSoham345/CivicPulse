export interface WardFeatureProperties {
  id: string;
  name: string;
  shortCode: string;
  leadContributor: string;
}

export interface WardGeoFeature {
  type: 'Feature';
  properties: WardFeatureProperties;
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
}

export interface WardFeatureCollection {
  type: 'FeatureCollection';
  features: WardGeoFeature[];
}

/**
 * Simplified Mumbai municipal ward boundary polygons (GeoJSON [lng, lat] coordinates)
 * aligned with MUMBAI_WARDS in seedIssues.ts.
 */
export const MUMBAI_WARDS_GEOJSON: WardFeatureCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        id: 'ward-t-mulund',
        name: 'T Ward (Mulund)',
        shortCode: 'T',
        leadContributor: 'Deepak Sawant',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [72.936, 19.160],
            [72.942, 19.186],
            [72.962, 19.190],
            [72.976, 19.182],
            [72.974, 19.162],
            [72.956, 19.156],
            [72.936, 19.160],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'ward-s-bhandup',
        name: 'S Ward (Bhandup)',
        shortCode: 'S-B',
        leadContributor: 'Rohan Mehta',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [72.922, 19.138],
            [72.926, 19.155],
            [72.946, 19.156],
            [72.956, 19.148],
            [72.952, 19.134],
            [72.932, 19.134],
            [72.922, 19.138],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'ward-s-powai',
        name: 'S Ward (Powai)',
        shortCode: 'S-P',
        leadContributor: 'Vikram Joshi',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [72.890, 19.114],
            [72.894, 19.135],
            [72.912, 19.138],
            [72.926, 19.132],
            [72.924, 19.112],
            [72.905, 19.108],
            [72.890, 19.114],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'ward-n-ghatkopar',
        name: 'N Ward (Ghatkopar)',
        shortCode: 'N',
        leadContributor: 'Neha Patil',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [72.895, 19.082],
            [72.898, 19.102],
            [72.916, 19.106],
            [72.930, 19.098],
            [72.928, 19.080],
            [72.908, 19.078],
            [72.895, 19.082],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'ward-l-kurla',
        name: 'L Ward (Kurla)',
        shortCode: 'L',
        leadContributor: 'Priya Deshmukh',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [72.866, 19.060],
            [72.868, 19.078],
            [72.885, 19.081],
            [72.895, 19.075],
            [72.893, 19.057],
            [72.875, 19.055],
            [72.866, 19.060],
          ],
        ],
      },
    },
    {
      type: 'Feature',
      properties: {
        id: 'ward-k-east',
        name: 'K East (Andheri)',
        shortCode: 'K-E',
        leadContributor: 'Sameer Khan',
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [72.820, 19.106],
            [72.824, 19.138],
            [72.852, 19.144],
            [72.880, 19.134],
            [72.878, 19.105],
            [72.845, 19.100],
            [72.820, 19.106],
          ],
        ],
      },
    },
  ],
};
