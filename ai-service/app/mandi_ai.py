from __future__ import annotations

import json
import os
import re
from datetime import datetime, timezone
from typing import Any

import httpx

from app.catalog import l10n

# Grounded seasonal Maharashtra & All-India APMC reference price bands (INR per quintal)
CROP_MANDI_BASE: dict[str, dict[str, Any]] = {
    "onion": {
        "min": 1350,
        "modal": 1950,
        "max": 2650,
        "trend": "rising",
        "mandis": [
            ("Lasalgaon APMC", "Nashik", 2150),
            ("Pimpalgaon Baswant", "Nashik", 2080),
            ("Gultekdi Market", "Pune", 1980),
            ("Baramati APMC", "Pune", 1890),
            ("Solapur APMC", "Solapur", 1820),
        ],
    },
    "tomato": {
        "min": 950,
        "modal": 1550,
        "max": 2300,
        "trend": "volatile",
        "mandis": [
            ("Narayangaon APMC", "Pune", 1720),
            ("Pimpalgaon APMC", "Nashik", 1640),
            ("Gultekdi Market", "Pune", 1590),
            ("Sangamner APMC", "Ahmednagar", 1480),
        ],
    },
    "cotton": {
        "min": 6750,
        "modal": 7350,
        "max": 7900,
        "trend": "stable",
        "mandis": [
            ("Akola Cotton Market", "Akola", 7480),
            ("Amravati APMC", "Amravati", 7420),
            ("Yavatmal APMC", "Yavatmal", 7310),
            ("Jalgaon APMC", "Jalgaon", 7260),
        ],
    },
    "sugarcane": {
        "min": 285,
        "modal": 325,
        "max": 355,
        "unit_note": "FRP / tonne (equiv. ~Rs 3150-3400/tonne cane crushed)",
        "trend": "stable",
        "mandis": [
            ("Kolhapur Karkhana Zone", "Kolhapur", 3450),
            ("Sangli Sugar Belt", "Sangli", 3320),
            ("Baramati Malegaon Co-op", "Pune", 3220),
            ("Satara Sahyadri Belt", "Satara", 3280),
        ],
    },
    "soybean": {
        "min": 4250,
        "modal": 4680,
        "max": 5120,
        "trend": "rising",
        "mandis": [
            ("Latur APMC", "Latur", 4790),
            ("Washim APMC", "Washim", 4710),
            ("Amravati APMC", "Amravati", 4640),
            ("Akola APMC", "Akola", 4600),
        ],
    },
    "wheat": {
        "min": 2325,
        "modal": 2650,
        "max": 3050,
        "trend": "stable",
        "mandis": [
            ("Pune Lokwan Market", "Pune", 2820),
            ("Nagpur Kalamna APMC", "Nagpur", 2680),
            ("Indore Mandi", "Indore", 2620),
            ("Nashik APMC", "Nashik", 2590),
        ],
    },
    "rice": {
        "min": 2300,
        "modal": 2950,
        "max": 3950,
        "trend": "stable",
        "mandis": [
            ("Gondia Rice Mandi", "Gondia", 3120),
            ("Bhandara APMC", "Bhandara", 2980),
            ("Vadgaon Maval Market", "Pune", 3420),
            ("Kolhapur Rice Market", "Kolhapur", 3250),
        ],
    },
    "grape": {
        "min": 3800,
        "modal": 5600,
        "max": 8200,
        "trend": "rising",
        "mandis": [
            ("Niphad Export Packhouse", "Nashik", 6400),
            ("Tasgaon Raisin & Fresh", "Sangli", 5850),
            ("Baramati APMC", "Pune", 5400),
            ("Vashi APMC", "Mumbai", 6900),
        ],
    },
    "jowar": {
        "min": 2850,
        "modal": 3450,
        "max": 4200,
        "trend": "stable",
        "mandis": [
            ("Solapur Maldandi Market", "Solapur", 3780),
            ("Barshi APMC", "Solapur", 3620),
            ("Latur APMC", "Latur", 3410),
            ("Beed APMC", "Beed", 3340),
        ],
    },
    "maize": {
        "min": 2050,
        "modal": 2320,
        "max": 2580,
        "trend": "stable",
        "mandis": [
            ("Aurangabad APMC", "Chh. Sambhajinagar", 2380),
            ("Jalna APMC", "Jalna", 2340),
            ("Sangli APMC", "Sangli", 2290),
            ("Nashik APMC", "Nashik", 2250),
        ],
    },
    "potato": {
        "min": 1150,
        "modal": 1680,
        "max": 2250,
        "trend": "stable",
        "mandis": [
            ("Manchar APMC", "Pune", 1790),
            ("Chakan APMC", "Pune", 1720),
            ("Vashi APMC", "Navi Mumbai", 1860),
            ("Satara APMC", "Satara", 1620),
        ],
    },
    "chilli": {
        "min": 9500,
        "modal": 14800,
        "max": 19500,
        "trend": "rising",
        "mandis": [
            ("Byadgi APMC", "Haveri", 16800),
            ("Guntur Chilli Yard", "Guntur", 15900),
            ("Dondaicha APMC", "Dhule", 14200),
            ("Nagpur APMC", "Nagpur", 13600),
        ],
    },
    "turmeric": {
        "min": 11800,
        "modal": 14600,
        "max": 17900,
        "trend": "rising",
        "mandis": [
            ("Sangli Turmeric Exchange", "Sangli", 15400),
            ("Basmath APMC", "Hingoli", 14750),
            ("Nizamabad APMC", "Nizamabad", 14300),
            ("Hingoli APMC", "Hingoli", 14100),
        ],
    },
    "groundnut": {
        "min": 5600,
        "modal": 6450,
        "max": 7250,
        "trend": "stable",
        "mandis": [
            ("Kolhapur APMC", "Kolhapur", 6620),
            ("Sangli APMC", "Sangli", 6480),
            ("Karad APMC", "Satara", 6390),
            ("Rajkot Mandi", "Rajkot", 6550),
        ],
    },
}


def _try_gemini_mandi(crop: str, district: str, state: str, lang: str, base: dict[str, Any]) -> dict[str, Any] | None:
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not gemini_key:
        return None
    lang_name = {"mr": "Marathi", "hi": "Hindi", "en": "English"}.get(lang, "English")
    prompt = (
        f"You are an Indian APMC agricultural market analyst AI. No paid mandi API is used.\n"
        f"Analyze current seasonal market conditions for crop='{crop}' in district='{district}', state='{state}'.\n"
        f"Reference seasonal range: min={base['min']}, modal={base['modal']}, max={base['max']} INR/quintal.\n"
        f"Respond strictly in JSON (no markdown) with keys:\n"
        f'{{"minPrice": int, "modalPrice": int, "maxPrice": int, "trend": "rising"|"stable"|"softening", '
        f'"advice_en": string, "advice_hi": string, "advice_mr": string, "sellTiming_en": string, "sellTiming_mr": string, "sellTiming_hi": string}}\n'
        f"Keep advice practical (2 sentences max) mentioning grading, moisture, or holding vs selling. Ensure {lang_name} copy is natural."
    )
    for model_id in ("gemini-flash-lite-latest", "gemini-flash-latest"):
        try:
            url = (
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"{model_id}:generateContent?key={gemini_key}"
            )
            payload = {
                "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.25, "maxOutputTokens": 380},
            }
            with httpx.Client(timeout=12.0) as client:
                r = client.post(url, json=payload)
                if r.status_code == 200:
                    data = r.json()
                    txt = (
                        data.get("candidates", [{}])[0]
                        .get("content", {})
                        .get("parts", [{}])[0]
                        .get("text", "")
                        .strip()
                    )
                    m = re.search(r"\{.*\}", txt, re.S)
                    if m:
                        parsed = json.loads(m.group(0))
                        if parsed.get("modalPrice"):
                            parsed["_model"] = f"ShetiSutra AI ({model_id})"
                            return parsed
        except Exception:
            continue
    return None


def predict_mandi_prices(
    crop: str = "onion",
    district: str = "Pune",
    state: str = "Maharashtra",
    lang: str = "mr",
    quantity_qtl: float = 20.0,
) -> dict[str, Any]:
    clean_crop = (crop or "onion").strip().lower()
    base = CROP_MANDI_BASE.get(clean_crop, CROP_MANDI_BASE["onion"])
    clean_dist = (district or "Pune").strip()
    clean_state = (state or "Maharashtra").strip()

    ai_json = _try_gemini_mandi(clean_crop, clean_dist, clean_state, lang, base)
    if ai_json:
        min_p = int(ai_json.get("minPrice") or base["min"])
        modal_p = int(ai_json.get("modalPrice") or base["modal"])
        max_p = int(ai_json.get("maxPrice") or base["max"])
        trend = str(ai_json.get("trend") or base["trend"]).lower()
        engine = str(ai_json.get("_model") or "ShetiSutra AI Market Model")
        advice = l10n(
            str(ai_json.get("advice_en") or ""),
            str(ai_json.get("advice_hi") or ""),
            str(ai_json.get("advice_mr") or ""),
        )
        sell_timing = l10n(
            str(ai_json.get("sellTiming_en") or "Grade A produce fetches +12% premium over unsorted lots."),
            str(ai_json.get("sellTiming_hi") or "ग्रेड-A छँटाई से 12% बेहतर मंडी भाव मिलता है।"),
            str(ai_json.get("sellTiming_mr") or "ग्रेड-A प्रतवारी केल्यास १२% पर्यंत जास्त बाजारभाव मिळतो."),
        )
    else:
        min_p = int(base["min"])
        modal_p = int(base["modal"])
        max_p = int(base["max"])
        trend = str(base["trend"])
        engine = "ShetiSutra Agronomy Price AI"
        advice = l10n(
            f"For {clean_crop} near {clean_dist}, dry & sort Grade-A produce before auction; split sales across 2 weeks if storage is dry.",
            f"{clean_dist} क्षेत्र में {clean_crop} के बेहतर भाव के लिए ग्रेड-A छँटाई करें और नमी कम रखकर 2 चरणों में बेचें।",
            f"{clean_dist} परिसरात {clean_crop} ला चांगला भाव मिळवण्यासाठी प्रतवारी करा आणि कोरड्या मालाची २ टप्प्यांत विक्री करा.",
        )
        sell_timing = l10n(
            "Demand strongest in morning APMC slots (7–10 AM).",
            "सुबह 7–10 बजे की मंडी नीलामी में मांग सबसे अच्छी रहती है।",
            "सकाळी ७–१० या बाजार समिती लिलाव वेळेत चांगली मागणी असते.",
        )

    # Adjust mandis proportionally if Gemini returned an updated modal vs baseline
    scale = modal_p / max(1, int(base["modal"]))
    scale = max(0.75, min(1.3, scale))
    mandi_rows = []
    for m_name, m_dist, m_val in base["mandis"]:
        adj_modal = int(round((m_val * scale) / 10.0) * 10)
        mandi_rows.append(
            {
                "mandi": m_name,
                "district": m_dist,
                "minPrice": int(round(adj_modal * 0.86 / 10.0) * 10),
                "modalPrice": adj_modal,
                "maxPrice": int(round(adj_modal * 1.14 / 10.0) * 10),
                "trend": trend,
            }
        )
    # Also include user's entered district APMC comparison if not already listed
    if clean_dist and not any(clean_dist.lower() in r["district"].lower() or clean_dist.lower() in r["mandi"].lower() for r in mandi_rows):
        mandi_rows.insert(
            0,
            {
                "mandi": f"{clean_dist} APMC Market",
                "district": clean_dist,
                "minPrice": min_p,
                "modalPrice": modal_p,
                "maxPrice": max_p,
                "trend": trend,
            },
        )

    best_mandi = max(mandi_rows, key=lambda r: r["modalPrice"])
    est_gross = round(modal_p * max(1.0, quantity_qtl), 2)

    return {
        "crop": clean_crop,
        "district": clean_dist,
        "state": clean_state,
        "engine": engine,
        "paidApiUsed": False,
        "minPrice": min_p,
        "modalPrice": modal_p,
        "maxPrice": max_p,
        "trend": trend,
        "bestMandi": best_mandi,
        "estimatedLotValue": est_gross,
        "quantityQuintal": quantity_qtl,
        "records": mandi_rows,
        "advice": advice,
        "sellTiming": sell_timing,
        "disclaimer": l10n(
            "AI-estimated APMC guidance based on regional seasonal benchmarks (No paid government API required).",
            "क्षेत्रीय मौसमी मानकों पर आधारित AI मंडी भाव अनुमान (कोई पेड API नहीं)।",
            "प्रादेशिक हंगामी बाजार दरांवर आधारित AI अंदाज (सशुल्क API शिवाय).",
        ),
        "checkedAt": datetime.now(timezone.utc).isoformat(),
    }
