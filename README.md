# Optimus_FPG — Bostanlyk Forest Monitoring Platform (Challenge 4: Deforestation Detection)

**Live Web App:** https://optimus-fpg.pages.dev/  
**Demo Video:** [deliverables/Optimus_FPG_Demo_Video.mp4](deliverables/Optimus_FPG_Demo_Video.mp4)  
**Presentation:** [deliverables/Optimus_FPG_Bostanliq_Forest_Change.pptx](deliverables/Optimus_FPG_Bostanliq_Forest_Change.pptx)

An end-to-end satellite monitoring & field-inspection platform for detecting, dating, and verifying mountain forest loss and degradation (`0.1–0.5 ha+` scale) across **Bostanlyk District, Tashkent Region, Uzbekistan (2018–2025)**.

---

## Key Results Summary

| Metric / Deliverable | Value | Notes |
|---|---|---|
| **2018 Baseline Forest Mask** | **39,202.92 ha** (`980,073` px at 20 m) | Dynamic World / WorldCover + `NDVI_2018 ≥ 0.40`, `slope < 45°`, OSM water masked |
| **Signal A — S2 NDVI Drop (`≥ 0.20`)** | `414.56 ha` | Mid-summer July–August 2018 vs. 2025 |
| **Signal B — S2 NBR Drop (`≥ 0.20`)** | `1,296.68 ha` | Structural/burn sensitivity |
| **Signal C — Hansen GFC 2025 (`2019–2025`)** | `30.96 ha` | Global Forest Change `lossyear` 19–25 |
| **Final 3-Signal Polygons (`≥ 0.10 ha`)** | **16 polygons / 11.31 ha** | Exported from GEE + enriched with 8-yr NDVI, S1 SAR, FIRMS, OSM, DEM & 10 m RGB chips |
| **2-Summer Persistent (2019 onset)** | **12 polygons / 10.00 ha** | Confirmed low NDVI across subsequent summers |
| **Recent Candidates (2024–2025 onset)** | **4 polygons / 1.31 ha** | `2024`: 2 polygons (`0.31 ha`), `2025`: 2 fire polygons (`1.00 ha`) |
| **Sentinel-1 RTC SAR Verification** | **15 / 16 confirmed** (`93.8%`) | Matched-orbit C-band `VV/VH` backscatter change (2018 vs. 2025) |
| **10 m RGB Visual Confirmation (Final 16)** | **16 / 16 (`100%`)** | Verified visually on July–August 2018 vs. 2025 10 m Sentinel-2 true-color chips |
| **50-Point Stratified Validation (Initial NDVI Map)** | Precision `8.0%`, Recall `66.7%`, F1 `14.3%`, Acc `52.0%` | Quantified mountain grass/shadow false positives (`TP=2, FP=23, TN=24, FN=1`) that motivated 3-signal filtering |

---

## Repository Structure

```text
Optimus_FPG/
├── src/                               # React + TypeScript + Leaflet + Tailwind inspector web app
│   ├── components/
│   │   ├── MapView.tsx                # Interactive Leaflet map, 2018 Forest Mask overlay, sub-zones
│   │   ├── PolygonDetailPanel.tsx     # Onset year, area, persistence/Hansen badges, RGB chips, SAR, cause
│   │   ├── NdviTrajectoryChart.tsx    # 8-year (2018–2025) July–August median NDVI SVG chart
│   │   ├── FiltersPanel.tsx           # Year, persistence/Hansen priority, S1 status, cause, area & exports
│   │   └── SummaryTable.tsx           # Annual & total loss summary table
│   └── pages/
│       ├── MapPage.tsx                # Main inspector workspace
│       ├── MethodologyPage.tsx        # 6-stage scientific pipeline + validation metrics
│       └── AboutPage.tsx              # Project overview & data sources
├── public/
│   ├── data/                          # forest_changes.geojson (16 enriched polygons) + bostanlyk_boundary.geojson
│   ├── chips/                         # 32 real 10 m Sentinel-2 RGB before/after chips (2018 & 2025)
│   └── overlays/                      # 2018 Forest Mask raster PNG overlay + bounds
├── pipeline/                          # Reproducible GEE JavaScript & Python enrichment/validation scripts
│   ├── gee_three_signal_bostanlyk.js  # Primary GEE 3-signal detection script (July–August 2018 vs 2025)
│   ├── bostanlyk_gee_2018_2025.js     # Extended GEE 8-year persistence & inspector UI script
│   ├── 05_merge_gee_and_validate.py   # Raster export, S1 SAR, FIRMS, OSM, DEM, 10 m RGB & 50-pt prep
│   ├── 06_fix_chips_and_metrics.py    # Multi-scene swath fallback for gap-free 10 m RGB chips
│   ├── 07_finalize_validation_and_sheets.py # 50-point accuracy metrics & 16-polygon contact sheet
│   └── 08_fix_8yr_ndvi_curves.py      # Clean 8-year (2018–2025) July–August S2 NDVI trajectory extraction
└── deliverables/                      # Hackathon Challenge 4 Core Deliverables
    ├── rasters/                       # GeoTIFF maps (forest mask, 4-band loss comparison, dNDVI)
    ├── vector/                        # GeoJSON & ESRI Shapefile (.shp/.dbf/.shx/.prj/.cpg)
    ├── tables/                        # Summary CSVs by year & forest unit + completed 50-pt validation CSV
    ├── reports/                       # Accuracy & Hansen cross-comparison report + 16-polygon visual sheet
    └── Hakamlar_uchun_yakuniy_hisobot.md
```

---

## Running the Inspector Web App Locally

```bash
npm install
npm run dev
```

Production build & lint:

```bash
npm run lint
npm run build
npm run preview
```
