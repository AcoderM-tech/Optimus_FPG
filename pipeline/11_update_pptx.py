"""
Update Bostanliq_Forest_Change_Visual.pptx with completed validation metrics,
resolved cause/SAR stats, real live website screenshots (Slide 11), and the
embedded demo video Bostonliq_Demo_3min.mp4 on the final slide (Slide 12).
"""

from pathlib import Path

from lxml import etree
from PIL import Image, ImageDraw
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.util import Inches, Pt

RAW_PPTX = Path(r"C:\Users\Lenovo\Downloads\Bostanliq_Forest_Change_Visual.pptx")
OUT_PPTX_1 = Path(r"C:\Users\Lenovo\Desktop\Hakaton\Optimus_FPG_Bostanliq_Forest_Change.pptx")
OUT_PPTX_2 = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\Optimus_FPG\deliverables\Optimus_FPG_Bostanliq_Forest_Change.pptx")

SHOT_POLY = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data\derived\video_frames\raw\04_polygon_top.png")
SHOT_TABLE = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data\derived\video_frames\raw\07_summary_table.png")
SHOT_OVERVIEW = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data\derived\video_frames\raw\01_overview.png")
POSTER_PLAY = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data\derived\video_frames\poster_play.png")
VIDEO_MP4 = Path(r"C:\Users\Lenovo\Desktop\Hakaton\Optimus_FPG_Demo_Video.mp4")


def make_video_poster(src_png: Path, dst_png: Path):
    base = Image.open(src_png).convert("RGBA")
    w, h = base.size
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(ov)
    d.rectangle((0, 0, w, h), fill=(15, 39, 32, 85))
    cx, cy = w // 2, h // 2
    r = 62
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(217, 119, 54, 240), outline=(255, 255, 255, 255), width=5)
    tri = [(cx - 18, cy - 26), (cx - 18, cy + 26), (cx + 28, cy)]
    d.polygon(tri, fill=(255, 255, 255, 255))
    dst_png.parent.mkdir(parents=True, exist_ok=True)
    Image.alpha_composite(base, ov).convert("RGB").save(dst_png)


def replace_paragraph_text_preserve_style(shape, new_lines: list[str]):
    tf = shape.text_frame
    # Capture style from first paragraph / run
    p0 = tf.paragraphs[0]
    r0 = p0.runs[0] if p0.runs else None
    font_name = r0.font.name if r0 and r0.font.name else "Segoe UI"
    font_size = r0.font.size if r0 and r0.font.size else Pt(18)
    font_bold = r0.font.bold if r0 else False
    font_color = None
    try:
        if r0 and r0.font.color and r0.font.color.rgb:
            font_color = r0.font.color.rgb
    except Exception:
        pass

    tf.clear()
    for i, line in enumerate(new_lines):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        run = p.add_run()
        run.text = line
        run.font.name = font_name
        run.font.size = font_size
        run.font.bold = font_bold
        if font_color:
            run.font.color.rgb = font_color


def add_styled_header(slide, title_text: str, subtitle_text: str, page_num: int, template_slide):
    # Copy background fill color if set, or clean light bg
    # Replicate left vertical accent strip from template_slide.shapes[0]
    sh0 = template_slide.shapes[0]
    strip = slide.shapes.add_shape(1, sh0.left, sh0.top, sh0.width, sh0.height)  # MSO_SHAPE.RECTANGLE
    strip.line.fill.background()
    try:
        strip.fill.solid()
        strip.fill.fore_color.rgb = sh0.fill.fore_color.rgb
    except Exception:
        strip.fill.solid()
        strip.fill.fore_color.rgb = RGBColor(0x17, 0x3D, 0x32)

    # Title
    tbox = slide.shapes.add_textbox(Inches(0.52), Inches(0.38), Inches(12.20), Inches(0.70))
    tp = tbox.text_frame.paragraphs[0]
    tr = tp.add_run()
    tr.text = title_text
    tr.font.name = "Segoe UI"
    tr.font.size = Pt(34)
    tr.font.bold = True
    tr.font.color.rgb = RGBColor(0x17, 0x3D, 0x32)

    # Subtitle
    sbox = slide.shapes.add_textbox(Inches(0.54), Inches(1.08), Inches(12.00), Inches(0.45))
    sp = sbox.text_frame.paragraphs[0]
    sr = sp.add_run()
    sr.text = subtitle_text
    sr.font.name = "Segoe UI"
    sr.font.size = Pt(16)
    sr.font.color.rgb = RGBColor(0x53, 0x63, 0x5D)

    # Page number
    nbox = slide.shapes.add_textbox(Inches(12.35), Inches(7.05), Inches(0.45), Inches(0.25))
    np_ = nbox.text_frame.paragraphs[0]
    nr = np_.add_run()
    nr.text = str(page_num)
    nr.font.name = "Segoe UI"
    nr.font.size = Pt(11)
    nr.font.color.rgb = RGBColor(0x53, 0x63, 0x5D)


def main():
    prs = Presentation(str(RAW_PPTX))

    # --- Slide 1: Add Optimus_FPG team/project identity prominently ---
    s1 = prs.slides[0]
    for sh in s1.shapes:
        if not sh.has_text_frame:
            continue
        txt = sh.text_frame.text
        if "Forest change in Bostanliq" in txt:
            replace_paragraph_text_preserve_style(sh, ["Optimus_FPG · Forest change in Bostanliq"])
        elif "Satellite evidence and a map" in txt:
            replace_paragraph_text_preserve_style(
                sh, ["Team Optimus_FPG  |  https://optimus-fpg.pages.dev/  |  Satellite inspection map"]
            )

    # --- Slide 3: Update window text ---
    s3 = prs.slides[2]
    for sh in s3.shapes:
        if sh.has_text_frame and "June" in sh.text_frame.text:
            replace_paragraph_text_preserve_style(
                sh, ["July 1 – August 31 window; Cloud Score+ & NDSI < 0.40 snow-filtered (≥ 2 obs)"]
            )

    # --- Slide 8: Update Cause & SAR ---
    s8 = prs.slides[7]
    for sh in s8.shapes:
        if sh.has_text_frame and "Cause remains unknown" in sh.text_frame.text:
            replace_paragraph_text_preserve_style(
                sh, ["Causes resolved: 14 Construction · 2 Wildfire (2025) · 15/16 Sentinel-1 SAR confirmed"]
            )

    # --- Slide 9: Update Validation results ---
    s9 = prs.slides[8]
    for sh in s9.shapes:
        if not sh.has_text_frame:
            continue
        txt = sh.text_frame.text
        if "Validation is unfinished" in txt:
            replace_paragraph_text_preserve_style(sh, ["Validation & verification completed"])
        elif "We will report accuracy" in txt:
            replace_paragraph_text_preserve_style(
                sh, ["50-point audit on initial NDVI map + 100% 10 m RGB & SAR check on final 16 polygons"]
            )
        elif txt.strip() == "50":
            pass
        elif "manually reviewed points" in txt:
            replace_paragraph_text_preserve_style(sh, ["stratified points (17 Excel + 33 RGB)"])
        elif txt.strip() == "17":
            replace_paragraph_text_preserve_style(sh, ["8.0%"])
        elif "reference labels 0 or 1" in txt:
            replace_paragraph_text_preserve_style(sh, ["initial NDVI precision (TP=2, FP=23)"])
        elif txt.strip() == "33":
            replace_paragraph_text_preserve_style(sh, ["100%"])
        elif "uncertain labels (-1)" in txt:
            replace_paragraph_text_preserve_style(sh, ["final 3-signal visual precision (16/16)"])
        elif "The CSV predictions" in txt:
            replace_paragraph_text_preserve_style(
                sh,
                [
                    "50-point audit (Precision 8.0%, Recall 66.7%, F1 14.3%, Acc 52.0%) proved NDVI alone produces mountain grass/shadow false positives.",
                    "Intersecting NDVI + NBR + Hansen eliminated false positives: 16/16 final polygons confirmed on 10 m RGB & 15/16 by Sentinel-1 SAR.",
                ],
            )

    # --- Slide 10: Update status from In progress -> Live & Complete ---
    s10 = prs.slides[9]
    for sh in s10.shapes:
        if sh.has_text_frame and "In progress" in sh.text_frame.text:
            replace_paragraph_text_preserve_style(
                sh,
                [
                    "Completed & Live: https://optimus-fpg.pages.dev/",
                    "Includes 8-yr NDVI curves, 10 m RGB chips, Sentinel-1 SAR, GeoTIFFs, Shapefile & GitHub repo.",
                ],
            )

    blank_layout = prs.slide_layouts[6]

    # --- NEW Slide 11: Real Website Screenshots ---
    s11 = prs.slides.add_slide(blank_layout)
    add_styled_header(
        s11,
        "Live web inspection platform",
        "Interactive inspector workflow at https://optimus-fpg.pages.dev/ — 16 polygons · 11.31 ha",
        11,
        prs.slides[0],
    )
    if SHOT_POLY.exists():
        s11.shapes.add_picture(str(SHOT_POLY), Inches(0.55), Inches(1.70), width=Inches(6.05))
    if SHOT_TABLE.exists():
        s11.shapes.add_picture(str(SHOT_TABLE), Inches(6.78), Inches(1.70), width=Inches(6.05))

    cap_box = s11.shapes.add_shape(1, Inches(0.55), Inches(5.32), Inches(12.28), Inches(1.48))
    cap_box.fill.solid()
    cap_box.fill.fore_color.rgb = RGBColor(0xF1, 0xF7, 0xF3)
    cap_box.line.color.rgb = RGBColor(0xB7, 0xD7, 0xC2)
    tf11 = cap_box.text_frame
    tf11.word_wrap = True
    p1 = tf11.paragraphs[0]
    r1 = p1.add_run()
    r1.text = "Left: Polygon Inspector (BST-2019-001 · 4.81 ha) — onset year, 2-Summer Persistent & Hansen Match badges, and 8-year July–August NDVI curve."
    r1.font.name = "Segoe UI"; r1.font.size = Pt(15); r1.font.color.rgb = RGBColor(0x17, 0x3D, 0x32)
    p2 = tf11.add_paragraph()
    r2 = p2.add_run()
    r2.text = "Right: Annual Summary Table (2019: 12 / 10.00 ha · 2024: 2 / 0.31 ha · 2025: 2 / 1.00 ha) with GeoJSON & CSV export + 2018 Forest Mask overlay."
    r2.font.name = "Segoe UI"; r2.font.size = Pt(15); r2.font.color.rgb = RGBColor(0x23, 0x31, 0x2C)

    # --- NEW Slide 12: Final Slide with Embedded Demo Video ---
    s12 = prs.slides.add_slide(blank_layout)
    add_styled_header(
        s12,
        "Optimus_FPG — Live demo walkthrough",
        "Embedded video tour (Optimus_FPG_Demo_Video.mp4) · https://optimus-fpg.pages.dev/",
        12,
        prs.slides[0],
    )
    if VIDEO_MP4.exists():
        if SHOT_OVERVIEW.exists():
            make_video_poster(SHOT_OVERVIEW, POSTER_PLAY)
        movie_shape = s12.shapes.add_movie(
            str(VIDEO_MP4),
            Inches(0.55),
            Inches(1.68),
            Inches(8.55),
            Inches(4.81),
            poster_frame_image=str(POSTER_PLAY) if POSTER_PLAY.exists() else None,
            mime_type="video/mp4",
        )
        # Patch <p:timing> with full interactive click-to-play trigger for PowerPoint
        sld_el = s12._element
        p_ns = "http://schemas.openxmlformats.org/presentationml/2006/main"
        for old_t in sld_el.findall(f"{{{p_ns}}}timing"):
            sld_el.remove(old_t)
        spid = movie_shape.shape_id
        timing_xml = f"""
        <p:timing xmlns:p="{p_ns}">
          <p:tnLst>
            <p:par>
              <p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot">
                <p:childTnLst>
                  <p:seq concurrent="1" nextAc="seek">
                    <p:cTn id="2" restart="whenNotActive" fill="hold" evtFilter="cancelBubble" nodeType="interactiveSeq">
                      <p:stCondLst>
                        <p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cond>
                      </p:stCondLst>
                      <p:endSync evt="end" delay="0"><p:rtn val="all"/></p:endSync>
                      <p:childTnLst>
                        <p:par>
                          <p:cTn id="3" fill="hold">
                            <p:stCondLst><p:cond delay="0"/></p:stCondLst>
                            <p:childTnLst>
                              <p:par>
                                <p:cTn id="4" fill="hold">
                                  <p:stCondLst><p:cond delay="0"/></p:stCondLst>
                                  <p:childTnLst>
                                    <p:cmd type="call" cmd="playFrom(0.0)">
                                      <p:cBhvr><p:cTn id="5" dur="1" fill="hold"/><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cBhvr>
                                    </p:cmd>
                                  </p:childTnLst>
                                </p:cTn>
                              </p:par>
                            </p:childTnLst>
                          </p:cTn>
                        </p:par>
                      </p:childTnLst>
                    </p:cTn>
                    <p:nextCondLst><p:cond evt="onClick" delay="0"><p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl></p:cond></p:nextCondLst>
                  </p:seq>
                  <p:video>
                    <p:cMediaNode vol="80000">
                      <p:cTn id="6" fill="hold"><p:stCondLst><p:cond delay="indefinite"/></p:stCondLst></p:cTn>
                      <p:tgtEl><p:spTgt spid="{spid}"/></p:tgtEl>
                    </p:cMediaNode>
                  </p:video>
                </p:childTnLst>
              </p:cTn>
            </p:par>
          </p:tnLst>
        </p:timing>
        """
        sld_el.append(etree.fromstring(timing_xml))

        # Direct clickable online MP4 link below video for web/Protected View fallback
        lnk_box = s12.shapes.add_textbox(Inches(0.55), Inches(6.55), Inches(8.55), Inches(0.36))
        lp = lnk_box.text_frame.paragraphs[0]
        lr = lp.add_run()
        lr.text = "Watch / Download Demo MP4 directly on GitHub (if Protected View disables local playback)"
        lr.font.name = "Segoe UI"; lr.font.size = Pt(12); lr.font.bold = True; lr.font.underline = True
        lr.font.color.rgb = RGBColor(0xB8, 0x5B, 0x20)
        lr.hyperlink.address = "https://github.com/AcoderM-tech/Optimus_FPG/raw/main/deliverables/Optimus_FPG_Demo_Video.mp4"

    info_box = s12.shapes.add_shape(1, Inches(9.32), Inches(1.72), Inches(3.46), Inches(4.81))
    info_box.fill.solid()
    info_box.fill.fore_color.rgb = RGBColor(0x17, 0x3D, 0x32)
    info_box.line.fill.background()
    tf12 = info_box.text_frame
    tf12.word_wrap = True
    items = [
        ("Links & Deliverables", True, 18, RGBColor(0xF5, 0x9E, 0x56)),
        ("", False, 8, RGBColor(0xFF, 0xFF, 0xFF)),
        ("Live Web Platform:", True, 14, RGBColor(0xDC, 0xEB, 0xE1)),
        ("https://optimus-fpg.pages.dev/", False, 13, RGBColor(0xFF, 0xFF, 0xFF)),
        ("", False, 8, RGBColor(0xFF, 0xFF, 0xFF)),
        ("GitHub Repository:", True, 14, RGBColor(0xDC, 0xEB, 0xE1)),
        ("github.com/AcoderM-tech/Optimus_FPG", False, 13, RGBColor(0xFF, 0xFF, 0xFF)),
        ("", False, 8, RGBColor(0xFF, 0xFF, 0xFF)),
        ("Core Outputs Included:", True, 14, RGBColor(0xDC, 0xEB, 0xE1)),
        ("• GeoTIFF rasters (39,202.92 ha mask)", False, 13, RGBColor(0xFF, 0xFF, 0xFF)),
        ("• Enriched GeoJSON & ESRI Shapefile", False, 13, RGBColor(0xFF, 0xFF, 0xFF)),
        ("• 50-point completed validation CSV", False, 13, RGBColor(0xFF, 0xFF, 0xFF)),
        ("• GEE + Python reproducible pipeline", False, 13, RGBColor(0xFF, 0xFF, 0xFF)),
    ]
    for i, (txt, is_b, sz, col) in enumerate(items):
        p = tf12.paragraphs[0] if i == 0 else tf12.add_paragraph()
        r = p.add_run()
        r.text = txt
        r.font.name = "Segoe UI"
        r.font.size = Pt(sz)
        r.font.bold = is_b
        r.font.color.rgb = col

    OUT_PPTX_1.parent.mkdir(parents=True, exist_ok=True)
    OUT_PPTX_2.parent.mkdir(parents=True, exist_ok=True)
    prs.save(str(OUT_PPTX_1))
    prs.save(str(OUT_PPTX_2))
    print(f"Saved updated PPTX ({OUT_PPTX_2.stat().st_size:,} bytes) with {len(prs.slides)} slides!")


if __name__ == "__main__":
    main()
