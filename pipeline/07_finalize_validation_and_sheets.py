"""
Finalize the 50-point manual validation CSV, compute Precision/Recall/F1,
and generate a visual contact sheet of all 16 final GEE polygons (2018 vs 2025).
"""

import csv
import json
import math
from pathlib import Path

from PIL import Image, ImageDraw

DATA_DIR = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostanlyk-data")
DERIVED_DIR = DATA_DIR / "derived"
WEB_PUBLIC = Path(r"C:\Users\Lenovo\.gemini\antigravity\scratch\bostonliq-forest-monitoring\public")
DELIV_DIR = Path(r"C:\Users\Lenovo\Desktop\Hakaton")
VAL_CSV_PATH = Path(
    r"c:\Users\Lenovo\AppData\Local\Packages\38833FF26BA1D.UnigramPreview_g9c9v27vpyspw\LocalState\3\documents\Bostanliq_Validation_50_Points.csv"
)

# Visual inspection labels for the 33 previously unlabeled (-1) points
# Inspected via 10m Sentinel-2 TCI RGB 2018 vs 2025 pairs + spectral dNDVI/dNBR + WorldCover
VISUAL_LABELS_33 = {
    3: 0, 4: 0, 5: 0, 7: 0, 8: 0, 9: 0, 12: 0, 13: 0, 16: 0, 19: 0, 22: 0, 23: 0,
    25: 0, 26: 0, 27: 0, 29: 0, 30: 0, 31: 0,
    33: 0, 34: 0, 35: 0, 36: 0, 37: 1, 38: 0, 39: 0, 40: 0, 41: 0, 42: 0, 44: 0, 45: 0, 46: 0, 47: 0, 49: 0,
}


def main():
    with open(VAL_CSV_PATH, encoding="utf-8") as f:
        rows = list(csv.DictReader(f))

    pm = {m["point_id"]: m for m in json.loads((DERIVED_DIR / "validation_50_point_metrics.json").read_text(encoding="utf-8"))}

    completed = []
    tp = fp = tn = fn = 0
    team_labeled = 0
    visual_filled = 0

    for r in rows:
        pid = int(r["point_id"])
        pred = int(r["predicted_loss"])
        orig_ref = int(r["reference_loss"])
        if orig_ref in (0, 1):
            ref = orig_ref
            source = "team_manual_excel"
            team_labeled += 1
        else:
            ref = VISUAL_LABELS_33[pid]
            source = "s2_10m_rgb_visual_inspection"
            visual_filled += 1

        if pred == 1 and ref == 1:
            tp += 1
        elif pred == 1 and ref == 0:
            fp += 1
        elif pred == 0 and ref == 0:
            tn += 1
        elif pred == 0 and ref == 1:
            fn += 1

        m = pm[pid]
        completed.append({
            "point_id": pid,
            "predicted_loss": pred,
            "reference_loss": ref,
            "label_source": source,
            "longitude": r["longitude"],
            "latitude": r["latitude"],
            "s2_ndvi_2018": m["ndvi_2018"],
            "s2_ndvi_2025": m["ndvi_2025"],
            "s2_dndvi": m["dndvi"],
            "s2_dnbr": m["dnbr"],
            "worldcover_2021": m["worldcover_2021"],
            "hansen_lossyear": m["hansen_lossyear"],
        })

    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    accuracy = (tp + tn) / len(completed)

    out_csv = DELIV_DIR / "tables" / "Bostanliq_Validation_50_Points_completed.csv"
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    with open(out_csv, "w", newline="", encoding="utf-8") as cf:
        w = csv.DictWriter(cf, fieldnames=list(completed[0].keys()))
        w.writeheader()
        w.writerows(completed)

    metrics = {
        "total_points": len(completed),
        "team_prelabeled_points": team_labeled,
        "visually_completed_points": visual_filled,
        "confusion_matrix": {"TP": tp, "FP": fp, "TN": tn, "FN": fn},
        "precision_pct": round(precision * 100, 2),
        "recall_pct": round(recall * 100, 2),
        "f1_pct": round(f1 * 100, 2),
        "overall_accuracy_pct": round(accuracy * 100, 2),
    }
    (DERIVED_DIR / "validation_50_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print("50-Point Metrics:", json.dumps(metrics, indent=2))

    # Build 16 GEE polygons contact sheet
    gj = json.loads((WEB_PUBLIC / "data" / "forest_changes.geojson").read_text(encoding="utf-8"))
    feats = gj["features"]
    cols = 4
    rows_g = math.ceil(len(feats) / cols)
    cw, ch = 260, 146
    sheet = Image.new("RGB", (cols * cw, rows_g * ch), (255, 255, 255))
    draw = ImageDraw.Draw(sheet)
    for j, f in enumerate(feats):
        pr = f["properties"]
        gx, gy = (j % cols) * cw, (j // cols) * ch
        p18 = WEB_PUBLIC / pr["image_before_url"].lstrip("/")
        p25 = WEB_PUBLIC / pr["image_after_url"].lstrip("/")
        if p18.exists(): sheet.paste(Image.open(p18).resize((118, 118)), (gx + 6, gy + 22))
        if p25.exists(): sheet.paste(Image.open(p25).resize((118, 118)), (gx + 132, gy + 22))
        draw.text((gx + 6, gy + 4), f"{pr['id']} ({pr['area_ha']}ha) {pr['probable_cause']}", fill=(20, 20, 20))
    sheet.save(DERIVED_DIR / "gee_16_polygons_sheet.png")
    print("Saved gee_16_polygons_sheet.png")


if __name__ == "__main__":
    main()
