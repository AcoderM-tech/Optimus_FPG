import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navbar } from './components/Navbar';
import { DATA_SOURCES } from './config/dataSources';
import {
  computeSummaryStats,
  fetchBoundaryGeoJSON,
  fetchChangesGeoJSON,
  filterChangeFeatures,
  getEffectiveYear,
  getFeatureId,
  parseChangesGeoJSON,
  type BoundaryLoadResult,
} from './data/changesLoader';
import { AboutPage } from './pages/AboutPage';
import { MapPage } from './pages/MapPage';
import { MethodologyPage } from './pages/MethodologyPage';
import type {
  ActivePage,
  FilterState,
  ForestChangeFeature,
  LayerVisibility,
} from './types/monitoring';

const INITIAL_FILTERS: FilterState = {
  year: 'all',
  persistenceFilter: 'all',
  radarStatus: 'all',
  probableCause: 'all',
  minAreaHa: '',
  maxAreaHa: '',
};

const INITIAL_LAYERS: LayerVisibility = {
  basemap: 'topo',
  boundary: true,
  changes: true,
  treeCoverMask: false,
};

function getPageFromHash(): ActivePage {
  const hash = window.location.hash.toLowerCase();
  if (hash.includes('methodology') || hash.includes('metodologiya')) {
    return 'methodology';
  }
  if (hash.includes('about') || hash.includes('loyiha-haqida')) {
    return 'about';
  }
  return 'map';
}

function getHashForPage(page: ActivePage): string {
  if (page === 'methodology') return '#/methodology';
  if (page === 'about') return '#/about';
  return '#/map';
}

export function App() {
  const [activePage, setActivePage] = useState<ActivePage>(() =>
    getPageFromHash(),
  );
  const [boundaryState, setBoundaryState] = useState<BoundaryLoadResult>({
    data: { type: 'FeatureCollection', features: [] },
    isApproximate: false,
    sourceLabel: 'Loading...',
  });

  const [defaultFeatures, setDefaultFeatures] = useState<ForestChangeFeature[]>(
    [],
  );
  const [defaultHasData, setDefaultHasData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [uploadedFeatures, setUploadedFeatures] = useState<
    ForestChangeFeature[] | null
  >(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<FilterState>(INITIAL_FILTERS);
  const [layers, setLayers] = useState<LayerVisibility>(INITIAL_LAYERS);
  const [selectedFeature, setSelectedFeature] =
    useState<ForestChangeFeature | null>(null);

  // Sync hash navigation
  useEffect(() => {
    const onHashChange = () => setActivePage(getPageFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleNavigate = useCallback((page: ActivePage) => {
    setActivePage(page);
    const nextHash = getHashForPage(page);
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  // Load boundary and change polygons GeoJSON on mount
  useEffect(() => {
    let cancelled = false;

    fetchBoundaryGeoJSON().then((res) => {
      if (!cancelled) {
        setBoundaryState(res);
      }
    });

    fetchChangesGeoJSON().then((res) => {
      if (!cancelled) {
        setDefaultFeatures(res.features);
        setDefaultHasData(res.hasData);
        setLoadError(res.error);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleUploadGeoJSON = useCallback(async (file: File) => {
    setUploadError(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const result = parseChangesGeoJSON(parsed);
      setUploadedFeatures(result.features);
      setUploadedFileName(file.name);
      setSelectedFeature(null);
      setLayers((prev) => ({ ...prev, changes: true }));
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? `Could not load GeoJSON: ${err.message}`
          : 'Invalid GeoJSON file',
      );
    }
  }, []);

  const handleClearUploaded = useCallback(() => {
    setUploadedFeatures(null);
    setUploadedFileName(null);
    setUploadError(null);
    setSelectedFeature(null);
  }, []);

  const allFeatures = uploadedFeatures ?? defaultFeatures;
  const hasChangesData =
    uploadedFeatures !== null ? uploadedFeatures.length > 0 : defaultHasData;

  // Available years combine configured candidate years + any years in loaded GeoJSON
  const availableYears = useMemo(() => {
    const yearSet = new Set<number>(DATA_SOURCES.candidateYears);
    for (const f of allFeatures) {
      const rawYear = getEffectiveYear(f.properties);
      if (rawYear !== null) {
        const parsed = Number(rawYear);
        if (Number.isInteger(parsed) && parsed > DATA_SOURCES.baselineYear) {
          yearSet.add(parsed);
        }
      }
    }
    return Array.from(yearSet).sort((a, b) => a - b);
  }, [allFeatures]);

  const filteredFeatures = useMemo(
    () => filterChangeFeatures(allFeatures, filters),
    [allFeatures, filters],
  );

  // Derive currently visible selected feature without effect-driven setState
  const visibleSelectedFeature = useMemo(() => {
    if (!selectedFeature) return null;
    const selectedId = getFeatureId(selectedFeature);
    return filteredFeatures.find((f) => getFeatureId(f) === selectedId) ?? null;
  }, [filteredFeatures, selectedFeature]);

  const stats = useMemo(
    () => computeSummaryStats(filteredFeatures, hasChangesData),
    [filteredFeatures, hasChangesData],
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#F6F8F5] text-[#23312C]">
      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        hasData={hasChangesData}
        totalPolygons={allFeatures.length}
      />

      {activePage === 'map' && (
        <MapPage
          boundary={boundaryState.data}
          boundaryIsApproximate={boundaryState.isApproximate}
          boundarySourceLabel={boundaryState.sourceLabel}
          filteredFeatures={filteredFeatures}
          totalFeaturesCount={allFeatures.length}
          hasChangesData={hasChangesData}
          availableYears={availableYears}
          stats={stats}
          filters={filters}
          onFiltersChange={setFilters}
          onResetFilters={() => setFilters(INITIAL_FILTERS)}
          layers={layers}
          onLayersChange={setLayers}
          selectedFeature={visibleSelectedFeature}
          onSelectFeature={setSelectedFeature}
          loadError={loadError}
          onUploadGeoJSON={handleUploadGeoJSON}
          uploadedFileName={uploadedFileName}
          uploadError={uploadError}
          onClearUploaded={handleClearUploaded}
        />
      )}

      {activePage === 'methodology' && <MethodologyPage />}

      {activePage === 'about' && (
        <AboutPage onOpenMap={() => handleNavigate('map')} />
      )}
    </div>
  );
}

export default App;
