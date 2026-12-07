from __future__ import annotations

import json
import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

import jwt
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.analyzer import analyze_drone_imagery, analyze_leaf_image
from app.catalog import SUPPORTED_CROPS
from app.chat_ai import answer_custom_question
from app.db_store import ensure_ai_tables, fetch_chat_history, fetch_scans, insert_scan, save_twin_run
from app.digital_twin import simulate_farm_twin
from app.intelligence_engine import (
    act_on_recommendation,
    answer_learning_question,
    build_intelligence_brief,
    ensure_ai_tables,
    generate_learning_quiz,
    get_farmer_memory,
    save_farmer_memory,
)
from app.kafka_bus import EventPublisher
from app.mandi_ai import predict_mandi_prices
from app.ocr import extract_receipt_data, extract_soil_report_data
from app.predictive_ml import run_predictive_suite
from app.satellite_ai import fetch_satellite_and_telemetry
from app.scheme_ai import analyze_scheme_document
from app.vision_ai import (
    detect_nutrient_deficiency,
    detect_pests_and_weeds,
    grade_crop_quality,
    predict_harvest_maturity,
)

JWT_SECRET = os.getenv("JWT_SECRET", "shetisutra-dev-secret-key-32bytes!")
SCAN_DB_PATH = os.getenv("SCAN_DB_PATH", "/tmp/shetisutra_ai_scans.db")

app = FastAPI(title="ShetiSutra AI Service", version="0.3.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)
publisher = EventPublisher()


def _init_db() -> None:
    if not os.getenv("DB_HOST", "").strip():
        Path(SCAN_DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    ensure_ai_tables(SCAN_DB_PATH)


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


def get_optional_farmer(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    try:
        claims = jwt.decode(authorization[7:], JWT_SECRET, algorithms=["HS256"])
        uid = claims.get("uid")
        if isinstance(uid, (int, float)):
            return {"id": int(uid), "phone": claims.get("sub", ""), "language": claims.get("lang", "mr")}
    except jwt.PyJWTError:
        return None
    return None


def _save_scan(farmer_id: int, scan_type: str, crop: str, result: dict) -> int:
    return insert_scan(SCAN_DB_PATH, farmer_id, scan_type, crop, result)


@app.get("/api/health")
@app.get("/health")
def health() -> dict:
    return {"service": "ai-service", "status": "UP", "version": "0.3.0"}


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


@app.post("/api/disease/ocr-receipt")
async def ocr_receipt(
    file: UploadFile = File(...),
    farmer: dict = Depends(get_current_farmer),
) -> dict:
    raw = await file.read()
    try:
        return extract_receipt_data(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/disease/ocr-soil")
async def ocr_soil(
    file: UploadFile = File(...),
    farmer: dict = Depends(get_current_farmer),
) -> dict:
    raw = await file.read()
    try:
        return extract_soil_report_data(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/disease/history")
def history(farmer: dict = Depends(get_current_farmer)) -> list[dict]:
    return fetch_scans(SCAN_DB_PATH, farmer["id"], limit=20)


# -------- NEW CENTRAL AI INTELLIGENCE, VISION CV, SATELLITE, ML, TWIN & SCHEME OCR ENDPOINTS --------


class IntelligenceBriefReq(BaseModel):
    crop: str = "onion"
    soil: str = "loam"
    irrigationMethod: str = "drip"
    acres: float = 2.0
    latitude: float = 18.1517
    longitude: float = 74.5773
    stage: str = "vegetative"


class RecommendationActionReq(BaseModel):
    status: str = "completed"
    correctionNote: Optional[str] = None


class PredictReq(BaseModel):
    crop: str = "onion"
    soil: str = "loam"
    irrigationMethod: str = "drip"
    acres: float = 2.0
    rainMm: float = 0.0
    tempMax: float = 31.0
    humidityPct: float = 58.0
    windKmh: float = 9.0
    stage: str = "vegetative"


class DigitalTwinReq(BaseModel):
    baseCrop: str = "onion"
    baseSoil: str = "loam"
    baseIrrigation: str = "flood"
    acres: float = 2.0
    waterSource: str = "borewell"
    simCrop: str = "onion"
    simIrrigation: str = "drip"
    fertilizerStrategy: str = "split_soil_card"
    plantingShiftDays: int = 0
    budgetInr: float = 40000.0


class LearningAskReq(BaseModel):
    crop: str = "onion"
    topic: str = "Irrigation Techniques"
    question: str


class ChatAskReq(BaseModel):
    question: str
    lang: str = "en"
    crop: str = "onion"
    soil: str = "loam"
    irrigationMethod: str = "drip"
    acres: float = 2.0
    district: str = ""
    latitude: float = 18.1517
    longitude: float = 74.5773
    stage: str = "vegetative"
    profit: Optional[float] = None
    irrigationSummary: str = ""


@app.post("/api/ai/intelligence/brief")
def intelligence_brief(
    req: IntelligenceBriefReq,
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    return build_intelligence_brief(SCAN_DB_PATH, farmer["id"], req.model_dump())


@app.post("/api/ai/recommendations/{rec_id}/action")
def recommendation_action(
    rec_id: int,
    req: RecommendationActionReq,
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    return act_on_recommendation(SCAN_DB_PATH, farmer["id"], rec_id, req.status, req.correctionNote)


@app.get("/api/ai/memory")
def read_memory(farmer: dict = Depends(get_current_farmer)) -> dict[str, Any]:
    return get_farmer_memory(SCAN_DB_PATH, farmer["id"])


@app.put("/api/ai/memory")
def update_memory(
    payload: dict[str, Any],
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    return save_farmer_memory(SCAN_DB_PATH, farmer["id"], payload)


@app.get("/api/ai/satellite")
def satellite_monitor(
    lat: float = 18.1517,
    lon: float = 74.5773,
    crop: str = "onion",
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    drone_scans = fetch_scans(SCAN_DB_PATH, farmer["id"], scan_type="drone", limit=3)
    return fetch_satellite_and_telemetry(lat, lon, crop, drone_scans)


@app.post("/api/ai/predict")
def predict_ml(req: PredictReq, farmer: dict = Depends(get_current_farmer)) -> dict[str, Any]:
    return run_predictive_suite(
        crop=req.crop,
        soil=req.soil,
        irrigation_method=req.irrigationMethod,
        acres=req.acres,
        rain_mm=req.rainMm,
        temp_max=req.tempMax,
        humidity_pct=req.humidityPct,
        wind_kmh=req.windKmh,
        stage=req.stage,
    )


@app.post("/api/ai/digital-twin/simulate")
def digital_twin_simulate(req: DigitalTwinReq, farmer: dict = Depends(get_current_farmer)) -> dict[str, Any]:
    result = simulate_farm_twin(
        base_crop=req.baseCrop,
        base_soil=req.baseSoil,
        base_irrigation=req.baseIrrigation,
        base_acres=req.acres,
        water_source=req.waterSource,
        sim_crop=req.simCrop,
        sim_irrigation=req.simIrrigation,
        fertilizer_strategy=req.fertilizerStrategy,
        planting_shift_days=req.plantingShiftDays,
        budget_inr=req.budgetInr,
    )
    save_twin_run(SCAN_DB_PATH, farmer["id"], req.model_dump(), result)
    return result


@app.post("/api/ai/vision/pest-weed")
async def vision_pest_weed(
    file: UploadFile = File(...),
    crop: str = Form("onion"),
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    raw = await file.read()
    try:
        res = detect_pests_and_weeds(raw, crop=crop)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    res["id"] = _save_scan(farmer["id"], "pest_weed", res["crop"], res)
    return res


@app.post("/api/ai/vision/nutrient")
async def vision_nutrient(
    file: UploadFile = File(...),
    crop: str = Form("onion"),
    ph: Optional[float] = Form(None),
    nitrogen: Optional[float] = Form(None),
    phosphorus: Optional[float] = Form(None),
    potassium: Optional[float] = Form(None),
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    raw = await file.read()
    try:
        soil_payload = {"ph": ph, "nitrogen": nitrogen, "phosphorus": phosphorus, "potassium": potassium}
        res = detect_nutrient_deficiency(raw, crop=crop, soil_test=soil_payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    res["id"] = _save_scan(farmer["id"], "nutrient", res["crop"], res)
    return res


@app.post("/api/ai/vision/harvest-maturity")
async def vision_harvest_maturity(
    file: UploadFile = File(...),
    crop: str = Form("onion"),
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    raw = await file.read()
    try:
        res = predict_harvest_maturity(raw, crop=crop)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    res["id"] = _save_scan(farmer["id"], "maturity", res["crop"], res)
    return res


@app.post("/api/ai/vision/quality-grade")
async def vision_quality_grade(
    file: UploadFile = File(...),
    crop: str = Form("onion"),
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    raw = await file.read()
    try:
        res = grade_crop_quality(raw, crop=crop)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    res["id"] = _save_scan(farmer["id"], "quality", res["crop"], res)
    return res


@app.post("/api/ai/schemes/analyze-doc")
async def scheme_doc_ocr(
    file: UploadFile = File(...),
    farmer: dict = Depends(get_current_farmer),
) -> dict[str, Any]:
    raw = await file.read()
    try:
        return analyze_scheme_document(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/api/ai/learning/quiz")
def learning_quiz(crop: str = "onion", topic: str = "Irrigation Techniques") -> dict[str, Any]:
    return generate_learning_quiz(crop=crop, topic=topic)


@app.post("/api/ai/learning/ask")
def learning_ask(req: LearningAskReq) -> dict[str, Any]:
    return answer_learning_question(crop=req.crop, topic=req.topic, question=req.question)


class MandiPredictReq(BaseModel):
    crop: str = "onion"
    district: str = "Pune"
    state: str = "Maharashtra"
    lang: str = "mr"
    quantityQuintal: float = 20.0


@app.post("/api/ai/mandi-predict")
def ai_mandi_predict(
    req: MandiPredictReq,
    farmer: Optional[dict] = Depends(get_optional_farmer),
) -> dict[str, Any]:
    _ = farmer
    return predict_mandi_prices(
        crop=req.crop,
        district=req.district,
        state=req.state,
        lang=req.lang,
        quantity_qtl=req.quantityQuintal,
    )


@app.post("/api/ai/chat")
def ai_chat(
    req: ChatAskReq,
    farmer: Optional[dict] = Depends(get_optional_farmer),
) -> dict[str, Any]:
    return answer_custom_question(
        SCAN_DB_PATH,
        farmer["id"] if farmer else None,
        req.model_dump(),
    )


@app.get("/api/ai/chat/history")
def ai_chat_history(farmer: dict = Depends(get_current_farmer)) -> list[dict[str, Any]]:
    return fetch_chat_history(SCAN_DB_PATH, farmer["id"], limit=12)
