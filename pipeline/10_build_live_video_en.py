"""
Record a dynamic, fast-paced ~2-minute (<= 3 min) live-browser demo video
of the Bostanlyk Forest Monitoring web app with real mouse motion, smooth
scrolling, map zoom/pan, layer toggles, polygon inspection, and crisp
English lower-third captions + concrete algorithm HUD overlays.

Output:
  C:\\Users\\Lenovo\\Desktop\\Hakaton\\Bostonliq_Demo_3min.mp4
"""

import shutil
import subprocess
import time
from pathlib import Path

import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

URL = "http://127.0.0.1:4173/"
OUT_MP4 = Path(r"C:\Users\Lenovo\Desktop\Hakaton\Bostonliq_Demo_3min.mp4")
WORK_DIR = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data\derived\live_video")

W, H = 1280, 720
FONT_REG = r"C:\Windows\Fonts\segoeui.ttf"
FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_MONO = r"C:\Windows\Fonts\consolab.ttf"


def fnt(path: str, size: int):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def wrap_lines(draw: ImageDraw.ImageDraw, text: str, font, max_w: int):
    words, lines, cur = text.split(" "), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textbbox((0, 0), t, font=font)[2] <= max_w:
            cur = t
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def make_hud_overlay(
    out_png: Path,
    tag: str,
    headline: str,
    detail: str,
    formula: str | None = None,
):
    """Create a transparent 1280x720 RGBA HUD overlay with crisp bottom caption + optional algorithm card."""
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    # Optional concrete algorithm / metrics callout card (bottom-left or top-left)
    if formula:
        f_algo = fnt(FONT_MONO, 15)
        tw_algo = d.textbbox((0, 0), formula, font=f_algo)[2]
        fw = min(W - 48, max(620, tw_algo + 36))
        fh = 68
        fx, fy = 24, H - 174
        d.rounded_rectangle((fx, fy, fx + fw, fy + fh), radius=12, fill=(17, 46, 37, 236), outline=(220, 235, 225, 200), width=2)
        d.text((fx + 16, fy + 9), "ALGORITHM & THRESHOLDS", font=fnt(FONT_BOLD, 12), fill=(245, 158, 86, 255))
        d.text((fx + 16, fy + 30), formula, font=f_algo, fill=(255, 255, 255, 255))

    # Main bottom lower-third explanation banner
    bx0, by0, bx1, by1 = 24, H - 98, W - 24, H - 14
    d.rounded_rectangle((bx0, by0, bx1, by1), radius=14, fill=(15, 39, 32, 238), outline=(217, 119, 54, 240), width=2)

    # Tag pill
    ft = fnt(FONT_BOLD, 14)
    tw = d.textbbox((0, 0), tag, font=ft)[2] + 22
    d.rounded_rectangle((bx0 + 16, by0 + 11, bx0 + 16 + tw, by0 + 35), radius=8, fill=(217, 119, 54, 255))
    d.text((bx0 + 27, by0 + 14), tag, font=ft, fill=(255, 255, 255, 255))

    # Headline
    d.text((bx0 + 28 + tw, by0 + 12), headline, font=fnt(FONT_BOLD, 19), fill=(255, 255, 255, 255))

    # Detail line(s)
    fd = fnt(FONT_REG, 17)
    lines = wrap_lines(d, detail, fd, W - 90)
    dy = by0 + 42
    for ln in lines[:2]:
        d.text((bx0 + 16, dy), ln, font=fd, fill=(224, 236, 229, 255))
        dy += 21

    img.save(out_png)


def make_intro_or_outro(out_png: Path, is_outro: bool = False):
    img = Image.new("RGB", (W, H), (18, 48, 39))
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, W, 8), fill=(217, 119, 54))
    d.rectangle((0, H - 8, W, H), fill=(217, 119, 54))

    if not is_outro:
        d.rounded_rectangle((72, 72, 460, 108), radius=16, fill=(217, 119, 54))
        d.text((92, 79), "CHALLENGE 4 · DEFORESTATION DETECTION", font=fnt(FONT_BOLD, 16), fill=(255, 255, 255))
        d.text((72, 134), "Bostanlyk Forest Monitoring (2018–2025)", font=fnt(FONT_BOLD, 46), fill=(255, 255, 255))
        d.text((72, 198), "Multi-Sensor Satellite Inspection Platform for Forestry Inspectors", font=fnt(FONT_REG, 24), fill=(208, 228, 217))

        cards = [
            ("1. Mid-Summer Sentinel-2 Window", "Strictly July 1 – August 31 (2018–2025), >= 2 cloud/snow-free dates per pixel (Cloud Score+ & NDSI < 0.40)."),
            ("2. Three-Signal Intersection", "2018 Forest Mask (39,202.92 ha) + NDVI Drop >= 0.20 + NBR Drop >= 0.20 + Hansen GFC (2019–2025) -> 16 polygons (11.31 ha)."),
            ("3. 2-Summer Persistence & Verification", "8-year NDVI curves + Sentinel-1 SAR (15/16 confirmed) + 10 m RGB chips + 50-point validation -> 100% visual precision."),
        ]
        y = 268
        for h, b in cards:
            d.rounded_rectangle((72, y, W - 72, y + 96), radius=14, fill=(26, 67, 55), outline=(74, 128, 108), width=2)
            d.text((96, y + 14), h, font=fnt(FONT_BOLD, 21), fill=(245, 168, 102))
            d.text((96, y + 48), b, font=fnt(FONT_REG, 18), fill=(235, 243, 238))
            y += 114
        d.text((72, H - 56), "Live App: https://optimus-fpg.pages.dev/   |   GitHub: github.com/AcoderM-tech/Optimus_FPG", font=fnt(FONT_BOLD, 18), fill=(220, 235, 225))
    else:
        d.rounded_rectangle((72, 72, 420, 108), radius=16, fill=(217, 119, 54))
        d.text((92, 79), "DELIVERABLES READY & VERIFIED", font=fnt(FONT_BOLD, 16), fill=(255, 255, 255))
        d.text((72, 132), "All Challenge 4 Outputs Delivered", font=fnt(FONT_BOLD, 44), fill=(255, 255, 255))
        items = [
            ("GeoTIFF Rasters", "Bostonliq_forest_2018.tif (39,202.92 ha), 4-band loss_comparison.tif, and ndvi_diff_2018_2025.tif."),
            ("Vector Layers & Summary Tables", "Enriched GeoJSON + ESRI Shapefile (16 polygons / 11.31 ha), summary_by_year.csv, 50-point validation CSV."),
            ("Reproducible Code & Live Platform", "GEE + Python pipeline, 10 m RGB chips, 8-yr NDVI trajectories — live at https://optimus-fpg.pages.dev/"),
        ]
        y = 225
        for h, b in items:
            d.rounded_rectangle((72, y, W - 72, y + 96), radius=14, fill=(26, 67, 55), outline=(74, 128, 108), width=2)
            d.text((96, y + 14), h, font=fnt(FONT_BOLD, 22), fill=(245, 168, 102))
            d.text((96, y + 50), b, font=fnt(FONT_REG, 18), fill=(235, 243, 238))
            y += 114
        d.text((72, H - 56), "GitHub: https://github.com/AcoderM-tech/Optimus_FPG   |   Live: https://optimus-fpg.pages.dev/", font=fnt(FONT_BOLD, 19), fill=(220, 235, 225))

    img.save(out_png)


def inject_cursor_js(page):
    """Inject a crisp visible cursor highlight ring so viewers follow every real interaction."""
    page.evaluate("""() => {
        if (document.getElementById('demo-cursor-ring')) return;
        const ring = document.createElement('div');
        ring.id = 'demo-cursor-ring';
        Object.assign(ring.style, {
            position: 'fixed', width: '22px', height: '22px', borderRadius: '50%',
            border: '3px solid #D97736', background: 'rgba(217,119,54,0.22)',
            pointerEvents: 'none', zIndex: '999999', transform: 'translate(-50%, -50%)',
            transition: 'transform 0.08s ease-out', left: '-40px', top: '-40px'
        });
        document.body.appendChild(ring);
        window.addEventListener('mousemove', e => {
            ring.style.left = e.clientX + 'px';
            ring.style.top = e.clientY + 'px';
        });
        window.addEventListener('mousedown', () => {
            ring.style.transform = 'translate(-50%, -50%) scale(1.45)';
            setTimeout(() => ring.style.transform = 'translate(-50%, -50%) scale(1)', 160);
        });
    }""")


def smooth_move_click(page, locator_or_xy, pause_after=0.6):
    if isinstance(locator_or_xy, tuple):
        x, y = locator_or_xy
    else:
        box = locator_or_xy.bounding_box()
        x, y = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2
    page.mouse.move(x, y, steps=18)
    page.wait_for_timeout(150)
    page.mouse.click(x, y)
    page.wait_for_timeout(int(pause_after * 1000))


def main():
    if WORK_DIR.exists():
        shutil.rmtree(WORK_DIR)
    vid_dir = WORK_DIR / "raw_video"
    ov_dir = WORK_DIR / "overlays"
    vid_dir.mkdir(parents=True, exist_ok=True)
    ov_dir.mkdir(parents=True, exist_ok=True)

    make_intro_or_outro(ov_dir / "00_intro.png", is_outro=False)
    make_intro_or_outro(ov_dir / "99_outro.png", is_outro=True)

    cues = []  # (t_start, t_end, png_path)

    print("1. Recording live interactive browser walkthrough...", flush=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            headless=True,
        )
        context = browser.new_context(
            viewport={"width": W, "height": H},
            record_video_dir=str(vid_dir),
            record_video_size={"width": W, "height": H},
        )
        page = context.new_page()
        t0 = time.monotonic()
        page.goto(URL, wait_until="networkidle")
        inject_cursor_js(page)

        def mark(start_t, tag, headline, detail, formula=None):
            end_t = time.monotonic() - t0
            p_png = ov_dir / f"hud_{len(cues):02d}.png"
            make_hud_overlay(p_png, tag, headline, detail, formula)
            cues.append((start_t, end_t, p_png))
            return end_t

        # Scene 1: Dashboard & KPIs sweep
        s = 0.0
        page.wait_for_timeout(1200)
        page.mouse.move(180, 150, steps=14)
        page.mouse.move(480, 150, steps=16)
        page.mouse.move(780, 150, steps=16)
        page.mouse.move(1080, 150, steps=16)
        page.wait_for_timeout(1400)
        s = mark(
            s,
            "LIVE OVERVIEW",
            "Bostanlyk District · 16 High-Confidence Loss Polygons (11.31 ha)",
            "All 16 detections are corroborated by Hansen GFC 2025 and checked with Sentinel-1 SAR (15/16 confirmed).",
            "Pipeline: Jul-Aug S2 (min 2 obs) | dNDVI >= 0.20 & dNBR >= 0.20 & Hansen 2019-2025",
        )

        # Scene 2: Layers -> 2018 Forest Mask + Satellite Basemap + Sub-zones
        smooth_move_click(page, page.get_by_role("button", name="Layers"), 0.4)
        smooth_move_click(page, page.get_by_label("2018 Forest Mask (Raster)"), 1.5)
        page.get_by_label("Basemap style").select_option("satellite")
        page.wait_for_timeout(1800)
        smooth_move_click(page, page.get_by_role("button", name="Layers"), 0.4)
        smooth_move_click(page, page.get_by_role("button", name="Chimgan / Charvak"), 2.2)
        smooth_move_click(page, page.get_by_role("button", name="Pskem / Chatkal"), 2.2)
        smooth_move_click(page, page.get_by_role("button", name="Full District"), 1.6)
        s = mark(
            s,
            "2018 BASELINE",
            "2018 Forest Mask (39,202.92 ha) & Focus Sub-Zones",
            "Dynamic World 2018 + NDVI >= 0.40 + DEM slope < 45 deg isolates forest across Chimgan/Charvak & Pskem/Chatkal.",
            "Forest Mask = DW_2018(trees) & NDVI_2018 >= 0.40 & slope < 45 deg & !water",
        )

        # Scene 3: Click Priority Polygon BST-2019-001 & inspect 8-year NDVI + RGB + SAR
        # Turn off forest mask & switch back to topo for crisp polygon contrast
        smooth_move_click(page, page.get_by_role("button", name="Layers"), 0.3)
        smooth_move_click(page, page.get_by_label("2018 Forest Mask (Raster)"), 0.4)
        page.get_by_label("Basemap style").select_option("topo")
        page.wait_for_timeout(800)
        smooth_move_click(page, page.get_by_role("button", name="Layers"), 0.3)

        # Move cursor to largest polygon & click it cleanly via Leaflet path
        pt = page.evaluate("""() => {
            const paths = document.querySelectorAll('path.leaflet-interactive');
            let best = null, bestArea = -1;
            for (const path of paths) {
                const r = path.getBoundingClientRect();
                if (r.width * r.height > bestArea) { bestArea = r.width * r.height; best = path; }
            }
            if (best) {
                const r = best.getBoundingClientRect();
                return [r.x + r.width/2, r.y + r.height/2];
            }
            return [640, 420];
        }""")
        page.mouse.move(pt[0], pt[1], steps=18)
        page.wait_for_timeout(150)
        page.evaluate("""() => {
            const paths = document.querySelectorAll('path.leaflet-interactive');
            let best = null, bestArea = -1;
            for (const path of paths) {
                const r = path.getBoundingClientRect();
                if (r.width * r.height > bestArea) { bestArea = r.width * r.height; best = path; }
            }
            if (best) best.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
        }""")
        page.wait_for_timeout(1800)
        for sy in (220, 460):
            page.evaluate(f"window.scrollTo({{top: {sy}, behavior: 'smooth'}})")
            page.wait_for_timeout(1400)
        s = mark(
            s,
            "INSPECTOR VIEW",
            "BST-2019-001 (4.81 ha) · 2-Summer Persistent & 8-Year NDVI Curve",
            "NDVI drops 0.84 -> 0.23 in 2019 and stays low through 2025. 10 m RGB chips + S1 SAR + OSM roads confirm Construction.",
            "2-Summer Rule: NDVI[y-1]>=0.40, dNDVI[y]<=-0.20, NDVI[y+1,y+2]<=NDVI[y-1]-0.15",
        )

        # Scene 4: Filter Fire -> Inspect BST-2025-005 (2025 Wildfire)
        page.evaluate("window.scrollTo({top: 0, behavior: 'smooth'})")
        page.wait_for_timeout(500)
        page.get_by_label("Probable Cause").select_option("fire")
        page.wait_for_timeout(1200)
        pt2 = page.evaluate("""() => {
            const paths = document.querySelectorAll('path.leaflet-interactive');
            for (const path of paths) {
                const r = path.getBoundingClientRect();
                if (r.width > 0 && r.height > 0) return [r.x + r.width/2, r.y + r.height/2];
            }
            return [640, 420];
        }""")
        page.mouse.move(pt2[0], pt2[1], steps=16)
        page.wait_for_timeout(150)
        page.evaluate("""() => {
            const paths = document.querySelectorAll('path.leaflet-interactive');
            if (paths.length > 0) paths[0].dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
        }""")
        page.wait_for_timeout(1600)
        page.evaluate("window.scrollTo({top: 320, behavior: 'smooth'})")
        page.wait_for_timeout(1800)
        s = mark(
            s,
            "WILDFIRE FILTER",
            "2025 Wildfire Scar (BST-2025-005 · 0.26 ha) — Stable 7 Years, Sharp Drop",
            "8-year curve stays 0.75-0.86 from 2018-2024 then drops to 0.35 in 2025; flagged 'Recent Candidate' pending 2 summers.",
            "Fire Evidence: sharp dNBR drop (-0.56) + 2025 RGB burn scar + Sentinel-1 confirmed",
        )

        # Scene 5: Reset, Summary Table & CSV/GeoJSON Export
        smooth_move_click(page, page.get_by_role("button", name="Reset"), 0.6)
        smooth_move_click(page, page.get_by_role("tab", name="Summary Table"), 2.4)
        page.mouse.move(480, 620, steps=16)
        page.wait_for_timeout(1600)
        s = mark(
            s,
            "ANNUAL SUMMARY",
            "Summary Table & Export (2019: 12 / 10.00 ha · 2024: 0.31 ha · 2025: 1.00 ha)",
            "Inspectors can filter by year, persistence, SAR status, cause, or area and export filtered GeoJSON or CSV.",
            "Totals: 16 Polygons | 11.31 ha | 12 Persistent | 14 Construction | 2 Fire | 15 SAR",
        )

        # Scene 6: Methodology & 50-Point Validation + About
        smooth_move_click(page, page.get_by_role("link", name="Methodology"), 1.6)
        for sy in (340, 720, 1080):
            page.evaluate(f"window.scrollTo({{top: {sy}, behavior: 'smooth'}})")
            page.wait_for_timeout(1600)
        s = mark(
            s,
            "50-PT VALIDATION",
            "Why 3-Signal Filtering Was Essential (50-Point Stratified Audit)",
            "Initial NDVI-only map had 8.0% Precision (23 false positives on mountain grass). Adding NBR+Hansen raised precision to 16/16 (100%).",
            "50-Pt Audit: TP=2, FP=23, TN=24, FN=1 (Acc 52%, F1 14.3%) -> 3-Signal = 16/16 (100%)",
        )

        smooth_move_click(page, page.get_by_role("link", name="About"), 2.2)
        page.evaluate("window.scrollTo({top: 320, behavior: 'smooth'})")
        page.wait_for_timeout(1800)
        s = mark(
            s,
            "ARCHITECTURE",
            "Open Satellite Stack & Challenge 4 Deliverables",
            "Built on Sentinel-2, Dynamic World, Hansen GFC, Sentinel-1 RTC, Copernicus DEM, NASA FIRMS, and OSM.",
        )

        raw_video_path = page.video.path()
        context.close()
        browser.close()

    live_dur = cues[-1][1]
    print(f"2. Recorded {live_dur:.1f}s of real live browser footage: {raw_video_path}", flush=True)

    # 3. Use ffmpeg to prepend 7s Intro + live video with timed English HUD overlays + append 7s Outro
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    intro_dur = 7.0
    outro_dur = 7.0

    # Build filter_complex:
    # [0:v] = intro.png (looped 7s)
    # [1:v] = raw_video (with overlay chain for cues[0..N])
    # [2:v] = outro.png (looped 7s)
    inputs = [
        "-loop", "1", "-t", str(intro_dur), "-i", str(ov_dir / "00_intro.png"),
        "-i", str(raw_video_path),
        "-loop", "1", "-t", str(outro_dur), "-i", str(ov_dir / "99_outro.png"),
    ]
    for _, _, p_png in cues:
        inputs.extend(["-i", str(p_png)])

    fc = [
        f"[0:v]scale={W}:{H},fps=25,format=yuv420p,fade=t=out:st={intro_dur-0.4}:d=0.4[vintro]",
        f"[1:v]scale={W}:{H},fps=25,setpts=PTS-STARTPTS[vlive0]",
    ]
    cur_label = "vlive0"
    for idx, (st, en, _) in enumerate(cues):
        in_idx = 3 + idx
        next_label = f"vlive{idx+1}"
        fc.append(f"[{cur_label}][{in_idx}:v]overlay=0:0:enable='between(t,{st:.2f},{en:.2f})'[{next_label}]")
        cur_label = next_label

    fc.append(f"[{cur_label}]format=yuv420p,fade=t=in:st=0:d=0.4,fade=t=out:st={max(0.5, live_dur-0.4):.2f}:d=0.4[vlive]")
    fc.append(f"[2:v]scale={W}:{H},fps=25,format=yuv420p,fade=t=in:st=0:d=0.4[voutro]")
    fc.append("[vintro][vlive][voutro]concat=n=3:v=1:a=0[vfinal]")

    cmd = [
        ffmpeg_exe, "-y",
        *inputs,
        "-filter_complex", ";".join(fc),
        "-map", "[vfinal]",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "20",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        str(OUT_MP4),
    ]
    print(f"3. Compositing final MP4 ({intro_dur + live_dur + outro_dur:.1f}s total)...", flush=True)
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        print(res.stderr)
        raise RuntimeError("ffmpeg failed")
    print(f"DONE! {OUT_MP4} ({OUT_MP4.stat().st_size:,} bytes, ~{intro_dur + live_dur + outro_dur:.1f}s)", flush=True)


if __name__ == "__main__":
    main()
