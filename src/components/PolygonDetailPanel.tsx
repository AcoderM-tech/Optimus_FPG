import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileText,
  ImageOff,
  MapPin,
  Radar,
  Ruler,
  ShieldCheck,
  Trees,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { DATA_SOURCES } from '../config/dataSources';
import {
  formatConfidence,
  formatIndexDelta,
  formatNumericValue,
  formatProbableCauseLabel,
  formatRadarStatusLabel,
  getEffectiveAreaHa,
  getEffectiveCauseRaw,
  getEffectiveYear,
  getFeatureId,
  MISSING_VALUE_LABEL,
  normalizeRadarStatus,
} from '../data/changesLoader';
import type { ForestChangeFeature } from '../types/monitoring';
import { NdviTrajectoryChart } from './NdviTrajectoryChart';

interface PolygonDetailPanelProps {
  feature: ForestChangeFeature;
  onClose: () => void;
  showHeaderClose?: boolean;
}

export function PolygonDetailPanel({
  feature,
  onClose,
  showHeaderClose = true,
}: PolygonDetailPanelProps) {
  const props = feature.properties ?? {};
  const polygonId = getFeatureId(feature);
  const effectiveYear = getEffectiveYear(props);
  const yearLabel = effectiveYear
    ? props.change_month
      ? `${effectiveYear} (${props.change_month})`
      : effectiveYear
    : MISSING_VALUE_LABEL;

  const areaLabel = formatNumericValue(getEffectiveAreaHa(props), 2, 'ha');
  const radarStatus = normalizeRadarStatus(props.radar_status);
  const radarLabel = formatRadarStatusLabel(props.radar_status);
  const causeLabel = formatProbableCauseLabel(getEffectiveCauseRaw(props));
  const evidenceText =
    typeof props.cause_evidence === 'string' && props.cause_evidence.trim()
      ? props.cause_evidence.trim()
      : MISSING_VALUE_LABEL;
  const confidenceLabel = formatConfidence(props.confidence);

  const ndviDelta = formatIndexDelta(props.ndvi_before, props.ndvi_after);
  const nbrDelta = formatIndexDelta(props.nbr_before, props.nbr_after);
  const ndbiDelta = formatIndexDelta(props.ndbi_before, props.ndbi_after);
  const hasNdbi =
    typeof props.ndbi_before === 'number' || typeof props.ndbi_after === 'number';
  const eventYearNum = effectiveYear ? Number(effectiveYear) : null;
  const isPersistent = props.persistence_status === 'persistent_2_summers';
  const hansenMatch = Boolean(props.hansen_match);
  const hansenPct =
    typeof props.hansen_overlap_pct === 'number'
      ? props.hansen_overlap_pct
      : null;
  const priorityLabel =
    props.inspector_priority === 'high'
      ? 'High Priority (Hansen Match)'
      : props.inspector_priority === 'medium'
        ? 'Medium Priority'
        : 'Standard Review';

  return (
    <div className="flex h-full flex-col">
      {/* Header (desktop panel header) */}
      {showHeaderClose && (
        <div className="flex items-start justify-between gap-3 border-b border-[#E5ECE6] px-4 py-3.5">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#D97736]">
              <MapPin className="h-3 w-3" aria-hidden="true" />
              Selected Polygon
            </span>
            <h2 className="mt-0.5 font-mono-tabular text-base font-semibold text-[#173D32]">
              {polygonId}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#53635D] hover:bg-[#F6F8F5] hover:text-[#173D32] focus:outline-none focus:ring-2 focus:ring-[#173D32]/30"
            aria-label="Close polygon panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Body */}
      <div className="thin-scrollbar flex-1 space-y-4 overflow-y-auto p-4">
        {/* Key metadata grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#53635D]">
              <Calendar className="h-3.5 w-3.5 text-[#173D32]" aria-hidden="true" />
              <span>Onset Year</span>
            </div>
            <p className="mt-1 tabular-nums text-sm font-semibold text-[#23312C]">
              {yearLabel}
            </p>
          </div>
          <div className="rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#53635D]">
              <Ruler className="h-3.5 w-3.5 text-[#173D32]" aria-hidden="true" />
              <span>Area (hectares)</span>
            </div>
            <p className="mt-1 tabular-nums text-sm font-semibold text-[#23312C]">
              {areaLabel}
            </p>
          </div>
        </div>

        {/* Persistence & Hansen GFC Priority Badges */}
        <div className="flex flex-wrap gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              isPersistent
                ? 'border-[#B7D7C2] bg-[#DCEBE1] text-[#173D32]'
                : 'border-[#E5D8CA] bg-[#FBF4EE] text-[#A4511B]'
            }`}
          >
            {isPersistent ? (
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
            ) : (
              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
            )}
            <span>
              {isPersistent
                ? '2-Summer Persistent'
                : 'Recent Candidate (pending 2 summers)'}
            </span>
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${
              hansenMatch
                ? 'border-[#E5C9B3] bg-[#FBF4EE] text-[#B85B20]'
                : 'border-[#DCE3DD] bg-[#F6F8F5] text-[#53635D]'
            }`}
          >
            <Trees className="h-3 w-3" aria-hidden="true" />
            <span>
              {hansenMatch
                ? `Hansen GFC Match (${hansenPct !== null ? `${hansenPct.toFixed(0)}%` : 'Yes'})`
                : 'No Hansen GFC Overlap'}
            </span>
          </span>
        </div>

        {/* 8-Year NDVI Trajectory Chart (2018-2025) */}
        <section className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-[#173D32]">
              8-Year NDVI Trajectory
            </h3>
            <span className="text-[11px] font-medium text-[#53635D]">
              {priorityLabel}
            </span>
          </div>
          <NdviTrajectoryChart props={props} eventYear={eventYearNum} />
        </section>

        {/* Before / After Imagery */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-[#173D32]">
            Summer RGB Imagery Comparison (10 m Sentinel-2)
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <ImageCompareSlot
              key={`before-${polygonId}-${props.image_before_url ?? ''}`}
              label={`${DATA_SOURCES.baselineYear} (baseline)`}
              url={props.image_before_url}
            />
            <ImageCompareSlot
              key={`after-${polygonId}-${props.image_after_url ?? ''}`}
              label="2025 (post-change)"
              url={props.image_after_url}
            />
          </div>
        </section>

        {/* NDVI & NBR Metrics */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold text-[#173D32]">
            Spectral Index Change (NDVI &amp; NBR)
          </h3>
          <div className="divide-y divide-[#E7ECE8] rounded-xl border border-[#DCE3DD] bg-white">
            <IndexRow
              name="NDVI"
              before={props.ndvi_before}
              after={props.ndvi_after}
              delta={ndviDelta}
            />
            <IndexRow
              name="NBR"
              before={props.nbr_before}
              after={props.nbr_after}
              delta={nbrDelta}
            />
            {hasNdbi && (
              <IndexRow
                name="NDBI"
                before={props.ndbi_before}
                after={props.ndbi_after}
                delta={ndbiDelta}
              />
            )}
          </div>
        </section>

        {/* Sentinel-1 Verification */}
        <section className="space-y-1.5 rounded-xl border border-[#DCE3DD] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#173D32]">
              <Radar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sentinel‑1 Radar Verification</span>
            </div>
            <RadarBadge status={radarStatus} label={radarLabel} />
          </div>
        </section>

        {/* Probable Cause & Evidence */}
        <section className="space-y-2.5 rounded-xl border border-[#DCE3DD] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#173D32]">
              Probable Cause
            </span>
            <span className="rounded-md bg-[#F6F8F5] px-2.5 py-1 text-xs font-semibold text-[#23312C]">
              {causeLabel}
            </span>
          </div>

          <div className="border-t border-[#EBF0EC] pt-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#53635D]">
              <FileText className="h-3.5 w-3.5 text-[#173D32]" aria-hidden="true" />
              <span>Supporting Evidence</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#23312C]">
              {evidenceText}
            </p>
          </div>

          <div className="flex items-center justify-between border-t border-[#EBF0EC] pt-2.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#53635D]">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#173D32]"
                aria-hidden="true"
              />
              <span>Confidence Level</span>
            </div>
            <span className="tabular-nums text-xs font-semibold text-[#23312C]">
              {confidenceLabel}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

function ImageCompareSlot({
  label,
  url,
}: {
  label: string;
  url?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const validUrl = typeof url === 'string' && url.trim() !== '' && !failed;

  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE3DD] bg-[#F6F8F5]">
      <div className="border-b border-[#E5ECE6] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#23312C]">
        {label}
      </div>
      {validUrl ? (
        <img
          src={url.trim()}
          alt={label}
          onError={() => setFailed(true)}
          className="h-28 w-full object-cover"
        />
      ) : (
        <div className="flex h-28 flex-col items-center justify-center gap-1 px-2 text-center">
          <ImageOff className="h-4 w-4 text-[#899791]" aria-hidden="true" />
          <span className="text-[11px] leading-tight text-[#6B7A74]">
            {failed ? 'Failed to load image' : MISSING_VALUE_LABEL}
          </span>
        </div>
      )}
    </div>
  );
}

function IndexRow({
  name,
  before,
  after,
  delta,
}: {
  name: string;
  before: unknown;
  after: unknown;
  delta: string | null;
}) {
  const beforeStr = formatNumericValue(before, 3);
  const afterStr = formatNumericValue(after, 3);

  return (
    <div className="px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tabular text-xs font-semibold text-[#173D32]">
          {name}
        </span>
        {delta !== null ? (
          <span className="font-mono-tabular rounded-md bg-[#FBF4EE] px-2 py-0.5 text-xs font-medium text-[#B85B20]">
            Δ {delta}
          </span>
        ) : (
          <span className="text-[11px] text-[#6B7A74]">
            {MISSING_VALUE_LABEL}
          </span>
        )}
      </div>
      <div className="mt-1.5 grid grid-cols-2 gap-2 text-[11px] text-[#53635D]">
        <div>
          Before:{' '}
          <span className="font-mono-tabular font-medium text-[#23312C]">
            {beforeStr}
          </span>
        </div>
        <div>
          After:{' '}
          <span className="font-mono-tabular font-medium text-[#23312C]">
            {afterStr}
          </span>
        </div>
      </div>
    </div>
  );
}

function RadarBadge({
  status,
  label,
}: {
  status: ReturnType<typeof normalizeRadarStatus>;
  label: string;
}) {
  const styleMap = {
    confirmed: 'bg-[#DCEBE1] text-[#173D32] border-[#B7D7C2]',
    uncertain: 'bg-[#FBF4EE] text-[#A4511B] border-[#E8C9B3]',
    unverified: 'bg-[#F3F5F3] text-[#53635D] border-[#DCE3DD]',
  };
  const cls = status
    ? styleMap[status]
    : 'bg-[#F3F5F3] text-[#53635D] border-[#DCE3DD]';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${cls}`}
    >
      {label}
    </span>
  );
}
