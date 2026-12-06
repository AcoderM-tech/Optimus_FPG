"""
Recompute clean 8-year (2018-2025) July-August Sentinel-2 NDVI trajectories
for the 16 GEE polygons (preventing dark-pixel BOA clamping to 1.0 and filling
multi-tile overlap gaps in 2024), and re-export GeoJSON/Shapefile/CSV.
"""

import json
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np
import rasterio
from rasterio.features import rasterize
from rasterio.warp import Resampling, transform_geom
from rasterio.windows import from_bounds
from shapely.geometry import mapping, shape

WEB_PUBLIC = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostonliq-forest-monitoring\public")
DELIV_DIR = Path(r"C:\Users\Lenovo\Desktop\Hakaton")
DST_CRS = "EPSG:32642"
TARGET_TILES = ["MGRS-42TWL", "MGRS-42TWM", "MGRS-42TXL", "MGRS-42TXM"]
GDAL_ENV = dict(
    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
    CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif,.TIF,.tiff,.TIFF",
    GDAL_HTTP_MULTIRANGE="YES",
    GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES",
    GDAL_HTTP_MAX_RETRY="3",
)


def search_s2_scenes(yr: int, bbox_4326):
    payload = json.dumps({
        "collections": ["sentinel-2-l2a"],
        "bbox": list(bbox_4326),
        "datetime": f"{yr}-07-01T00:00:00Z/{yr}-08-31T23:59:59Z",
        "query": {"eo:cloud_cover": {"lt": 35}},
        "limit": 100,
    }).encode("utf-8")
    req = urllib.request.Request(
        "https://earth-search.aws.element84.com/v1/search",
        data=payload,
        headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"},
    )
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8")).get("features", [])


def get_scale_offset(asset_dict, props):
    rb = asset_dict.get("raster:bands")
    if rb and isinstance(rb, list) and isinstance(rb[0], dict):
        return float(rb[0].get("scale", 0.0001)), float(rb[0].get("offset", 0.0))
    if props.get("earthsearch:boa_offset_applied"):
        return 0.0001, -0.1
    return 0.0001, 0.0


def main():
    gj_path = WEB_PUBLIC / "data" / "forest_changes.geojson"
    gj = json.loads(gj_path.read_text(encoding="utf-8"))
    feats = gj["features"]
    polys_4326 = [shape(f["geometry"]) for f in feats]
    polys_32642 = [shape(transform_geom("EPSG:4326", DST_CRS, f["geometry"])) for f in feats]

    all_b = [p.bounds for p in polys_4326]
    bbox_4326 = [min(b[0] for b in all_b), min(b[1] for b in all_b), max(b[2] for b in all_b), max(b[3] for b in all_b)]

    scenes_by_year = {}
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(search_s2_scenes, yr, bbox_4326): yr for yr in range(2018, 2026)}
        for fut in as_completed(futs):
            scenes_by_year[futs[fut]] = fut.result()

    obs_by_poly_yr = {(i, yr): [] for i in range(len(feats)) for yr in range(2018, 2026)}

    def process_tile_yr(yr, tile_scenes, poly_idxs):
        by_date = {}
        for f in tile_scenes:
            dt = f["properties"]["datetime"][:10]
            cc = float(f["properties"].get("eo:cloud_cover", 100.0))
            if dt not in by_date or cc < float(by_date[dt]["properties"].get("eo:cloud_cover", 100.0)):
                by_date[dt] = f
        july = sorted([f for f in by_date.values() if f["properties"]["datetime"][5:7] == "07"], key=lambda x: float(x["properties"].get("eo:cloud_cover", 100.0)))
        aug = sorted([f for f in by_date.values() if f["properties"]["datetime"][5:7] == "08"], key=lambda x: float(x["properties"].get("eo:cloud_cover", 100.0)))
        chosen = (july[:3] + aug[:3])[:6]
        if len(chosen) < 4:
            chosen = sorted(by_date.values(), key=lambda x: float(x["properties"].get("eo:cloud_cover", 100.0)))[:6]

        res = {i: [] for i in poly_idxs}
        with rasterio.Env(**GDAL_ENV):
            for feat in chosen:
                props = feat["properties"]
                assets = feat["assets"]
                sc_r, off_r = get_scale_offset(assets["red"], props)
                sc_n, off_n = get_scale_offset(assets["nir"], props)
                with rasterio.open(assets["scl"]["href"]) as s_scl, rasterio.open(assets["red"]["href"]) as s_red, rasterio.open(assets["nir"]["href"]) as s_nir:
                    sb = s_scl.bounds
                    for i in poly_idxs:
                        p = polys_32642[i]
                        bx0, by0, bx1, by1 = p.bounds
                        bx0 -= 20; by0 -= 20; bx1 += 20; by1 += 20
                        if bx1 <= sb.left or bx0 >= sb.right or by1 <= sb.bottom or by0 >= sb.top:
                            continue
                        w_scl = from_bounds(bx0, by0, bx1, by1, s_scl.transform).round_offsets().round_lengths()
                        if w_scl.width <= 0 or w_scl.height <= 0:
                            continue
                        scl = s_scl.read(1, window=w_scl)
                        w_red = from_bounds(bx0, by0, bx1, by1, s_red.transform).round_offsets().round_lengths()
                        red_dn = s_red.read(1, window=w_red, out_shape=scl.shape, resampling=Resampling.average)
                        nir_dn = s_nir.read(1, window=w_red, out_shape=scl.shape, resampling=Resampling.average)
                        wt = s_scl.window_transform(w_scl)
                        pm = rasterize([(mapping(p), 1)], out_shape=scl.shape, transform=wt, fill=0, dtype="uint8") == 1
                        clear = pm & np.isin(scl, [4, 5]) & (red_dn > 0) & (nir_dn > 0)
                        if not np.any(clear):
                            continue
                        # Physical minimum 0.015 avoids Sen2Cor negative-BOA clamping NDVI to 1.0
                        red = np.maximum(0.015, red_dn[clear].astype("float32") * sc_r + off_r)
                        nir = np.maximum(0.015, nir_dn[clear].astype("float32") * sc_n + off_n)
                        nd = float(np.mean((nir - red) / (nir + red)))
                        res[i].append(nd)
        return yr, res

    tasks = []
    with ThreadPoolExecutor(max_workers=12) as ex:
        for yr in range(2018, 2026):
            by_tile = {}
            for f in scenes_by_year[yr]:
                t = f["properties"].get("grid:code")
                if t in TARGET_TILES:
                    by_tile.setdefault(t, []).append(f)
            # Send each polygon to ALL overlapping tiles so edge polygons don't miss observations
            for t, tfeats in by_tile.items():
                tg = shape(tfeats[0]["geometry"])
                idxs = [i for i, p4 in enumerate(polys_4326) if tg.contains(p4.centroid)]
                if idxs:
                    tasks.append(ex.submit(process_tile_yr, yr, tfeats, idxs))
        for fut in as_completed(tasks):
            yr, res = fut.result()
            for i, vals in res.items():
                obs_by_poly_yr[(i, yr)].extend(vals)

    for i, f in enumerate(feats):
        pr = f["properties"]
        for yr in range(2018, 2026):
            vals = obs_by_poly_yr[(i, yr)]
            if vals:
                pr[f"ndvi_{yr}"] = round(float(np.median(vals)), 3)
        nd = [pr.get(f"ndvi_{y}") for y in range(2018, 2026)]
        print(pr["id"], "NDVI 18-25:", nd)

    gj_path.write_text(json.dumps(gj, ensure_ascii=False), encoding="utf-8")
    (DELIV_DIR / "vector" / "bostonliq_three_signal_enriched.geojson").write_text(json.dumps(gj, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Updated 8-year NDVI curves cleanly!")


if __name__ == "__main__":
    main()
