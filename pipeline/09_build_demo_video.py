"""
Generate a crisp <= 3-minute (approx 2m 30s) Hackathon Demo Video (MP4, 1280x720)
walking through http://127.0.0.1:4173/ with Uzbek explanatory overlays and
concrete algorithm & validation slides.

Output:
  C:\\Users\\Lenovo\\Desktop\\Hakaton\\Bostonliq_Demo_3min.mp4
"""

import subprocess
import time
from pathlib import Path

import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

OUT_MP4 = Path(r"C:\Users\Lenovo\Desktop\Hakaton\Bostonliq_Demo_3min.mp4")
WORK_DIR = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data\derived\video_frames")
URL = "http://127.0.0.1:4173/"

W, H = 1280, 720
FPS = 15

FONT_REG = r"C:\Windows\Fonts\segoeui.ttf"
FONT_BOLD = r"C:\Windows\Fonts\segoeuib.ttf"
FONT_MONO = r"C:\Windows\Fonts\consola.ttf"


def fnt(path: str, size: int):
    try:
        return ImageFont.truetype(path, size)
    except Exception:
        return ImageFont.load_default()


def wrap_lines(draw: ImageDraw.ImageDraw, text: str, font, max_w: int):
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        test = (cur + " " + w).strip()
        bbox = draw.textbbox((0, 0), test, font=font)
        if bbox[2] - bbox[0] <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def make_slide(
    badge: str,
    title: str,
    subtitle: str,
    bullets: list[tuple[str, str]],
    footer: str,
    accent=(217, 119, 54),
) -> Image.Image:
    img = Image.new("RGB", (W, H), (246, 248, 245))
    draw = ImageDraw.Draw(img)

    # Top dark forest header band
    draw.rectangle((0, 0, W, 175), fill=(23, 61, 50))
    draw.rectangle((0, 175, W, 181), fill=accent)

    # Badge pill
    f_badge = fnt(FONT_BOLD, 18)
    bw = draw.textbbox((0, 0), badge, font=f_badge)[2] + 32
    draw.rounded_rectangle((64, 30, 64 + bw, 64), radius=16, fill=(220, 235, 225))
    draw.text((80, 36), badge, font=f_badge, fill=(23, 61, 50))

    # Title & subtitle
    draw.text((64, 76), title, font=fnt(FONT_BOLD, 38), fill=(255, 255, 255))
    draw.text((64, 128), subtitle, font=fnt(FONT_REG, 22), fill=(210, 228, 217))

    # Cards for bullets (2x2 or list)
    y = 212
    f_head = fnt(FONT_BOLD, 22)
    f_body = fnt(FONT_REG, 20)
    for idx, (head, body) in enumerate(bullets):
        card_h = 104 if len(bullets) <= 4 else 86
        draw.rounded_rectangle((64, y, W - 64, y + card_h), radius=14, fill=(255, 255, 255), outline=(220, 227, 221), width=2)
        draw.rounded_rectangle((64, y, 74, y + card_h), radius=4, fill=accent if idx % 2 == 0 else (23, 61, 50))
        draw.text((96, y + 14), head, font=f_head, fill=(23, 61, 50))
        lines = wrap_lines(draw, body, f_body, W - 180)
        ly = y + 46
        for ln in lines[:2]:
            draw.text((96, ly), ln, font=f_body, fill=(35, 49, 44))
            ly += 26
        y += card_h + 16

    # Footer bar
    draw.rectangle((0, H - 54, W, H), fill=(232, 238, 233))
    draw.text((64, H - 38), footer, font=fnt(FONT_BOLD, 17), fill=(23, 61, 50))
    return img


def annotate_screenshot(raw_png: Path, step_pill: str, caption: str) -> Image.Image:
    base = Image.open(raw_png).convert("RGB").resize((W, H), Image.Resampling.LANCZOS)
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    od = ImageDraw.Draw(overlay)

    # Bottom semi-transparent caption bar
    od.rounded_rectangle((28, H - 96, W - 28, H - 16), radius=14, fill=(17, 46, 37, 230), outline=(217, 119, 54, 220), width=2)

    # Top-left step badge inside bottom caption bar
    f_pill = fnt(FONT_BOLD, 16)
    f_cap = fnt(FONT_REG, 20)
    pw = od.textbbox((0, 0), step_pill, font=f_pill)[2] + 24
    od.rounded_rectangle((46, H - 84, 46 + pw, H - 56), radius=10, fill=(217, 119, 54, 255))
    od.text((58, H - 80), step_pill, font=f_pill, fill=(255, 255, 255))

    lines = wrap_lines(od, caption, f_cap, W - 110)
    cy = H - 50 if len(lines) == 1 else H - 54
    for ln in lines[:2]:
        od.text((46, cy), ln, font=f_cap, fill=(255, 255, 255))
        cy += 24

    merged = Image.alpha_composite(base.convert("RGBA"), overlay).convert("RGB")
    return merged


def main():
    WORK_DIR.mkdir(parents=True, exist_ok=True)
    raw_dir = WORK_DIR / "raw"
    raw_dir.mkdir(parents=True, exist_ok=True)

    print("1. Capturing live interactive walkthrough on http://127.0.0.1:4173/ ...", flush=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe",
            headless=True,
        )
        page = browser.new_page(viewport={"width": W, "height": H})
        page.goto(URL, wait_until="networkidle")
        page.wait_for_timeout(2000)

        # Scene A: Initial full dashboard & map overview
        page.screenshot(path=str(raw_dir / "01_overview.png"))

        # Scene B: Open Layers popover and enable 2018 Forest Mask (Raster)
        page.get_by_role("button", name="Layers").click()
        page.wait_for_timeout(400)
        page.get_by_label("2018 Forest Mask (Raster)").check()
        page.wait_for_timeout(1200)
        page.screenshot(path=str(raw_dir / "02_forest_mask_layers.png"))

        # Close Layers, switch basemap later or click subzone Chimgan/Charvak
        page.get_by_role("button", name="Layers").click()
        page.wait_for_timeout(300)
        page.get_by_role("button", name="Chimgan / Charvak").click()
        page.wait_for_timeout(1400)
        page.screenshot(path=str(raw_dir / "03_chimgan_zoom.png"))

        # Reset to Full District & click BST-2019-001 (largest polygon 4.81 ha) via tooltip/map or filter year 2019
        page.get_by_role("button", name="Full District").click()
        page.wait_for_timeout(1000)

        # Click on a polygon directly using Leaflet layer paths (first big polygon)
        page.evaluate("""() => {
            const paths = document.querySelectorAll('path.leaflet-interactive');
            for (const path of paths) {
                if (path.getAttribute('stroke') && path.getAttribute('stroke') !== '#173D32') {
                    path.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
                    break;
                }
            }
        }""")
        page.wait_for_timeout(1200)
        page.screenshot(path=str(raw_dir / "04_polygon_top.png"))

        # Scroll down inside PolygonDetailPanel to show RGB chips, Spectral Index & SAR
        page.evaluate("""() => {
            const aside = document.querySelector('aside[aria-label="Polygon details"] .overflow-y-auto');
            if (aside) aside.scrollTop = 360;
        }""")
        page.wait_for_timeout(700)
        page.screenshot(path=str(raw_dir / "05_polygon_rgb_sar.png"))

        # Filter Probable Cause -> Fire and select 2025 fire polygon
        page.get_by_label("Probable Cause").select_option("fire")
        page.wait_for_timeout(1200)
        page.evaluate("""() => {
            const paths = document.querySelectorAll('path.leaflet-interactive');
            for (const path of paths) {
                if (path.getAttribute('stroke') && path.getAttribute('stroke') !== '#173D32') {
                    path.dispatchEvent(new MouseEvent('click', {bubbles: true, cancelable: true}));
                    break;
                }
            }
        }""")
        page.wait_for_timeout(1200)
        page.screenshot(path=str(raw_dir / "06_fire_polygon.png"))

        # Reset filters & switch to Summary Table tab
        page.get_by_role("button", name="Reset").click()
        page.wait_for_timeout(600)
        page.get_by_role("tab", name="Summary Table").click()
        page.wait_for_timeout(800)
        page.screenshot(path=str(raw_dir / "07_summary_table.png"))

        # Switch to Methodology page (top & validation section)
        page.get_by_role("link", name="Methodology").click()
        page.wait_for_timeout(800)
        page.screenshot(path=str(raw_dir / "08_methodology_top.png"))
        page.evaluate("window.scrollTo(0, 720)")
        page.wait_for_timeout(600)
        page.screenshot(path=str(raw_dir / "09_methodology_validation.png"))

        browser.close()

    print("2. Compositing storyboard segments (total ~152s / 2m 32s)...", flush=True)
    # Build slides + annotated screenshots with duration in seconds
    segments: list[tuple[Image.Image, float]] = []

    segments.append((
        make_slide(
            badge="CHALLENGE 4 · DEFORESTATION DETECTION",
            title="Bo‘stonliq O‘rmon Monitoringi (2018–2025)",
            subtitle="O‘rmon inspektorlari uchun sun’iy yo‘ldosh asosida tezkor tekshiruv xaritasi",
            bullets=[
                ("Muammo va Maqsad", "Bo‘stonliq tumani (Chimyon, Bildirsoy, Chorvoq, Piskom–Chotqol) bo‘yicha 0.1–0.5 ga miqyosdagi o‘rmon yo‘qotishlarini aniqlash, yilini belgilash va sababini baholash."),
                ("Yechimimiz", "Sentinel-2 (iyul–avgust), Dynamic World, Hansen GFC 2025, Sentinel-1 SAR, NASA FIRMS, OSM va Copernicus DEM ma’lumotlarini birlashtirgan interaktiv veb-xarita."),
                ("Inspektor Imkoniyati", "Har bir poligonni bosib maydon (ga), boshlanish yili, 8 yillik NDVI grafigi va 10 m RGB oldin/keyin tasvirlarini ko‘rish."),
            ],
            footer="GitHub: AcoderM-tech/Optimus_FPG  |  Bo‘stonliq tumani · 2018 bazaviy yil",
        ),
        11.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "01_overview.png",
            "1-QADAM · SAYT VA ASOSIY KO‘RSATKICHLAR",
            "Veb-platformada 16 ta yuqori ishonchli poligon (jami 11.31 ga), Hansen GFC ustuvorligi (16/16) va Sentinel-1 radar tekshiruvi yuklangan.",
        ),
        14.0,
    ))

    segments.append((
        make_slide(
            badge="ALGORITM · 1-BOSQICH VA MAJBURIY XARITA",
            title="Iyul–Avgust Oynasi va Uch Signal Kesishmasi",
            subtitle="Mavsumiy qor, o‘tloq qurishi va tog‘ soyalarini yo‘qotish uchun qat’iy filtrlash",
            bullets=[
                ("1. Qat’iy yozgi oyna (1-iyul – 31-avgust)", "2018 va 2025 yozlarida Cloud Score+ (cs_cdf ≥ 0.60), NDSI < 0.40 (qor filtri) va kamida ≥ 2 alohida sanadan median NDVI va NBR hisoblanadi."),
                ("2. 2018-yilgi o‘rmon niqobi (39,202.92 ga)", "Dynamic World V1 (label = 1) ∩ NDVI_2018 ≥ 0.40 ∩ nishablik < 45° — dastlabki daraxt qoplami chegaralanadi."),
                ("3. Uch signal kesishmasi (A ∩ B ∩ C ≥ 0.10 ga)", "A: ΔNDVI ≥ 0.20 (414.56 ga)  ∩  B: ΔNBR ≥ 0.20 (1,296.68 ga)  ∩  C: Hansen GFC 2019–2025 (30.96 ga)  →  16 ta yakuniy poligon (11.31 ga)."),
            ],
            footer="GEE skripti: pipeline/gee_three_signal_bostanlyk.js  |  10 m vektorizatsiya (EPSG:32642)",
        ),
        18.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "02_forest_mask_layers.png",
            "2-QADAM · 2018 O‘RMON NIQOBI QATLAMI",
            "Layers menyusidan 2018 Forest Mask (Raster) qatlamini yoqib, bazaviy 39,202.92 ga daraxt qoplamini xaritada bevosita ko‘rish mumkin.",
        ),
        12.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "03_chimgan_zoom.png",
            "3-QADAM · FOKUSDAGI HUDUDLAR (CHIMYON / CHORVOQ)",
            "Tezkor navigatsiya tugmalari orqali Chimyon–Chorvoq va Piskom–Chotqol vodiylaridagi o‘zgarish o‘choqlariga darhol o‘tiladi.",
        ),
        10.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "04_polygon_top.png",
            "4-QADAM · 8 YILLIK NDVI GRAFIGI VA DAVOMIYLIK",
            "Poligon bosilganda: maydoni, boshlanish yili (2019), 2-Summer Persistent holati, Hansen GFC mosligi va 2018–2025 yillik NDVI grafigi ochiladi.",
        ),
        18.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "05_polygon_rgb_sar.png",
            "5-QADAM · 10 m RGB TASVIRLAR, SAR VA SABAB DALILLARI",
            "2018 vs 2025 10 m Sentinel-2 RGB tasvirlari, dNDVI/dNBR/dNDBI, Sentinel-1 radar tasdig‘i (Confirmed) va OSM yo‘l masofasi ko‘rsatiladi.",
        ),
        15.0,
    ))

    segments.append((
        make_slide(
            badge="ALGORITM · DAVOMIYLIK VA 50 NUQTALIK TEKSHIRUV",
            title="2-Yozlik Davomiylik va Aniqlik Hisoboti",
            subtitle="Nima uchun bitta-signalli NDVI yetarli emas edi va 50 nuqtalik tekshiruv nimani isbotladi?",
            bullets=[
                ("2-Yozlik Davomiylik Qoidasi (2019–2023)", "NDVI[y-1] ≥ 0.40; hodisa yilida pasayish ≥ 0.20; keyingi y+1 va y+2 yozlarda ham ≥ 0.15 past qolishi shart (12 ta poligon = 10.00 ga tasdiqlangan)."),
                ("50 Nuqtalik Tekshiruv (Dastlabki NDVI xaritasi)", "Bostanliq_Validation_50_Points.csv (TP=2, FP=23, TN=24, FN=1): Precision = 8.0%, Recall = 66.7%, F1 = 14.3% — tog‘ o‘tloqlari soxta signal bergan."),
                ("Yakuniy 3-Signalli Natija (16 ta poligon)", "NDVI + NBR + Hansen filtri soxta signallarni keskin tozaladi: 10 m RGB da 16/16 (100%) haqiqiy o‘zgarish, 15/16 Sentinel-1 radar tasdig‘i!"),
            ],
            footer="2024–2025 yillardagi 4 ta poligon (1.31 ga) 2 keyingi yoz talabi bo‘yicha 'Recent Candidate' sifatida belgilangan.",
        ),
        18.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "06_fire_polygon.png",
            "6-QADAM · YONG‘IN POLIGONINI FILTRLASH (2025)",
            "Probable Cause = Fire filtrida 2025-yilgi yong‘inlar ajralib chiqadi: 7 yil barqaror o‘rmon (NDVI ~0.85) va 2025-yilda keskin dNBR tushishi.",
        ),
        14.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "07_summary_table.png",
            "7-QADAM · YILLIK JADVAL VA GEOJSON / CSV EKSPORT",
            "Summary Table yillar kesimida poligonlar soni, gektar maydon, sabablar va radar tasdig‘ini jamlaydi; filtrlangan natijalar GeoJSON/CSV ga yuklanadi.",
        ),
        10.0,
    ))

    segments.append((
        annotate_screenshot(
            raw_dir / "09_methodology_validation.png",
            "8-QADAM · METODOLOGIYA VA ANIQLIK SHAFFOFLIGI",
            "Methodology sahifasida 6 bosqichli ilmiy zanjir, 50 nuqtalik tekshiruv natijalari hamda metodologik cheklovlar ochiq keltirilgan.",
        ),
        10.0,
    ))

    segments.append((
        make_slide(
            badge="YAKUNIY TOPSHIRIQLAR · CHALLENGE 4",
            title="Barcha Natijalar Tayyor va GitHub’ga Joylandi",
            subtitle="https://github.com/AcoderM-tech/Optimus_FPG",
            bullets=[
                ("1. Raster GeoTIFFlar", "Bostonliq_forest_2018.tif (39,202.92 ga), Bostonliq_loss_comparison.tif (4-kanal), Bostonliq_ndvi_diff_2018_2025.tif."),
                ("2. Vektor & Jadvallar", "bostonliq_three_signal_enriched.geojson + ESRI Shapefile (.shp), summary_by_year.csv, Bostanliq_Validation_50_Points_completed.csv."),
                ("3. Veb-ilova & Skriptlar", "React + Leaflet inspektor xaritasi (8 yillik NDVI, 10 m RGB, S1 SAR) hamda GEE + Python qayta ishlab chiqarish kodlari."),
            ],
            footer="E’tiboringiz uchun rahmat!  |  Bo‘stonliq O‘rmon Monitoringi — Challenge 4",
            accent=(23, 61, 50),
        ),
        10.0,
    ))

    total_sec = sum(dur for _, dur in segments)
    print(f"3. Encoding {len(segments)} scenes ({total_sec:.1f}s total) to {OUT_MP4} at {FPS} fps...", flush=True)

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg_exe,
        "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-s", f"{W}x{H}",
        "-pix_fmt", "rgb24",
        "-r", str(FPS),
        "-i", "-",
        "-an",
        "-vcodec", "libx264",
        "-pix_fmt", "yuv420p",
        "-preset", "fast",
        "-crf", "21",
        "-movflags", "+faststart",
        str(OUT_MP4),
    ]
    OUT_MP4.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)

    fade_frames = 5  # ~0.33s smooth crossfade
    for idx, (img, dur) in enumerate(segments):
        arr = np.asarray(img, dtype="uint8")
        n_frames = max(1, int(round(dur * FPS)))
        if idx > 0:
            prev_arr = np.asarray(segments[idx - 1][0], dtype="float32")
            cur_arr = arr.astype("float32")
            for k in range(1, fade_frames + 1):
                alpha = k / (fade_frames + 1)
                blend = np.clip((1.0 - alpha) * prev_arr + alpha * cur_arr, 0, 255).astype("uint8")
                proc.stdin.write(blend.tobytes())
            hold_frames = max(1, n_frames - fade_frames)
        else:
            hold_frames = n_frames

        raw_bytes = arr.tobytes()
        for _ in range(hold_frames):
            proc.stdin.write(raw_bytes)

    proc.stdin.close()
    ret = proc.wait()
    if ret != 0:
        raise RuntimeError(f"ffmpeg exited with code {ret}")
    print(f"DONE! Video written: {OUT_MP4} ({OUT_MP4.stat().st_size:,} bytes, {total_sec:.1f}s)", flush=True)


if __name__ == "__main__":
    main()
