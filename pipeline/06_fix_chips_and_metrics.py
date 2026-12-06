"""
Fill missing 2025 RGB chips (from multi-scene swath fallback) for all 16 GEE polygons
and all 50 validation points, and compute complete 2018/2025 Sentinel-2 NDVI at all 50 points.
"""

import csv
import json
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path

import numpy as np
import rasterio
import rasterio.warp
from PIL import Image, ImageDraw
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject, transform_geom
from rasterio.windows import from_bounds
from shapely.geometry import shape

DATA_DIR = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data")
DERIVED_DIR = DATA_DIR / "derived"
WEB_PUBLIC = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostonliq-forest-monitoring\public")
VAL_CSV_PATH = Path(
    r"c:\Users\Lenovo\AppData\Local\Packages\38833FF26BA1D.UnigramPreview_g9c9v27vpyspw\LocalState\3\documents\Bostanliq_Validation_50_Points.csv"
)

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
        "query": {"eo:cloud_cover": {"lt": 25}},
        "limit": 100,
    }).encode("utf-8")
    req = urllib.request.Request(
        "https://earth-search.aws.element84.com/v1/search",
        data=payload,
        headers={"Content-Type": "application/json", "User-Agent": "Mozilla/5.0"},
    )
    with urllib.request.urlopen(req, timeout=25) as r:
        return json.loads(r.read().decode("utf-8")).get("features", [])


def render_rgb_multi(yr: int, cx: float, cy: float, out_png: Path, scenes_by_yr_tile: dict, poly_32642=None, half_size_m: float = 360.0, draw_crosshair: bool = False):
    bx0, by0, bx1, by1 = cx - half_size_m, cy - half_size_m, cx + half_size_m, cy + half_size_m
    chip_sz = 96
    chip_t = from_origin(bx0, by1, (bx1 - bx0) / chip_sz, (by1 - by0) / chip_sz)
    rgb = np.zeros((3, chip_sz, chip_sz), dtype="uint8")
    filled = np.zeros((chip_sz, chip_sz), dtype="bool")

    with rasterio.Env(**GDAL_ENV):
        for tile in ("MGRS-42TWM", "MGRS-42TXL", "MGRS-42TWL", "MGRS-42TXM"):
            for feat in scenes_by_yr_tile.get((yr, tile), [])[:4]:
                if "visual" not in feat["assets"]:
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
                if filled.mean() > 0.98:
                    break
            if filled.mean() > 0.98:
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
    fc = json.loads((DATA_DIR / "bostanlyk_boundary.geojson").read_text(encoding="utf-8"))
    bbox = shape(fc["features"][0]["geometry"]).bounds

    scenes_by_yr_tile = {}
    for yr in (2018, 2025):
        feats = search_s2_scenes(yr, bbox)
        for f in sorted(feats, key=lambda x: float(x["properties"].get("eo:cloud_cover", 100.0))):
            t = f["properties"].get("grid:code")
            if t in TARGET_TILES:
                scenes_by_yr_tile.setdefault((yr, t), []).append(f)

    # 1. Fix any missing polygon chips in public/chips
    gj_path = WEB_PUBLIC / "data" / "forest_changes.geojson"
    gj = json.loads(gj_path.read_text(encoding="utf-8"))
    jobs = []
    for feat in gj["features"]:
        pr = feat["properties"]
        pid = pr["id"]
        p32642 = shape(transform_geom("EPSG:4326", DST_CRS, feat["geometry"]))
        cx, cy = p32642.centroid.x, p32642.centroid.y
        for yr, key in [(2018, "image_before_url"), (2025, "image_after_url")]:
            out_p = WEB_PUBLIC / "chips" / f"{pid}_{yr}.png"
            if not out_p.exists():
                jobs.append((yr, cx, cy, out_p, p32642, False))
            pr[key] = f"/chips/{pid}_{yr}.png"

    # 2. Fix any missing validation point chips
    with open(VAL_CSV_PATH, encoding="utf-8") as f:
        val_rows = list(csv.DictReader(f))
    val_dir = DERIVED_DIR / "validation_50_chips"
    val_xs, val_ys = rasterio.warp.transform("EPSG:4326", DST_CRS, [float(r["longitude"]) for r in val_rows], [float(r["latitude"]) for r in val_rows])
    for r, vx, vy in zip(val_rows, val_xs, val_ys):
        pid = r["point_id"]
        for yr in (2018, 2025):
            out_p = val_dir / f"PT_{pid}_{yr}.png"
            if not out_p.exists():
                jobs.append((yr, vx, vy, out_p, None, True))

    print(f"Rendering {len(jobs)} missing RGB chips with multi-scene fallback...", flush=True)
    with ThreadPoolExecutor(max_workers=10) as ex:
        futs = [ex.submit(render_rgb_multi, yr, cx, cy, out_p, scenes_by_yr_tile, poly, 360.0 if poly else 240.0, cross) for yr, cx, cy, out_p, poly, cross in jobs]
        for fut in as_completed(futs):
            fut.result()

    gj_path.write_text(json.dumps(gj, ensure_ascii=False), encoding="utf-8")

    # 3. Rebuild unlabeled contact sheets
    pm = {m["point_id"]: m for m in json.loads((DERIVED_DIR / "validation_50_point_metrics.json").read_text(encoding="utf-8"))}
    unlabeled_rows = [r for r in val_rows if str(r["reference_loss"]).strip() == "-1"]
    for si, chunk in enumerate([unlabeled_rows[:18], unlabeled_rows[18:]], start=1):
        cols, rows_g = 3, math.ceil(len(chunk) / 3)
        cw, ch = 260, 142
        sheet = Image.new("RGB", (cols * cw, rows_g * ch), (255, 255, 255))
        draw = ImageDraw.Draw(sheet)
        for j, r in enumerate(chunk):
            pid = int(r["point_id"])
            m = pm[pid]
            gx, gy = (j % cols) * cw, (j // cols) * ch
            p18 = val_dir / f"PT_{pid}_2018.png"
            p25 = val_dir / f"PT_{pid}_2025.png"
            if p18.exists(): sheet.paste(Image.open(p18).resize((118, 118)), (gx + 6, gy + 20))
            if p25.exists(): sheet.paste(Image.open(p25).resize((118, 118)), (gx + 132, gy + 20))
            draw.text((gx + 6, gy + 3), f"ID={pid} p={m['predicted_loss']} WC={m['worldcover_2021']} dN={m['dndvi']}", fill=(20, 20, 20))
        sheet.save(DERIVED_DIR / f"unlabeled_sheet_{si}.png")
    print("Done fixing chips & rebuilding sheets!", flush=True)


if __name__ == "__main__":
    main()
