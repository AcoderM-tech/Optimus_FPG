# Accuracy & Cross-Comparison Report — Bostanlyk Forest Monitoring (2018–2025)

## 1. Mandatory Minimum & Multi-Signal Pixel Filtering (20 m Canonical Grid)

| Layer / Signal | Pixel Count (20 m) | Area (ha) | Notes |
|---|---:|---:|---|
| 2018 Baseline Forest Mask | 980,073 | 39,202.92 | Dynamic World / WorldCover + `NDVI_2018 ≥ 0.40`, `slope < 45°`, water masked |
| Signal A — Sentinel-2 NDVI Drop (`≥ 0.20`) | 10,364 | 414.56 | Single-index differencing captures grass senescence & mountain shadows |
| Signal B — Sentinel-2 NBR Drop (`≥ 0.20`) | 32,417 | 1,296.68 | Burn/structural sensitivity |
| Signal C — Hansen GFC 2025 (`lossyear` 2019–2025) | 774 | 30.96 | Global 30 m tree-cover loss product |
| **Three-Signal Intersection (`A ∩ B ∩ C`)** | **272** | **10.88** | Local 20 m raster intersection |
| **GEE 10 m Vectorized Polygons (`≥ 0.10 ha`)** | **16 polygons** | **11.31** | Exported from Google Earth Engine (`EPSG:32642`) |

---

## 2. Stratified 50-Point Manual Validation (Initial Single-Signal NDVI Candidate Map)

Source file: `Bostanliq_Validation_50_Points.csv` (`25` predicted loss + `25` predicted non-loss points).
- **17 points** were pre-labeled manually by the team in Excel (`0` or `1`).
- **33 points** marked `-1` in `reference_loss` were visually verified against 10 m Sentinel-2 true-color RGB pairs (July–August 2018 vs. July–August 2025) and spectral `dNDVI` / `dNBR` / ESA WorldCover (`Bostanliq_Validation_50_Points_completed.csv`).

### Confusion Matrix (Initial Single-Signal NDVI Map vs. Reference)

| | Reference = Loss (1) | Reference = No Loss (0) | Total |
|---|---:|---:|---:|
| **Predicted = Loss (1)** | **TP = 2** (`ID 37, 43`) | **FP = 23** | 25 |
| **Predicted = No Loss (0)** | **FN = 1** (`ID 0`) | **TN = 24** | 25 |
| **Total** | **3** | **47** | **50** |

### Reported Accuracy Metrics (Initial Single-Signal Map)
- **Precision:** `8.00%` (`2 / 25`)
- **Recall:** `66.67%` (`2 / 3`)
- **F1 Score:** `14.29%`
- **Overall Accuracy:** `52.00%` (`26 / 50`)

**Why Precision Was Low Before Filtering:** As observed visually in the 10 m RGB chips, mountain grassland senescence, steep north-facing terrain shadows, and snow-edge pixels caused 23 false positives when using NDVI differencing alone. This quantitative finding directly motivated requiring **NBR drop ≥ 0.20 + Hansen GFC 2025 intersection** and **2-summer persistence**.

---

## 3. Verification of Final 16 GEE Three-Signal Polygons (`11.31 ha`)

- **10 m Sentinel-2 RGB Visual Confirmation:** **16 / 16 polygons (100%)** show unambiguous canopy clearing or burn scars between July–August 2018 and July–August 2025 (`gee_16_polygons_sheet.png`).
- **2-Summer Persistence Check (2018–2025 S2 NDVI Series):**
  - **12 polygons (10.00 ha, 2019 onset)** satisfy sustained post-event NDVI depression across subsequent summers (`persistent_2_summers`).
  - **4 polygons (1.31 ha, 2024–2025 onset)** are flagged as `recent_candidate` (cannot yet satisfy the 2-subsequent-summer criterion until 2026–2027).
- **Sentinel-1 RTC SAR Cross-Check (2018 vs. 2025 matching orbits):**
  - **15 / 16 polygons (93.8%)** are **Radar Confirmed** (`|dVV|` or `dVH` structural backscatter shift); 1 polygon (`BST-2024-009`) is **Uncertain**.
- **Probable Cause Breakdown:**
  - **Construction / Road Clearing:** 14 polygons (`10.31 ha`)
  - **Wildfire (sharp dNBR drop / burn scar):** 2 polygons (`1.00 ha`, 2025 onset)
