import L from 'leaflet';
import {
  Compass,
  Crosshair,
  Info,
  Layers,
  MapPin,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { DATA_SOURCES, FOCUS_SUBZONES } from '../config/dataSources';
import { getFeatureId } from '../data/changesLoader';
import type {
  BasemapId,
  BoundaryCollection,
  FocusSubZone,
  ForestChangeFeature,
  LayerVisibility,
} from '../types/monitoring';

interface MapViewProps {
  boundary: BoundaryCollection | null;
  boundaryIsApproximate: boolean;
  boundarySourceLabel: string;
  features: ForestChangeFeature[];
  hasChangesData: boolean;
  selectedFeatureId: string | null;
  onSelectFeature: (feature: ForestChangeFeature | null) => void;
  layers: LayerVisibility;
  onLayersChange: (next: LayerVisibility) => void;
}

const BASEMAP_CONFIGS: Record<
  Exclude<BasemapId, 'none'>,
  { label: string; url: string; attribution: string; maxZoom: number }
> = {
  topo: {
    label: 'Topographic (OSM)',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
  },
  osm: {
    label: 'Terrain (OpenTopoMap)',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap, SRTM | &copy; OpenTopoMap',
    maxZoom: 17,
  },
  satellite: {
    label: 'Satellite Imagery (Esri)',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  },
};

export function MapView({
  boundary,
  boundaryIsApproximate,
  boundarySourceLabel,
  features,
  hasChangesData,
  selectedFeatureId,
  onSelectFeature,
  layers,
  onLayersChange,
}: MapViewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const boundaryLayerRef = useRef<L.GeoJSON | null>(null);
  const forestMaskLayerRef = useRef<L.ImageOverlay | null>(null);
  const changesLayerRef = useRef<L.GeoJSON | null>(null);
  const lastFittedCountRef = useRef<number>(0);

  const [layersOpen, setLayersOpen] = useState(false);
  const [forestMaskBounds, setForestMaskBounds] = useState<
    [[number, number], [number, number]] | null
  >(null);
  const [activeSubZone, setActiveSubZone] =
    useState<FocusSubZone['id']>('full');

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DATA_SOURCES.defaultCenter,
      zoom: DATA_SOURCES.defaultZoom,
      zoomControl: false,
      minZoom: 7,
      maxZoom: 18,
    });

    L.control.zoom({ position: 'topleft' }).addTo(map);
    L.control
      .scale({ position: 'bottomright', imperial: false, metric: true })
      .addTo(map);

    mapRef.current = map;

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      boundaryLayerRef.current = null;
      forestMaskLayerRef.current = null;
      changesLayerRef.current = null;
    };
  }, []);

  // Load 2018 Forest Mask overlay metadata if available
  useEffect(() => {
    let cancelled = false;
    fetch('/overlays/forest_mask_2018_bounds.json', { cache: 'no-cache' })
      .then((r) => (r.ok ? r.json() : null))
      .then((meta) => {
        if (!cancelled && meta && Array.isArray(meta.bounds)) {
          setForestMaskBounds(meta.bounds);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Sync 2018 Forest Mask raster overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (forestMaskLayerRef.current) {
      map.removeLayer(forestMaskLayerRef.current);
      forestMaskLayerRef.current = null;
    }

    if (!layers.treeCoverMask || !forestMaskBounds) return;

    const overlay = L.imageOverlay(
      '/overlays/forest_mask_2018.png',
      forestMaskBounds,
      { opacity: 0.48, interactive: false },
    ).addTo(map);
    forestMaskLayerRef.current = overlay;
  }, [layers.treeCoverMask, forestMaskBounds]);

  // Sync basemap tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }

    if (layers.basemap !== 'none') {
      const cfg = BASEMAP_CONFIGS[layers.basemap];
      const tile = L.tileLayer(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: cfg.maxZoom,
      });
      tile.addTo(map);
      tileLayerRef.current = tile;
    }
  }, [layers.basemap]);

  // Sync Bostanlyk boundary layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (boundaryLayerRef.current) {
      map.removeLayer(boundaryLayerRef.current);
      boundaryLayerRef.current = null;
    }

    if (!boundary || !layers.boundary) return;

    const geoLayer = L.geoJSON(boundary, {
      style: {
        color: '#173D32',
        weight: boundaryIsApproximate ? 2 : 2.2,
        dashArray: boundaryIsApproximate ? '6 6' : undefined,
        opacity: 0.9,
        fillColor: '#DCEBE1',
        fillOpacity: 0.14,
      },
      interactive: false,
    }).addTo(map);

    boundaryLayerRef.current = geoLayer;

    const bounds = geoLayer.getBounds();
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 10 });
    }
  }, [boundary, boundaryIsApproximate, layers.boundary]);

  // Sync forest change polygons layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (changesLayerRef.current) {
      map.removeLayer(changesLayerRef.current);
      changesLayerRef.current = null;
    }

    if (!layers.changes || features.length === 0) return;

    const collection = {
      type: 'FeatureCollection' as const,
      features,
    };

    const changesLayer = L.geoJSON(collection, {
      style: (feature) => {
        const typed = feature as ForestChangeFeature | undefined;
        const fid = typed ? getFeatureId(typed) : null;
        const isSelected = fid !== null && fid === selectedFeatureId;
        const isHansen = Boolean(typed?.properties?.hansen_match);
        const isRecent =
          typed?.properties?.persistence_status === 'recent_candidate';
        const stroke = isSelected
          ? '#173D32'
          : isHansen
            ? '#B91C1C'
            : isRecent
              ? '#B45309'
              : '#D97736';
        const fill = isHansen ? '#DC2626' : isRecent ? '#F59E0B' : '#D97736';
        return {
          color: stroke,
          weight: isSelected ? 3 : 2,
          dashArray: isRecent && !isSelected ? '4 3' : undefined,
          fillColor: fill,
          fillOpacity: isSelected ? 0.65 : isHansen ? 0.45 : 0.35,
        };
      },
      onEachFeature: (feature, layer) => {
        const typed = feature as ForestChangeFeature;
        const fid = getFeatureId(typed);
        const yr = typed.properties?.change_year ?? '—';
        const area =
          typeof typed.properties?.area_ha === 'number'
            ? `${typed.properties.area_ha.toFixed(2)} ha`
            : '';
        const hansenTag = typed.properties?.hansen_match
          ? ` · Hansen ${typed.properties.hansen_overlap_pct ?? ''}%`
          : '';
        layer.on({
          click: (e) => {
            L.DomEvent.stopPropagation(e);
            onSelectFeature(typed);
          },
          mouseover: () => {
            if ('setStyle' in layer && typeof layer.setStyle === 'function') {
              layer.setStyle({ weight: 3, fillOpacity: 0.55 });
            }
          },
          mouseout: () => {
            if (changesLayerRef.current) {
              changesLayerRef.current.resetStyle(layer);
            }
          },
        });
        layer.bindTooltip(`${fid} · ${yr} · ${area}${hansenTag}`, {
          direction: 'top',
          sticky: true,
        });
      },
    }).addTo(map);

    changesLayerRef.current = changesLayer;

    // Fit map only when feature list count changes (not on every click selection)
    if (lastFittedCountRef.current !== features.length) {
      lastFittedCountRef.current = features.length;
      const polyBounds = changesLayer.getBounds();
      if (polyBounds.isValid()) {
        map.fitBounds(polyBounds, { padding: [36, 36], maxZoom: 13 });
      }
    }
  }, [features, layers.changes, selectedFeatureId, onSelectFeature]);

  const handleFitBoundary = () => {
    setActiveSubZone('full');
    const map = mapRef.current;
    if (!map) return;
    if (boundaryLayerRef.current) {
      const bounds = boundaryLayerRef.current.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [28, 28], maxZoom: 10 });
        return;
      }
    }
    map.setView(DATA_SOURCES.defaultCenter, DATA_SOURCES.defaultZoom);
  };

  const handleSelectSubZone = (zone: FocusSubZone) => {
    setActiveSubZone(zone.id);
    const map = mapRef.current;
    if (!map) return;
    if (zone.id === 'full') {
      handleFitBoundary();
      return;
    }
    map.flyTo(zone.center, zone.zoom, { duration: 0.7 });
  };

  return (
    <div className="relative h-full min-h-[440px] w-full overflow-hidden rounded-2xl border border-[#DCE3DD] bg-[#EEF2EE] shadow-[0_1px_4px_rgba(23,61,50,0.06)] lg:min-h-0">
      {/* Leaflet Canvas */}
      <div
        ref={containerRef}
        className="h-full min-h-[440px] w-full lg:min-h-0"
        aria-label="Interactive map of Bostanlyk district"
      />

      {/* Top Controls Bar: Focus Sub-Zones + Fit Boundary + Layers (never overlap) */}
      <div className="pointer-events-none absolute top-3 left-14 right-3 z-[500] flex flex-wrap items-start justify-between gap-2">
        <div
          className="pointer-events-auto hidden md:inline-flex items-center gap-1 rounded-xl border border-[#DCE3DD] bg-white/95 p-1 shadow-sm backdrop-blur-sm"
          role="group"
          aria-label="Focus sub-zones"
        >
          <span className="inline-flex items-center gap-1 px-2 text-[11px] font-semibold text-[#53635D]">
            <Compass className="h-3.5 w-3.5 text-[#173D32]" aria-hidden="true" />
            <span className="hidden xl:inline">Sub-zones:</span>
          </span>
          {FOCUS_SUBZONES.map((zone) => {
            const active = activeSubZone === zone.id;
            return (
              <button
                key={zone.id}
                type="button"
                title={zone.description}
                onClick={() => handleSelectSubZone(zone)}
                className={`whitespace-nowrap rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#173D32] text-white'
                    : 'text-[#23312C] hover:bg-[#DCEBE1]/60 hover:text-[#173D32]'
                }`}
              >
                {zone.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex flex-col items-end gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={handleFitBoundary}
              title="Center map on Bostanlyk district"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE3DD] bg-white/95 px-3 py-2 text-xs font-medium text-[#173D32] shadow-sm backdrop-blur-sm transition-colors hover:bg-[#F6F8F5] focus:outline-none focus:ring-2 focus:ring-[#173D32]/30"
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Center on area</span>
            </button>

            <button
              type="button"
              onClick={() => setLayersOpen((prev) => !prev)}
              aria-expanded={layersOpen}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-sm backdrop-blur-sm transition-colors focus:outline-none focus:ring-2 focus:ring-[#173D32]/30 ${
                layersOpen
                  ? 'border-[#173D32] bg-[#173D32] text-white'
                  : 'border-[#DCE3DD] bg-white/95 text-[#173D32] hover:bg-[#F6F8F5]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Layers</span>
            </button>
          </div>

          {/* Layers Popover */}
        {layersOpen && (
          <div className="pointer-events-auto w-72 rounded-xl border border-[#DCE3DD] bg-white/98 p-3.5 shadow-lg backdrop-blur-sm">
            <div className="mb-2.5 flex items-center justify-between border-b border-[#EBF0EC] pb-2">
              <span className="text-xs font-semibold text-[#173D32]">
                Map Layers
              </span>
              <span className="text-[11px] text-[#53635D]">Layer status</span>
            </div>

            <div className="space-y-3 text-xs">
              {/* Basemap Layer */}
              <div className="space-y-1.5">
                <label className="flex cursor-pointer items-center justify-between gap-2">
                  <span className="flex items-center gap-2 font-medium text-[#23312C]">
                    <input
                      type="checkbox"
                      checked={layers.basemap !== 'none'}
                      onChange={(e) =>
                        onLayersChange({
                          ...layers,
                          basemap: e.target.checked ? 'topo' : 'none',
                        })
                      }
                      className="h-3.5 w-3.5 rounded border-[#B7C6BC] accent-[#173D32]"
                    />
                    <span>Basemap</span>
                  </span>
                  <span className="rounded bg-[#DCEBE1] px-1.5 py-0.5 text-[10px] font-medium text-[#173D32]">
                    {layers.basemap === 'none' ? 'Off' : 'Active'}
                  </span>
                </label>

                {layers.basemap !== 'none' && (
                  <div className="pl-5">
                    <select
                      aria-label="Basemap style"
                      value={layers.basemap}
                      onChange={(e) =>
                        onLayersChange({
                          ...layers,
                          basemap: e.target.value as BasemapId,
                        })
                      }
                      className="w-full rounded-lg border border-[#DCE3DD] bg-[#F6F8F5] px-2 py-1 text-[11px] text-[#23312C] focus:border-[#173D32] focus:outline-none"
                    >
                      <option value="topo">Topographic (OSM)</option>
                      <option value="osm">Terrain (OpenTopoMap)</option>
                      <option value="satellite">Satellite Imagery (Esri)</option>
                    </select>
                  </div>
                )}
              </div>

              {/* District Boundary Layer */}
              <div className="border-t border-[#F0F4F1] pt-2.5">
                <label className="flex cursor-pointer items-start justify-between gap-2">
                  <span className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={layers.boundary}
                      onChange={(e) =>
                        onLayersChange({
                          ...layers,
                          boundary: e.target.checked,
                        })
                      }
                      className="mt-0.5 h-3.5 w-3.5 rounded border-[#B7C6BC] accent-[#173D32]"
                    />
                    <span>
                      <span className="block font-medium text-[#23312C]">
                        District Boundary
                      </span>
                      <span className="block text-[11px] text-[#53635D]">
                        {boundarySourceLabel}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      boundaryIsApproximate
                        ? 'bg-[#FBF4EE] text-[#A4511B]'
                        : 'bg-[#DCEBE1] text-[#173D32]'
                    }`}
                  >
                    {boundaryIsApproximate ? 'Approximate' : 'Loaded'}
                  </span>
                </label>
              </div>

              {/* 2018 Tree-Cover Mask Slot */}
              <div className="border-t border-[#F0F4F1] pt-2.5">
                <label
                  className={`flex items-start justify-between gap-2 ${
                    forestMaskBounds ? 'cursor-pointer' : 'cursor-not-allowed'
                  }`}
                >
                  <span className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={layers.treeCoverMask}
                      disabled={!forestMaskBounds}
                      onChange={(e) =>
                        onLayersChange({
                          ...layers,
                          treeCoverMask: e.target.checked,
                        })
                      }
                      className="mt-0.5 h-3.5 w-3.5 rounded border-[#B7C6BC] accent-[#2E6F40] disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <span>
                      <span className="block font-medium text-[#23312C]">
                        2018 Forest Mask (Raster)
                      </span>
                      <span className="block text-[11px] text-[#53635D]">
                        {forestMaskBounds
                          ? '2018 baseline tree-cover mask'
                          : 'GeoTIFF / tile layer not yet connected'}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      forestMaskBounds
                        ? 'bg-[#DCEBE1] text-[#173D32]'
                        : 'bg-[#F2F4F2] text-[#6B7A74]'
                    }`}
                  >
                    {forestMaskBounds ? 'Ready' : 'Unavailable'}
                  </span>
                </label>
              </div>

              {/* Change Polygons Layer */}
              <div className="border-t border-[#F0F4F1] pt-2.5">
                <label className="flex cursor-pointer items-start justify-between gap-2">
                  <span className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={layers.changes}
                      disabled={!hasChangesData}
                      onChange={(e) =>
                        onLayersChange({
                          ...layers,
                          changes: e.target.checked,
                        })
                      }
                      className="mt-0.5 h-3.5 w-3.5 rounded border-[#B7C6BC] accent-[#D97736] disabled:cursor-not-allowed disabled:opacity-50"
                    />
                    <span>
                      <span className="block font-medium text-[#23312C]">
                        Change Polygons
                      </span>
                      <span className="block text-[11px] text-[#53635D]">
                        {hasChangesData
                          ? `${features.length} polygons on map`
                          : 'GeoJSON data not loaded'}
                      </span>
                    </span>
                  </span>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                      hasChangesData
                        ? 'bg-[#FBF4EE] text-[#A4511B]'
                        : 'bg-[#F2F4F2] text-[#6B7A74]'
                    }`}
                  >
                    {hasChangesData ? 'Active' : 'Unavailable'}
                  </span>
                </label>
              </div>

              {/* Compact Map Legend */}
              <div className="border-t border-[#F0F4F1] pt-2.5">
                <div className="mb-1.5 text-[11px] font-semibold text-[#53635D]">
                  Legend
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#23312C]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3.5 rounded-xs border-2 border-[#173D32] bg-[#DCEBE1]/60" />
                    District boundary
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3.5 rounded-xs border-2 border-[#B91C1C] bg-[#DC2626]/45" />
                    Priority (Hansen match)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3.5 rounded-xs border-2 border-[#D97736] bg-[#D97736]/35" />
                    2-Summer persistent
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-3.5 rounded-xs border-2 border-dashed border-[#B45309] bg-[#F59E0B]/35" />
                    Recent candidate
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Compact Non-Blocking Empty State Card in Corner */}
      {!hasChangesData && (
        <div className="pointer-events-none absolute bottom-10 left-3 right-3 z-[450] sm:bottom-4 sm:left-4 sm:right-auto sm:max-w-[340px]">
          <div className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-[#DCE3DD] bg-white/95 p-3 shadow-md backdrop-blur-sm">
            <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FBF4EE] text-[#D97736]">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
            </div>
            <p className="text-xs leading-relaxed text-[#23312C]">
              No forest change polygons have been loaded yet. Once analysis
              results are ready, they will appear on this map.
            </p>
          </div>
        </div>
      )}

      {/* Subtle Region Legend Pill when data exists */}
      {hasChangesData && features.length > 0 && (
        <div className="pointer-events-none absolute bottom-10 left-3 z-[450] sm:bottom-4 sm:left-4">
          <div className="inline-flex items-center gap-2 rounded-lg border border-[#DCE3DD] bg-white/95 px-3 py-1.5 text-xs text-[#23312C] shadow-sm backdrop-blur-sm">
            <MapPin className="h-3.5 w-3.5 text-[#D97736]" aria-hidden="true" />
            <span>Click any polygon on the map to inspect details</span>
          </div>
        </div>
      )}
    </div>
  );
}
