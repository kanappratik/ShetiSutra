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
    assert result["metrics"]["healthyGreenPct"] > 80.0


def test_spotted_leaf_detected_as_blight_or_blotch() -> None:
    img = np.full((200, 200, 3), (45, 160, 40), dtype=np.uint8)
    for x in range(30, 180, 35):
        for y in range(30, 180, 35):
            cv2.circle(img, (x, y), 10, (25, 35, 110), -1)
    result = analyze_leaf_image(_encode_png(img), crop="onion")
    assert result["conditionCode"] == "purple_blotch"
    assert result["metrics"]["lesionSpotCount"] >= 5


def test_yellow_leaf_detected_as_chlorosis() -> None:
    img = np.full((180, 180, 3), (30, 200, 210), dtype=np.uint8)
    result = analyze_leaf_image(_encode_png(img), crop="tomato")
    assert result["conditionCode"] == "chlorosis"


def test_drone_imagery_returns_ndvi_and_quadrants() -> None:
    img = np.full((160, 160, 3), (40, 175, 45), dtype=np.uint8)
    result = analyze_drone_imagery(_encode_png(img), crop="soybean")
    assert 0.5 <= result["estimatedNdvi"] <= 0.95
    assert set(result["quadrants"].keys()) == {"northWest", "northEast", "southWest", "southEast"}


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
    assert "diagnosis" in body

    hist = client.get("/api/disease/history", headers=headers)
    assert hist.status_code == 200
    assert len(hist.json()) >= 1
