import {
  APPROXIMATE_BOUNDARY_GEOJSON,
  DATA_SOURCES,
} from '../config/dataSources';
import type {
  AnnualSummaryRow,
  BoundaryCollection,
  FilterState,
  ForestChangeCollection,
  ForestChangeFeature,
  ForestChangeProperties,
  ProbableCause,
  RadarStatus,
  SummaryStats,
} from '../types/monitoring';

export const MISSING_VALUE_LABEL = 'Data not available';

export interface BoundaryLoadResult {
  data: BoundaryCollection;
  isApproximate: boolean;
  sourceLabel: string;
}

export interface ChangesLoadResult {
  collection: ForestChangeCollection;
  features: ForestChangeFeature[];
  hasData: boolean;
  error: string | null;
}

export function getEffectiveYear(
  props?: ForestChangeProperties | null,
): string | null {
  const raw = props?.change_year ?? props?.year;
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  return trimmed !== '' ? trimmed : null;
}

export function getEffectiveAreaHa(
  props?: ForestChangeProperties | null,
): number | null {
  const raw = props?.area_ha ?? props?.area;
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  return null;
}

export function getEffectiveCauseRaw(
  props?: ForestChangeProperties | null,
): unknown {
  return props?.probable_cause ?? props?.presumed_cause;
}

export async function fetchBoundaryGeoJSON(): Promise<BoundaryLoadResult> {
  try {
    const response = await fetch(DATA_SOURCES.boundaryUrl, {
      cache: 'no-cache',
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const json = (await response.json()) as BoundaryCollection;
    if (
      json &&
      json.type === 'FeatureCollection' &&
      Array.isArray(json.features) &&
      json.features.length > 0
    ) {
      return {
        data: json,
        isApproximate: false,
        sourceLabel: 'Official / OSM district boundary loaded',
      };
    }
    throw new Error('Empty boundary GeoJSON');
  } catch {
    return {
      data: APPROXIMATE_BOUNDARY_GEOJSON,
      isApproximate: true,
      sourceLabel: 'Showing approximate boundary',
    };
  }
}

export function parseChangesGeoJSON(raw: unknown): ChangesLoadResult {
  const json = raw as ForestChangeCollection;
  if (!json || json.type !== 'FeatureCollection' || !Array.isArray(json.features)) {
    throw new Error('Invalid GeoJSON FeatureCollection structure');
  }
  return {
    collection: json,
    features: json.features,
    hasData: json.features.length > 0,
    error: null,
  };
}

export async function fetchChangesGeoJSON(): Promise<ChangesLoadResult> {
  try {
    const response = await fetch(DATA_SOURCES.changesUrl, {
      cache: 'no-cache',
    });
    if (!response.ok) {
      throw new Error(`Failed to load data source (HTTP ${response.status})`);
    }
    const json = await response.json();
    return parseChangesGeoJSON(json);
  } catch (err) {
    return {
      collection: { type: 'FeatureCollection', features: [] },
      features: [],
      hasData: false,
      error:
        err instanceof Error
          ? err.message
          : 'An error occurred while loading change polygons',
    };
  }
}

export function normalizeRadarStatus(raw: unknown): RadarStatus | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  if (
    v === 'confirmed' ||
    v === 'tasdiqlangan' ||
    v === 'radar bilan tasdiqlangan' ||
    v === 'verified'
  ) {
    return 'confirmed';
  }
  if (v === 'uncertain' || v === 'noaniq' || v === 'ambiguous') {
    return 'uncertain';
  }
  if (
    v === 'unverified' ||
    v === 'tekshirilmagan' ||
    v === 'not_verified' ||
    v === 'pending'
  ) {
    return 'unverified';
  }
  return null;
}

export function formatRadarStatusLabel(raw: unknown): string {
  const status = normalizeRadarStatus(raw);
  if (status === 'confirmed') return 'Radar Confirmed';
  if (status === 'uncertain') return 'Uncertain';
  if (status === 'unverified') return 'Unverified';
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  return MISSING_VALUE_LABEL;
}

export function normalizeProbableCause(raw: unknown): ProbableCause | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  if (!v) return null;
  if (v === 'fire' || v === 'wildfire' || v === 'yongin' || v === 'yong‘in' || v === "yong'in") {
    return 'fire';
  }
  if (
    v === 'logging' ||
    v === 'cutting' ||
    v === 'kesish' ||
    v === 'daraxt kesish' ||
    v === 'deforestation'
  ) {
    return 'logging';
  }
  if (
    v === 'construction' ||
    v === 'recreation' ||
    v === 'qurilish' ||
    v === 'infrastructure'
  ) {
    return 'construction';
  }
  if (
    v === 'natural_degradation' ||
    v === 'natural degradation' ||
    v === 'degradation' ||
    v === 'tabiiy tanazzul'
  ) {
    return 'natural_degradation';
  }
  if (v === 'unknown' || v === 'noma’lum' || v === "noma'lum" || v === 'nomalum') {
    return 'unknown';
  }
  return null;
}

export function formatProbableCauseLabel(raw: unknown): string {
  const cause = normalizeProbableCause(raw);
  if (cause === 'fire') return 'Fire';
  if (cause === 'logging') return 'Logging';
  if (cause === 'construction') return 'Construction';
  if (cause === 'natural_degradation') return 'Natural Degradation';
  if (cause === 'unknown') return 'Unknown';
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  return MISSING_VALUE_LABEL;
}

export function getFeatureId(
  feature: ForestChangeFeature,
  index?: number,
): string {
  const propId = feature.properties?.id;
  if (propId !== undefined && propId !== null && String(propId).trim() !== '') {
    return String(propId);
  }
  if (feature.id !== undefined && feature.id !== null && String(feature.id).trim() !== '') {
    return String(feature.id);
  }
  if (typeof index === 'number') {
    return `Polygon #${index + 1}`;
  }
  return MISSING_VALUE_LABEL;
}

export function filterChangeFeatures(
  features: ForestChangeFeature[],
  filters: FilterState,
): ForestChangeFeature[] {
  if (features.length === 0) return [];

  const minArea =
    filters.minAreaHa.trim() !== '' ? Number(filters.minAreaHa) : null;
  const maxArea =
    filters.maxAreaHa.trim() !== '' ? Number(filters.maxAreaHa) : null;

  return features.filter((feature) => {
    const props = feature.properties ?? {};

    if (filters.year !== 'all') {
      const yearStr = getEffectiveYear(props) ?? '';
      if (yearStr !== filters.year) {
        return false;
      }
    }

    if (filters.persistenceFilter === 'persistent') {
      if (props.persistence_status !== 'persistent_2_summers') {
        return false;
      }
    } else if (filters.persistenceFilter === 'hansen_match') {
      if (!props.hansen_match) {
        return false;
      }
    } else if (filters.persistenceFilter === 'recent') {
      if (props.persistence_status !== 'recent_candidate') {
        return false;
      }
    }

    if (filters.radarStatus !== 'all') {
      const status = normalizeRadarStatus(props.radar_status);
      if (status !== filters.radarStatus) {
        return false;
      }
    }

    if (filters.probableCause !== 'all') {
      const cause = normalizeProbableCause(getEffectiveCauseRaw(props));
      if (cause !== filters.probableCause) {
        return false;
      }
    }

    const areaHa = getEffectiveAreaHa(props);
    if (minArea !== null && !Number.isNaN(minArea)) {
      if (areaHa === null || areaHa < minArea) return false;
    }

    if (maxArea !== null && !Number.isNaN(maxArea)) {
      if (areaHa === null || areaHa > maxArea) return false;
    }

    return true;
  });
}

export function computeSummaryStats(
  features: ForestChangeFeature[],
  hasLoadedDataset: boolean,
): SummaryStats {
  if (!hasLoadedDataset) {
    return {
      hasData: false,
      polygonCount: null,
      totalAreaHa: null,
      persistentCount: null,
      hansenMatchedCount: null,
      radarCheckedCount: null,
    };
  }

  let areaSum = 0;
  let hasAnyArea = false;
  let persistent = 0;
  let hansenMatched = 0;
  let radarChecked = 0;

  for (const feature of features) {
    const props = feature.properties ?? {};
    const areaHa = getEffectiveAreaHa(props);
    if (areaHa !== null) {
      areaSum += areaHa;
      hasAnyArea = true;
    }
    if (props.persistence_status === 'persistent_2_summers') {
      persistent += 1;
    }
    if (props.hansen_match) {
      hansenMatched += 1;
    }
    const status = normalizeRadarStatus(props.radar_status);
    if (status === 'confirmed' || status === 'uncertain') {
      radarChecked += 1;
    }
  }

  return {
    hasData: true,
    polygonCount: features.length,
    totalAreaHa: hasAnyArea ? areaSum : null,
    persistentCount: persistent,
    hansenMatchedCount: hansenMatched,
    radarCheckedCount: radarChecked,
  };
}

export function computeAnnualSummaryRows(
  features: ForestChangeFeature[],
  years: number[],
  hasLoadedDataset: boolean,
): AnnualSummaryRow[] {
  return years.map((yr) => {
    if (!hasLoadedDataset) {
      return {
        year: yr,
        polygonCount: null,
        totalAreaHa: null,
        persistentCount: null,
        hansenMatchedCount: null,
        loggingCount: null,
        fireCount: null,
        constructionCount: null,
        degradationCount: null,
        radarConfirmedCount: null,
      };
    }

    const matching = features.filter(
      (f) => getEffectiveYear(f.properties) === String(yr),
    );
    let areaSum = 0;
    let hasArea = false;
    let persistent = 0;
    let hansenMatched = 0;
    let logging = 0;
    let fire = 0;
    let construction = 0;
    let degradation = 0;
    let radarConfirmed = 0;

    for (const f of matching) {
      const areaHa = getEffectiveAreaHa(f.properties);
      if (areaHa !== null) {
        areaSum += areaHa;
        hasArea = true;
      }
      if (f.properties?.persistence_status === 'persistent_2_summers') {
        persistent += 1;
      }
      if (f.properties?.hansen_match) {
        hansenMatched += 1;
      }
      const cause = normalizeProbableCause(getEffectiveCauseRaw(f.properties));
      if (cause === 'logging') logging += 1;
      else if (cause === 'fire') fire += 1;
      else if (cause === 'construction') construction += 1;
      else if (cause === 'natural_degradation') degradation += 1;

      if (normalizeRadarStatus(f.properties?.radar_status) === 'confirmed') {
        radarConfirmed += 1;
      }
    }

    return {
      year: yr,
      polygonCount: matching.length,
      totalAreaHa: matching.length > 0 && hasArea ? areaSum : matching.length === 0 ? 0 : null,
      persistentCount: persistent,
      hansenMatchedCount: hansenMatched,
      loggingCount: logging,
      fireCount: fire,
      constructionCount: construction,
      degradationCount: degradation,
      radarConfirmedCount: radarConfirmed,
    };
  });
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function featuresToCsv(features: ForestChangeFeature[]): string {
  const headers = [
    'id',
    'change_year',
    'area_ha',
    'persistence_status',
    'hansen_match',
    'hansen_overlap_pct',
    'protected_area',
    'ndvi_2018',
    'ndvi_2019',
    'ndvi_2020',
    'ndvi_2021',
    'ndvi_2022',
    'ndvi_2023',
    'ndvi_2024',
    'ndvi_2025',
    'ndvi_before',
    'ndvi_after',
    'nbr_before',
    'nbr_after',
    'radar_status',
    'probable_cause',
    'cause_evidence',
    'confidence',
    'image_before_url',
    'image_after_url',
  ];

  const rows = features.map((f, idx) => {
    const p = f.properties ?? {};
    return [
      getFeatureId(f, idx),
      getEffectiveYear(p) ?? '',
      getEffectiveAreaHa(p) ?? '',
      p.persistence_status ?? '',
      p.hansen_match ?? '',
      p.hansen_overlap_pct ?? '',
      p.protected_area ?? '',
      p.ndvi_2018 ?? '',
      p.ndvi_2019 ?? '',
      p.ndvi_2020 ?? '',
      p.ndvi_2021 ?? '',
      p.ndvi_2022 ?? '',
      p.ndvi_2023 ?? '',
      p.ndvi_2024 ?? '',
      p.ndvi_2025 ?? '',
      p.ndvi_before ?? '',
      p.ndvi_after ?? '',
      p.nbr_before ?? '',
      p.nbr_after ?? '',
      p.radar_status ?? '',
      getEffectiveCauseRaw(p) ?? '',
      p.cause_evidence ?? '',
      p.confidence ?? '',
      p.image_before_url ?? '',
      p.image_after_url ?? '',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}

export function formatNumericValue(
  value: unknown,
  decimals = 2,
  suffix = '',
): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return MISSING_VALUE_LABEL;
  }
  const formatted = value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return suffix ? `${formatted} ${suffix}` : formatted;
}

export function formatIndexDelta(before: unknown, after: unknown): string | null {
  if (
    typeof before !== 'number' ||
    !Number.isFinite(before) ||
    typeof after !== 'number' ||
    !Number.isFinite(after)
  ) {
    return null;
  }
  const diff = after - before;
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toFixed(3)}`;
}

export function formatConfidence(value: unknown): string {
  if (value === null || value === undefined || String(value).trim() === '') {
    return MISSING_VALUE_LABEL;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value >= 0 && value <= 1) {
      return `${Math.round(value * 100)}%`;
    }
    return `${value.toFixed(0)}%`;
  }
  return String(value).trim();
}
