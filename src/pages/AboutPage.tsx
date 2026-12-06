import {
  Compass,
  Database,
  FileClock,
  Layers3,
  MapPin,
  Users,
} from 'lucide-react';

interface AboutPageProps {
  onOpenMap: () => void;
}

const STAKEHOLDERS = [
  'Forestry enterprises (leskhozes) and local forest districts',
  'Forest protection inspectorates and district hokimiyats',
  'Ugam-Chatkal National Park and Zaamin National Park administrations',
  'Water-management bodies (Charvak basin water & erosion protection)',
  'Local mountain communities and the recreation sector',
];

export function AboutPage({ onOpenMap }: AboutPageProps) {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 space-y-6 px-4 py-8 sm:px-6">
      {/* Header */}
      <header className="space-y-3 rounded-2xl border border-[#DCE3DD] bg-white p-6 shadow-[0_1px_3px_rgba(23,61,50,0.05)] sm:p-8">
        <span className="inline-flex items-center rounded-full bg-[#DCEBE1] px-3 py-1 text-xs font-semibold text-[#173D32]">
          Challenge 4 · About the Project
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-[#173D32] sm:text-3xl">
          Bostanlyk Forest Monitoring
        </h1>
        <p className="text-sm leading-relaxed text-[#23312C] sm:text-base">
          Mountain juniper (<em>archa</em>) and deciduous forests cover less
          than 8% of Uzbekistan’s territory and play a vital role in water
          protection and erosion control. This platform turns open satellite
          time series into a transparent monitoring skeleton for Bostanlyk
          District, bridging multi-month gaps in ground inspection records.
        </p>
      </header>

      {/* Active Status Notice */}
      <section className="rounded-2xl border border-[#B7D7C2] bg-[#F1F7F3] p-5">
        <div className="flex items-start gap-3">
          <FileClock
            className="mt-0.5 h-5 w-5 shrink-0 text-[#173D32]"
            aria-hidden="true"
          />
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#173D32]">
              Active Inspection Dataset Loaded (16 Priority Polygons · 11.31 ha)
            </h2>
            <p className="text-xs leading-relaxed text-[#23312C] sm:text-sm">
              This platform connects Google Earth Engine 3-signal detections
              (Sentinel‑2 NDVI + NBR + Hansen GFC 2025, July–August 2018 vs.
              2025) with 8-year summer NDVI trajectories, Sentinel‑1 RTC SAR
              verification, NASA FIRMS fire hotspots, OSM road distances, and
              10 m Sentinel‑2 RGB before/after chips to prioritize field checks
              for Bostanlyk forestry inspectors.
            </p>
          </div>
        </div>
      </section>

      {/* Grid of Core Sections */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="rounded-2xl border border-[#DCE3DD] bg-white p-5 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
          <div className="flex items-center gap-2.5 text-[#173D32]">
            <Compass className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold">Project Goal</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#23312C]">
            To detect and date forest loss and degradation patches (down to
            0.1–0.5 ha) between 2018 and 2025, cross-check each polygon using
            Sentinel‑1 SAR, and present auditable evidence regarding logging,
            wildfire, recreational construction, or natural degradation.
          </p>
        </section>

        <section className="rounded-2xl border border-[#DCE3DD] bg-white p-5 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
          <div className="flex items-center gap-2.5 text-[#173D32]">
            <MapPin className="h-5 w-5" aria-hidden="true" />
            <h2 className="text-base font-semibold">Study Area</h2>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-[#23312C]">
            Bostanlyk District in Tashkent Region — encompassing the Chimgan,
            Beldersay, and Charvak reservoir basin as well as the Pskem, Koksu,
            and Chatkal valleys within the Ugam-Chatkal mountain ecosystem.
          </p>
        </section>
      </div>

      {/* Affected Stakeholders */}
      <section className="rounded-2xl border border-[#DCE3DD] bg-white p-6 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
        <div className="flex items-center gap-2.5 text-[#173D32]">
          <Users className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-base font-semibold">Intended Stakeholders</h2>
        </div>
        <ul className="mt-3 grid grid-cols-1 gap-2 text-xs text-[#23312C] sm:grid-cols-2 sm:text-sm">
          {STAKEHOLDERS.map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] px-3.5 py-2.5"
            >
              <span
                className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#173D32]"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Data Sources Used */}
      <section className="rounded-2xl border border-[#DCE3DD] bg-white p-6 shadow-[0_1px_3px_rgba(23,61,50,0.04)]">
        <div className="flex items-center gap-2.5 text-[#173D32]">
          <Database className="h-5 w-5" aria-hidden="true" />
          <h2 className="text-base font-semibold">Open Data Environment</h2>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] p-3.5">
            <h3 className="text-sm font-semibold text-[#173D32]">
              Landsat C2 L2 (30 m) &amp; Sentinel‑2 L2A (10 m)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#53635D]">
              Mid-summer optical time series for constructing the 2018 baseline
              forest mask and tracking NDVI, NBR, and NDBI changes.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] p-3.5">
            <h3 className="text-sm font-semibold text-[#173D32]">
              Sentinel‑1 GRD SAR (VV/VH, 10 m)
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#53635D]">
              Cloud- and snow-penetrating C-band radar observations used to
              independently verify candidate change polygons.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] p-3.5">
            <h3 className="text-sm font-semibold text-[#173D32]">
              Copernicus DEM (30 m) &amp; OpenStreetMap
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#53635D]">
              Elevation, slope, aspect, illumination masks, administrative
              boundaries, road networks, and protected area context.
            </p>
          </div>

          <div className="rounded-xl border border-[#E5ECE6] bg-[#F6F8F5] p-3.5">
            <h3 className="text-sm font-semibold text-[#173D32]">
              Reference &amp; Thermal Evidence Layers
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#53635D]">
              NASA FIRMS active fire hotspots (MODIS/VIIRS), Hansen GFC, ESA
              WorldCover 2020/2021, Dynamic World V1, and GLAD/RADD alerts.
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#EBF0EC] pt-4">
          <div className="flex items-center gap-2 text-xs text-[#53635D]">
            <Layers3 className="h-4 w-4 text-[#173D32]" aria-hidden="true" />
            <span>
              Supports direct GeoJSON ingestion as well as browser-side GeoJSON
              preview and GeoJSON/CSV export.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenMap}
            className="inline-flex items-center rounded-lg bg-[#173D32] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#112E25] focus:outline-none focus:ring-2 focus:ring-[#173D32]/30"
          >
            Open Map
          </button>
        </div>
      </section>
    </main>
  );
}
