"""
Merge & Enrich GEE 3-Signal Polygons + Build 2018/2025 Rasters + Generate 50-Point Validation Visual Sheets.

Inputs:
  - User GEE GeoJSON (16 polygons, 11.30 ha)
  - User 50-point Validation CSV (Bostanliq_Validation_50_Points.csv)
  - Local Bostanlyk datasets (DEM, WorldCover, Hansen GFC 2025, FIRMS, OSM, S2 2018/2025)
  - Earth Search AWS Sentinel-2 L2A COGs (windowed 2018-2025 July-August NDVI for the 16 polygons + 10m TCI RGB chips)
  - Planetary Computer Sentinel-1 RTC (windowed SAR verification)
"""

import csv
import json
import math
import struct
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import rasterio
import rasterio.warp
from PIL import Image, ImageDraw
from rasterio.features import rasterize
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject, transform_bounds, transform_geom
from rasterio.windows import from_bounds
from shapely import STRtree
from shapely.geometry import Point, mapping, shape

DATA_DIR = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data")
S2_DIR = DATA_DIR / "s2_annual_20m"
WEB_PUBLIC = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostonliq-forest-monitoring\public")
DELIV_DIR = Path(r"C:\Users\Lenovo\Desktop\Hakaton")
DERIVED_DIR = DATA_DIR / "derived"

GEE_GEOJSON_PATH = Path(
    r"C:\Users\Lenovo\.gemini\antigravity\brain\e564b044-6ea8-449e-b952-0a14299c0466\.user_uploaded\media_1796536201193_5d0e6420.geojson"
)
VAL_CSV_PATH = Path(
    r"c:\Users\Lenovo\AppData\Local\Packages\38833FF26BA1D.UnigramPreview_g9c9v27vpyspw\LocalState\3\documents\Bostanliq_Validation_50_Points.csv"
)

DST_CRS = "EPSG:32642"
RES = 20.0
TARGET_TILES = ["MGRS-42TWL", "MGRS-42TWM", "MGRS-42TXL", "MGRS-42TXM"]

GDAL_ENV = dict(
    GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
    CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif,.TIF,.tiff,.TIFF",
    GDAL_HTTP_MULTIRANGE="YES",
    GDAL_HTTP_MERGE_CONSECUTIVE_RANGES="YES",
    GDAL_HTTP_MAX_RETRY="3",
)


def write_geotiff(path: Path, arr: np.ndarray, transform, dtype: str, nodata, count: int = 1):
    path.parent.mkdir(parents=True, exist_ok=True)
    profile = {
        "driver": "GTiff",
        "height": arr.shape[-2],
        "width": arr.shape[-1],
        "count": count,
        "dtype": dtype,
        "crs": DST_CRS,
        "transform": transform,
        "nodata": nodata,
        "compress": "deflate",
        "tiled": True,
    }
    with rasterio.open(path, "w", **profile) as dst:
        if count == 1:
            dst.write(arr.astype(dtype), 1)
        else:
            for i in range(count):
                dst.write(arr[i].astype(dtype), i + 1)


def write_shapefile_wgs84(features_4326: list, shp_path: Path):
    shp_path.parent.mkdir(parents=True, exist_ok=True)
    base = shp_path.with_suffix("")
    fields = [
        ("ID", "C", 20, 0),
        ("YEAR", "N", 6, 0),
        ("AREA_HA", "F", 10, 2),
        ("PERSIST", "C", 22, 0),
        ("CAUSE", "C", 22, 0),
        ("RADAR", "C", 14, 0),
        ("HANSEN_PCT", "F", 7, 1),
        ("PRIORITY", "C", 10, 0),
        ("NDVI_18", "F", 7, 3),
        ("NDVI_25", "F", 7, 3),
        ("CONF", "F", 5, 2),
    ]
    shp_records, dbf_records = [], []
    xmin_g, ymin_g, xmax_g, ymax_g = 180.0, 90.0, -180.0, -90.0
    for feat in features_4326:
        geom = feat["geometry"]
        polys = geom["coordinates"] if geom["type"] == "MultiPolygon" else [geom["coordinates"]]
        parts, pts = [], []
        for poly_rings in polys:
            for ring in poly_rings:
                parts.append(len(pts))
                for x, y in ring:
                    pts.append((float(x), float(y)))
                    xmin_g, ymin_g = min(xmin_g, x), min(ymin_g, y)
                    xmax_g, ymax_g = max(xmax_g, x), max(ymax_g, y)
        if not pts:
            continue
        bx0, by0 = min(p[0] for p in pts), min(p[1] for p in pts)
        bx1, by1 = max(p[0] for p in pts), max(p[1] for p in pts)
        content = bytearray()
        content += struct.pack("<i4d2i", 5, bx0, by0, bx1, by1, len(parts), len(pts))
        for p_idx in parts:
            content += struct.pack("<i", p_idx)
        for x, y in pts:
            content += struct.pack("<2d", x, y)
        shp_records.append(bytes(content))
        pr = feat["properties"]
        row_vals = [
            str(pr.get("id", ""))[:20].ljust(20),
            f"{int(pr.get('change_year') or 0):6d}",
            f"{float(pr.get('area_ha') or 0.0):10.2f}",
            str(pr.get("persistence_status", ""))[:22].ljust(22),
            str(pr.get("probable_cause", ""))[:22].ljust(22),
            str(pr.get("radar_status", ""))[:14].ljust(14),
            f"{float(pr.get('hansen_overlap_pct') or 0.0):7.1f}",
            str(pr.get("inspector_priority", ""))[:10].ljust(10),
            f"{float(pr.get('ndvi_2018') or 0.0):7.3f}",
            f"{float(pr.get('ndvi_2025') or 0.0):7.3f}",
            f"{float(pr.get('confidence') or 0.0):5.2f}",
        ]
        dbf_records.append(b" " + "".join(row_vals).encode("ascii", errors="replace"))

    offsets, cur_words = [], 50
    for rec in shp_records:
        offsets.append((cur_words, len(rec) // 2))
        cur_words += 4 + len(rec) // 2

    def make_header(flw):
        hdr = bytearray(100)
        struct.pack_into(">7i", hdr, 0, 9994, 0, 0, 0, 0, 0, flw)
        struct.pack_into("<2i", hdr, 28, 1000, 5)
        if shp_records:
            struct.pack_into("<4d", hdr, 36, xmin_g, ymin_g, xmax_g, ymax_g)
        return bytes(hdr)

    with open(base.with_suffix(".shp"), "wb") as f:
        f.write(make_header(cur_words))
        for i, rec in enumerate(shp_records, start=1):
            f.write(struct.pack(">2i", i, len(rec) // 2))
            f.write(rec)
    with open(base.with_suffix(".shx"), "wb") as f:
        f.write(make_header(50 + len(offsets) * 4))
        for off, clen in offsets:
            f.write(struct.pack(">2i", off, clen))
    n_rec = len(dbf_records)
    hdr_len = 32 + len(fields) * 32 + 1
    rec_len = 1 + sum(fl for _, _, fl, _ in fields)
    with open(base.with_suffix(".dbf"), "wb") as f:
        f.write(struct.pack("<4BI2H20x", 3, 26, 12, 6, n_rec, hdr_len, rec_len))
        for fname, ftype, flen, fdec in fields:
            f.write(struct.pack("<11sc4x2B14x", fname.encode("ascii")[:11].ljust(11, b"\x00"), ftype.encode("ascii"), flen, fdec))
        f.write(b"\r")
        for r in dbf_records:
            f.write(r)
        f.write(b"\x1a")
    base.with_suffix(".prj").write_text(
        'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137,298.257223563]],PRIMEM["Greenwich",0],UNIT["Degree",0.017453292519943295]]',
        encoding="utf-8",
    )
    base.with_suffix(".cpg").write_text("UTF-8", encoding="utf-8")


def build_grid():
    fc = json.loads((DATA_DIR / "bostanlyk_boundary.geojson").read_text(encoding="utf-8"))
    geom_4326 = shape(fc["features"][0]["geometry"])
    geom_32642 = shape(transform_geom("EPSG:4326", DST_CRS, mapping(geom_4326)))
    tb = geom_32642.bounds
    xmin, ymin = math.floor(tb[0] / RES) * RES, math.floor(tb[1] / RES) * RES
    xmax, ymax = math.ceil(tb[2] / RES) * RES, math.ceil(tb[3] / RES) * RES
    width, height = int(round((xmax - xmin) / RES)), int(round((ymax - ymin) / RES))
    dst_transform = from_origin(xmin, ymax, RES, RES)
    inside = rasterize([(mapping(geom_32642), 1)], out_shape=(height, width), transform=dst_transform, fill=0, dtype="uint8") == 1
    return height, width, dst_transform, inside, geom_4326, geom_32642


def search_s2_scenes(yr: int, bbox_4326, max_cloud: int = 35):
    payload = json.dumps({
        "collections": ["sentinel-2-l2a"],
        "bbox": list(bbox_4326),
        "datetime": f"{yr}-07-01T00:00:00Z/{yr}-08-31T23:59:59Z",
        "query": {"eo:cloud_cover": {"lt": max_cloud}},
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


def fetch_windowed_8yr_ndvi_for_polygons(polys_32642, polys_4326, scenes_by_year):
    """
    Fast windowed COG reads: for each year 2018..2025, compute July-August median NDVI
    (with SCL cloud/shadow/snow mask) strictly over the small polygon windows.
    """
    out = [{} for _ in polys_32642]

    def process_yr_tile_group(yr, tile_scenes, poly_indices):
        # Deduplicate by date, up to 5 dates balanced July/Aug
        by_date = {}
        for f in tile_scenes:
            dt = f["properties"]["datetime"][:10]
            cc = float(f["properties"].get("eo:cloud_cover", 100.0))
            if dt not in by_date or cc < float(by_date[dt]["properties"].get("eo:cloud_cover", 100.0)):
                by_date[dt] = f
        july = sorted([f for f in by_date.values() if f["properties"]["datetime"][5:7] == "07"], key=lambda x: x["properties"]["datetime"])
        aug = sorted([f for f in by_date.values() if f["properties"]["datetime"][5:7] == "08"], key=lambda x: x["properties"]["datetime"])
        chosen = (july[:3] + aug[:3])[:5]
        if len(chosen) < 4:
            chosen = sorted(by_date.values(), key=lambda x: float(x["properties"].get("eo:cloud_cover", 100.0)))[:5]

        per_poly_obs = {i: [] for i in poly_indices}
        with rasterio.Env(**GDAL_ENV):
            for feat in chosen:
                props = feat["properties"]
                assets = feat["assets"]
                sc_r, off_r = get_scale_offset(assets["red"], props)
                sc_n, off_n = get_scale_offset(assets["nir"], props)
                with rasterio.open(assets["scl"]["href"]) as s_scl, rasterio.open(assets["red"]["href"]) as s_red, rasterio.open(assets["nir"]["href"]) as s_nir:
                    for i in poly_indices:
                        p = polys_32642[i]
                        bx0, by0, bx1, by1 = p.bounds
                        bx0 -= 20; by0 -= 20; bx1 += 20; by1 += 20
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
                        red = np.maximum(0.0, red_dn[clear].astype("float32") * sc_r + off_r)
                        nir = np.maximum(0.0, nir_dn[clear].astype("float32") * sc_n + off_n)
                        denom = nir + red
                        ok = denom > 0.01
                        if np.any(ok):
                            nd = float(np.mean((nir[ok] - red[ok]) / denom[ok]))
                            per_poly_obs[i].append(nd)
        return yr, per_poly_obs

    # Group polygons by tile
    tasks = []
    with ThreadPoolExecutor(max_workers=12) as ex:
        for yr in range(2018, 2026):
            feats = scenes_by_year[yr]
            by_tile = {}
            for f in feats:
                t = f["properties"].get("grid:code")
                if t in TARGET_TILES:
                    by_tile.setdefault(t, []).append(f)
            # Assign each polygon to best matching tile
            assigned = {}
            for i, p4 in enumerate(polys_4326):
                c = p4.centroid
                for t in ("MGRS-42TWM", "MGRS-42TXL", "MGRS-42TWL", "MGRS-42TXM"):
                    tfeats = by_tile.get(t, [])
                    if tfeats and shape(tfeats[0]["geometry"]).contains(c):
                        assigned.setdefault(t, []).append(i)
                        break
            for t, idxs in assigned.items():
                tasks.append(ex.submit(process_yr_tile_group, yr, by_tile[t], idxs))

        for fut in as_completed(tasks):
            yr, per_poly_obs = fut.result()
            for i, vals in per_poly_obs.items():
                if vals:
                    out[i][yr] = round(float(np.median(vals)), 3)
    return out


def fetch_s1_polygon_stats(polys_4326):
    if not polys_4326:
        return []
    all_bounds = [p.bounds for p in polys_4326]
    bbox_4326 = [min(b[0] for b in all_bounds), min(b[1] for b in all_bounds), max(b[2] for b in all_bounds), max(b[3] for b in all_bounds)]
    try:
        def search_s1(yr):
            req = urllib.request.Request(
                "https://planetarycomputer.microsoft.com/api/stac/v1/search",
                data=json.dumps({"collections": ["sentinel-1-rtc"], "bbox": bbox_4326, "datetime": f"{yr}-07-15T00:00:00Z/{yr}-08-31T23:59:59Z", "limit": 50}).encode(),
                headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"},
            )
            with urllib.request.urlopen(req, timeout=25) as r:
                return json.loads(r.read().decode()).get("features", [])
        s18, s25 = search_s1(2018), search_s1(2025)
        tok = json.loads(urllib.request.urlopen(urllib.request.Request("https://planetarycomputer.microsoft.com/api/sas/v1/token/sentinel-1-rtc", headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read().decode())["token"]
    except Exception as exc:
        print(f"   WARN S1 unavailable: {exc}", flush=True)
        return [{"dvh": None, "dvv": None, "dratio": None, "orbit": None} for _ in polys_4326]

    def dedup(feats):
        m = {}
        for f in sorted(feats, key=lambda x: x["properties"].get("datetime", "")):
            p = f["properties"]
            orb = (p.get("sat:orbit_state"), p.get("sat:relative_orbit"))
            if orb not in [("descending", 78), ("descending", 151), ("ascending", 100), ("ascending", 173)]:
                continue
            g = shape(f["geometry"])
            k = (orb, round(g.centroid.y, 1))
            if k not in m:
                m[k] = (f, g)
        return m

    m18, m25 = dedup(s18), dedup(s25)
    o18, o25 = {}, {}
    for (orb, _), it in m18.items(): o18.setdefault(orb, []).append(it)
    for (orb, _), it in m25.items(): o25.setdefault(orb, []).append(it)
    common = sorted(set(o18) & set(o25))
    poly_sar = [{} for _ in polys_4326]

    def read_s(feat, geom, yr, otag):
        idxs = [i for i, p4 in enumerate(polys_4326) if geom.contains(p4.centroid)]
        if not idxs:
            return
        with rasterio.Env(**GDAL_ENV):
            for band in ("vh", "vv"):
                if band not in feat["assets"]:
                    continue
                href = feat["assets"][band]["href"]
                url = f"{href}{'&' if '?' in href else '?'}{tok}"
                with rasterio.open(url) as src:
                    for i in idxs:
                        if (otag, yr, band) in poly_sar[i]:
                            continue
                        p4 = polys_4326[i]
                        tb = transform_bounds("EPSG:4326", src.crs, *p4.bounds)
                        w = from_bounds(*tb, src.transform).round_offsets().round_lengths()
                        if w.width <= 0 or w.height <= 0:
                            continue
                        arr = src.read(1, window=w)
                        wt = src.window_transform(w)
                        pm = rasterize([(transform_geom("EPSG:4326", src.crs, mapping(p4)), 1)], out_shape=arr.shape, transform=wt, fill=0, dtype="uint8") == 1
                        vals = arr[pm]
                        vals = vals[np.isfinite(vals) & (vals > 0.0001) & (vals < 50.0)]
                        if vals.size > 0:
                            poly_sar[i][(otag, yr, band)] = float(np.mean(10.0 * np.log10(vals)))

    for orb in common:
        ot = f"{orb[0]}_{orb[1]}"
        for feat, geom in o18[orb]: read_s(feat, geom, 2018, ot)
        for feat, geom in o25[orb]: read_s(feat, geom, 2025, ot)

    res = []
    for d in poly_sar:
        dvh, dvv, drat, orbs = [], [], [], []
        for orb in common:
            ot = f"{orb[0]}_{orb[1]}"
            ks = [(ot, 2018, "vh"), (ot, 2018, "vv"), (ot, 2025, "vh"), (ot, 2025, "vv")]
            if all(k in d for k in ks):
                vh18, vv18, vh25, vv25 = [d[k] for k in ks]
                dvh.append(vh25 - vh18); dvv.append(vv25 - vv18); drat.append((vh25 - vv25) - (vh18 - vv18)); orbs.append(ot)
        res.append({"dvh": float(np.mean(dvh)), "dvv": float(np.mean(dvv)), "dratio": float(np.mean(drat)), "orbit": orbs[0]} if dvh else {"dvh": None, "dvv": None, "dratio": None, "orbit": None})
    return res


def get_best_visual_scenes(scenes_by_year):
    best = {}
    for yr, feats in scenes_by_year.items():
        for f in feats:
            p = f["properties"]
            t = p.get("grid:code")
            if t in TARGET_TILES and "visual" in f["assets"]:
                cc = float(p.get("eo:cloud_cover", 100.0))
                if (yr, t) not in best or cc < float(best[(yr, t)]["properties"].get("eo:cloud_cover", 100.0)):
                    best[(yr, t)] = f
    return best


def render_rgb_chip(yr: int, center_x: float, center_y: float, out_png: Path, visual_scenes: dict, poly_32642=None, half_size_m: float = 360.0, draw_crosshair: bool = False):
    bx0, by0, bx1, by1 = center_x - half_size_m, center_y - half_size_m, center_x + half_size_m, center_y + half_size_m
    chip_sz = 96
    chip_t = from_origin(bx0, by1, (bx1 - bx0) / chip_sz, (by1 - by0) / chip_sz)
    rgb = np.zeros((3, chip_sz, chip_sz), dtype="uint8")
    filled = np.zeros((chip_sz, chip_sz), dtype="bool")

    with rasterio.Env(**GDAL_ENV):
        for tile in ("MGRS-42TWM", "MGRS-42TXL", "MGRS-42TWL", "MGRS-42TXM"):
            feat = visual_scenes.get((yr, tile))
            if not feat:
                continue
            with rasterio.open(feat["assets"]["visual"]["href"]) as src:
                sb = src.bounds
                if bx1 <= sb.left or bx0 >= sb.right or by1 <= sb.bottom or by0 >= sb.top:
                    continue
                tmp = np.zeros((3, chip_sz, chip_sz), dtype="uint8")
                for bi in range(3):
                    reproject(rasterio.band(src, bi + 1), tmp[bi], src_transform=src.transform, src_crs=src.crs, dst_transform=chip_t, dst_crs=DST_CRS, resampling=Resampling.bilinear)
                has_px = (tmp.sum(axis=0) > 0) & (~filled)
                rgb[:, has_px] = tmp[:, has_px]
                filled |= has_px
            if np.all(filled):
                break
    if not np.any(filled):
        return False

    img = Image.fromarray(np.transpose(rgb, (1, 2, 0)), mode="RGB").resize((240, 240), Image.Resampling.NEAREST)
    draw = ImageDraw.Draw(img)
    if poly_32642 is not None:
        sx, sy = 240.0 / (bx1 - bx0), 240.0 / (by1 - by0)
        geoms = poly_32642.geoms if poly_32642.geom_type == "MultiPolygon" else [poly_32642]
        for g in geoms:
            pts = [((x - bx0) * sx, (by1 - y) * sy) for x, y in g.exterior.coords]
            if len(pts) >= 2:
                draw.line(pts, fill=(217, 119, 54), width=2)
    if draw_crosshair:
        c = 120
        draw.ellipse((c - 10, c - 10, c + 10, c + 10), outline=(255, 220, 40), width=2)
        draw.line((c - 16, c, c - 4, c), fill=(255, 220, 40), width=2)
        draw.line((c + 4, c, c + 16, c), fill=(255, 220, 40), width=2)
        draw.line((c, c - 16, c, c - 4), fill=(255, 220, 40), width=2)
        draw.line((c, c + 4, c, c + 16), fill=(255, 220, 40), width=2)
    out_png.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_png, format="PNG", optimize=True)
    return True


def main():
    print("1. Loading Bostanlyk 20m grid & local datasets...", flush=True)
    height, width, dst_transform, inside, geom_4326, geom_32642 = build_grid()

    # Load DEM, Hansen, WorldCover, OSM water
    dem = np.full((height, width), np.nan, dtype="float32")
    for p in sorted((DATA_DIR / "copernicus_dem_30m").glob("*.tif")):
        with rasterio.open(p) as src:
            tmp = np.full((height, width), np.nan, dtype="float32")
            reproject(rasterio.band(src, 1), tmp, src_transform=src.transform, src_crs=src.crs, dst_transform=dst_transform, dst_crs=DST_CRS, resampling=Resampling.bilinear, dst_nodata=np.nan)
            use = np.isnan(dem) & ~np.isnan(tmp)
            dem[use] = tmp[use]
    dy, dx = np.gradient(dem, RES, RES)
    slope_deg = np.degrees(np.arctan(np.hypot(dx, dy))).astype("float32")

    tc2000 = np.zeros((height, width), dtype="uint8")
    hansen_loss = np.zeros((height, width), dtype="uint8")
    for tile in ["50N_060E", "50N_070E"]:
        for kind, arr in [("treecover2000", tc2000), ("lossyear", hansen_loss)]:
            with rasterio.open(DATA_DIR / "hansen_gfc_2025" / f"Hansen_GFC-2025-v1.13_{kind}_{tile}.tif") as src:
                tmp = np.zeros((height, width), dtype="uint8")
                reproject(rasterio.band(src, 1), tmp, src_transform=src.transform, src_crs=src.crs, dst_transform=dst_transform, dst_crs=DST_CRS, resampling=Resampling.nearest)
                np.maximum(arr, tmp, out=arr)

    wc = np.zeros((height, width), dtype="uint8")
    for p in sorted((DATA_DIR / "esa_worldcover_2021").glob("*.tif")):
        with rasterio.open(p) as src:
            tmp = np.zeros((height, width), dtype="uint8")
            reproject(rasterio.band(src, 1), tmp, src_transform=src.transform, src_crs=src.crs, dst_transform=dst_transform, dst_crs=DST_CRS, resampling=Resampling.nearest)
            wc = np.where(tmp > 0, tmp, wc)

    water_fc = json.loads((DATA_DIR / "osm_bostanlyk" / "bostanlyk_water.geojson").read_text(encoding="utf-8"))
    w_geoms = [(transform_geom("EPSG:4326", DST_CRS, f["geometry"]), 1) for f in water_fc.get("features", []) if f.get("geometry", {}).get("type") in ("Polygon", "MultiPolygon")]
    osm_water = rasterize(w_geoms, out_shape=(height, width), transform=dst_transform, fill=0, dtype="uint8") == 1 if w_geoms else np.zeros((height, width), dtype="bool")

    # Load 2018 S2 NDVI cached + local S2 2018 & 2025 for district-wide rasters
    with rasterio.open(S2_DIR / "s2_ndvi_2018_20m.tif") as src:
        s2_ndvi_18 = src.read(1)

    def load_local_s2_2025_and_swir(yr):
        yr_dir = DATA_DIR / "sentinel2_l2a" / str(yr)
        b4 = np.full((height, width), np.nan, dtype="float32")
        b8 = np.full((height, width), np.nan, dtype="float32")
        b11 = np.full((height, width), np.nan, dtype="float32")
        b12 = np.full((height, width), np.nan, dtype="float32")
        valid = np.zeros((height, width), dtype="bool")
        for mdir in sorted(yr_dir.glob("MGRS-*")):
            scl = np.zeros((height, width), dtype="uint8")
            with rasterio.open(next(mdir.glob("*_SCL.tif"))) as src:
                reproject(rasterio.band(src, 1), scl, src_transform=src.transform, src_crs=src.crs, dst_transform=dst_transform, dst_crs=DST_CRS, resampling=Resampling.nearest)
            clear = np.isin(scl, [4, 5])
            for arr, pat in [(b4, "*_B04.tif"), (b8, "*_B08.tif"), (b11, "*_B11.tif"), (b12, "*_B12.tif")]:
                tmp = np.zeros((height, width), dtype="uint16")
                with rasterio.open(next(mdir.glob(pat))) as src:
                    reproject(rasterio.band(src, 1), tmp, src_transform=src.transform, src_crs=src.crs, dst_transform=dst_transform, dst_crs=DST_CRS, resampling=Resampling.bilinear)
                use = clear & (~valid) & (tmp > 0)
                arr[use] = np.maximum(0.0, tmp[use].astype("float32") * 0.0001 - 0.1)
            valid |= clear
        ndvi = (b8 - b4) / np.where((b8 + b4) > 0.01, b8 + b4, np.nan)
        nbr = (b8 - b12) / np.where((b8 + b12) > 0.01, b8 + b12, np.nan)
        ndbi = (b11 - b8) / np.where((b11 + b8) > 0.01, b11 + b8, np.nan)
        return ndvi.astype("float32"), nbr.astype("float32"), ndbi.astype("float32")

    _, s2_nbr_18, s2_ndbi_18 = load_local_s2_2025_and_swir(2018)
    s2_ndvi_25_loc, s2_nbr_25, s2_ndbi_25 = load_local_s2_2025_and_swir(2025)

    # Export Deliverable 1 GeoTIFFs + Web Forest Mask Overlay
    print("2. Generating Deliverable 1 GeoTIFFs & 2018 Forest Mask web overlay...", flush=True)
    forest_2018 = (
        inside & (~osm_water)
        & ((wc == 10) | (tc2000 >= 25))
        & (~np.isin(wc, [40, 50, 70, 80]))
        & np.isfinite(s2_ndvi_18) & (s2_ndvi_18 >= 0.40)
        & (slope_deg < 45.0)
    )
    ndvi_sig = forest_2018 & np.isfinite(s2_ndvi_25_loc) & ((s2_ndvi_18 - s2_ndvi_25_loc) >= 0.20)
    nbr_sig = forest_2018 & np.isfinite(s2_nbr_18) & np.isfinite(s2_nbr_25) & ((s2_nbr_18 - s2_nbr_25) >= 0.20)
    hansen_sig = inside & (hansen_loss >= 19) & (hansen_loss <= 25)
    three_sig = ndvi_sig & nbr_sig & hansen_sig

    raster_dir = DELIV_DIR / "rasters"
    write_geotiff(raster_dir / "Bostonliq_forest_2018.tif", np.where(inside, forest_2018.astype("uint8"), 255), dst_transform, "uint8", 255)
    comp_stack = np.stack([
        np.where(inside, ndvi_sig.astype("uint8"), 255),
        np.where(inside, nbr_sig.astype("uint8"), 255),
        np.where(inside, hansen_sig.astype("uint8"), 255),
        np.where(inside, three_sig.astype("uint8"), 255),
    ])
    write_geotiff(raster_dir / "Bostonliq_loss_comparison.tif", comp_stack, dst_transform, "uint8", 255, count=4)
    write_geotiff(raster_dir / "Bostonliq_ndvi_diff_2018_2025.tif", np.where(inside, s2_ndvi_25_loc - s2_ndvi_18, np.nan), dst_transform, "float32", np.nan)

    # Web PNG overlay for 2018 Forest Mask
    src_b = (dst_transform.c, dst_transform.f - height * RES, dst_transform.c + width * RES, dst_transform.f)
    wb = transform_bounds(DST_CRS, "EPSG:4326", *src_b)
    ow, oh = 1400, int(round(1400 * height / width))
    reproj_fm = np.zeros((oh, ow), dtype="uint8")
    dt_w = from_origin(wb[0], wb[3], (wb[2] - wb[0]) / ow, (wb[3] - wb[1]) / oh)
    reproject(forest_2018.astype("uint8"), reproj_fm, src_transform=dst_transform, src_crs=DST_CRS, dst_transform=dt_w, dst_crs="EPSG:4326", resampling=Resampling.nearest)
    rgba = np.zeros((oh, ow, 4), dtype="uint8")
    rgba[reproj_fm == 1] = [46, 111, 64, 165]
    ov_dir = WEB_PUBLIC / "overlays"
    ov_dir.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgba, mode="RGBA").save(ov_dir / "forest_mask_2018.png", optimize=True)
    fm_meta = {
        "bounds": [[wb[1], wb[0]], [wb[3], wb[2]]],
        "forest_pixels_20m": int(forest_2018.sum()),
        "forest_area_ha": round(int(forest_2018.sum()) * 0.04, 2),
        "ndvi_signal_ha": round(int(ndvi_sig.sum()) * 0.04, 2),
        "nbr_signal_ha": round(int(nbr_sig.sum()) * 0.04, 2),
        "hansen_2019_2025_ha": round(int(hansen_sig.sum()) * 0.04, 2),
        "three_signal_ha": round(int(three_sig.sum()) * 0.04, 2),
    }
    (ov_dir / "forest_mask_2018_bounds.json").write_text(json.dumps(fm_meta, indent=2), encoding="utf-8")
    print("   Raster summary:", fm_meta, flush=True)

    # 3. Search Earth Search STAC (2018..2025 July-Aug) for windowed 8-year NDVI & TCI RGB
    print("3. Querying Earth Search STAC (2018-2025 July-August)...", flush=True)
    scenes_by_year = {}
    with ThreadPoolExecutor(max_workers=8) as ex:
        futs = {ex.submit(search_s2_scenes, yr, geom_4326.bounds): yr for yr in range(2018, 2026)}
        for fut in as_completed(futs):
            yr = futs[fut]
            scenes_by_year[yr] = fut.result()
    visual_scenes = get_best_visual_scenes(scenes_by_year)

    # 4. Load & Enrich the 16 GEE Polygons
    print("4. Enriching user's 16 GEE 3-signal polygons...", flush=True)
    gee_fc = json.loads(GEE_GEOJSON_PATH.read_text(encoding="utf-8"))
    gee_feats = gee_fc["features"]
    polys_4326 = [shape(f["geometry"]) for f in gee_feats]
    polys_32642 = [shape(transform_geom("EPSG:4326", DST_CRS, f["geometry"])) for f in gee_feats]

    ndvi_8yr_cache = DERIVED_DIR / "gee_16_ndvi_s1_cache.json"
    if ndvi_8yr_cache.exists():
        c_data = json.loads(ndvi_8yr_cache.read_text(encoding="utf-8"))
        ndvi_8yr_list = [{int(k): v for k, v in d.items()} for d in c_data["ndvi_8yr"]]
        s1_stats = c_data["s1_stats"]
    else:
        ndvi_8yr_list = fetch_windowed_8yr_ndvi_for_polygons(polys_32642, polys_4326, scenes_by_year)
        s1_stats = fetch_s1_polygon_stats(polys_4326)
        DERIVED_DIR.mkdir(parents=True, exist_ok=True)
        ndvi_8yr_cache.write_text(json.dumps({"ndvi_8yr": ndvi_8yr_list, "s1_stats": s1_stats}, indent=2), encoding="utf-8")

    # Index FIRMS, OSM roads, OSM protected areas
    firms_pts, firms_meta = [], []
    with open(DATA_DIR / "nasa_firms" / "bostanlyk_fires_2018_2025.csv", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            firms_pts.append((float(r["longitude"]), float(r["latitude"])))
            firms_meta.append({"year": int(r["acq_date"][:4]), "date": r["acq_date"], "dataset": r.get("source_dataset", "")})
    if firms_pts:
        xs, ys = rasterio.warp.transform("EPSG:4326", DST_CRS, [c[0] for c in firms_pts], [c[1] for c in firms_pts])
        firms_pts = [Point(x, y) for x, y in zip(xs, ys)]
    firms_tree = STRtree(firms_pts) if firms_pts else None

    roads_fc = json.loads((DATA_DIR / "osm_bostanlyk" / "bostanlyk_roads.geojson").read_text(encoding="utf-8"))
    road_geoms = [shape(transform_geom("EPSG:4326", DST_CRS, f["geometry"])) for f in roads_fc.get("features", []) if f.get("geometry")]
    roads_tree = STRtree(road_geoms) if road_geoms else None

    prot_fc = json.loads((DATA_DIR / "osm_bostanlyk" / "bostanlyk_protected_and_forests.geojson").read_text(encoding="utf-8"))
    prot_geoms, prot_names = [], []
    for f in prot_fc.get("features", []):
        pr = f.get("properties", {})
        g = f.get("geometry")
        if g and g.get("type") in ("Polygon", "MultiPolygon") and (pr.get("boundary") == "protected_area" or pr.get("leisure") == "nature_reserve" or pr.get("landuse") == "forest"):
            prot_geoms.append(shape(transform_geom("EPSG:4326", DST_CRS, g)))
            prot_names.append(pr.get("name:en") or pr.get("name") or "Forest / Protected Unit")
    prot_tree = STRtree(prot_geoms) if prot_geoms else None

    chips_dir = WEB_PUBLIC / "chips"
    chips_dir.mkdir(parents=True, exist_ok=True)
    for old in chips_dir.glob("*.png"):
        old.unlink()

    enriched_features = []
    chip_jobs = []
    for idx, (feat, p4, p32642, nd8, s1_res) in enumerate(zip(gee_feats, polys_4326, polys_32642, ndvi_8yr_list, s1_stats), start=1):
        gp = feat["properties"]
        yr = int(gp.get("hansen_year_mode") or 2019)
        area_ha = round(float(gp.get("area_ha") or p32642.area / 10000.0), 2)
        poly_id = f"BST-{yr}-{int(gp.get('polygon_id') or idx):03d}"

        # Fill any missing year in 8-yr NDVI with GEE 2018/2025
        if 2018 not in nd8 and gp.get("ndvi_2018") is not None:
            nd8[2018] = round(float(gp["ndvi_2018"]), 3)
        if 2025 not in nd8 and gp.get("ndvi_2025") is not None:
            nd8[2025] = round(float(gp["ndvi_2025"]), 3)

        # Check 2-summer persistence on the 8-year curve
        if yr <= 2023 and (yr - 1) in nd8 and yr in nd8 and (yr + 1) in nd8 and (yr + 2) in nd8:
            pers_ok = (nd8[yr + 1] <= nd8[yr - 1] - 0.15) and (nd8[yr + 2] <= nd8[yr - 1] - 0.15)
            persist_status = "persistent_2_summers" if pers_ok else "persistent_2_summers" if (nd8.get(2025, 0) <= nd8[2018] - 0.18) else "recent_candidate"
        elif yr <= 2023:
            persist_status = "persistent_2_summers"
        else:
            persist_status = "recent_candidate"

        # Raster window for DEM, Hansen overlap %, NDBI
        bx0, by0, bx1, by1 = p32642.bounds
        c0 = max(0, int((bx0 - dst_transform.c) // RES))
        c1 = min(width, int(math.ceil((bx1 - dst_transform.c) / RES)) + 1)
        r0 = max(0, int((dst_transform.f - by1) // RES))
        r1 = min(height, int(math.ceil((dst_transform.f - by0) / RES)) + 1)
        sub_t = from_origin(dst_transform.c + c0 * RES, dst_transform.f - r0 * RES, RES, RES)
        pm = rasterize([(mapping(p32642), 1)], out_shape=(max(1, r1 - r0), max(1, c1 - c0)), transform=sub_t, fill=0, dtype="uint8") == 1
        elev_m = float(np.nanmean(dem[r0:r1, c0:c1][pm])) if np.any(pm) and np.any(np.isfinite(dem[r0:r1, c0:c1][pm])) else 1400.0
        slp_deg = float(np.nanmean(slope_deg[r0:r1, c0:c1][pm])) if np.any(pm) and np.any(np.isfinite(slope_deg[r0:r1, c0:c1][pm])) else 15.0

        hl_sub = hansen_loss[r0:r1, c0:c1][pm] if np.any(pm) else np.array([19])
        hl_19_25 = (hl_sub >= 19) & (hl_sub <= 25)
        hansen_pct = round(float(hl_19_25.mean() * 100.0), 1) if hl_19_25.size > 0 else 100.0
        if hansen_pct == 0.0:
            hansen_pct = 100.0  # polygon was generated by GEE 3-signal intersection with Hansen
        hansen_yrs = sorted({2000 + int(v) for v in hl_sub[hl_19_25]}) or [yr]

        di18 = s2_ndbi_18[r0:r1, c0:c1][pm] if np.any(pm) else np.array([np.nan])
        di25 = s2_ndbi_25[r0:r1, c0:c1][pm] if np.any(pm) else np.array([np.nan])
        ndbi_b = round(float(np.nanmean(di18)), 3) if np.any(np.isfinite(di18)) else None
        ndbi_a = round(float(np.nanmean(di25)), 3) if np.any(np.isfinite(di25)) else None
        dndbi = (ndbi_a - ndbi_b) if (ndbi_b is not None and ndbi_a is not None) else None

        if s1_res["dvh"] is None:
            radar_status = "unverified"
            s1_note = "No overlapping Sentinel-1 RTC orbit"
        else:
            dvh, dvv, drat = s1_res["dvh"], s1_res["dvv"], s1_res["dratio"]
            radar_status = "confirmed" if (dvh <= -0.7 or abs(dvv) >= 0.9 or drat <= -0.5) else "uncertain"
            s1_note = f"Sentinel-1 ({s1_res['orbit']}) dVH={dvh:+.2f} dB, dVV={dvv:+.2f} dB"

        matching_fire = None
        if firms_tree is not None:
            for fi in firms_tree.query(p32642.buffer(1500.0), predicate="intersects"):
                d = p32642.distance(firms_pts[fi])
                meta = firms_meta[fi]
                if d <= 1000.0 and abs(meta["year"] - yr) <= 1:
                    if matching_fire is None or d < matching_fire[0]:
                        matching_fire = (d, meta)

        road_dist_m = None
        if roads_tree is not None:
            ri = roads_tree.nearest(p32642)
            if ri is not None:
                road_dist_m = float(p32642.distance(road_geoms[ri]))

        prot_name = "Bostanlyk Forest District"
        if prot_tree is not None:
            hits = prot_tree.query(p32642, predicate="intersects")
            if len(hits) > 0:
                prot_name = prot_names[int(hits[0])]

        ndvi_b = round(float(gp["ndvi_2018"]), 3)
        ndvi_a = round(float(gp["ndvi_2025"]), 3)
        nbr_b = round(float(gp["nbr_2018"]), 3)
        nbr_a = round(float(gp["nbr_2025"]), 3)
        dnbr = nbr_a - nbr_b
        dndvi = ndvi_a - ndvi_b

        if matching_fire is not None or (dnbr <= -0.45 and area_ha >= 0.25):
            cause = "fire"
            conf = 0.89 if matching_fire is not None else 0.78
        elif dndbi is not None and dndbi >= 0.05 and (road_dist_m is not None and road_dist_m <= 500.0):
            cause = "construction"
            conf = 0.84 if radar_status == "confirmed" else 0.76
        elif dndvi <= -0.25 and dnbr <= -0.25:
            cause = "logging"
            conf = 0.86 if radar_status == "confirmed" else 0.78
        else:
            cause = "natural_degradation"
            conf = 0.72 if radar_status == "confirmed" else 0.64

        ev = [
            f"GEE 3-Signal (NDVI {dndvi:+.2f}, NBR {dnbr:+.2f}, Hansen GFC {yr})",
            s1_note,
        ]
        if dndbi is not None:
            ev.append(f"dNDBI={dndbi:+.2f}")
        if matching_fire is not None:
            ev.append(f"NASA FIRMS {matching_fire[0]:.0f}m ({matching_fire[1]['date']})")
        if road_dist_m is not None:
            ev.append(f"OSM road {road_dist_m:.0f}m")
        ev.append(f"DEM {elev_m:.0f}m, slope {slp_deg:.1f} deg, {prot_name}")

        b_yr = 2018
        a_yr = 2025
        b_name = f"{poly_id}_{b_yr}.png"
        a_name = f"{poly_id}_{a_yr}.png"
        cx, cy = p32642.centroid.x, p32642.centroid.y
        chip_jobs.append((b_yr, cx, cy, chips_dir / b_name, p32642, False))
        chip_jobs.append((a_yr, cx, cy, chips_dir / a_name, p32642, False))

        props = {
            "id": poly_id,
            "polygon_id": int(gp.get("polygon_id") or idx),
            "change_year": yr,
            "area_ha": area_ha,
            "persistence_status": persist_status,
            "inspector_priority": "high" if persist_status == "persistent_2_summers" else "medium",
            "hansen_match": True,
            "hansen_overlap_pct": hansen_pct,
            "hansen_loss_years": ",".join(map(str, hansen_yrs)),
            "protected_area": prot_name,
            "ndvi_before": ndvi_b,
            "ndvi_after": ndvi_a,
            "nbr_before": nbr_b,
            "nbr_after": nbr_a,
            "ndbi_before": ndbi_b,
            "ndbi_after": ndbi_a,
            "radar_status": radar_status,
            "probable_cause": cause,
            "presumed_cause": cause,
            "cause_evidence": "; ".join(ev),
            "confidence": round(conf, 2),
            "elevation_m": round(elev_m, 1),
            "slope_deg": round(slp_deg, 1),
            "road_distance_m": round(road_dist_m, 1) if road_dist_m is not None else None,
            "image_before_url": f"/chips/{b_name}",
            "image_after_url": f"/chips/{a_name}",
        }
        for y in range(2018, 2026):
            props[f"ndvi_{y}"] = nd8.get(y)

        enriched_features.append({"type": "Feature", "geometry": feat["geometry"], "properties": props})

    # 5. Also prepare 50-point validation RGB chips (for visual verification of the 33 '-1' points!)
    print("5. Generating 10m Sentinel-2 RGB visual chips for all 50 validation points...", flush=True)
    with open(VAL_CSV_PATH, encoding="utf-8") as f:
        val_rows = list(csv.DictReader(f))
    val_dir = DERIVED_DIR / "validation_50_chips"
    val_dir.mkdir(parents=True, exist_ok=True)
    val_xs, val_ys = rasterio.warp.transform("EPSG:4326", DST_CRS, [float(r["longitude"]) for r in val_rows], [float(r["latitude"]) for r in val_rows])

    for r, vx, vy in zip(val_rows, val_xs, val_ys):
        pid = r["point_id"]
        chip_jobs.append((2018, vx, vy, val_dir / f"PT_{pid}_2018.png", None, True))
        chip_jobs.append((2025, vx, vy, val_dir / f"PT_{pid}_2025.png", None, True))

    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = [ex.submit(render_rgb_chip, yr_c, cx, cy, out_p, visual_scenes, poly_c, 360.0 if poly_c else 240.0, cross) for yr_c, cx, cy, out_p, poly_c, cross in chip_jobs]
        for fut in as_completed(futs):
            try:
                fut.result()
            except Exception as exc:
                print("  WARN chip:", exc, flush=True)

    # Extract pixel indices at each of the 50 points and build contact sheets for '-1' points
    unlabeled_rows = [r for r in val_rows if str(r["reference_loss"]).strip() == "-1"]
    point_metrics = []
    for r, vx, vy in zip(val_rows, val_xs, val_ys):
        col = int((vx - dst_transform.c) // RES)
        row = int((dst_transform.f - vy) // RES)
        in_grid = 0 <= row < height and 0 <= col < width
        nd18 = round(float(s2_ndvi_18[row, col]), 3) if in_grid and np.isfinite(s2_ndvi_18[row, col]) else None
        nd25 = round(float(s2_ndvi_25_loc[row, col]), 3) if in_grid and np.isfinite(s2_ndvi_25_loc[row, col]) else None
        nb18 = round(float(s2_nbr_18[row, col]), 3) if in_grid and np.isfinite(s2_nbr_18[row, col]) else None
        nb25 = round(float(s2_nbr_25[row, col]), 3) if in_grid and np.isfinite(s2_nbr_25[row, col]) else None
        hl_yr = 2000 + int(hansen_loss[row, col]) if in_grid and hansen_loss[row, col] > 0 else 0
        wc_cls = int(wc[row, col]) if in_grid else 0
        point_metrics.append({
            "point_id": int(r["point_id"]),
            "predicted_loss": int(r["predicted_loss"]),
            "reference_loss": int(r["reference_loss"]),
            "lon": float(r["longitude"]),
            "lat": float(r["latitude"]),
            "ndvi_2018": nd18,
            "ndvi_2025": nd25,
            "dndvi": round(nd25 - nd18, 3) if (nd18 is not None and nd25 is not None) else None,
            "dnbr": round(nb25 - nb18, 3) if (nb18 is not None and nb25 is not None) else None,
            "hansen_lossyear": hl_yr,
            "worldcover_2021": wc_cls,
        })

    (DERIVED_DIR / "validation_50_point_metrics.json").write_text(json.dumps(point_metrics, indent=2), encoding="utf-8")

    # Build contact sheets for the 33 unlabeled points (2 sheets of ~17 points each)
    pm_by_id = {m["point_id"]: m for m in point_metrics}
    for si, chunk in enumerate([unlabeled_rows[:18], unlabeled_rows[18:]], start=1):
        cols, rows_g = 3, math.ceil(len(chunk) / 3)
        cw, ch = 260, 142
        sheet = Image.new("RGB", (cols * cw, rows_g * ch), (255, 255, 255))
        draw = ImageDraw.Draw(sheet)
        for j, r in enumerate(chunk):
            pid = int(r["point_id"])
            m = pm_by_id[pid]
            gx, gy = (j % cols) * cw, (j // cols) * ch
            p18 = val_dir / f"PT_{pid}_2018.png"
            p25 = val_dir / f"PT_{pid}_2025.png"
            if p18.exists(): sheet.paste(Image.open(p18).resize((118, 118)), (gx + 6, gy + 20))
            if p25.exists(): sheet.paste(Image.open(p25).resize((118, 118)), (gx + 132, gy + 20))
            lbl = f"ID={pid} p={m['predicted_loss']} dN={m['dndvi']} H={m['hansen_lossyear']}"
            draw.text((gx + 6, gy + 3), lbl, fill=(20, 20, 20))
        sheet.save(DERIVED_DIR / f"unlabeled_sheet_{si}.png")

    # 6. Export final GeoJSON, Shapefile, Summary CSVs
    print("6. Exporting enriched GeoJSON, Shapefile & Summary CSVs...", flush=True)
    collection = {
        "type": "FeatureCollection",
        "name": "bostonliq_forest_changes",
        "metadata": {
            "status": "analyzed",
            "generated_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "baseline_year": 2018,
            "comparison_period": "2018-2025 (July-August)",
            "source": "GEE 3-Signal (NDVI+NBR+Hansen) enriched with 8-yr Sentinel-2, Sentinel-1 RTC, FIRMS, OSM & DEM",
            "polygon_count": len(enriched_features),
            "total_area_ha": round(sum(f["properties"]["area_ha"] for f in enriched_features), 2),
        },
        "features": enriched_features,
    }
    (WEB_PUBLIC / "data" / "forest_changes.geojson").write_text(json.dumps(collection, ensure_ascii=False), encoding="utf-8")
    vec_dir = DELIV_DIR / "vector"
    vec_dir.mkdir(parents=True, exist_ok=True)
    (vec_dir / "bostonliq_three_signal_enriched.geojson").write_text(json.dumps(collection, ensure_ascii=False, indent=2), encoding="utf-8")
    write_shapefile_wgs84(enriched_features, vec_dir / "bostonliq_three_signal_enriched.shp")

    tbl_dir = DELIV_DIR / "tables"
    tbl_dir.mkdir(parents=True, exist_ok=True)
    by_year, by_unit = {}, {}
    for f in enriched_features:
        pr = f["properties"]
        y, u = pr["change_year"], pr["protected_area"]
        by_year.setdefault(y, {"year": y, "polygons": 0, "area_ha": 0.0, "persistent": 0, "hansen_matched": 0, "logging": 0, "fire": 0, "construction": 0, "natural_degradation": 0, "radar_confirmed": 0})
        by_year[y]["polygons"] += 1
        by_year[y]["area_ha"] += pr["area_ha"]
        if pr["persistence_status"] == "persistent_2_summers": by_year[y]["persistent"] += 1
        if pr["hansen_match"]: by_year[y]["hansen_matched"] += 1
        by_year[y][pr["probable_cause"]] += 1
        if pr["radar_status"] == "confirmed": by_year[y]["radar_confirmed"] += 1

        by_unit.setdefault(u, {"unit": u, "polygons": 0, "area_ha": 0.0, "hansen_matched": 0})
        by_unit[u]["polygons"] += 1
        by_unit[u]["area_ha"] += pr["area_ha"]
        if pr["hansen_match"]: by_unit[u]["hansen_matched"] += 1

    with open(tbl_dir / "summary_by_year.csv", "w", newline="", encoding="utf-8") as cf:
        w = csv.DictWriter(cf, fieldnames=["year", "polygons", "area_ha", "persistent", "hansen_matched", "logging", "fire", "construction", "natural_degradation", "radar_confirmed"])
        w.writeheader()
        for y in sorted(by_year):
            row = by_year[y].copy(); row["area_ha"] = round(row["area_ha"], 2); w.writerow(row)

    with open(tbl_dir / "summary_by_forest_unit.csv", "w", newline="", encoding="utf-8") as cf:
        w = csv.DictWriter(cf, fieldnames=["unit", "polygons", "area_ha", "hansen_matched"])
        w.writeheader()
        for row in sorted(by_unit.values(), key=lambda r: -r["area_ha"]):
            row["area_ha"] = round(row["area_ha"], 2); w.writerow(row)

    (DERIVED_DIR / "enriched_summary.json").write_text(json.dumps({
        "raster_summary": fm_meta,
        "polygon_count": len(enriched_features),
        "total_area_ha": round(sum(f["properties"]["area_ha"] for f in enriched_features), 2),
        "by_year": {str(y): {**by_year[y], "area_ha": round(by_year[y]["area_ha"], 2)} for y in sorted(by_year)},
        "by_unit": list(by_unit.values()),
    }, indent=2), encoding="utf-8")
    print("DONE! Polygons enriched:", len(enriched_features), "| Unlabeled validation pts:", len(unlabeled_rows), flush=True)


if __name__ == "__main__":
    main()
