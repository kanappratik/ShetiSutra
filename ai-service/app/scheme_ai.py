from __future__ import annotations

import re

import cv2
import numpy as np
import pytesseract

from app.analyzer import _decode_image


def analyze_scheme_document(image_bytes: bytes) -> dict:
    """Run Tesseract OCR on Aadhaar / 7-12 / Bank Passbook / Soil Card photos for scheme readiness."""
    img = _decode_image(image_bytes)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    gray = cv2.convertScaleAbs(gray, alpha=1.3, beta=10)

    try:
        text = pytesseract.image_to_string(gray, timeout=8)
    except Exception:
        text = ""

    lower = text.lower()
    doc_type = "Farm / Farmer Document"
    if any(k in lower for k in ("aadhaar", "uidai", "unique identification")):
        doc_type = "Aadhaar Identity Card"
    elif any(k in lower for k in ("income tax", "permanent account", "govt. of india", "pan")):
        doc_type = "PAN Identity Card"
    elif any(k in lower for k in ("7/12", "satbara", "khata", "gat no", "survey no", "hectare", "talathi", "8a")):
        doc_type = "7/12 Land Extract (Satbara)"
    elif any(k in lower for k in ("ifsc", "passbook", "account no", "bank", "micr")):
        doc_type = "Bank Passbook / IFSC Proof"
    elif any(k in lower for k in ("soil health", "organic carbon", "phosphorus", "potassium", "ph ")):
        doc_type = "Soil Health Card"

    aadhaar_match = re.search(r"\b\d{4}[\s-]?\d{4}[\s-]?(\d{4})\b", text)
    pan_match = re.search(r"\b([A-Z]{5}\d{4}[A-Z])\b", text.upper())
    ifsc_match = re.search(r"\b[A-Z]{4}0[A-Z0-9]{6}\b", text.upper())
    acc_match = re.search(r"(?:a/c|acct|account)\s*(?:no\.?|number)?\s*[:\-]?\s*(\d{9,18})", lower)
    if not acc_match:
        acc_match = re.search(r"\b(\d{10,16})\b", re.sub(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b", "", text))
    area_match = re.search(r"(\d+(?:\.\d{1,2})?)\s*(?:ha|hectare|acre|guntha)", lower)
    survey_match = re.search(r"(?:gat|survey|gut)\s*(?:no\.?|number)?\s*[:\-]?\s*([0-9/A-Za-z]+)", lower)
    name_match = re.search(r"(?:name|holder|farmer)\s*[:\-]\s*([A-Za-z][A-Za-z\s]{2,40})", text, re.IGNORECASE)

    pan_masked = None
    if pan_match:
        p = pan_match.group(1)
        pan_masked = f"{p[:2]}****{p[-2:]}"

    bank_acc_masked = None
    if acc_match:
        digits = acc_match.group(1)
        bank_acc_masked = ("X" * max(4, len(digits) - 4)) + digits[-4:]

    extracted = {
        "detectedDocumentType": doc_type,
        "aadhaarMasked": f"XXXX-XXXX-{aadhaar_match.group(1)}" if aadhaar_match else None,
        "panMasked": pan_masked,
        "bankIfsc": ifsc_match.group(0) if ifsc_match else None,
        "bankAccountMasked": bank_acc_masked,
        "landAreaMentioned": area_match.group(0) if area_match else None,
        "surveyOrGatNumber": survey_match.group(1).upper() if survey_match else None,
        "holderName": name_match.group(1).strip() if name_match else None,
    }

    required_all = ["Aadhaar Identity Card", "7/12 Land Extract (Satbara)", "Bank Passbook / IFSC Proof"]
    missing = [d for d in required_all if d != doc_type]

    return {
        "modelVersion": "SchemeDocOCR-Tesseract-v1.0",
        "dataSourceType": "Actual OCR Extraction from Uploaded Document",
        "extractedFields": extracted,
        "rawTextSnippet": text.strip()[:280] if text.strip() else "No clear printed text recognized — upload a sharper, flat photo in daylight.",
        "recommendedSchemes": [
            {
                "name": "PM-KISAN & Namo Shetkari Samman Nidhi",
                "eligibilityBasis": "Requires active 7/12 land ownership + Aadhaar e-KYC + NPCI-linked bank account.",
            },
            {
                "name": "PMKSY Per Drop More Crop (MahaDBT Drip/Sprinkler)",
                "eligibilityBasis": "Requires 7/12, 8A extract, Aadhaar, and bank passbook on mahadbt.maharashtra.gov.in.",
            },
            {
                "name": "PMFBY Crop Insurance",
                "eligibilityBasis": "Requires 7/12 or tenant declaration, crop sowing proof, and bank passbook before seasonal cutoff.",
            },
        ],
        "missingRequiredDocuments": missing,
        "verificationDisclaimer": "Advisory eligibility guidance only based on OCR scan — confirmed approval happens exclusively on official Govt portals (pmkisan.gov.in / mahadbt.maharashtra.gov.in / pmfby.gov.in).",
    }
