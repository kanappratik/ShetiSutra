from __future__ import annotations

import os
import sqlite3
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional

import jwt
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from app.analyzer import analyze_drone_imagery, analyze_leaf_image
from app.catalog import SUPPORTED_CROPS
from app.kafka_bus import EventPublisher

JWT_SECRET = os.getenv("JWT_SECRET", "shetisutra-dev-secret-key-32bytes!")
SCAN_DB_PATH = os.getenv("SCAN_DB_PATH", "/tmp/shetisutra_ai_scans.db")

app = FastAPI(title="ShetiSutra AI Service", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
publisher = EventPublisher()


def _init_db() -> None:
    Path(SCAN_DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    with sqlite3.connect(SCAN_DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS scans (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                farmer_id INTEGER NOT NULL,
                scan_type TEXT NOT NULL,
                crop TEXT NOT NULL,
                result_json TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


_init_db()


def get_current_farmer(authorization: Optional[str] = Header(default=None)) -> dict:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Sign in required")
    token = authorization[7:]
    try:
        claims = jwt.decode(token, JWT_SECRET, algorithms=["HS256"])
        uid = claims.get("uid")
        if not isinstance(uid, (int, float)):
            raise HTTPException(status_code=401, detail="Sign in required")
        return {"id": int(uid), "phone": claims.get("sub", ""), "language": claims.get("lang", "mr")}
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Sign in required")


def _save_scan(farmer_id: int, scan_type: str, crop: str, result: dict) -> int:
    created_at = datetime.now(timezone.utc).isoformat()
    with sqlite3.connect(SCAN_DB_PATH) as conn:
        cur = conn.execute(
            "INSERT INTO scans (farmer_id, scan_type, crop, result_json, created_at) VALUES (?, ?, ?, ?, ?)",
            (farmer_id, scan_type, crop, json.dumps(result), created_at),
        )
        conn.commit()
        return int(cur.lastrowid)


@app.get("/api/health")
@app.get("/health")
def health() -> dict:
    return {"service": "ai-service", "status": "UP"}


@app.get("/api/disease/crops")
def crops() -> list[dict]:
    return SUPPORTED_CROPS


@app.post("/api/disease/analyze")
async def analyze_disease(
    file: UploadFile = File(...),
    crop: str = Form("onion"),
    notes: str = Form(""),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    farmer: dict = Depends(get_current_farmer),
) -> dict:
    raw = await file.read()
    try:
        result = analyze_leaf_image(raw, crop=crop)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    result["notes"] = notes
    result["latitude"] = latitude
    result["longitude"] = longitude
    result["filename"] = file.filename or "leaf.jpg"
    scan_id = _save_scan(farmer["id"], "leaf", result["crop"], result)
    result["id"] = scan_id
    result["analyzedAt"] = datetime.now(timezone.utc).isoformat()

    publisher.publish_disease(
        {
            "farmerId": farmer["id"],
            "crop": result["crop"],
            "condition": result["condition"],
            "conditionCode": result["conditionCode"],
            "severity": result["severity"],
            "confidence": result["confidence"],
            "summary": f"{result['crop']} - {result['diagnosis']['en']} ({result['severity']})",
        }
    )
    return result


@app.post("/api/disease/drone-scan")
async def analyze_drone(
    file: UploadFile = File(...),
    crop: str = Form("onion"),
    acres: float = Form(1.0),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    farmer: dict = Depends(get_current_farmer),
) -> dict:
    raw = await file.read()
    try:
        result = analyze_drone_imagery(raw, crop=crop)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    result["acres"] = acres
    result["latitude"] = latitude
    result["longitude"] = longitude
    scan_id = _save_scan(farmer["id"], "drone", result["crop"], result)
    result["id"] = scan_id
    result["analyzedAt"] = datetime.now(timezone.utc).isoformat()
    return result


@app.get("/api/disease/history")
def history(farmer: dict = Depends(get_current_farmer)) -> list[dict]:
    with sqlite3.connect(SCAN_DB_PATH) as conn:
        rows = conn.execute(
            "SELECT id, scan_type, crop, result_json, created_at FROM scans WHERE farmer_id = ? ORDER BY id DESC LIMIT 20",
            (farmer["id"],),
        ).fetchall()
    items = []
    for row_id, scan_type, crop, result_json, created_at in rows:
        payload = json.loads(result_json)
        payload["id"] = row_id
        payload["scanType"] = scan_type
        payload["createdAt"] = created_at
        items.append(payload)
    return items
