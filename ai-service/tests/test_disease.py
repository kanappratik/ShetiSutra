from __future__ import annotations

import os
import tempfile

import cv2
import jwt
import numpy as np
from fastapi.testclient import TestClient

os.environ["SCAN_DB_PATH"] = os.path.join(tempfile.gettempdir(), "shetisutra_test_scans.db")

from app.analyzer import analyze_drone_imagery, analyze_leaf_image  # noqa: E402
from app.main import JWT_SECRET, app  # noqa: E402
from app.ocr import parse_receipt_text, parse_soil_report_text  # noqa: E402


def _make_token(uid: int = 7) -> str:
    return jwt.encode({"uid": uid, "sub": "9876543210", "lang": "mr"}, JWT_SECRET, algorithm="HS256")


def _encode_png(bgr_img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", bgr_img)
    assert ok
    return buf.tobytes()


def test_healthy_green_leaf_classified_healthy() -> None:
    img = np.full((180, 180, 3), (45, 165, 40), dtype=np.uint8)
    result = analyze_leaf_image(_encode_png(img), crop="onion")
    assert result["conditionCode"] == "healthy"
    assert result["severity"] == "none"
    assert result["lowConfidence"] is False
    assert "symptoms" in result and "causes" in result and "prevention" in result
    assert result["metrics"]["healthyGreenPct"] > 80.0


def test_spotted_leaf_detected_as_blight_or_blotch() -> None:
    img = np.full((200, 200, 3), (45, 160, 40), dtype=np.uint8)
    for x in range(30, 180, 35):
        for y in range(30, 180, 35):
            cv2.circle(img, (x, y), 10, (25, 35, 110), -1)
    result = analyze_leaf_image(_encode_png(img), crop="onion")
    assert result["conditionCode"] == "purple_blotch"
    assert result["condition"] == "blight"
    assert result["metrics"]["lesionSpotCount"] >= 5


def test_yellow_leaf_detected_as_chlorosis() -> None:
    img = np.full((180, 180, 3), (30, 200, 210), dtype=np.uint8)
    result = analyze_leaf_image(_encode_png(img), crop="tomato")
    assert result["conditionCode"] == "chlorosis"
    assert result["condition"] == "yellowing"


def test_unclear_image_flags_low_confidence() -> None:
    img = np.full((160, 160, 3), (120, 120, 120), dtype=np.uint8)
    result = analyze_leaf_image(_encode_png(img), crop="onion")
    assert result["conditionCode"] == "unclear"
    assert result["lowConfidence"] is True
    assert result["recommendationNote"] is not None


def test_drone_imagery_returns_ndvi_and_quadrants() -> None:
    img = np.full((160, 160, 3), (40, 175, 45), dtype=np.uint8)
    result = analyze_drone_imagery(_encode_png(img), crop="soybean")
    assert 0.5 <= result["estimatedNdvi"] <= 0.95
    assert set(result["quadrants"].keys()) == {"northWest", "northEast", "southWest", "southEast"}


def test_receipt_and_soil_ocr_parsers() -> None:
    receipt = parse_receipt_text(
        "Sahyadri Krishi Kendra\nDate: 12/11/2026\nUrea 45 kg 2 bags\nTotal Amount: Rs 1180.00"
    )
    assert receipt["vendor"] == "Sahyadri Krishi Kendra"
    assert receipt["amount"] == 1180.0
    assert receipt["purchaseDate"] == "2026-11-12"
    assert receipt["suggestedCategory"] == "Fertilizer"
    assert receipt["needsVerification"] is True

    soil = parse_soil_report_text(
        "Soil Health Card\npH: 7.4\nEC: 0.42\nOrganic Carbon: 0.62\nNitrogen: 215\nPhosphorus: 18\nPotassium: 310"
    )
    assert soil["ph"] == 7.4
    assert soil["nitrogen"] == 215.0
    assert soil["phosphorus"] == 18.0
    assert soil["potassium"] == 310.0
    assert soil["organicCarbon"] == 0.62
    assert soil["fieldsExtracted"] == 6


def test_api_endpoints_require_jwt_and_return_history() -> None:
    client = TestClient(app)
    assert client.get("/api/health").json()["status"] == "UP"

    img = np.full((160, 160, 3), (45, 165, 40), dtype=np.uint8)
    png_bytes = _encode_png(img)

    unauth = client.post("/api/disease/analyze", files={"file": ("leaf.png", png_bytes, "image/png")})
    assert unauth.status_code == 401

    headers = {"Authorization": f"Bearer {_make_token(9)}"}
    res = client.post(
        "/api/disease/analyze",
        headers=headers,
        data={"crop": "tomato"},
        files={"file": ("leaf.png", png_bytes, "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["crop"] == "tomato"
    assert "symptoms" in body

    ocr_img = np.full((240, 640, 3), (255, 255, 255), dtype=np.uint8)
    cv2.putText(ocr_img, "Kisan Agro Store", (20, 50), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 0, 0), 2)
    cv2.putText(ocr_img, "Urea 2 bags Total Rs 950", (20, 120), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (0, 0, 0), 2)
    ocr_res = client.post(
        "/api/disease/ocr-receipt",
        headers=headers,
        files={"file": ("bill.png", _encode_png(ocr_img), "image/png")},
    )
    assert ocr_res.status_code == 200
    assert "needsVerification" in ocr_res.json()

    hist = client.get("/api/disease/history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) >= 1


def test_advanced_ai_endpoints_vision_ml_twin_memory_and_schemes() -> None:
    client = TestClient(app)
    headers = {"Authorization": f"Bearer {_make_token(12)}"}

    # Vision: Pest/Weed, Nutrient Fusion, Harvest Maturity, Quality Grade
    leaf_img = np.full((180, 180, 3), (35, 195, 195), dtype=np.uint8)
    png = _encode_png(leaf_img)
    pw = client.post("/api/ai/vision/pest-weed", headers=headers, data={"crop": "onion"}, files={"file": ("p.png", png, "image/png")})
    assert pw.status_code == 200
    assert "pestRiskBand" in pw.json()

    nut = client.post(
        "/api/ai/vision/nutrient",
        headers=headers,
        data={"crop": "tomato", "nitrogen": "180", "ph": "7.9"},
        files={"file": ("n.png", png, "image/png")},
    )
    assert nut.status_code == 200
    assert nut.json()["soilReportUsed"] is True
    assert len(nut.json()["deficiencies"]) >= 1

    mat = client.post("/api/ai/vision/harvest-maturity", headers=headers, data={"crop": "onion"}, files={"file": ("m.png", png, "image/png")})
    assert mat.status_code == 200
    assert "maturityScore" in mat.json()

    grade_img = np.full((200, 200, 3), (30, 50, 190), dtype=np.uint8)
    cv2.circle(grade_img, (70, 80), 28, (40, 180, 220), -1)
    cv2.circle(grade_img, (140, 110), 26, (40, 180, 220), -1)
    qual = client.post("/api/ai/vision/quality-grade", headers=headers, data={"crop": "tomato"}, files={"file": ("q.png", _encode_png(grade_img), "image/png")})
    assert qual.status_code == 200
    assert "grade" in qual.json()

    # Predictive ML + Digital Twin + Central Brief + Memory + Recommendations
    pred = client.post("/api/ai/predict", headers=headers, json={"crop": "onion", "soil": "black_cotton", "irrigationMethod": "drip", "acres": 3.0})
    assert pred.status_code == 200
    assert pred.json()["yieldPrediction"]["estimatedQtlPerAcre"] > 20

    twin = client.post(
        "/api/ai/digital-twin/simulate",
        headers=headers,
        json={"baseCrop": "onion", "baseSoil": "loam", "baseIrrigation": "flood", "acres": 2.0, "waterSource": "borewell", "simCrop": "onion", "simIrrigation": "drip"},
    )
    assert twin.status_code == 200
    assert twin.json()["comparison"]["weeklyWaterSavedLiters"] > 0

    mem_put = client.put("/api/ai/memory", headers=headers, json={"previousCrops": ["soybean", "onion"], "soilNotes": "Tested 2026"})
    assert mem_put.status_code == 200
    assert "soybean" in mem_put.json()["previousCrops"]

    brief = client.post("/api/ai/intelligence/brief", headers=headers, json={"crop": "onion", "soil": "loam", "irrigationMethod": "drip", "acres": 2.0})
    assert brief.status_code == 200
    recs = brief.json()["recommendations"]
    assert len(recs) >= 3
    act = client.post(f"/api/ai/recommendations/{recs[0]['id']}/action", headers=headers, json={"status": "completed"})
    assert act.status_code == 200 and act.json()["status"] == "completed"

    # Scheme OCR & Learning Quiz
    doc_img = np.full((180, 520, 3), (255, 255, 255), dtype=np.uint8)
    cv2.putText(doc_img, "7/12 Satbara Gat No 142 1.5 hectare", (15, 70), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 0, 0), 2)
    doc = client.post("/api/ai/schemes/analyze-doc", headers=headers, files={"file": ("doc.png", _encode_png(doc_img), "image/png")})
    assert doc.status_code == 200
    assert "verificationDisclaimer" in doc.json()

    quiz = client.get("/api/ai/learning/quiz?crop=onion")
    assert quiz.status_code == 200
    assert len(quiz.json()["questions"]) >= 3
