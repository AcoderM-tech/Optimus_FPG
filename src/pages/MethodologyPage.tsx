import {
  AlertCircle,
  ArrowDown,
  ArrowRight,
  CheckSquare,
  Layers,
  Mountain,
  Radar,
  Satellite,
  ScanSearch,
  Shapes,
  Sun,
  Trees,
} from 'lucide-react';

interface PipelineStep {
  step: number;
  title: string;
  description: string;
  dataTag: string;
  icon: typeof Satellite;
}

const PIPELINE_STEPS: PipelineStep[] = [
  {
    step: 1,
    title: 'Mid-Summer Sentinel-2 Composites (2018–2025)',
    description:
      'Strictly July 1 – August 31 Sentinel-2 observations (requiring ≥ 2 clear dates per pixel after Cloud Score+, NDSI < 0.40 snow, and SCL cloud/shadow filtering) establish the 2018 baseline and 8-year NDVI series.',
    dataTag: 'Jul–Aug Optical Series',
    icon: Satellite,
  },
  {
    step: 2,
    title: '2018 Baseline Forest Mask',
    description:
      'Dynamic World V1 tree-cover mode (2018 July–August) intersected with NDVI_2018 ≥ 0.40 and cross-checked with ESA WorldCover 2021, Copernicus DEM slope (< 45°), and OSM water masks (~39,203 ha).',
    dataTag: 'Baseline Mask',
    icon: Trees,
  },
  {
    step: 3,
    title: 'Three-Signal Loss & 2-Summer Persistence',
    description:
      'Detects loss where NDVI drop ≥ 0.20, NBR drop ≥ 0.20, and Hansen GFC 2025 (lossyear 2019–2025) intersect, then evaluates 8-year July–August NDVI trajectories for 2-summer persistence.',
    dataTag: 'NDVI + NBR + Hansen',
    icon: ScanSearch,
  },
  {
    step: 4,
    title: 'Inspector Polygons (≥ 0.10 ha)',
    description:
      'Contiguous 10 m pixels from the 3-signal intersection are vectorized into 16 high-confidence GeoJSON polygons (11.31 ha total), with 2024–2025 events flagged as recent candidates pending two subsequent summers.',
    dataTag: 'Vectorization',
    icon: Shapes,
  },
  {
    step: 5,
    title: 'Sentinel‑1 SAR Verification',
    description:
      'Each polygon is cross-checked using matching-orbit C-band Sentinel‑1 RTC (VV/VH) backscatter change (2018 vs. 2025): 15 of 16 polygons are radar-confirmed and 1 is uncertain.',
    dataTag: 'SAR Verification',
    icon: Radar,
  },
  {
    step: 6,
    title: 'Probable Cause & RGB Evidence',
    description:
      'dNBR/dNDBI signatures, NASA FIRMS thermal hotspots, OSM road proximity, and 10 m Sentinel‑2 RGB chips distinguish construction/road clearing (14 polygons) from summer wildfire scars (2 polygons).',
    dataTag: 'Evidence Synthesis',
    icon: Layers,
  },
];

export function MethodologyPage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 space-y-8 px-4 py-8 sm:px-6">
      {/* Page Intro */}
      <header className="space-y-3 rounded-2xl border border-[#DCE3DD] bg-white p-6 shadow-[0_1px_3px_rgba(23,61,50,0.05)] sm:p-8">
        <span className="inline-flex items-center rounded-full bg-[#DCEBE1] px-3 py-1 text-xs font-semibold text-[#173D32]">
          Challenge 4 · Scientific Workflow
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[#173D32] sm:text-3xl">
          Methodology for Forest Cover Change Detection and Verification
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-[#23312C] sm:text-base">
          This platform monitors forest loss and degradation across Bostanlyk
          District relative to a 2018 baseline (0.1–0.5 ha target scale). Below
          is the analytical pipeline from optical change detection through
          Sentinel‑1 radar verification, terrain filtering, and validation.
        </p>
      </header>

      {/* Compact Horizontal Flow Summary */}
      <section aria-label="Pipeline flow summary">
        <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
          <h2 className="mb-4 text-sm font-semibold text-[#173D32]">
            Analysis Pipeline
          </h2>
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            {PIPELINE_STEPS.map((item, idx) => (
              <div
                key={item.step}
                className="flex flex-col items-stretch gap-2 lg:flex-1 lg:flex-row lg:items-center"
              >
                <div className="flex-1 rounded-xl border border-[#DCE3DD] bg-[#F6F8F5] px-3 py-2.5">
                  <div className="text-[11px] font-semibold text-[#D97736]">
                    Step {item.step}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold leading-snug text-[#173D32]">
                    {item.title}
                  </div>
                </div>
                {idx < PIPELINE_STEPS.length - 1 && (
                  <div className="flex items-center justify-center text-[#53635D]">
                    <ArrowRight
                      className="hidden h-4 w-4 shrink-0 lg:block"
                      aria-hidden="true"
                    />
                    <ArrowDown
                      className="h-4 w-4 shrink-0 lg:hidden"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Detailed Step Cards */}
      <section aria-label="Detailed step descriptions" className="space-y-4">
        <h2 className="text-lg font-semibold text-[#173D32]">
          Role of Each Processing Stage
        </h2>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {PIPELINE_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.step}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE3DD] bg-white p-5 shadow-[0_1px_3px_rgba(23,61,50,0.04)]"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#DCEBE1] text-[#173D32]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <span className="text-xs font-semibold text-[#D97736]">
                        Step {item.step}
                      </span>
                    </div>
                    <span className="rounded-md bg-[#F6F8F5] px-2.5 py-1 text-[11px] font-medium text-[#53635D]">
                      {item.dataTag}
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-[#173D32]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#23312C]">
                    {item.description}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Critical Scientific Distinction Callout */}
      <section aria-label="Distinction between Sentinel-1 verification and cause attribution">
        <div className="rounded-2xl border border-[#E5C9B3] bg-[#FBF6F1] p-6 shadow-xs">
          <div className="flex items-start gap-3.5">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#D97736]/15 text-[#B85B20]">
              <AlertCircle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-2">
              <h2 className="text-base font-semibold text-[#173D32]">
                Key Methodological Distinction: Verification vs. Cause Attribution
              </h2>
              <p className="text-sm font-medium leading-relaxed text-[#23312C]">
                Sentinel‑1 helps provide additional verification of land-cover
                change. Determining whether the cause is fire, logging, or
                construction requires additional supporting evidence.
              </p>
              <p className="text-xs leading-relaxed text-[#53635D]">
                SAR backscatter can detect structural canopy or surface
                roughness changes even through cloud cover and winter snow, but
                radar signal alone cannot reliably distinguish between natural
                and anthropogenic drivers. Each polygon record therefore
                separates its Sentinel‑1 verification status from the probable
                cause and its supporting evidence.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Seasonality, Terrain & Bostanlyk Sub-Zone Diagnostics */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
          <div className="flex items-center gap-2 text-[#173D32]">
            <Sun className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              Seasonality &amp; Mountain Terrain Controls
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#23312C] sm:text-sm">
            <li>
              <strong>Mid-summer composites (July–August):</strong> Avoids
              high-altitude snowpack (persisting into May–June) and seasonal
              grass senescence.
            </li>
            <li>
              <strong>Topographic shadow mitigation:</strong> Steep north-facing
              mountain slopes are masked or corrected using Copernicus DEM
              GLO-30 illumination models and Sentinel‑1 SAR.
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-[#DCE3DD] bg-white p-5 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
          <div className="flex items-center gap-2 text-[#173D32]">
            <Mountain className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              Bostanlyk Sub-Zone Diagnostic Signatures
            </h2>
          </div>
          <ul className="mt-3 space-y-2 text-xs leading-relaxed text-[#23312C] sm:text-sm">
            <li>
              <strong>Chimgan, Beldersay &amp; Charvak Shore:</strong>{' '}
              Recreational and cottage construction (tree cover → bare soil →
              built-up; falling NDVI, rising NDBI, proximity to OSM roads).
            </li>
            <li>
              <strong>Pskem, Koksu &amp; Chatkal Valleys:</strong> Remote slope
              logging, grazing trails, and summer wildfires (sharp dNBR drop
              corroborated by NASA FIRMS thermal anomalies).
            </li>
          </ul>
        </div>
      </section>

      {/* Validation & Accuracy Results */}
      <section className="rounded-2xl border border-[#DCE3DD] bg-white p-6 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#173D32]">
            <CheckSquare className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold">
              Validation &amp; Accuracy Assessment (50-Point &amp; 3-Signal Filtering)
            </h2>
          </div>
          <span className="rounded-full border border-[#B7D7C2] bg-[#DCEBE1] px-3 py-1 text-[11px] font-semibold text-[#173D32]">
            Evaluated on 50 points + 16 final polygons
          </span>
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-[#23312C] sm:text-sm">
          Stratified validation on <strong>50 sample points</strong> (25 candidate
          loss + 25 non-loss points from the initial single-signal NDVI map,
          combining 17 team-labeled Excel points and 33 points checked against
          10 m Sentinel‑2 RGB pairs) revealed why NDVI differencing alone
          over-triggers on mountain grass senescence and terrain shadows (TP = 2,
          FP = 23, TN = 24, FN = 1). Intersecting NDVI drop with{' '}
          <strong>NBR drop ≥ 0.20</strong> and{' '}
          <strong>Hansen GFC 2025</strong> eliminated those false positives,
          yielding <strong>16 final polygons (11.31 ha)</strong> with{' '}
          <strong>16/16 (100%) visual canopy-loss confirmation</strong> on 10 m
          Sentinel‑2 RGB imagery.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
          {[
            { label: 'Initial NDVI Precision', value: '8.0% (2 / 25)', note: 'Motivated 3-signal filter' },
            { label: 'Initial NDVI Recall', value: '66.7% (2 / 3)', note: '50-point stratified sample' },
            { label: 'Initial NDVI F1 Score', value: '14.3% (Acc: 52.0%)', note: 'Baseline before NBR+Hansen' },
            { label: 'Final 3-Signal Visual Precision', value: '100% (16 / 16)', note: '11.31 ha · 15/16 SAR confirmed' },
          ].map((metric) => (
            <div
              key={metric.label}
              className="rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] px-4 py-3"
            >
              <div className="text-xs font-medium text-[#53635D]">{metric.label}</div>
              <div className="mt-1 tabular-nums text-sm font-semibold text-[#173D32]">
                {metric.value}
              </div>
              <div className="mt-0.5 text-[11px] text-[#6B7A74]">{metric.note}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Honest Methodological Caveats */}
      <section className="rounded-2xl border border-[#DCE3DD] bg-white p-5 text-xs leading-relaxed text-[#53635D]">
        Methodological limitations: (1) Single-season phenology shifts (early
        July vs. late August clear observations) and high-elevation shadows can
        affect raw NDVI; (2) 2024–2025 detections (4 polygons, 1.31 ha) cannot
        yet satisfy the 2-subsequent-summer persistence criterion until 2026–2027;
        and (3) final cause attribution (construction vs. logging vs. wildfire)
        requires field inspection by Bostanlyk forestry inspectors.
      </section>
    </main>
  );
}
