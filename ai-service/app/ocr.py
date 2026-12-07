from __future__ import annotations

import re
from datetime import datetime
from typing import Optional

import cv2
import numpy as np
import pytesseract


def _prepare_ocr_image(image_bytes: bytes) -> np.ndarray:
    if not image_bytes:
        raise ValueError("Empty image upload")
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None or img.size == 0:
        raise ValueError("Unsupported or corrupted image file")
    h, w = img.shape[:2]
    if max(h, w) < 1000:
        scale = 1200.0 / max(1, max(h, w))
        img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray = cv2.bilateralFilter(gray, 7, 50, 50)
    _, thresh = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    return thresh


def _run_tesseract(image_bytes: bytes) -> str:
    processed = _prepare_ocr_image(image_bytes)
    text = pytesseract.image_to_string(processed, config="--psm 6")
    return text.strip()


def parse_receipt_text(raw_text: str) -> dict:
    lines = [ln.strip() for ln in raw_text.splitlines() if ln.strip()]
    vendor = ""
    for ln in lines[:4]:
        if len(ln) >= 3 and not re.match(r"^[\d\s/\-:.,]+$", ln):
            vendor = ln[:80]
            break

    purchase_date: Optional[str] = None
    date_match = re.search(
        r"\b(\d{4}[-/]\d{2}[-/]\d{2}|\d{2}[-/]\d{2}[-/]\d{4}|\d{2}[-/]\d{2}[-/]\d{2})\b",
        raw_text,
    )
    if date_match:
        purchase_date = _normalize_date(date_match.group(1))

    amount: Optional[float] = None
    total_match = re.search(
        r"(?:grand\s*total|net\s*amount|total\s*amount|total|payable|amt)\s*[:=\-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]+(?:\.\d{1,2})?)",
        raw_text,
        re.IGNORECASE,
    )
    if total_match:
        amount = _to_float(total_match.group(1))
    else:
        nums = [
            _to_float(m)
            for m in re.findall(r"(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)", raw_text, re.IGNORECASE)
        ]
        nums = [n for n in nums if n is not None and 1 <= n <= 10_000_000]
        if nums:
            amount = max(nums)

    qty_match = re.search(
        r"\b(\d+(?:\.\d+)?\s*(?:kg|g|l|ltr|liters|ml|bag|bags|pkt|pack|qtl|quintal|pcs))\b",
        raw_text,
        re.IGNORECASE,
    )
    quantity = qty_match.group(1) if qty_match else ""

    lower = raw_text.lower()
    category = "General"
    if any(k in lower for k in ["urea", "dap", "npk", "potash", "fertilizer", "compost", "vermi", "sulphur"]):
        category = "Fertilizer"
    elif any(k in lower for k in ["seed", "beej", "hybrid", "variety", "sapling"]):
        category = "Seeds"
    elif any(k in lower for k in ["neem", "fungicide", "pesticide", "insecticide", "herbicide", "mancozeb", "spray"]):
        category = "Pesticides"
    elif any(k in lower for k in ["drip", "lateral", "sprinkler", "pipe", "pump", "irrigation", "diesel"]):
        category = "Irrigation"
    elif any(k in lower for k in ["tractor", "labour", "labor", "harvester", "rotavator", "sprayer", "tool"]):
        category = "Equipment"

    item_line = ""
    for ln in lines:
        if any(k in ln.lower() for k in ["urea", "dap", "npk", "seed", "neem", "drip", "spray", "compost", "potash", "bag"]):
            item_line = ln[:80]
            break
    if not item_line and len(lines) > 1:
        item_line = lines[1][:80]

    return {
        "rawText": raw_text,
        "vendor": vendor,
        "itemName": item_line or category,
        "quantity": quantity,
        "amount": amount,
        "purchaseDate": purchase_date or datetime.utcnow().strftime("%Y-%m-%d"),
        "suggestedCategory": category,
        "needsVerification": True,
    }


def extract_receipt_data(image_bytes: bytes) -> dict:
    raw_text = _run_tesseract(image_bytes)
    return parse_receipt_text(raw_text)


def parse_soil_report_text(raw_text: str) -> dict:
    def find_val(patterns: list[str], min_v: float, max_v: float) -> Optional[float]:
        for pat in patterns:
            m = re.search(pat, raw_text, re.IGNORECASE)
            if m:
                val = _to_float(m.group(1))
                if val is not None and min_v <= val <= max_v:
                    return round(val, 2)
        return None

    ph = find_val([r"\bp\s*h\s*[:=\-]?\s*(\d+(?:\.\d+)?)"], 3.0, 10.5)
    ec = find_val([r"\be\.?\s*c\.?\s*[:=\-]?\s*(\d+(?:\.\d+)?)"], 0.01, 15.0)
    oc = find_val([r"(?:organic\s*carbon|o\.?\s*c\.?)\s*[:=\-]?\s*(\d+(?:\.\d+)?)"], 0.05, 5.0)
    nitrogen = find_val([r"(?:nitrogen|avail\.?\s*n|\bn\b)\s*[:=\-]?\s*(\d+(?:\.\d+)?)"], 10.0, 1500.0)
    phosphorus = find_val([r"(?:phosphorus|p2o5|avail\.?\s*p|\bp\b)\s*[:=\-]?\s*(\d+(?:\.\d+)?)"], 1.0, 400.0)
    potassium = find_val([r"(?:potassium|k2o|avail\.?\s*k|\bk\b)\s*[:=\-]?\s*(\d+(?:\.\d+)?)"], 10.0, 1500.0)

    found = sum(1 for v in [ph, ec, oc, nitrogen, phosphorus, potassium] if v is not None)
    return {
        "rawText": raw_text,
        "ph": ph,
        "ec": ec,
        "organicCarbon": oc,
        "nitrogen": nitrogen,
        "phosphorus": phosphorus,
        "potassium": potassium,
        "fieldsExtracted": found,
        "needsVerification": True,
    }


def extract_soil_report_data(image_bytes: bytes) -> dict:
    raw_text = _run_tesseract(image_bytes)
    return parse_soil_report_text(raw_text)


def _to_float(raw: str) -> Optional[float]:
    try:
        return float(raw.replace(",", "").strip())
    except ValueError:
        return None


def _normalize_date(token: str) -> Optional[str]:
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%d-%m-%Y", "%d/%m/%Y", "%d-%m-%y", "%d/%m/%y"):
        try:
            return datetime.strptime(token, fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return None
