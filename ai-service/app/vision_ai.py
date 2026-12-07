from __future__ import annotations

import cv2
import numpy as np

from app.analyzer import _decode_image, assert_agricultural_image
from app.catalog import l10n


def detect_pests_and_weeds(image_bytes: bytes, crop: str = "onion") -> dict:
    """Detect visible pest-chewing holes, dark insect clusters, and non-crop weed texture."""
    img = _decode_image(image_bytes)
    assert_agricultural_image(img, allow_harvest_produce=False)
    crop_id = (crop or "onion").strip().lower()
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    total_px = float(img.shape[0] * img.shape[1])

    # Dark insect bodies / frass clusters on leaves
    dark_pest_mask = (v <= 55) & (s >= 20)
    # Necrotic chewed/silvery feeding scars
    damage_mask = ((h >= 8) & (h <= 28) & (s >= 35) & (v >= 55) & (v <= 195)) | (
        (s <= 35) & (v >= 175) & (v <= 240)
    )
    # Broad green foliage vs coarser bright-green broadleaf/grassy inter-row patches
    crop_green = (h >= 38) & (h <= 85) & (s >= 45) & (v >= 35)
    weed_hue_band = (h >= 28) & (h < 38) & (s >= 45) & (v >= 45)

    dark_u8 = (dark_pest_mask.astype(np.uint8)) * 255
    contours, _ = cv2.findContours(dark_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    small_insect_clusters = sum(1 for c in contours if 4.0 <= cv2.contourArea(c) <= 450.0)

    damage_u8 = (damage_mask.astype(np.uint8)) * 255
    dmg_contours, _ = cv2.findContours(damage_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    damage_spots = sum(1 for c in dmg_contours if cv2.contourArea(c) >= 12.0)

    damage_pct = round(float(np.count_nonzero(damage_mask)) / total_px * 100.0, 1)
    weed_pct = round(float(np.count_nonzero(weed_hue_band)) / total_px * 100.0, 1)
    green_pct = round(float(np.count_nonzero(crop_green)) / total_px * 100.0, 1)

    edges = cv2.Canny(gray, 60, 160)
    edge_density = float(np.count_nonzero(edges)) / total_px

    suspected_pests: list[dict] = []
    if small_insect_clusters >= 4 or damage_pct >= 9.0:
        if crop_id in {"onion", "chilli", "cotton", "tomato"}:
            suspected_pests.append(
                {
                    "name": "Thrips / Aphids / Sucking Pests",
                    "signal": f"{small_insect_clusters} dark pest clusters & silvery/scarred streaks ({damage_pct}% area)",
                }
            )
        else:
            suspected_pests.append(
                {
                    "name": "Leaf-eating Caterpillar / Borer Feeding",
                    "signal": f"{damage_spots} feeding lesions across {damage_pct}% canopy",
                }
            )
    if weed_pct >= 10.0 and edge_density > 0.08:
        suspected_pests.append(
            {
                "name": "Broadleaf / Grassy Weed Competition",
                "signal": f"~{weed_pct}% secondary green texture detected",
            }
        )

    risk_band = "high" if (damage_pct >= 18 or small_insect_clusters >= 12) else (
        "moderate" if (suspected_pests or damage_pct >= 7) else "low"
    )
    confidence = round(min(0.92, 0.56 + (green_pct + damage_pct) * 0.003), 2)

    return {
        "modelVersion": "VisionPestWeed-CV-v1.0",
        "dataSourceType": "Actual CV Measurement (OpenCV HSV/Contour)",
        "crop": crop_id,
        "pestRiskBand": risk_band,
        "affectedAreaPct": damage_pct,
        "estimatedWeedCoveragePct": weed_pct,
        "insectClusterCount": small_insect_clusters,
        "damageLesionCount": damage_spots,
        "confidence": confidence,
        "detections": suspected_pests,
        "preventiveMeasures": l10n(
            "Install 6–8 yellow/blue sticky traps per acre, keep field bunds weed-free, and spray Neem Seed Kernel Extract (5% NSKE) during calm morning hours if pest count exceeds threshold.",
            "खेत में प्रति एकड़ 6–8 पीले/नीले स्टिकी ट्रैप लगाएं, मेड़ साफ रखें और आर्थिक सीमा पार होने पर सुबह 5% नीम अर्क का छिड़काव करें।",
            "एकरी ६–८ पिवळे/निळे चिकट सापळे लावा, बांध तणमुक्त ठेवा आणि गरज असल्यास पहाटे ५% निंबोळी अर्काची फवारणी करा.",
        ),
    }


def detect_nutrient_deficiency(
    image_bytes: bytes,
    crop: str = "onion",
    soil_test: dict | None = None,
) -> dict:
    """Analyze leaf color signatures & combine with soil test reports for N/P/K/Zn/Fe/Mg/S."""
    img = _decode_image(image_bytes)
    assert_agricultural_image(img, allow_harvest_produce=False)
    crop_id = (crop or "onion").strip().lower()
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

    green = (h >= 36) & (h <= 86) & (s >= 40) & (v >= 35)
    yellow = (h >= 18) & (h < 36) & (s >= 45) & (v >= 55)
    pale_yellow = (h >= 22) & (h <= 42) & (s < 55) & (v >= 140)
    purple = ((h >= 125) & (h <= 165)) & (s >= 30) & (v >= 25)
    margin_scorch = (h < 18) & (s >= 40) & (v >= 30) & (v <= 165)

    leaf = green | yellow | pale_yellow | purple | margin_scorch
    leaf_px = max(1.0, float(np.count_nonzero(leaf)))

    yellow_pct = round(float(np.count_nonzero(yellow)) / leaf_px * 100.0, 1)
    pale_pct = round(float(np.count_nonzero(pale_yellow)) / leaf_px * 100.0, 1)
    purple_pct = round(float(np.count_nonzero(purple)) / leaf_px * 100.0, 1)
    scorch_pct = round(float(np.count_nonzero(margin_scorch)) / leaf_px * 100.0, 1)

    soil_n = (soil_test or {}).get("nitrogen")
    soil_p = (soil_test or {}).get("phosphorus")
    soil_k = (soil_test or {}).get("potassium")
    soil_ph = (soil_test or {}).get("ph")

    findings: list[dict] = []
    if yellow_pct >= 14.0 or (soil_n is not None and float(soil_n) < 240):
        findings.append({
            "nutrient": "Nitrogen (N)",
            "likelihood": "High" if (yellow_pct >= 20 or (soil_n and float(soil_n) < 200)) else "Moderate",
            "evidence": f"Yellowing on {yellow_pct}% leaf surface" + (f" & Soil N={soil_n} kg/ha (Low)" if soil_n is not None else ""),
            "remedy": "Apply split nitrogen top-dressing (Urea/Ammonium Sulphate per Soil Health Card).",
        })
    if purple_pct >= 6.0 or (soil_p is not None and float(soil_p) < 12):
        findings.append({
            "nutrient": "Phosphorus (P)",
            "likelihood": "High" if purple_pct >= 10 else "Moderate",
            "evidence": f"Purplish-red tint on {purple_pct}% area" + (f" & Soil P={soil_p} kg/ha" if soil_p is not None else ""),
            "remedy": "Band-place SSP or apply water-soluble 12:61:0 near moist root zone.",
        })
    if scorch_pct >= 9.0 or (soil_k is not None and float(soil_k) < 130):
        findings.append({
            "nutrient": "Potassium (K)",
            "likelihood": "Moderate-High" if scorch_pct >= 12 else "Moderate",
            "evidence": f"Marginal leaf browning/scorch {scorch_pct}%" + (f" & Soil K={soil_k} kg/ha" if soil_k is not None else ""),
            "remedy": "Apply MOP / Sulphate of Potash (0:0:50) for stronger stalks and bulb/fruit fill.",
        })
    if pale_pct >= 12.0 or (soil_ph is not None and float(soil_ph) >= 7.8):
        findings.append({
            "nutrient": "Iron (Fe) / Zinc (Zn)",
            "likelihood": "Moderate",
            "evidence": f"Pale interveinal yellowing ({pale_pct}%)" + (f" & alkaline Soil pH={soil_ph}" if soil_ph is not None else ""),
            "remedy": "Foliar spray 0.5% Ferrous Sulphate or chelated Zn-EDTA; apply FYM to buffer high pH.",
        })
    if yellow_pct >= 10.0 and scorch_pct >= 4.0:
        findings.append({
            "nutrient": "Magnesium (Mg) / Sulphur (S)",
            "likelihood": "Low-Moderate",
            "evidence": f"Mixed leaf chlorosis ({yellow_pct}%) + tip stress",
            "remedy": "Apply Magnesium Sulphate (10 kg/acre soil) or elemental Sulphur for oilseed/onion crops.",
        })

    if not findings:
        findings.append({
            "nutrient": "Balanced Canopy",
            "likelihood": "Healthy Range",
            "evidence": "Chlorophyll levels look uniform without clear NPK/micronutrient stress.",
            "remedy": "Continue routine split nutrition per crop stage.",
        })

    has_soil = any(v is not None for v in (soil_n, soil_p, soil_k, soil_ph))
    confidence = round(0.79 if has_soil else 0.64, 2)
    return {
        "modelVersion": "VisionNutrientFusion-v1.0",
        "dataSourceType": "CV Leaf Scan + Lab Soil Test" if has_soil else "Visual CV Estimate (Add Soil Test for Higher Precision)",
        "crop": crop_id,
        "confidence": confidence,
        "soilReportUsed": has_soil,
        "visualMetrics": {
            "chlorosisYellowPct": yellow_pct,
            "paleNewLeafPct": pale_pct,
            "anthocyaninPurplePct": purple_pct,
            "marginalScorchPct": scorch_pct,
        },
        "deficiencies": findings,
    }


def predict_harvest_maturity(image_bytes: bytes, crop: str = "onion") -> dict:
    """Estimate canopy/produce senescence and maturity readiness from photo."""
    img = _decode_image(image_bytes)
    assert_agricultural_image(img, allow_harvest_produce=True)
    crop_id = (crop or "onion").strip().lower()
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]

    green = (h >= 36) & (h <= 86) & (s >= 35)
    golden_dry = (h >= 12) & (h < 36) & (s >= 45) & (v >= 65)
    ripe_red_orange = ((h < 14) | (h >= 165)) & (s >= 65) & (v >= 60)

    total = max(1.0, float(img.shape[0] * img.shape[1]))
    green_pct = float(np.count_nonzero(green)) / total * 100.0
    golden_pct = float(np.count_nonzero(golden_dry)) / total * 100.0
    ripe_pct = float(np.count_nonzero(ripe_red_orange)) / total * 100.0

    maturity_index = min(100, round(golden_pct * 1.4 + ripe_pct * 1.8))
    if maturity_index >= 55 or (crop_id == "tomato" and ripe_pct >= 28):
        status = "Harvest Ready Window"
        prep = "Stop chemical sprays immediately (respect PHI), cut irrigation 7–12 days prior for onions/potatoes, and prepare dry sorting crates."
    elif maturity_index >= 25:
        status = "Approaching Maturity (~10–20 days)"
        prep = "Monitor neck-fall / fruit color breaker daily and line up transport + mandi rate check."
    else:
        status = "Active Vegetative / Pre-Ripening"
        prep = "Crop canopy is predominantly green; maintain scheduled moisture and nutrition."

    return {
        "modelVersion": "VisionMaturity-CV-v1.0",
        "dataSourceType": "Actual CV Color Maturity Analysis",
        "crop": crop_id,
        "maturityScore": maturity_index,
        "readinessStatus": status,
        "confidence": round(min(0.88, 0.55 + (golden_pct + ripe_pct + green_pct) * 0.003), 2),
        "metrics": {
            "activeGreenPct": round(green_pct, 1),
            "senescenceGoldenPct": round(golden_pct, 1),
            "ripeWarmColorPct": round(ripe_pct, 1),
        },
        "preparationRecommendation": prep,
    }


def grade_crop_quality(image_bytes: bytes, crop: str = "onion") -> dict:
    """Computer-vision harvest produce grading: size uniformity, color uniformity & defect %."""
    img = _decode_image(image_bytes)
    assert_agricultural_image(img, allow_harvest_produce=True)
    crop_id = (crop or "onion").strip().lower()
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # Foreground produce segmentation via Otsu + saturation filter
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    _, thresh = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    units = [c for c in contours if 180.0 <= cv2.contourArea(c) <= (img.shape[0] * img.shape[1] * 0.7)]

    areas = [cv2.contourArea(c) for c in units]
    unit_count = len(areas)
    if areas:
        mean_area = float(np.mean(areas))
        std_area = float(np.std(areas))
        size_uniformity = max(0.0, min(100.0, round(100.0 - (std_area / max(1.0, mean_area)) * 65.0, 1)))
    else:
        size_uniformity = 72.0

    # Blemish / dark rot spot check inside foreground
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    defect_mask = (v < 45) & (s < 90)
    defect_pct = round(float(np.count_nonzero(defect_mask)) / max(1.0, float(img.shape[0] * img.shape[1])) * 100.0, 1)

    hue_std = float(np.std(h[s > 40])) if np.any(s > 40) else 25.0
    color_uniformity = max(0.0, min(100.0, round(100.0 - hue_std * 1.3, 1)))

    if defect_pct <= 5.0 and size_uniformity >= 75.0:
        grade = "Grade A (Super / Direct Export Quality)"
        size_class = "Uniform Medium-Large"
        market_tip = "Pack in ventilated mesh/leno bags (25–50 kg) cleanly sorted for top APMC auction lot pricing."
    elif defect_pct <= 14.0:
        grade = "Grade B (Standard Mandi Quality)"
        size_class = "Mixed Market Size"
        market_tip = "Separate cracked, sprouted, or bruised pieces before bagging to avoid buyer price markdowns."
    else:
        grade = "Grade C (Sorting Required / Processing Lot)"
        size_class = "Uneven / High Blemish Share"
        market_tip = "Remove rot-affected units immediately so decay does not spread inside storage."

    return {
        "modelVersion": "VisionQualityGrade-CV-v1.0",
        "dataSourceType": "Actual CV Produce Inspection",
        "crop": crop_id,
        "grade": grade,
        "sizeClassification": size_class,
        "detectedUnits": unit_count,
        "sizeUniformityPct": size_uniformity,
        "colorUniformityPct": color_uniformity,
        "visibleDefectPct": defect_pct,
        "confidence": round(0.76 if unit_count >= 1 else 0.52, 2),
        "marketPreparation": market_tip,
    }
