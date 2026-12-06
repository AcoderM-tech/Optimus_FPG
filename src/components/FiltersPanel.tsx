import {
  Download,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useId, useRef, type ChangeEvent } from 'react';
import { DATA_SOURCES } from '../config/dataSources';
import type {
  FilterState,
  ProbableCause,
  RadarStatus,
} from '../types/monitoring';

interface FiltersPanelProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
  availableYears: number[];
  hasData: boolean;
  totalCount: number;
  filteredCount: number;
  onExportGeoJSON: () => void;
  onExportCSV: () => void;
  onUploadGeoJSON: (file: File) => void;
  uploadedFileName: string | null;
  uploadError: string | null;
  onClearUploaded: () => void;
  hideHeader?: boolean;
}

const RADAR_OPTIONS: Array<{ value: 'all' | RadarStatus; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'confirmed', label: 'Radar Confirmed' },
  { value: 'uncertain', label: 'Uncertain' },
  { value: 'unverified', label: 'Unverified' },
];

const CAUSE_OPTIONS: Array<{ value: 'all' | ProbableCause; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'logging', label: 'Logging' },
  { value: 'fire', label: 'Fire' },
  { value: 'construction', label: 'Construction' },
  { value: 'natural_degradation', label: 'Natural Degradation' },
  { value: 'unknown', label: 'Unknown' },
];

export function FiltersPanel({
  filters,
  onChange,
  onReset,
  availableYears,
  hasData,
  totalCount,
  filteredCount,
  onExportGeoJSON,
  onExportCSV,
  onUploadGeoJSON,
  uploadedFileName,
  uploadError,
  onClearUploaded,
  hideHeader = false,
}: FiltersPanelProps) {
  const baseId = useId();
  const yearId = `${baseId}-year`;
  const causeId = `${baseId}-cause`;
  const minAreaId = `${baseId}-min-area`;
  const maxAreaId = `${baseId}-max-area`;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const hasActiveFilters =
    filters.year !== 'all' ||
    filters.persistenceFilter !== 'all' ||
    filters.radarStatus !== 'all' ||
    filters.probableCause !== 'all' ||
    filters.minAreaHa.trim() !== '' ||
    filters.maxAreaHa.trim() !== '';

  const exportDisabled = !hasData || filteredCount === 0;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadGeoJSON(file);
    }
    e.target.value = '';
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      {(!hideHeader || hasActiveFilters) && (
        <div className="flex items-center justify-between gap-2">
          {!hideHeader ? (
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-[#173D32]" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-[#173D32]">
                Analysis Filters
              </h2>
            </div>
          ) : (
            <span className="text-xs text-[#53635D]">Active filters</span>
          )}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[#173D32] hover:bg-[#DCEBE1]/60 focus:outline-none focus:ring-2 focus:ring-[#173D32]/30"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      )}

      {/* Analysis Year */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={yearId}
            className="block text-xs font-semibold text-[#23312C]"
          >
            Analysis Year
          </label>
          <span className="rounded-md bg-[#DCEBE1] px-2 py-0.5 text-[11px] font-medium text-[#173D32]">
            {DATA_SOURCES.baselineYear} — baseline year
          </span>
        </div>
        <select
          id={yearId}
          value={filters.year}
          onChange={(e) => onChange({ ...filters, year: e.target.value })}
          className="w-full rounded-lg border border-[#CFD9D2] bg-white px-3 py-2 text-sm text-[#23312C] transition-colors focus:border-[#173D32] focus:outline-none focus:ring-2 focus:ring-[#173D32]/20"
        >
          <option value="all">All subsequent years (2019–2025)</option>
          {availableYears.map((yr) => (
            <option key={yr} value={String(yr)}>
              {yr} (vs. {DATA_SOURCES.baselineYear})
            </option>
          ))}
        </select>
        <p className="text-[11px] leading-relaxed text-[#53635D]">
          Changes are compared against the {DATA_SOURCES.baselineYear} mid-summer
          (July–August) forest mask.
        </p>
      </div>

      {/* Persistence & Inspector Priority */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${baseId}-persistence`}
          className="block text-xs font-semibold text-[#23312C]"
        >
          Persistence &amp; Hansen Priority
        </label>
        <select
          id={`${baseId}-persistence`}
          value={filters.persistenceFilter}
          onChange={(e) =>
            onChange({
              ...filters,
              persistenceFilter: e.target.value as FilterState['persistenceFilter'],
            })
          }
          className="w-full rounded-lg border border-[#CFD9D2] bg-white px-3 py-2 text-sm text-[#23312C] transition-colors focus:border-[#173D32] focus:outline-none focus:ring-2 focus:ring-[#173D32]/20"
        >
          <option value="all">All detected polygons</option>
          <option value="persistent">2-Summer Persistent (2019–2023)</option>
          <option value="hansen_match">Priority: Hansen GFC Match</option>
          <option value="recent">Recent Candidates (2024–2025)</option>
        </select>
      </div>

      {/* Radar Verification Status */}
      <fieldset className="space-y-1.5">
        <legend className="text-xs font-semibold text-[#23312C]">
          Verification Status (Sentinel‑1)
        </legend>
        <div className="grid grid-cols-1 gap-1.5">
          {RADAR_OPTIONS.map((opt) => {
            const active = filters.radarStatus === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  onChange({ ...filters, radarStatus: opt.value })
                }
                aria-pressed={active}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-[#173D32]/25 ${
                  active
                    ? 'border-[#173D32] bg-[#DCEBE1]/75 text-[#173D32]'
                    : 'border-[#E2E8E3] bg-white text-[#23312C] hover:border-[#C2D1C7] hover:bg-[#F6F8F5]'
                }`}
              >
                <span>{opt.label}</span>
                {active && (
                  <span
                    className="h-2 w-2 rounded-full bg-[#173D32]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Probable Cause */}
      <div className="space-y-1.5">
        <label
          htmlFor={causeId}
          className="block text-xs font-semibold text-[#23312C]"
        >
          Probable Cause
        </label>
        <select
          id={causeId}
          value={filters.probableCause}
          onChange={(e) =>
            onChange({
              ...filters,
              probableCause: e.target.value as FilterState['probableCause'],
            })
          }
          className="w-full rounded-lg border border-[#CFD9D2] bg-white px-3 py-2 text-sm text-[#23312C] transition-colors focus:border-[#173D32] focus:outline-none focus:ring-2 focus:ring-[#173D32]/20"
        >
          {CAUSE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Area Filter */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="block text-xs font-semibold text-[#23312C]">
            Area (hectares)
          </span>
          <span className="text-[11px] text-[#6B7A74]">
            Target: {DATA_SOURCES.targetScaleMinHa}–{DATA_SOURCES.targetScaleMaxHa} ha+
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor={minAreaId}
              className="mb-1 block text-[11px] text-[#53635D]"
            >
              Min (ha)
            </label>
            <input
              id={minAreaId}
              type="number"
              min="0"
              step="0.1"
              inputMode="decimal"
              placeholder="0.1"
              value={filters.minAreaHa}
              onChange={(e) =>
                onChange({ ...filters, minAreaHa: e.target.value })
              }
              className="w-full rounded-lg border border-[#CFD9D2] bg-white px-2.5 py-2 text-sm tabular-nums text-[#23312C] placeholder:text-[#7D8C86] focus:border-[#173D32] focus:outline-none focus:ring-2 focus:ring-[#173D32]/20"
            />
          </div>
          <div>
            <label
              htmlFor={maxAreaId}
              className="mb-1 block text-[11px] text-[#53635D]"
            >
              Max (ha)
            </label>
            <input
              id={maxAreaId}
              type="number"
              min="0"
              step="0.1"
              inputMode="decimal"
              placeholder="No limit"
              value={filters.maxAreaHa}
              onChange={(e) =>
                onChange({ ...filters, maxAreaHa: e.target.value })
              }
              className="w-full rounded-lg border border-[#CFD9D2] bg-white px-2.5 py-2 text-sm tabular-nums text-[#23312C] placeholder:text-[#7D8C86] focus:border-[#173D32] focus:outline-none focus:ring-2 focus:ring-[#173D32]/20"
            />
          </div>
        </div>
      </div>

      {/* Filter Result State */}
      <div
        className={`rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
          !hasData
            ? 'border-[#E6DDD3] bg-[#FBF8F4] text-[#5F4B3B]'
            : filteredCount === 0
              ? 'border-[#E6DDD3] bg-[#FBF8F4] text-[#7C4B27]'
              : 'border-[#CFE0D5] bg-[#F1F7F3] text-[#173D32]'
        }`}
        aria-live="polite"
      >
        {!hasData ? (
          <span>
            No polygon data is loaded yet. Filters are active, but no results
            are available to display.
          </span>
        ) : filteredCount === 0 ? (
          <span>
            No polygons out of {totalCount} match the selected filter criteria.
          </span>
        ) : (
          <span>
            Filter results: showing <strong>{filteredCount}</strong> of{' '}
            {totalCount} polygons.
          </span>
        )}
      </div>

      {/* Local GeoJSON Preview Loader */}
      <div className="space-y-2 border-t border-[#E6ECE7] pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#173D32]">
            Load GeoJSON Output
          </span>
          {uploadedFileName && (
            <button
              type="button"
              onClick={onClearUploaded}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium text-[#7C4B27] hover:bg-[#FBF4EE]"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              <span>Clear</span>
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".geojson,.json,application/geo+json,application/json"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Load local GeoJSON file"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#B7C9BE] bg-[#F6F8F5] px-3 py-2 text-xs font-semibold text-[#173D32] transition-colors hover:bg-[#DCEBE1]/60 focus:outline-none focus:ring-2 focus:ring-[#173D32]/30"
        >
          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {uploadedFileName ? 'Replace GeoJSON File' : 'Load Local GeoJSON'}
          </span>
        </button>

        {uploadedFileName && (
          <p className="truncate text-[11px] font-medium text-[#173D32]">
            Loaded: {uploadedFileName}
          </p>
        )}
        {uploadError && (
          <p className="text-[11px] leading-snug text-[#A4511B]">
            {uploadError}
          </p>
        )}
        {!uploadedFileName && !uploadError && (
          <p className="text-[11px] leading-snug text-[#6B7A74]">
            Preview your team’s generated GeoJSON layer locally in the browser.
          </p>
        )}
      </div>

      {/* Disabled / Active Exports */}
      <div className="space-y-2 border-t border-[#E6ECE7] pt-3">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={exportDisabled}
            onClick={onExportGeoJSON}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
              exportDisabled
                ? 'cursor-not-allowed border border-[#DCE3DD] bg-[#F2F5F2] text-[#7A8882]'
                : 'bg-[#173D32] text-white hover:bg-[#112E25] focus:outline-none focus:ring-2 focus:ring-[#173D32]/30'
            }`}
          >
            <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>GeoJSON</span>
          </button>
          <button
            type="button"
            disabled={exportDisabled}
            onClick={onExportCSV}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
              exportDisabled
                ? 'cursor-not-allowed border border-[#DCE3DD] bg-[#F2F5F2] text-[#7A8882]'
                : 'border border-[#173D32] bg-white text-[#173D32] hover:bg-[#DCEBE1]/40 focus:outline-none focus:ring-2 focus:ring-[#173D32]/30'
            }`}
          >
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>CSV</span>
          </button>
        </div>
        {exportDisabled && (
          <p className="text-[11px] leading-snug text-[#6B7A74]">
            {!hasData
              ? 'Exports are disabled: analysis polygons have not been loaded yet.'
              : 'At least one matching polygon is required to export.'}
          </p>
        )}
      </div>
    </div>
  );
}
