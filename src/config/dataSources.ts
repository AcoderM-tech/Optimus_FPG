import type { BoundaryCollection, FocusSubZone } from '../types/monitoring';

export const DATA_SOURCES = {
  /**
   * Bostanlyk district boundary (GeoJSON).
   * If this file is unavailable, the approximate fallback boundary below is used.
   */
  boundaryUrl: '/data/bostanlyk_boundary.geojson',

  /**
   * Forest change polygons endpoint (GeoJSON FeatureCollection).
   * Once analysis results are ready, populate this file or point this URL
   * to a static GeoJSON file or backend API endpoint.
   */
  changesUrl: '/data/forest_changes.geojson',

  /** Baseline reference year (Landsat / Sentinel-2) */
  baselineYear: 2018,

  /** Candidate analysis years following the 2018 baseline */
  candidateYears: [2019, 2020, 2021, 2022, 2023, 2024, 2025],

  /** Minimum target patch scale from Challenge 4 specification (hectares) */
  targetScaleMinHa: 0.1,
  targetScaleMaxHa: 0.5,

  /** Default map center [lat, lng] and zoom for Bostanlyk District */
  defaultCenter: [41.73, 70.38] as [number, number],
  defaultZoom: 9,
} as const;

/**
 * Challenge 4 focus sub-zones within Bostanlyk District.
 * Purely geographic navigation bookmarks (zero fabricated detections).
 */
export const FOCUS_SUBZONES: FocusSubZone[] = [
  {
    id: 'full',
    label: 'Full Bostanlyk District',
    shortLabel: 'Full District',
    description: 'Entire administrative boundary of Bostanlyk District',
    center: [41.73, 70.38],
    zoom: 9,
  },
  {
    id: 'charvak',
    label: 'Chimgan, Beldersay & Charvak Shore',
    shortLabel: 'Chimgan / Charvak',
    description:
      'Focus sub-zone: recreational construction footprint & road-adjacent pressure',
    center: [41.58, 70.02],
    zoom: 12,
  },
  {
    id: 'pskem',
    label: 'Pskem, Koksu & Chatkal Valleys',
    shortLabel: 'Pskem / Chatkal',
    description:
      'Focus sub-zone: Ugam-Chatkal valleys, remote slope logging & summer wildfire risk',
    center: [41.93, 70.64],
    zoom: 11,
  },
];

/**
 * Fallback approximate boundary used only when the boundary file cannot be loaded.
 */
export const APPROXIMATE_BOUNDARY_GEOJSON: BoundaryCollection = {
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: {
        name: 'Bostanlyk District (approximate boundary)',
        approximate: true,
      },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [69.59, 41.43],
            [69.78, 41.35],
            [70.23, 41.22],
            [70.49, 41.39],
            [70.61, 41.82],
            [70.86, 42.05],
            [71.27, 42.2],
            [71.06, 42.29],
            [70.66, 42.19],
            [70.21, 41.6],
            [69.96, 41.47],
            [69.59, 41.43],
          ],
        ],
      },
    },
  ],
};
