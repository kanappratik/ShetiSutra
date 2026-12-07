from __future__ import annotations

import os
import re
import sqlite3
from typing import Any

import httpx

from app.catalog import l10n
from app.db_store import fetch_scans, save_chat_log
from app.intelligence_engine import get_farmer_memory
from app.predictive_ml import CROP_BASE_YIELD, CROP_KC, run_predictive_suite
from app.satellite_ai import fetch_satellite_and_telemetry


CROP_SYNONYMS: dict[str, list[str]] = {
    "onion": ["onion", "pyaz", "pyaj", "kanda", "कांदा", "प्याज"],
    "tomato": ["tomato", "tamatar", "टोमॅटो", "टमाटर"],
    "cotton": ["cotton", "kapus", "kapas", "कापूस", "कपास"],
    "soybean": ["soybean", "soya", "सोयाबीन"],
    "wheat": ["wheat", "gehu", "gahu", "गहू", "गेहू", "गेहूँ"],
    "sugarcane": ["sugarcane", "cane", "oos", "us", "ganna", "ऊस", "गन्ना"],
    "grape": ["grape", "grapes", "draksha", "angoor", "द्राक्ष", "अंगूर"],
    "rice": ["rice", "paddy", "bhat", "dhan", "भात", "धान"],
    "maize": ["maize", "corn", "maka", "makka", "मका", "मक्का"],
    "potato": ["potato", "batata", "aloo", "बटाटा", "आलू"],
    "gram": ["gram", "chana", "chickpea", "harbhara", "हरभरा", "चना"],
    "groundnut": ["groundnut", "peanut", "bhuimug", "moongfali", "भुईमूग", "मूंगफली"],
    "tur": ["tur", "pigeonpea", "arhar", "toor", "तूर", "अरहर"],
}

CROP_GUIDE_FACTS: dict[str, dict[str, str]] = {
    "onion": {
        "spacing": "15 x 10 cm on 1.2 m raised beds with 2 inline drip laterals (seedlings 45 days old, <2.5 cm deep).",
        "npk": "40:20:24 kg/acre N:P:K + 15 kg Sulphur/acre; split N across 15, 30, and 45 DAT; stop N 25 days before harvest.",
        "pests": "Thrips & purple blotch peak in humid weather — use yellow/blue sticky traps and check spray wind < 12 km/h.",
        "harvest": "110-125 days when 50-75% tops fall naturally; cure bulbs in shade for 10-12 days.",
    },
    "sugarcane": {
        "spacing": "120-150 cm paired-row / wide-furrow planting with 2-bud sets (drip saves 45% water).",
        "npk": "100:45:45 kg/acre N:P:K across 4 splits (planting, 45d, 90d, 135d earthing-up) + micronutrients (Fe/Zn).",
        "pests": "Early shoot borer & whitefly — release Trichogramma cards, detrashe lower leaves, and avoid waterlogging.",
        "harvest": "11-14 months when Brix reaches 18-20% (stop irrigation 15-20 days before cutting).",
    },
    "tomato": {
        "spacing": "90 x 45 cm on silver-black mulched raised beds with staking.",
        "npk": "60:30:40 kg/acre N:P:K via drip fertigation (19:19:19, 13:0:45 + Calcium Nitrate during fruit fill).",
        "pests": "Whitefly (leaf curl vector), fruit borer & early blight — install yellow sticky traps and pheromone lures.",
        "harvest": "65-80 DAT at breaker/pink stage for transport or red ripe for local mandi.",
    },
    "cotton": {
        "spacing": "90-120 x 45-60 cm (high-density 90 x 30 cm for rainfed soils).",
        "npk": "48:24:24 kg/acre N:P:K + foliar 2% DAP / MgSO4 at boll development.",
        "pests": "Pink bollworm, jassids & aphids — deploy pheromone traps at 45 DAS and spray only above ETL.",
        "harvest": "Pick clean dry bolls across 2-3 pickings; avoid mixing trash/leaf bits.",
    },
    "soybean": {
        "spacing": "45 x 5-7 cm line sowing or BBF (Broad Bed Furrow) at 3-4 cm depth with Rhizobium + PSB seed treatment.",
        "npk": "12:24:12 kg/acre N:P:K + 10 kg Sulphur/acre (basal at sowing).",
        "pests": "Girdle beetle, tobacco caterpillar & yellow mosaic — rogue infected plants early and monitor pod-fill moisture.",
        "harvest": "95-105 days when 85% pods turn yellow-brown before shattering.",
    },
    "wheat": {
        "spacing": "22.5 cm row spacing drilled at 4-5 cm depth (40-45 kg certified seed/acre).",
        "npk": "48:24:16 kg/acre N:P:K; apply half N at sowing and half N at CRI stage (21 DAS).",
        "pests": "Aphids & brown/yellow rust — watch critical irrigation at 21, 45, 65, 85 DAS.",
        "harvest": "115-125 days when grain moisture drops to 14-16%.",
    },
}


def _detect_crop(q: str, default_crop: str) -> str:
    ql = q.lower()
    for cid, kws in CROP_SYNONYMS.items():
        if any(k in ql for k in kws):
            return cid
    return (default_crop or "onion").lower()


def _try_external_llm(
    question: str,
    lang: str,
    context_summary: str,
) -> tuple[str | None, str]:
    gemini_key = os.getenv("GEMINI_API_KEY", "").strip()
    openai_key = os.getenv("OPENAI_API_KEY", "").strip()
    lang_name = {"mr": "Marathi", "hi": "Hindi", "en": "English"}.get(lang, "English")

    system_prompt = (
        "You are ShetiSutra Krishi AI, an expert Indian agronomy assistant. "
        f"Reply concisely (4-7 lines), accurately, and practically in {lang_name}. "
        "Use ONLY verified Indian agronomy (ICAR/KVK/MPKV) guidance and the farmer's live telemetry/context below. "
        "Never invent exact chemical brand dosages beyond recommending checking KVK/label instructions.\n\n"
        f"FARMER & LIVE TELEMETRY CONTEXT:\n{context_summary}"
    )

    if gemini_key:
        for model_id in ("gemini-flash-lite-latest", "gemini-flash-latest"):
            try:
                url = (
                    "https://generativelanguage.googleapis.com/v1beta/models/"
                    f"{model_id}:generateContent?key={gemini_key}"
                )
                payload = {
                    "contents": [
                        {
                            "role": "user",
                            "parts": [{"text": f"{system_prompt}\n\nFarmer Question: {question}"}],
                        }
                    ],
                    "generationConfig": {"temperature": 0.35, "maxOutputTokens": 450},
                }
                with httpx.Client(timeout=18.0) as client:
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
                        if txt:
                            return txt, model_id
            except Exception:
                continue

    if openai_key:
        try:
            with httpx.Client(timeout=12.0) as client:
                r = client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {openai_key}"},
                    json={
                        "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
                        "temperature": 0.35,
                        "max_tokens": 450,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": question},
                        ],
                    },
                )
                if r.status_code == 200:
                    txt = (
                        r.json()
                        .get("choices", [{}])[0]
                        .get("message", {})
                        .get("content", "")
                        .strip()
                    )
                    if txt:
                        return txt, "openai"
        except Exception:
            pass

    return None, "shetisutra-agronomy-rag"


def answer_custom_question(
    db_path: str,
    farmer_id: int | None,
    payload: dict[str, Any],
) -> dict[str, Any]:
    question = str(payload.get("question") or "").strip()
    lang = str(payload.get("lang") or "en").lower()
    if lang not in ("en", "hi", "mr"):
        lang = "en"

    default_crop = str(payload.get("crop") or "onion").lower()
    crop = _detect_crop(question, default_crop)
    soil = str(payload.get("soil") or "loam").lower()
    method = str(payload.get("irrigationMethod") or "drip").lower()
    acres = float(payload.get("acres") or 2.0)
    district = str(payload.get("district") or "").strip()
    lat = float(payload.get("latitude") or 18.1517)
    lon = float(payload.get("longitude") or 74.5773)
    stage = str(payload.get("stage") or "vegetative")
    profit = payload.get("profit")

    recent_scans: list[dict] = []
    memory: dict[str, Any] = {}
    if farmer_id is not None:
        memory = get_farmer_memory(db_path, farmer_id)
        recent_scans = fetch_scans(db_path, farmer_id, limit=4)

    sat = fetch_satellite_and_telemetry(lat, lon, crop, None)
    tel = sat.get("telemetry", {})
    rain_mm = float(tel.get("rainMmToday") or 0.0)
    temp_max = float(tel.get("tempMax") or 31.0)
    temp_c = tel.get("tempC")
    hum_pct = float(tel.get("humidityPct") or 55.0)
    wind_kmh = float(tel.get("windKmh") or 8.0)
    et0 = float(tel.get("et0MmPerDay") or 4.3)
    sm_vwc = tel.get("surfaceSoilMoistureVwc")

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
        stage=stage,
    )

    context_summary = (
        f"Crop={crop}, Soil={soil}, Irrigation={method}, Area={acres} acres, District={district or 'Maharashtra'}, Stage={stage}\n"
        f"Live Weather (Open-Meteo): Temp={temp_c}C (max {temp_max}C), Humidity={hum_pct}%, Wind={wind_kmh} km/h, RainToday={rain_mm} mm, ET0={et0} mm/day, SoilMoisture={sm_vwc}\n"
        f"Satellite Status: {sat.get('cropStressStatus')} | ScenesFound={len(sat.get('sentinel2Scenes', []))}\n"
        f"ML Predictions: EstYield={ml['yieldPrediction']['estimatedQtlPerAcre']} qtl/ac, DiseaseRisk={ml['riskPredictions']['diseaseRiskPct']}%, PestRisk={ml['riskPredictions']['pestOutbreakRiskPct']}%, Spray={ml['smartSprayingAdvisor']['status']}\n"
        f"Farmer AI Memory: {memory.get('soilNotes', '')} | {memory.get('diseaseHistoryNotes', '')}\n"
        f"Recent Scans: {len(recent_scans)}"
    )

    route = _infer_route(question)
    llm_text, engine = _try_external_llm(question, lang, context_summary)
    if llm_text:
        ans_llm = {"en": llm_text, "hi": llm_text, "mr": llm_text}
        save_chat_log(db_path, farmer_id, lang, crop, question, ans_llm, route, engine)
        return {
            "crop": crop,
            "route": route,
            "engine": engine,
            "answer": ans_llm,
            "telemetry": tel,
        }

    # Grounded multi-intent agronomy response using real telemetry + crop database
    ql = question.lower()
    guide = CROP_GUIDE_FACTS.get(crop, CROP_GUIDE_FACTS["onion"])
    spray = ml["smartSprayingAdvisor"]["status"]
    water_l = ml["waterBudget"]["weeklyNetIrrigationLiters"]
    yld = ml["yieldPrediction"]["estimatedQtlPerAcre"]

    if re.search(r"(report|summary|health|today|status|अहवाल|रिपोर्ट|आजचा|आज की)", ql):
        ans = l10n(
            f"Live AI Report ({crop}, {acres} ac{', ' + district if district else ''}): Temp {temp_c or temp_max}°C, Humidity {hum_pct:.0f}%, Wind {wind_kmh:.1f} km/h, Rain {rain_mm:.1f} mm. "
            f"Est. Yield {yld} qtl/ac | Disease Risk {ml['riskPredictions']['diseaseRiskPct']}% | Spray: {spray} | Weekly Drip Water: {water_l:,} L.",
            f"लाइव AI रिपोर्ट ({crop}, {acres} एकड़): तापमान {temp_c or temp_max}°C, नमी {hum_pct:.0f}%, हवा {wind_kmh:.1f} km/h, बारिश {rain_mm:.1f} mm. "
            f"अनुमानित उपज {yld} क्विंटल/एकड़ | रोग जोखिम {ml['riskPredictions']['diseaseRiskPct']}% | छिड़काव: {spray} | साप्ताहिक पानी: {water_l:,} L.",
            f"थेट AI अहवाल ({crop}, {acres} एकर): तापमान {temp_c or temp_max}°C, आर्द्रता {hum_pct:.0f}%, वारा {wind_kmh:.1f} km/h, पाऊस {rain_mm:.1f} mm. "
            f"अंदाजे उत्पादन {yld} क्विंटल/एकर | रोग धोका {ml['riskPredictions']['diseaseRiskPct']}% | फवारणी: {spray} | साप्ताहिक पाणी: {water_l:,} L.",
        )
        route = "/ai"
    elif re.search(r"(spray|pesticid|fungicid|insect|thrips|whitefly|borer|aphid|mite|blight|mildew|wilt|rot|spot|rust|किड|कीड|रोग|फवारणी|बुरशी|कीट|छिड़काव)", ql):
        route = "/disease"
        spray_note_en = (
            f"Current spray window is {spray} (Wind {wind_kmh:.1f} km/h, Rain {rain_mm:.1f} mm). "
            if wind_kmh <= 15 and rain_mm < 2
            else f"Avoid spraying right now ({spray}: Wind {wind_kmh:.1f} km/h, Rain {rain_mm:.1f} mm). "
        )
        ans = l10n(
            f"{crop.title()} Pest/Disease & Spray Advice: {guide['pests']} {spray_note_en}Follow label/KVK dose or upload a leaf photo in Crop Doctor for CV scan.",
            f"{crop} कीट/रोग व छिड़काव सलाह: वर्तमान स्थिति {spray} (हवा {wind_kmh:.1f} km/h, बारिश {rain_mm:.1f} mm). पत्ती की फोटो रोग जांच में अपलोड करें या KVK अनुशंसित मात्रा का पालन करें।",
            f"{crop} कीड/रोग व फवारणी सल्ला: सद्यस्थिती {spray} (वारा {wind_kmh:.1f} km/h, पाऊस {rain_mm:.1f} mm). अचूक तपासणीसाठी पीक रोग विभागात पानाचा फोटो अपलोड करा.",
        )
    elif re.search(r"(fertil|urea|dap|mop|npk|nitrogen|phosph|potas|zinc|iron|magnes|sulphur|deficien|yellow|chlorosis|soil|ph|खत|खाद|युरिया|माती|मिट्टी|पिवळ|पीला)", ql):
        route = "/advisory"
        ans = l10n(
            f"{crop.title()} Soil & Fertilizer Plan ({soil} soil): {guide['npk']} Soil moisture near rootzone is {sm_vwc if sm_vwc is not None else 'normal'}; run Soil Card OCR or Nutrient Vision AI if leaves show yellowing.",
            f"{crop} मिट्टी व खाद योजना ({soil}): {guide['npk']} पत्तियों में पीलापन दिखे तो AI टूल्स में पोषक तत्व विज़न जांच या मिट्टी कार्ड का उपयोग करें।",
            f"{crop} माती व खत नियोजन ({soil}): {guide['npk']} पाने पिवळी पडल्यास AI साधनांमधील अन्नद्रव्य तपासणी किंवा माती पत्रिका वापरा.",
        )
    elif re.search(r"(water|irrigat|drip|sprinkler|flood|furrow|moisture|fertigat|et0|पाणी|सिंचन|ठिबक|तुषार|पानी|सिंचाई)", ql):
        route = "/irrigation"
        kc = CROP_KC.get(crop, 0.9)
        ans = l10n(
            f"{crop.title()} Irrigation Plan ({acres} ac, {method}): Live ET0 is {et0:.1f} mm/day (Kc {kc}), rain today {rain_mm:.1f} mm, surface moisture {sm_vwc if sm_vwc is not None else 'n/a'} m3/m3. Estimated net weekly need: {water_l:,} L. {guide['spacing']}",
            f"{crop} सिंचाई सलाह ({acres} एकड़, {method}): आज ET0 {et0:.1f} mm/दिन व बारिश {rain_mm:.1f} mm है। साप्ताहिक आवश्यकता: {water_l:,} लीटर। ड्रिप से 40-55% पानी बचता है।",
            f"{crop} सिंचन सल्ला ({acres} एकर, {method}): आजचे ET0 {et0:.1f} mm/दिवस व पाऊस {rain_mm:.1f} mm आहे. साप्ताहिक गरज: {water_l:,} लिटर. ठिबकने ४०-५५% पाणी वाचते.",
        )
    elif re.search(r"(weather|rain|temp|wind|humid|forecast|climate|पाऊस|हवामान|तापमान|वारा|बारिश|मौसम)", ql):
        route = "/weather"
        ans = l10n(
            f"Live Open-Meteo Telemetry ({lat:.2f}, {lon:.2f}): Temp {temp_c or temp_max}°C (Max {temp_max}°C), Humidity {hum_pct:.0f}%, Wind {wind_kmh:.1f} km/h, Rain today {rain_mm:.1f} mm. Spray status: {spray}.",
            f"ताजा मौसम टेलीमेट्री: तापमान {temp_c or temp_max}°C (अधिकतम {temp_max}°C), नमी {hum_pct:.0f}%, हवा {wind_kmh:.1f} km/h, आज बारिश {rain_mm:.1f} mm. छिड़काव स्थिति: {spray}।",
            f"थेट हवामान माहिती: तापमान {temp_c or temp_max}°C (कमाल {temp_max}°C), आर्द्रता {hum_pct:.0f}%, वारा {wind_kmh:.1f} km/h, आजचा पाऊस {rain_mm:.1f} mm. फवारणी: {spray}.",
        )
    elif re.search(r"(plant|sow|seed|spac|variet|transpl|nursery|लागवड|पेरणी|बियाणे|बुवाई|रोपाई)", ql):
        route = "/planting"
        ans = l10n(
            f"{crop.title()} Planting & Spacing Guide: {guide['spacing']} Base expected yield for {crop} is ~{CROP_BASE_YIELD.get(crop, 75)} qtl/acre under balanced management.",
            f"{crop} बुवाई व दूरी गाइड: {guide['spacing']} संतुलित प्रबंधन में अनुमानित उपज ~{CROP_BASE_YIELD.get(crop, 75)} क्विंटल/एकड़ है।",
            f"{crop} लागवड व अंतर माहिती: {guide['spacing']} योग्य व्यवस्थापनात अपेक्षित उत्पादन ~{CROP_BASE_YIELD.get(crop, 75)} क्विंटल/एकर मिळते.",
        )
    elif re.search(r"(harvest|matur|grade|sort|yield|storage|cut|काढणी|कटाई|उत्पादन|प्रतवारी)", ql):
        route = "/ai"
        ans = l10n(
            f"{crop.title()} Harvest & Yield Guide: {guide['harvest']} Current ML yield projection for your {acres} ac plot: {ml['yieldPrediction']['totalFarmEstimateQtl']} qtl total ({yld} qtl/ac). Upload produce photos in AI Tools > Quality Grading before mandi dispatch.",
            f"{crop} कटाई व उपज गाइड: {guide['harvest']} आपकी {acres} एकड़ फसल का अनुमानित कुल उत्पादन {ml['yieldPrediction']['totalFarmEstimateQtl']} क्विंटल है।",
            f"{crop} काढणी व उत्पादन माहिती: {guide['harvest']} तुमच्या {acres} एकर प्लॉटचा अंदाजे एकूण उतारा {ml['yieldPrediction']['totalFarmEstimateQtl']} क्विंटल आहे.",
        )
    elif re.search(r"(scheme|subsidy|pm-kisan|pmfby|pmksy|kcc|namo|satbara|7/12|insurance|योजना|अनुदान|विमा|बीमा|सब्सिडी)", ql):
        route = "/schemes"
        ans = l10n(
            "Key Farmer Schemes: PM-KISAN (₹6,000/yr), Namo Shetkari Samman Nidhi (Maharashtra +₹6,000/yr), PMFBY Crop Insurance, and PMKSY Drip Subsidy (55-80%). Open Schemes to check deadlines or scan 7/12 & Aadhaar in AI Tools > Scheme Doc OCR.",
            "प्रमुख योजनाएँ: पीएम-किसान (₹6,000/वर्ष), नमो शेतकरी सम्मान, पीएमएफबीवाई फसल बीमा व पीएमकेएसवाई ड्रिप सब्सिडी (55-80%)। दस्तावेज़ जांच के लिए योजना या AI टूल्स खोलें।",
            "मुख्य योजना: पीएम-किसान (₹६,०००/वर्ष), नमो शेतकरी सन्मान, पीक विमा (PMFBY) व ठिबक अनुदान (५५-८०%). कागदपत्र तपासणीसाठी योजना किंवा AI साधने पहा.",
        )
    elif re.search(r"(mandi|market|price|sell|rate|profit|expense|cost|bill|money|बाजार|भाव|मंडी|विक्री|नफा|खर्च|हिशोब)", ql):
        route = "/marketplace" if re.search(r"(mandi|market|price|sell|rate|बाजार|भाव|मंडी)", ql) else "/finance"
        prof_note = f" Recorded net balance: ₹{round(float(profit)):,}." if profit is not None else ""
        ans = l10n(
            f"Market & Finance Guidance ({crop}): Trend is {ml['marketTrendForecast']['direction']} — {ml['marketTrendForecast']['note']}{prof_note} Use Market for mandi logs/transport calculator and Finance for receipt OCR.",
            f"बाज़ार व आय-व्यय सलाह ({crop}): {ml['marketTrendForecast']['note']}{prof_note} मंडी भाव के लिए बाज़ार और बिल स्कैन के लिए आय-व्यय खोलें।",
            f"बाजार व हिशोब सल्ला ({crop}): {ml['marketTrendForecast']['note']}{prof_note} बाजारभावासाठी बाजारपेठ आणि बिल स्कॅनसाठी हिशोब उघडा.",
        )
    else:
        # Context-aware custom fallback combining live telemetry, specific crop guide, and AI recommendations
        ans = l10n(
            f"For your query on {crop} ({acres} ac, {soil} soil): Spacing/Setup: {guide['spacing']} Nutrition: {guide['npk']} "
            f"Live status: {temp_c or temp_max}°C, Spray {spray}, Est. Yield {yld} qtl/ac. Ask specifically about pests, fertilizer, irrigation, weather, harvest, or schemes for exact steps!",
            f"आपके प्रश्न ({crop}, {acres} एकड़, {soil}) के लिए: बुवाई/दूरी: {guide['spacing']} खाद: {guide['npk']} "
            f"ताजा स्थिति: {temp_c or temp_max}°C, छिड़काव {spray}, अनुमानित उपज {yld} क्विंटल/एकड़।",
            f"तुमच्या प्रश्नासाठी ({crop}, {acres} एकर, {soil}): लागवड: {guide['spacing']} खत: {guide['npk']} "
            f"सद्यस्थिती: {temp_c or temp_max}°C, फवारणी {spray}, अंदाजे उतारा {yld} क्विंटल/एकर.",
        )

    save_chat_log(db_path, farmer_id, lang, crop, question, ans, route, engine)
    return {
        "crop": crop,
        "route": route,
        "engine": engine,
        "answer": ans,
        "telemetry": tel,
    }


def _infer_route(question: str) -> str:
    ql = question.lower()
    if re.search(r"(weather|rain|wind|temp|हवामान|पाऊस|मौसम)", ql):
        return "/weather"
    if re.search(r"(water|irrigat|drip|sprinkler|पाणी|सिंचन|सिंचाई)", ql):
        return "/irrigation"
    if re.search(r"(disease|pest|leaf|spot|blight|spray|रोग|कीड|फवारणी)", ql):
        return "/disease"
    if re.search(r"(mandi|market|price|sell|बाजार|भाव|मंडी)", ql):
        return "/marketplace"
    if re.search(r"(profit|expense|bill|money|नफा|खर्च|हिशोब)", ql):
        return "/finance"
    if re.search(r"(scheme|subsidy|pm-kisan|pmfby|योजना|अनुदान)", ql):
        return "/schemes"
    if re.search(r"(plant|sow|seed|spac|लागवड|पेरणी|बुवाई)", ql):
        return "/planting"
    if re.search(r"(learn|course|hydroponic|polyhouse|drone|शिक्षण)", ql):
        return "/learning"
    return "/ai"
