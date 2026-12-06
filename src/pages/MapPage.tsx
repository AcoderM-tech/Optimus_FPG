import { Map as MapIcon, SlidersHorizontal, Table2 } from 'lucide-react';
import { useState } from 'react';
import { BottomSheet } from '../components/BottomSheet';
import { FiltersPanel } from '../components/FiltersPanel';
import { MapView } from '../components/MapView';
import { PolygonDetailPanel } from '../components/PolygonDetailPanel';
import { SummaryCards } from '../components/SummaryCards';
import { SummaryTable } from '../components/SummaryTable';
import {
  computeAnnualSummaryRows,
  featuresToCsv,
  getFeatureId,
} from '../data/changesLoader';
import type {
  BoundaryCollection,
  FilterState,
  ForestChangeFeature,
  LayerVisibility,
  MapWorkspaceTab,
  SummaryStats,
} from '../types/monitoring';

interface MapPageProps {
  boundary: BoundaryCollection | null;
  boundaryIsApproximate: boolean;
  boundarySourceLabel: string;
  filteredFeatures: ForestChangeFeature[];
  totalFeaturesCount: number;
  hasChangesData: boolean;
  availableYears: number[];
  stats: SummaryStats;
  filters: FilterState;
  onFiltersChange: (next: FilterState) => void;
  onResetFilters: () => void;
  layers: LayerVisibility;
  onLayersChange: (next: LayerVisibility) => void;
  selectedFeature: ForestChangeFeature | null;
  onSelectFeature: (feature: ForestChangeFeature | null) => void;
  loadError: string | null;
  onUploadGeoJSON: (file: File) => void;
  uploadedFileName: string | null;
  uploadError: string | null;
  onClearUploaded: () => void;
}

export function MapPage({
  boundary,
  boundaryIsApproximate,
  boundarySourceLabel,
  filteredFeatures,
  totalFeaturesCount,
  hasChangesData,
  availableYears,
  stats,
  filters,
  onFiltersChange,
  onResetFilters,
  layers,
  onLayersChange,
  selectedFeature,
  onSelectFeature,
  loadError,
  onUploadGeoJSON,
  uploadedFileName,
  uploadError,
  onClearUploaded,
}: MapPageProps) {
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [workspaceTab, setWorkspaceTab] = useState<MapWorkspaceTab>('map');

  const selectedFeatureId = selectedFeature
    ? getFeatureId(selectedFeature)
    : null;

  const annualSummaryRows = computeAnnualSummaryRows(
    filteredFeatures,
    availableYears,
    hasChangesData,
  );

  const handleExportGeoJSON = () => {
    if (!hasChangesData || filteredFeatures.length === 0) return;
    const payload = {
      type: 'FeatureCollection',
      features: filteredFeatures,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/geo+json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bostanlyk_forest_changes_filtered.geojson';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCSV = () => {
    if (!hasChangesData || filteredFeatures.length === 0) return;
    const csv = featuresToCsv(filteredFeatures);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'bostanlyk_forest_changes_filtered.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-3.5 px-4 py-4 sm:px-6">
      {/* Summary KPI Cards above workspace */}
      <SummaryCards stats={stats} />

      {/* Workspace Toolbar: Mobile Filters Trigger + View Switcher (Map / Summary Table) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE3DD] bg-white px-3.5 py-2 text-xs font-semibold text-[#173D32] shadow-xs hover:bg-[#F6F8F5] focus:outline-none focus:ring-2 focus:ring-[#173D32]/30"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filters</span>
          </button>
          <span className="text-xs text-[#53635D]">
            {hasChangesData
              ? `${filteredFeatures.length} / ${totalFeaturesCount}`
              : 'No polygons'}
          </span>
        </div>

        <div className="hidden text-xs text-[#53635D] lg:block">
          Study Area:{' '}
          <span className="font-medium text-[#173D32]">
            Bostanlyk District (Tashkent Region)
          </span>{' '}
          · Scale target: 0.1–0.5 ha+ · Baseline: 2018
        </div>

        {/* View Switcher: Map View | Annual Summary Table */}
        <div
          role="tablist"
          aria-label="Workspace view"
          className="inline-flex items-center gap-1 rounded-xl border border-[#DCE3DD] bg-white p-1 shadow-xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'map'}
            onClick={() => setWorkspaceTab('map')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              workspaceTab === 'map'
                ? 'bg-[#173D32] text-white'
                : 'text-[#23312C] hover:bg-[#F6F8F5]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Map View</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceTab === 'table'}
            onClick={() => setWorkspaceTab('table')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              workspaceTab === 'table'
                ? 'bg-[#173D32] text-white'
                : 'text-[#23312C] hover:bg-[#F6F8F5]'
            }`}
          >
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Summary Table</span>
          </button>
        </div>
      </div>

      {/* Optional subtle load error banner (if fetch failed) */}
      {loadError && (
        <div
          role="status"
          className="rounded-xl border border-[#E5D2C1] bg-[#FBF6F1] px-4 py-2.5 text-xs text-[#7C4B27]"
        >
          Warning while reading data source: {loadError}. Running in empty
          skeleton mode.
        </div>
      )}

      {/* Main Workspace: Desktop Left Sidebar + Map/Table + Conditional Right Detail Panel */}
      <div className="flex flex-1 flex-col gap-4 lg:min-h-[560px] lg:flex-row lg:items-stretch">
        {/* Desktop Left Filters Sidebar (~300px) */}
        <aside
          aria-label="Filters panel"
          className="hidden w-[300px] shrink-0 rounded-2xl border border-[#DCE3DD] bg-white p-4 shadow-[0_1px_3px_rgba(23,61,50,0.05)] lg:block"
        >
          <FiltersPanel
            filters={filters}
            onChange={onFiltersChange}
            onReset={onResetFilters}
            availableYears={availableYears}
            hasData={hasChangesData}
            totalCount={totalFeaturesCount}
            filteredCount={filteredFeatures.length}
            onExportGeoJSON={handleExportGeoJSON}
            onExportCSV={handleExportCSV}
            onUploadGeoJSON={onUploadGeoJSON}
            uploadedFileName={uploadedFileName}
            uploadError={uploadError}
            onClearUploaded={onClearUploaded}
          />
        </aside>

        {/* Center Interactive Map OR Summary Table */}
        {workspaceTab === 'map' ? (
          <div className="h-[460px] w-full shrink-0 sm:h-[520px] lg:h-auto lg:min-h-[580px] lg:flex-1">
            <MapView
              boundary={boundary}
              boundaryIsApproximate={boundaryIsApproximate}
              boundarySourceLabel={boundarySourceLabel}
              features={filteredFeatures}
              hasChangesData={hasChangesData}
              selectedFeatureId={selectedFeatureId}
              onSelectFeature={onSelectFeature}
              layers={layers}
              onLayersChange={onLayersChange}
            />
          </div>
        ) : (
          <div className="w-full lg:flex-1">
            <SummaryTable rows={annualSummaryRows} hasData={hasChangesData} />
          </div>
        )}

        {/* Desktop Right Polygon Detail Panel (only rendered when a polygon is selected in map tab) */}
        {workspaceTab === 'map' && selectedFeature && (
          <aside
            aria-label="Polygon details"
            className="hidden w-[360px] shrink-0 overflow-hidden rounded-2xl border border-[#DCE3DD] bg-white shadow-[0_1px_4px_rgba(23,61,50,0.06)] lg:flex lg:flex-col"
          >
            <PolygonDetailPanel
              feature={selectedFeature}
              onClose={() => onSelectFeature(null)}
            />
          </aside>
        )}
      </div>

      {/* Mobile Filters Bottom Sheet */}
      <BottomSheet
        open={mobileFiltersOpen}
        onClose={() => setMobileFiltersOpen(false)}
        title="Analysis Filters"
        subtitle="Filter by year, Sentinel‑1 status, cause, and area"
      >
        <FiltersPanel
          filters={filters}
          onChange={onFiltersChange}
          onReset={onResetFilters}
          availableYears={availableYears}
          hasData={hasChangesData}
          totalCount={totalFeaturesCount}
          filteredCount={filteredFeatures.length}
          onExportGeoJSON={handleExportGeoJSON}
          onExportCSV={handleExportCSV}
          onUploadGeoJSON={onUploadGeoJSON}
          uploadedFileName={uploadedFileName}
          uploadError={uploadError}
          onClearUploaded={onClearUploaded}
          hideHeader
        />
      </BottomSheet>

      {/* Mobile Polygon Details Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedFeature)}
        onClose={() => onSelectFeature(null)}
        title={
          selectedFeature
            ? `Polygon: ${getFeatureId(selectedFeature)}`
            : 'Polygon Details'
        }
        subtitle="Attributes and evidence for the selected area"
      >
        {selectedFeature && (
          <PolygonDetailPanel
            feature={selectedFeature}
            onClose={() => onSelectFeature(null)}
            showHeaderClose={false}
          />
        )}
      </BottomSheet>
    </div>
  );
}
