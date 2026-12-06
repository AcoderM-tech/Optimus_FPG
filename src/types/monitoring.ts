import type { Feature, FeatureCollection, Geometry } from 'geojson';

export type ActivePage = 'map' | 'methodology' | 'about';
export type MapWorkspaceTab = 'map' | 'table';

export type RadarStatus = 'confirmed' | 'uncertain' | 'unverified';
export type ProbableCause =
  | 'fire'
  | 'logging'
  | 'construction'
  | 'natural_degradation'
  | 'unknown';
export type BasemapId = 'topo' | 'osm' | 'satellite' | 'none';

export type PersistenceStatus = 'persistent_2_summers' | 'recent_candidate';

export interface NdviSeriesPoint {
  year: number;
  ndvi: number | null;
}

export interface ForestChangeProperties {
  id?: string | number | null;
  change_year?: number | string | null;
  year?: number | string | null;
  change_month?: number | string | null;
  area_ha?: number | null;
  area?: number | null;
  ndvi_before?: number | null;
  ndvi_after?: number | null;
  nbr_before?: number | null;
  nbr_after?: number | null;
  ndbi_before?: number | null;
  ndbi_after?: number | null;
  ndvi_2018?: number | null;
  ndvi_2019?: number | null;
  ndvi_2020?: number | null;
  ndvi_2021?: number | null;
  ndvi_2022?: number | null;
  ndvi_2023?: number | null;
  ndvi_2024?: number | null;
  ndvi_2025?: number | null;
  persistence_status?: PersistenceStatus | string | null;
  hansen_match?: boolean | null;
  hansen_overlap_pct?: number | null;
  hansen_loss_years?: string | null;
  inspector_priority?: 'high' | 'medium' | 'standard' | string | null;
  protected_area?: string | null;
  radar_status?: string | null;
  probable_cause?: string | null;
  presumed_cause?: string | null;
  cause_evidence?: string | null;
  confidence?: number | string | null;
  image_before_url?: string | null;
  image_after_url?: string | null;
  elevation_m?: number | null;
  slope_deg?: number | null;
  road_distance_m?: number | null;
  [key: string]: unknown;
}

export type ForestChangeFeature = Feature<Geometry, ForestChangeProperties>;

export type ForestChangeCollection = FeatureCollection<
  Geometry,
  ForestChangeProperties
>;

export type BoundaryCollection = FeatureCollection<Geometry>;

export interface FilterState {
  year: string; // 'all' or year string e.g. '2021'
  persistenceFilter: 'all' | 'persistent' | 'hansen_match' | 'recent';
  radarStatus: 'all' | RadarStatus;
  probableCause: 'all' | ProbableCause;
  minAreaHa: string;
  maxAreaHa: string;
}

export interface LayerVisibility {
  basemap: BasemapId;
  boundary: boolean;
  changes: boolean;
  treeCoverMask: boolean;
}

export interface SummaryStats {
  hasData: boolean;
  polygonCount: number | null;
  totalAreaHa: number | null;
  persistentCount: number | null;
  hansenMatchedCount: number | null;
  radarCheckedCount: number | null;
}

export interface AnnualSummaryRow {
  year: number;
  polygonCount: number | null;
  totalAreaHa: number | null;
  persistentCount: number | null;
  hansenMatchedCount: number | null;
  loggingCount: number | null;
  fireCount: number | null;
  constructionCount: number | null;
  degradationCount: number | null;
  radarConfirmedCount: number | null;
}

export interface FocusSubZone {
  id: 'full' | 'charvak' | 'pskem';
  label: string;
  shortLabel: string;
  description: string;
  center: [number, number];
  zoom: number;
}
