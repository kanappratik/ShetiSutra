from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from app.catalog import l10n
from app.db_store import (
    ensure_ai_tables,
    ensure_and_list_recommendations,
    fetch_memory_row,
    fetch_scans,
    update_recommendation,
    upsert_memory,
)
from app.predictive_ml import run_predictive_suite
from app.satellite_ai import fetch_satellite_and_telemetry


def get_farmer_memory(db_path: str, farmer_id: int) -> dict[str, Any]:
    ensure_ai_tables(db_path)
    row = fetch_memory_row(db_path, farmer_id)
    if not row:
        return {
            "farmerId": farmer_id,
            "previousCrops": [],
            "previousSeasons": [],
            "soilNotes": "",
            "diseaseHistoryNotes": "",
            "irrigationPreference": "drip",
            "fertilizerNotes": "",
            "harvestResults": "",
            "financialNotes": "",
            "updatedAt": None,
        }
    data = json.loads(row[0])
    data["farmerId"] = farmer_id
    data["updatedAt"] = row[1]
    return data


def save_farmer_memory(db_path: str, farmer_id: int, updates: dict[str, Any]) -> dict[str, Any]:
    current = get_farmer_memory(db_path, farmer_id)
    for key in (
        "previousCrops",
        "previousSeasons",
        "soilNotes",
        "diseaseHistoryNotes",
        "irrigationPreference",
        "fertilizerNotes",
        "harvestResults",
        "financialNotes",
    ):
        if key in updates and updates[key] is not None:
            current[key] = updates[key]

    current["updatedAt"] = upsert_memory(db_path, farmer_id, current)
    return current


def build_intelligence_brief(
    db_path: str,
    farmer_id: int,
    profile: dict[str, Any],
) -> dict[str, Any]:
    """Central ShetiSutra AI Intelligence Engine unifying satellite, weather, CV history, memory & ML."""
    ensure_ai_tables(db_path)
    memory = get_farmer_memory(db_path, farmer_id)

    crop = str(profile.get("crop") or "onion").lower()
    soil = str(profile.get("soil") or "loam").lower()
    method = str(profile.get("irrigationMethod") or "drip").lower()
    acres = float(profile.get("acres") or 2.0)
    lat = float(profile.get("latitude") or 18.1517)
    lon = float(profile.get("longitude") or 74.5773)
    stage = str(profile.get("stage") or "vegetative")

    scan_rows = fetch_scans(db_path, farmer_id, limit=12)
    drone_scans = [s for s in scan_rows if s.get("scanType") == "drone"]
    leaf_scans = [s for s in scan_rows if s.get("scanType") == "leaf"]

    satellite = fetch_satellite_and_telemetry(lat, lon, crop, drone_scans)
    tel = satellite.get("telemetry", {})
    rain_mm = float(tel.get("rainMmToday") or 0.0)
    temp_max = float(tel.get("tempMax") or 31.0)
    hum_pct = float(tel.get("humidityPct") or 58.0)
    wind_kmh = float(tel.get("windKmh") or 9.0)
    et0 = float(tel.get("et0MmPerDay") or 4.5)

    ml = run_predictive_suite(
        crop=crop,
        soil=soil,
        irrigation_method=method,
        acres=acres,
        rain_mm=rain_mm,
        temp_max=temp_max,
        humidity_pct=hum_pct,
        wind_kmh=wind_kmh,
        et0_mm=et0,
        latest_ndvi=satellite.get("measuredDroneNdvi"),
        stage=stage,
    )

    # Generate transparent, traceable AI recommendations if none active or refresh triggered
    recs_to_store = [
        {
            "category": "Irrigation & Water Budget",
            "reason": f"FAO-56 crop demand {ml['waterBudget']['cropWaterDemandMmPerDay']} mm/day vs {round(rain_mm,1)} mm rain today.",
            "supportingData": f"Crop={crop}, Area={acres} ac, Method={method}, SoilMoistureVWC={tel.get('surfaceSoilMoistureVwc', 'N/A')}",
            "recommendation": l10n(
                f"Schedule ~{ml['waterBudget']['weeklyNetIrrigationLiters']:,} L total weekly water ({ml['waterBudget']['systemEfficiencyPct']}% {method} efficiency).",
                f"इस सप्ताह लगभग {ml['waterBudget']['weeklyNetIrrigationLiters']:,} लीटर पानी नियोजित करें ({method})।",
                f"या आठवड्यात सुमारे {ml['waterBudget']['weeklyNetIrrigationLiters']:,} लिटर पाणी नियोजन करा ({method}).",
            ),
            "confidence": f"{ml['yieldPrediction']['confidence']} (Weather + Crop ET0)",
            "dataSourceType": "External Weather API + AI Estimate",
            "suggestedAction": "Review 7-day Irrigation Schedule",
            "route": "/irrigation",
        },
        {
            "category": "Pest, Disease & Spraying",
            "reason": f"Outbreak model estimates {ml['riskPredictions']['diseaseRiskPct']}% disease risk at {round(hum_pct)}% RH & {round(temp_max)}°C.",
            "supportingData": f"Wind={round(wind_kmh,1)} km/h, SprayStatus={ml['smartSprayingAdvisor']['status']}",
            "recommendation": ml["smartSprayingAdvisor"]["guidance"],
            "confidence": "0.72 (OutbreakRFC-v1.0)",
            "dataSourceType": "AI Prediction + Open-Meteo Telemetry",
            "suggestedAction": "Inspect leaf in Crop Vision AI before spraying",
            "route": "/disease",
        },
        {
            "category": "Yield & Harvest Intelligence",
            "reason": f"Predicted yield range {ml['yieldPrediction']['uncertaintyRangeQtl'][0]}–{ml['yieldPrediction']['uncertaintyRangeQtl'][1]} qtl/acre.",
            "supportingData": f"NDVI={satellite.get('measuredDroneNdvi') or 'Pending scan'}, Rotation options: {', '.join(ml['rotationAndIntercropping'])}",
            "recommendation": l10n(
                f"Projected farm harvest ~{ml['yieldPrediction']['totalFarmEstimateQtl']} qtl across {acres} acres. Next season rotate with {ml['rotationAndIntercropping'][0]}.",
                f"{acres} एकड़ में अनुमानित उत्पादन ~{ml['yieldPrediction']['totalFarmEstimateQtl']} क्विंटल। अगले मौसम में {ml['rotationAndIntercropping'][0]} अपनाएं।",
                f"{acres} एकरात अंदाजे ~{ml['yieldPrediction']['totalFarmEstimateQtl']} क्विंटल उत्पादन. पुढील हंगामात {ml['rotationAndIntercropping'][0]} करा.",
            ),
            "confidence": f"{ml['yieldPrediction']['confidence']} (±12–16% uncertainty)",
            "dataSourceType": "AI Prediction (YieldGBR-v1.0)",
            "suggestedAction": "Simulate crop or drip changes in Digital Twin",
            "route": "/ai",
        },
    ]

    if leaf_scans:
        latest_leaf = leaf_scans[0]
        if latest_leaf.get("conditionCode") not in (None, "healthy", "unclear"):
            recs_to_store.insert(
                0,
                {
                    "category": "Crop Health Alert",
                    "reason": f"Recent leaf scan detected {latest_leaf.get('conditionCode')} ({latest_leaf.get('severity')} severity).",
                    "supportingData": f"Leaf scan ID #{latest_leaf.get('id', '-')}, confidence={latest_leaf.get('confidence')}",
                    "recommendation": latest_leaf.get("prevention", l10n("Follow verified KVK treatment guidance.", "KVK सलाह का पालन करें।", "KVK सल्ल्यानुसार उपाय करा.")),
                    "confidence": str(latest_leaf.get("confidence", 0.7)),
                    "dataSourceType": "Actual CV Scan Measurement",
                    "suggestedAction": "Verify field rows & follow safe spray timing",
                    "route": "/disease",
                },
            )

    recommendations = ensure_and_list_recommendations(db_path, farmer_id, recs_to_store)

    return {
        "engine": "ShetiSutra Central AI Intelligence Engine v1.0",
        "crop": crop,
        "stage": stage,
        "satellite": satellite,
        "predictions": ml,
        "knowledgeMemory": memory,
        "recommendations": recommendations,
        "recentLeafScansCount": len(leaf_scans),
        "recentDroneScansCount": len(drone_scans),
    }


def act_on_recommendation(
    db_path: str,
    farmer_id: int,
    rec_id: int,
    status: str,
    correction_note: str | None = None,
) -> dict[str, Any]:
    ensure_ai_tables(db_path)
    clean_status = status.strip().lower()
    if clean_status not in {"completed", "dismissed", "corrected", "active"}:
        clean_status = "completed"
    update_recommendation(db_path, farmer_id, rec_id, clean_status, correction_note)
    return {"id": rec_id, "status": clean_status, "correctionNote": correction_note}


def generate_learning_quiz(crop: str = "onion", topic: str = "Irrigation Techniques") -> dict[str, Any]:
    crop_id = (crop or "onion").strip().lower()
    return {
        "topic": topic,
        "crop": crop_id,
        "source": "ICAR / KVK Curriculum",
        "questions": [
            {
                "id": "q1",
                "question": f"Which irrigation practice saves the highest water (45–55%) for {crop_id} while enabling fertigation?",
                "options": ["Wild Flooding", "Inline / Surface Drip Irrigation", "Unlined Basin", "Manual Bucket"],
                "answerIndex": 1,
                "explanation": "Drip irrigation supplies slow droplets directly to the active root zone, cutting evaporation and weed growth.",
            },
            {
                "id": "q2",
                "question": "When should farmers avoid chemical foliar spraying?",
                "options": ["Calm sunny 7 AM morning", "High wind (>15 km/h) or rain expected within 4 hours", "Clean calibrated nozzle", "Checking label dosage"],
                "answerIndex": 1,
                "explanation": "High wind causes spray drift and incoming rain washes off active spray before absorption.",
            },
            {
                "id": "q3",
                "question": "How can farmers prevent soil nutrient over-application & save fertilizer expense?",
                "options": ["Double Urea blindly", "Test soil every 2 years & apply split doses per Soil Health Card", "Burn crop residue", "Irrigate deeply after broadcast"],
                "answerIndex": 1,
                "explanation": "Soil Health Card testing reveals exact N, P, K & pH gaps so you buy only what your crop lacks.",
            },
        ],
    }


def answer_learning_question(crop: str, topic: str, question: str) -> dict[str, Any]:
    q = (question or "").strip().lower()
    if "hydroponic" in q or "polyhouse" in q or "greenhouse" in q:
        ans = "Protected polyhouse/greenhouse farming shields high-value crops (tomato, capsicum, cucumber, flowers) from unseasonal rain/heat and cuts water use by 50%+. MahaDBT provides eligible subsidy support."
    elif "soil" in q or "organic" in q or "natural" in q:
        ans = "Combine 4–5 tonnes/acre well-rotted FYM or vermicompost with Rhizobium/PSB bio-fertilizers and rotate cereals/vegetables with legumes (soybean/groundnut) to sustain organic carbon >0.6%."
    elif "drone" in q or "ndvi" in q:
        ans = "Agricultural drones map crop vigor indices (NDVI/VARI) to detect patchy stress early and can spray uniform droplets quickly on tall crops like sugarcane where manual entry is tough."
    else:
        ans = f"For {crop} under {topic}: follow ICAR/KVK crop-stage schedules, monitor soil moisture before irrigating, scout leaves weekly with Crop Vision AI, and track expenses per acre."
    return {
        "topic": topic,
        "crop": crop,
        "answer": ans,
        "verifiedReference": "ICAR / KVK / Maharashtra Dept. of Agriculture",
    }
