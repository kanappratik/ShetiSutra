from __future__ import annotations

import cv2
import numpy as np

from app.catalog import CONDITIONS, DISCLAIMER, LOW_CONFIDENCE_NOTE, l10n


def _decode_image(image_bytes: bytes) -> np.ndarray:
    if not image_bytes:
        raise ValueError("Empty image upload")
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        raise ValueError("Unsupported or corrupted image file")
    height, width = img.shape[:2]
    max_dim = max(height, width)
    if max_dim > 512:
        scale = 512.0 / max_dim
        img = cv2.resize(img, (max(1, int(width * scale)), max(1, int(height * scale))))
    return img


def assert_agricultural_image(img: np.ndarray, allow_harvest_produce: bool = False) -> None:
    """Reject screenshots, UI graphics, blank frames, or non-plant/non-farm photos with a clear farmer message."""
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    h, s, v = hsv[:, :, 0], hsv[:, :, 1], hsv[:, :, 2]
    total = max(1.0, float(img.shape[0] * img.shape[1]))

    plant_green = float(np.count_nonzero((h >= 32) & (h <= 90) & (s >= 28) & (v >= 24))) / total
    crop_warm = float(np.count_nonzero((h >= 12) & (h < 32) & (s >= 45) & (v >= 40))) / total
    neon_ui_green = float(np.count_nonzero((h >= 32) & (h <= 90) & (s >= 200) & (v >= 190))) / total

    gx = cv2.Sobel(gray, cv2.CV_16S, 1, 0, ksize=3)
    gy = cv2.Sobel(gray, cv2.CV_16S, 0, 1, ksize=3)
    flat_ratio = float(np.count_nonzero((np.abs(gx) + np.abs(gy)) <= 4)) / total

    # UI screenshots / flat vector graphics / blank screens
    if float(np.std(gray)) < 8.0 or flat_ratio >= 0.55 or (neon_ui_green > 0.015 and flat_ratio >= 0.42):
        raise ValueError("Please upload only a plant, leaf, or farm photo.")

    if allow_harvest_produce:
        produce_warm = float(np.count_nonzero(((h <= 28) | (h >= 160)) & (s >= 42) & (v >= 45))) / total
        if plant_green < 0.04 and (crop_warm + produce_warm) < 0.16:
            raise ValueError("Please upload only a plant, leaf, or farm photo.")
    else:
        if plant_green < 0.10 and not (plant_green >= 0.04 and crop_warm >= 0.25):
            raise ValueError("Please upload only a plant, leaf, or farm photo.")


def analyze_leaf_image(image_bytes: bytes, crop: str = "onion") -> dict:
    img = _decode_image(image_bytes)
    assert_agricultural_image(img, allow_harvest_produce=False)
    crop_id = (crop or "onion").strip().lower()
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    h = hsv[:, :, 0]
    s = hsv[:, :, 1]
    v = hsv[:, :, 2]

    green_mask = (h >= 34) & (h <= 88) & (s >= 35) & (v >= 30)
    yellow_mask = (h >= 16) & (h < 34) & (s >= 40) & (v >= 45)
    lesion_mask = (
        ((h < 16) | (h >= 155)) & (s >= 35) & (v >= 20) & (v <= 190)
    ) | ((s >= 25) & (v >= 15) & (v < 65) & (h <= 45))
    mildew_mask = (s <= 35) & (v >= 185)

    foliage_mask = green_mask | yellow_mask | lesion_mask
    total_pixels = float(img.shape[0] * img.shape[1])
    foliage_pixels = float(np.count_nonzero(foliage_mask))
    foliage_coverage = foliage_pixels / total_pixels

    sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())

    if foliage_coverage < 0.08:
        return _build_result(
            crop_id=crop_id,
            condition_key="unclear",
            severity="none",
            confidence=0.42,
            green_pct=0.0,
            yellow_pct=0.0,
            lesion_pct=0.0,
            mildew_pct=0.0,
            spot_count=0,
            foliage_coverage_pct=round(foliage_coverage * 100.0, 1),
            sharpness=round(sharpness, 1),
        )

    ys, xs = np.where(foliage_mask)
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    roi_mildew = np.zeros_like(mildew_mask)
    roi_mildew[y0:y1, x0:x1] = mildew_mask[y0:y1, x0:x1]

    leaf_region = foliage_mask | roi_mildew
    leaf_total = max(1.0, float(np.count_nonzero(leaf_region)))

    green_ratio = float(np.count_nonzero(green_mask)) / leaf_total
    yellow_ratio = float(np.count_nonzero(yellow_mask)) / leaf_total
    lesion_ratio = float(np.count_nonzero(lesion_mask)) / leaf_total
    mildew_ratio = float(np.count_nonzero(roi_mildew)) / leaf_total

    lesion_u8 = (lesion_mask.astype(np.uint8)) * 255
    contours, _ = cv2.findContours(lesion_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    spot_count = sum(1 for c in contours if cv2.contourArea(c) >= 6.0)

    condition_key, severity, confidence = _classify(
        crop_id=crop_id,
        green_ratio=green_ratio,
        yellow_ratio=yellow_ratio,
        lesion_ratio=lesion_ratio,
        mildew_ratio=mildew_ratio,
        spot_count=spot_count,
    )

    return _build_result(
        crop_id=crop_id,
        condition_key=condition_key,
        severity=severity,
        confidence=confidence,
        green_pct=round(green_ratio * 100.0, 1),
        yellow_pct=round(yellow_ratio * 100.0, 1),
        lesion_pct=round(lesion_ratio * 100.0, 1),
        mildew_pct=round(mildew_ratio * 100.0, 1),
        spot_count=spot_count,
        foliage_coverage_pct=round(foliage_coverage * 100.0, 1),
        sharpness=round(sharpness, 1),
    )


def _classify(
    crop_id: str,
    green_ratio: float,
    yellow_ratio: float,
    lesion_ratio: float,
    mildew_ratio: float,
    spot_count: int,
) -> tuple[str, str, float]:
    affected = yellow_ratio + lesion_ratio + mildew_ratio

    if mildew_ratio >= 0.14 and mildew_ratio >= lesion_ratio:
        sev = "high" if mildew_ratio >= 0.30 else "moderate"
        conf = min(0.95, 0.68 + mildew_ratio * 0.7)
        return "powdery_mildew", sev, round(conf, 2)

    if lesion_ratio >= 0.08 or (spot_count >= 5 and lesion_ratio >= 0.04):
        if crop_id == "onion":
            key = "purple_blotch"
        elif crop_id in {"wheat", "rice", "soybean"}:
            key = "leaf_rust"
        else:
            key = "early_blight"
        sev = "high" if lesion_ratio >= 0.22 or spot_count >= 18 else "moderate"
        conf = min(0.96, 0.66 + lesion_ratio * 0.8 + min(spot_count, 20) * 0.006)
        return key, sev, round(conf, 2)

    if yellow_ratio >= 0.16:
        sev = "moderate" if yellow_ratio >= 0.32 else "low"
        conf = min(0.93, 0.64 + yellow_ratio * 0.6)
        return "chlorosis", sev, round(conf, 2)

    if affected <= 0.12 and green_ratio >= 0.75:
        conf = min(0.97, 0.75 + green_ratio * 0.2)
        return "healthy", "none", round(conf, 2)

    sev = "low" if affected < 0.25 else "moderate"
    return "early_blight", sev, 0.62


def _build_result(
    crop_id: str,
    condition_key: str,
    severity: str,
    confidence: float,
    green_pct: float,
    yellow_pct: float,
    lesion_pct: float,
    mildew_pct: float,
    spot_count: int,
    foliage_coverage_pct: float,
    sharpness: float,
) -> dict:
    meta = CONDITIONS[condition_key]
    low_conf = confidence < 0.65 or condition_key == "unclear"
    return {
        "crop": crop_id,
        "condition": meta["advisory_issue"],
        "conditionCode": condition_key,
        "diagnosis": meta["name"],
        "summary": meta["summary"],
        "symptoms": meta["symptoms"],
        "causes": meta["causes"],
        "treatment": meta["treatment"],
        "prevention": meta["prevention"],
        "severity": severity,
        "confidence": confidence,
        "lowConfidence": low_conf,
        "recommendationNote": LOW_CONFIDENCE_NOTE if low_conf else None,
        "affectedPct": round(min(100.0, yellow_pct + lesion_pct + mildew_pct), 1),
        "metrics": {
            "healthyGreenPct": green_pct,
            "chlorosisYellowPct": yellow_pct,
            "lesionBrownPct": lesion_pct,
            "mildewWhitePct": mildew_pct,
            "lesionSpotCount": spot_count,
            "foliageCoveragePct": foliage_coverage_pct,
            "sharpness": sharpness,
        },
        "disclaimer": DISCLAIMER,
    }


def analyze_drone_imagery(image_bytes: bytes, crop: str = "onion") -> dict:
    """Estimate canopy vigor from aerial RGB imagery using Excess Green (ExG) and VARI."""
    img = _decode_image(image_bytes)
    assert_agricultural_image(img, allow_harvest_produce=False)
    crop_id = (crop or "onion").strip().lower()

    rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB).astype(np.float32) / 255.0
    r = rgb[:, :, 0]
    g = rgb[:, :, 1]
    b = rgb[:, :, 2]

    exg = 2.0 * g - r - b
    denom = np.where(np.abs(g + r - b) < 1e-4, 1e-4, g + r - b)
    vari = np.clip((g - r) / denom, -1.0, 1.0)

    canopy_mask = exg > 0.08
    canopy_pct = float(np.count_nonzero(canopy_mask)) / float(exg.size) * 100.0

    mean_vari = float(np.mean(vari[canopy_mask])) if np.any(canopy_mask) else float(np.mean(vari))
    mean_exg = float(np.mean(exg))
    estimated_ndvi = float(np.clip(0.45 + 0.35 * mean_vari + 0.30 * mean_exg, 0.15, 0.92))

    stressed_mask = (~canopy_mask) | (vari < 0.0)
    stressed_pct = float(np.count_nonzero(stressed_mask)) / float(exg.size) * 100.0

    h_mid = img.shape[0] // 2
    w_mid = img.shape[1] // 2
    quadrants = {
        "northWest": _quadrant_vigor(exg[:h_mid, :w_mid]),
        "northEast": _quadrant_vigor(exg[:h_mid, w_mid:]),
        "southWest": _quadrant_vigor(exg[h_mid:, :w_mid]),
        "southEast": _quadrant_vigor(exg[h_mid:, w_mid:]),
    }

    if estimated_ndvi >= 0.70:
        status = l10n("Strong canopy vigor", "मजबूत फसल आवरण", "पीक वाढ उत्तम आहे")
    elif estimated_ndvi >= 0.50:
        status = l10n("Moderate canopy vigor — inspect yellow patches", "मध्यम आवरण — पीले हिस्सों की जाँच करें", "मध्यम वाढ — पिवळसर भागांची पाहणी करा")
    else:
        status = l10n("Low canopy vigor — irrigation or nutrient stress likely", "कम आवरण — सिंचाई या पोषक तनाव संभव", "कमी वाढ — पाणी किंवा अन्नद्रव्य ताण शक्य")

    return {
        "crop": crop_id,
        "estimatedNdvi": round(estimated_ndvi, 2),
        "canopyCoveragePct": round(canopy_pct, 1),
        "stressedAreaPct": round(stressed_pct, 1),
        "quadrants": quadrants,
        "status": status,
        "disclaimer": DISCLAIMER,
    }


def _quadrant_vigor(exg_slice: np.ndarray) -> float:
    if exg_slice.size == 0:
        return 0.0
    score = float(np.clip(0.5 + np.mean(exg_slice), 0.1, 0.95))
    return round(score, 2)
