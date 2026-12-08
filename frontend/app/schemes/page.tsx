"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileText,
  Landmark,
  PlayCircle,
  Printer,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { apiRequest, FarmerDoc } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { L10n, pickL10n } from "@/lib/i18n";

interface SchemeItem {
  id: number;
  code: string;
  title: L10n | string;
  summary: L10n | string;
  eligibility?: L10n | string;
  documents?: L10n | string;
  instructions?: L10n | string;
  deadline?: string | null;
  deadlineNote?: L10n | string;
  link: string;
  state?: string;
  crops?: string;
  category?: string;
  saved?: boolean;
}

interface OcrResult {
  extractedFields?: {
    detectedDocumentType?: string;
    aadhaarMasked?: string | null;
    panMasked?: string | null;
    bankIfsc?: string | null;
    bankAccountMasked?: string | null;
    landAreaMentioned?: string | null;
    surveyOrGatNumber?: string | null;
    holderName?: string | null;
  };
  missingRequiredDocuments?: string[];
  rawTextSnippet?: string;
  verificationDisclaimer?: string;
}

async function compressImagePreview(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxSide = 640;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.72));
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function getSchemeYoutubeUrl(item: SchemeItem, lang: "mr" | "hi" | "en"): string {
  const titleText = pickL10n(item.title, "en");
  const suffix =
    lang === "mr"
      ? "online form apply tutorial Maharashtra Marathi"
      : lang === "hi"
        ? "online apply form fill process Hindi India"
        : "online application form fill step by step India";
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${item.code || titleText} ${suffix}`)}`;
}

export default function SchemesPage() {
  const { farmer, token, lang, refreshProfile } = useAuth();
  const [schemes, setSchemes] = useState<SchemeItem[]>([]);
  const [vaultDocs, setVaultDocs] = useState<FarmerDoc[]>([]);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [savedOnly, setSavedOnly] = useState(false);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Automated Profile-Saved Government Scheme Form State (auto-fetched from PostgreSQL Farmer Profile + Vault)
  const [selectedSchemeId, setSelectedSchemeId] = useState<number | null>(null);
  const [aadhaarLast4, setAadhaarLast4] = useState(farmer?.aadhaarMasked || "");
  const [panMasked, setPanMasked] = useState(farmer?.panMasked || "");
  const [bankIfsc, setBankIfsc] = useState(farmer?.bankIfsc || "");
  const [bankAccount, setBankAccount] = useState(farmer?.bankAccountMasked || "");
  const [surveyGat, setSurveyGat] = useState(farmer?.surveyOrGatNumber || "");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [aiVerdict, setAiVerdict] = useState<string | null>(null);
  const [aiChecking, setAiChecking] = useState(false);
  const [copiedForm, setCopiedForm] = useState(false);

  const hydrateFromProfileAndVault = useCallback(
    (docs: FarmerDoc[] = vaultDocs) => {
      const mergedAadhaar = farmer?.aadhaarMasked || docs.find((d) => d.aadhaarMasked)?.aadhaarMasked || "";
      const mergedPan = farmer?.panMasked || docs.find((d) => d.panMasked)?.panMasked || "";
      const mergedIfsc = farmer?.bankIfsc || docs.find((d) => d.bankIfsc)?.bankIfsc || "";
      const mergedAcc = farmer?.bankAccountMasked || docs.find((d) => d.bankAccountMasked)?.bankAccountMasked || "";
      const mergedSurvey = farmer?.surveyOrGatNumber || docs.find((d) => d.surveyOrGatNumber)?.surveyOrGatNumber || "";
      if (mergedAadhaar) setAadhaarLast4(mergedAadhaar);
      if (mergedPan) setPanMasked(mergedPan);
      if (mergedIfsc) setBankIfsc(mergedIfsc);
      if (mergedAcc) setBankAccount(mergedAcc);
      if (mergedSurvey) setSurveyGat(mergedSurvey);
    },
    [farmer, vaultDocs]
  );

  const loadVaultDocs = useCallback(async () => {
    if (!token) return;
    try {
      const docs = await apiRequest<FarmerDoc[]>("/api/auth/documents");
      setVaultDocs(docs || []);
      hydrateFromProfileAndVault(docs || []);
    } catch {
      // Ignore transient error
    }
  }, [token, hydrateFromProfileAndVault]);

  const loadSchemes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiRequest<SchemeItem[]>("/api/schemes", {
        cacheKey: "schemes_catalog_v2",
      });
      setSchemes(data || []);
      if (data?.length && selectedSchemeId === null) {
        setSelectedSchemeId(data[0].id);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load schemes catalog.");
    } finally {
      setLoading(false);
    }
  }, [selectedSchemeId]);

  useEffect(() => {
    void loadSchemes();
  }, [loadSchemes]);

  useEffect(() => {
    if (token) {
      void loadVaultDocs();
    }
  }, [token, loadVaultDocs]);

  const categories = useMemo(() => {
    const set = new Set<string>(["All"]);
    schemes.forEach((s) => {
      if (s.category) set.add(s.category);
    });
    return Array.from(set);
  }, [schemes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return schemes.filter((item) => {
      if (savedOnly && !item.saved) return false;
      if (categoryFilter !== "All" && item.category !== categoryFilter) return false;
      if (!q) return true;
      const hay = [
        item.code,
        item.category,
        item.crops,
        item.state,
        pickL10n(item.title, lang),
        pickL10n(item.summary, lang),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [schemes, query, categoryFilter, savedOnly, lang]);

  const activeScheme = useMemo(
    () => schemes.find((s) => s.id === selectedSchemeId) || filtered[0] || schemes[0] || null,
    [schemes, filtered, selectedSchemeId]
  );

  async function toggleSave(item: SchemeItem) {
    try {
      await apiRequest(`/api/schemes/${item.id}/save`, {
        method: item.saved ? "DELETE" : "POST",
      });
      setSchemes((prev) => prev.map((s) => (s.id === item.id ? { ...s, saved: !item.saved } : s)));
    } catch {
      // Ignore transient UI error
    }
  }

  async function handleDocUpload(file: File | null) {
    if (!file) return;
    setOcrLoading(true);
    setOcrNote(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const [res, previewDataUrl] = await Promise.all([
        apiRequest<OcrResult>("/api/ai/schemes/analyze-doc", {
          method: "POST",
          body: form,
        }),
        compressImagePreview(file),
      ]);
      const ext = res.extractedFields || {};
      if (ext.aadhaarMasked) setAadhaarLast4(ext.aadhaarMasked);
      if (ext.panMasked) setPanMasked(ext.panMasked);
      if (ext.bankIfsc) setBankIfsc(ext.bankIfsc);
      if (ext.bankAccountMasked) setBankAccount(ext.bankAccountMasked);
      if (ext.surveyOrGatNumber) setSurveyGat(ext.surveyOrGatNumber);

      if (token) {
        const saved = await apiRequest<{ document: FarmerDoc }>("/api/auth/documents", {
          method: "POST",
          body: JSON.stringify({
            docType: ext.detectedDocumentType || "Farm / Identity Document",
            fileName: file.name,
            aadhaarMasked: ext.aadhaarMasked || aadhaarLast4 || null,
            panMasked: ext.panMasked || panMasked || null,
            surveyOrGatNumber: ext.surveyOrGatNumber || surveyGat || null,
            bankIfsc: ext.bankIfsc || bankIfsc || null,
            bankAccountMasked: ext.bankAccountMasked || bankAccount || null,
            landArea: ext.landAreaMentioned || null,
            holderName: ext.holderName || farmer?.name || null,
            rawSnippet: res.rawTextSnippet || null,
            previewDataUrl,
          }),
        });
        setVaultDocs((prev) => [saved.document, ...prev]);
        await refreshProfile();
      }

      setOcrNote(
        pickL10n(
          {
            en: `Saved to Profile Document Vault: ${ext.detectedDocumentType || "Document"}${ext.surveyOrGatNumber ? ` • Survey/Gat: ${ext.surveyOrGatNumber}` : ""}${ext.bankIfsc ? ` • IFSC: ${ext.bankIfsc}` : ""} — auto-fills across scheme forms.`,
            hi: `प्रोफ़ाइल दस्तावेज़ वॉल्ट में सहेजा गया: ${ext.detectedDocumentType || "दस्तावेज़"} — अब सभी योजना फ़ॉर्म में स्वतः भरेगा।`,
            mr: `प्रोफाइल कागदपत्र व्हॉल्टमध्ये जतन झाले: ${ext.detectedDocumentType || "कागदपत्र"} — आता सर्व सरकारी योजना अर्जांत तपशील आपोआप भरेल.`,
          },
          lang
        )
      );
    } catch (err) {
      setOcrNote(err instanceof Error ? err.message : "Could not read or save document.");
    } finally {
      setOcrLoading(false);
    }
  }

  async function deleteVaultDoc(docId: number) {
    try {
      await apiRequest(`/api/auth/documents/${docId}`, { method: "DELETE" });
      setVaultDocs((prev) => prev.filter((d) => d.id !== docId));
    } catch {
      // Ignore error
    }
  }

  async function checkAiEligibility() {
    if (!activeScheme) return;
    setAiChecking(true);
    setAiVerdict(null);
    try {
      const title = pickL10n(activeScheme.title, "en");
      const res = await apiRequest<{ answer: string }>("/api/ai/learning/ask", {
        method: "POST",
        body: JSON.stringify({
          crop: farmer?.primaryCrop || "onion",
          topic: `${activeScheme.code} Government Scheme Form`,
          question: `Respond in ${lang}. Check eligibility and give 3 quick step instructions for farmer in ${
            farmer?.district || "Maharashtra"
          }, ${farmer?.state || "India"} (${farmer?.farmAreaAcres || 2} acres, crop: ${
            farmer?.primaryCrop || "onion"
          }, irrigation: ${farmer?.irrigationMethod || "drip"}) applying for ${title} (${activeScheme.link}).`,
        }),
      });
      setAiVerdict(res.answer);
    } catch (err) {
      setAiVerdict(err instanceof Error ? err.message : "AI advisor temporarily unavailable.");
    } finally {
      setAiChecking(false);
    }
  }

  const filledApplicationText = useMemo(() => {
    const schemeTitle = activeScheme ? pickL10n(activeScheme.title, lang) : "Government Scheme";
    return [
      `=== SHETISUTRA PROFILE AUTO-FILLED APPLICATION SHEET ===`,
      `Scheme Code / Name : ${activeScheme?.code || "SCHEME"} — ${schemeTitle}`,
      `Official Portal     : ${activeScheme?.link || "https://pmkisan.gov.in/"}`,
      `Applicant Name      : ${farmer?.name || "Registered Farmer"}`,
      `Mobile Number       : ${farmer?.phone || "--"}`,
      `Email Address       : ${farmer?.email || "Not provided"}`,
      `State / District    : ${farmer?.state || "Maharashtra"} / ${farmer?.district || "--"}`,
      `Village / Taluka    : ${farmer?.village || "--"}`,
      `Farm Area (Acres)   : ${farmer?.farmAreaAcres ?? "--"} Acres`,
      `Primary Crop        : ${farmer?.primaryCrop || "--"}`,
      `Soil & Irrigation   : ${farmer?.soilType || "--"} | ${farmer?.irrigationMethod || "--"}`,
      `7/12 Survey/Gat No. : ${surveyGat || "Auto-fetch from Vault"}`,
      `Aadhaar e-KYC Ref   : ${aadhaarLast4 || "Auto-fetch from Vault"}`,
      `PAN Card Ref        : ${panMasked || "Optional"}`,
      `Bank IFSC / A/C     : ${bankIfsc || "--"} ${bankAccount ? `(${bankAccount})` : ""}`,
      `Verified Vault Docs : ${vaultDocs.length} saved in ShetiSutra Profile`,
      `Required Documents  : ${activeScheme ? pickL10n(activeScheme.documents, lang) : "Aadhaar, 7/12, Bank Passbook"}`,
    ].join("\n");
  }, [activeScheme, farmer, lang, surveyGat, aadhaarLast4, panMasked, bankIfsc, bankAccount, vaultDocs.length]);

  async function copyAndAutoFetchPortal(openPortal = false) {
    try {
      await navigator.clipboard.writeText(filledApplicationText);
      setCopiedForm(true);
      setTimeout(() => setCopiedForm(false), 2500);
    } catch {
      // Fallback ignored
    }
    if (openPortal && activeScheme?.link) {
      window.open(activeScheme.link, "_blank", "noopener,noreferrer");
    }
  }

  function downloadApplicationSheet() {
    const blob = new Blob([filledApplicationText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${(activeScheme?.code || "scheme").toLowerCase()}-profile-autofill.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Header Visual Banner */}
      <section className="relative overflow-hidden rounded-md border border-[#164028] bg-black p-5 text-white shadow-lg sm:p-6">
        <img
          src="/images/module-schemes.jpg"
          alt="Farmer accessing digital scheme documents"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/95 via-black/85 to-black/45" />
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#19C765]/60 bg-[#050805] px-2.5 py-1 text-[11px] font-bold text-[#A5F02F]">
                <Landmark className="h-3.5 w-3.5" />
                {pickL10n(
                  {
                    en: "Profile Document Vault & Auto-Fill Scheme Desk",
                    hi: "प्रोफ़ाइल दस्तावेज़ वॉल्ट व स्वचालित योजना फ़ॉर्म",
                    mr: "प्रोफाइल कागदपत्र व्हॉल्ट व स्वयंचलित योजना फॉर्म",
                  },
                  lang
                )}
              </span>
              <h1 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">
                {pickL10n(
                  {
                    en: "Government Schemes & Auto-Filled Application Forms",
                    hi: "सरकारी योजनाएँ व स्वतः भरे आवेदन फ़ॉर्म",
                    mr: "सरकारी योजना आणि स्वयंचलित अर्ज फॉर्म",
                  },
                  lang
                )}
              </h1>
              <p className="max-w-2xl text-xs text-[#C4D6CA]">
                {pickL10n(
                  {
                    en: "Upload 7/12, Aadhaar, PAN or Bank Passbook once — it saves to your PostgreSQL Profile Vault & auto-fills across scheme forms and official portals.",
                    hi: "7/12, आधार, पैन या पासबुक एक बार अपलोड करें — यह आपकी प्रोफ़ाइल में सहेजा जाएगा और हर योजना में अपने आप भरेगा।",
                    mr: "७/१२, आधार, पॅन किंवा बँक पासबुक एकदाच अपलोड करा — ते तुमच्या प्रोफाइलमध्ये जतन होईल आणि प्रत्येक सरकारी अर्जात आपोआप भरेल.",
                  },
                  lang
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSavedOnly((v) => !v)}
                className={`rounded-sm px-3 py-1.5 text-xs font-bold transition ${
                  savedOnly ? "bg-[#A5F02F] text-[#050805]" : "border border-[#163621] bg-[#070B08] text-[#A7B9AC]"
                }`}
              >
                <Bookmark className="mr-1 inline h-3.5 w-3.5" />
                Saved Only
              </button>
              {token && (
                <>
                  <Link href="/insurance" className="btn-lime min-h-0 px-3 py-1.5 text-xs">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Crop Insurance &amp; Claims
                  </Link>
                  <Link href="/profile#vault" className="btn-secondary min-h-0 px-3 py-1.5 text-xs">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#A5F02F]" />
                    Profile Vault ({vaultDocs.length})
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded-sm px-3 py-1 text-[11px] font-bold transition ${
                    categoryFilter === cat
                      ? "bg-[#19C765] text-[#050805]"
                      : "border border-[#163621] bg-[#070B08] text-[#C4D6CA]"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789582]" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search scheme, PM-KISAN, drip..."
                className="input h-9 min-h-0 rounded-md pl-9 text-xs"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Profile-Saved Auto-Fetch & Form Filler */}
      <section id="auto-form-filler" className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-[#0D2414] dark:text-white">
              <FileText className="h-4 w-4 text-[#A5F02F]" />
              {pickL10n(
                {
                  en: "Profile Auto-Fetch & 1-Click Scheme Application",
                  hi: "प्रोफ़ाइल ऑटो-फ़ेच व 1-क्लिक योजना फ़ॉर्म",
                  mr: "प्रोफाइल ऑटो-फेच आणि १-क्लिक योजना अर्ज",
                },
                lang
              )}
            </h2>
            <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
              {pickL10n(
                {
                  en: "Uploaded documents persist in your Farmer Profile Vault and auto-populate forms across official portals.",
                  hi: "अपलोड किए गए दस्तावेज़ आपकी प्रोफ़ाइल वॉल्ट में सुरक्षित रहते हैं और पोर्टल फ़ॉर्म अपने आप भरते हैं।",
                  mr: "अपलोड केलेली कागदपत्रे तुमच्या शेतकरी प्रोफाइल व्हॉल्टमध्ये जतन होतात आणि पोर्टल फॉर्ममध्ये आपोआप भरतात.",
                },
                lang
              )}
            </p>
          </div>
          {activeScheme && (
            <div className="flex flex-wrap gap-2">
              <a
                href={getSchemeYoutubeUrl(activeScheme, lang)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-sm bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 transition"
              >
                <PlayCircle className="h-4 w-4" />
                YouTube Form Video
              </a>
              <button
                type="button"
                onClick={() => void copyAndAutoFetchPortal(true)}
                className="btn-lime min-h-0 px-3.5 py-1.5 text-xs"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Auto-Fill &amp; Open Portal
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Select Scheme + Upload to Profile Vault */}
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#789582]">Target Government Scheme</label>
            <select
              value={activeScheme?.id ?? ""}
              onChange={(e) => setSelectedSchemeId(Number(e.target.value))}
              className="input text-xs"
            >
              {schemes.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {pickL10n(s.title, lang)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-[#789582]">
              Upload Document Photo (Saves to Profile + Runs AI OCR)
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-dashed border-[#19C765]/60 bg-[#070B08] px-3.5 py-2.5 text-xs font-semibold text-[#A5F02F] hover:border-[#A5F02F] transition">
              <span className="flex items-center gap-2">
                <Upload className="h-4 w-4" />
                {ocrLoading ? "Scanning & Saving to Profile Vault..." : "Upload 7/12, Aadhaar, PAN or Passbook"}
              </span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleDocUpload(e.target.files?.[0] || null)}
              />
            </label>
          </div>
        </div>

        {ocrNote && (
          <div className="rounded-md border border-[#19C765]/40 bg-[#07150C] px-3.5 py-2 text-xs font-semibold text-[#A5F02F]">
            {ocrNote}
          </div>
        )}

        {/* Saved Profile Document Vault Strip */}
        {token && (
          <div className="rounded-md border border-[#163621] bg-[#070B08] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-white">
                <ShieldCheck className="h-4 w-4 text-[#A5F02F]" />
                Saved Profile Documents ({vaultDocs.length})
              </div>
              <button
                type="button"
                onClick={() => hydrateFromProfileAndVault()}
                className="rounded-sm bg-[#A5F02F] px-2.5 py-1 text-[11px] font-extrabold text-[#050805] hover:bg-[#b7f655]"
              >
                Auto-Fetch All Fields from Vault
              </button>
            </div>

            {vaultDocs.length === 0 ? (
              <p className="text-[11px] text-[#789582]">
                No documents saved yet. Upload 7/12 Satbara, Aadhaar, PAN, or Bank Passbook above once — it stays saved in your Profile Vault for automatic fetch on any website.
              </p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {vaultDocs.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between gap-2.5 rounded-md border border-[#164028] bg-black p-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {doc.previewDataUrl ? (
                        <img src={doc.previewDataUrl} alt={doc.docType} className="h-11 w-11 shrink-0 rounded-sm object-cover border border-[#163621]" />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-sm bg-[#0b1b11] text-[#A5F02F]">
                          <FileText className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-bold text-white">{doc.docType}</div>
                        <div className="truncate text-[10px] text-[#19C765]">
                          {doc.surveyOrGatNumber || doc.aadhaarMasked || doc.bankIfsc || doc.panMasked || doc.fileName}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteVaultDoc(doc.id)}
                      className="rounded-sm p-1.5 text-[#789582] hover:text-rose-400"
                      aria-label="Remove vaulted document"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Auto-Filled Profile Matrix */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
          <div className="rounded-md border border-[#163621] bg-[#070B08] p-2.5">
            <div className="text-[10px] uppercase text-[#789582]">Applicant Name</div>
            <div className="mt-0.5 font-bold text-white">{farmer?.name || "Log in to auto-fill"}</div>
          </div>
          <div className="rounded-md border border-[#163621] bg-[#070B08] p-2.5">
            <div className="text-[10px] uppercase text-[#789582]">Mobile &amp; Email</div>
            <div className="mt-0.5 font-bold text-white truncate">
              {farmer?.phone || "--"} {farmer?.email ? `• ${farmer.email}` : ""}
            </div>
          </div>
          <div className="rounded-md border border-[#163621] bg-[#070B08] p-2.5">
            <div className="text-[10px] uppercase text-[#789582]">Location (Village / Dist)</div>
            <div className="mt-0.5 font-bold text-white">
              {farmer?.village || "--"}, {farmer?.district || "--"}, {farmer?.state || "Maharashtra"}
            </div>
          </div>
          <div className="rounded-md border border-[#163621] bg-[#070B08] p-2.5">
            <div className="text-[10px] uppercase text-[#789582]">Land, Crop &amp; Irrigation</div>
            <div className="mt-0.5 font-bold text-[#A5F02F]">
              {farmer?.farmAreaAcres ?? "--"} ac • {farmer?.primaryCrop || "--"} • {farmer?.irrigationMethod || "--"}
            </div>
          </div>
        </div>

        {/* Auto-Fetched Identifiers (editable) */}
        <div className="grid gap-2.5 sm:grid-cols-5 text-xs">
          <div>
            <label className="mb-1 block text-[11px] text-[#789582]">7/12 Survey / Gat No.</label>
            <input
              value={surveyGat}
              onChange={(e) => setSurveyGat(e.target.value)}
              placeholder="Gat No. 114/2"
              className="input h-9 min-h-0 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#789582]">Aadhaar Ref</label>
            <input
              value={aadhaarLast4}
              onChange={(e) => setAadhaarLast4(e.target.value)}
              placeholder="XXXX-XXXX-4821"
              className="input h-9 min-h-0 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#789582]">PAN Card Ref</label>
            <input
              value={panMasked}
              onChange={(e) => setPanMasked(e.target.value.toUpperCase())}
              placeholder="AB****12Z"
              className="input h-9 min-h-0 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#789582]">Bank IFSC</label>
            <input
              value={bankIfsc}
              onChange={(e) => setBankIfsc(e.target.value.toUpperCase())}
              placeholder="SBIN0001234"
              className="input h-9 min-h-0 text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-[#789582]">Bank A/C Mask</label>
            <input
              value={bankAccount}
              onChange={(e) => setBankAccount(e.target.value)}
              placeholder="XXXXXXX1234"
              className="input h-9 min-h-0 text-xs"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void checkAiEligibility()} disabled={aiChecking} className="btn-primary min-h-0 px-4 py-2 text-xs">
            <Sparkles className="h-3.5 w-3.5" />
            {aiChecking ? "Checking AI Eligibility..." : "AI Eligibility & Step Check"}
          </button>
          <button type="button" onClick={() => void copyAndAutoFetchPortal(false)} className="btn-secondary min-h-0 px-4 py-2 text-xs">
            {copiedForm ? <Check className="h-3.5 w-3.5 text-[#A5F02F]" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedForm ? "Copied Verified Form Data!" : "Copy Verified Form Data"}
          </button>
          <button type="button" onClick={downloadApplicationSheet} className="btn-secondary min-h-0 px-4 py-2 text-xs">
            <Printer className="h-3.5 w-3.5" />
            Download Digital Pass (.txt)
          </button>
        </div>

        {aiVerdict && (
          <div className="rounded-md border border-[#163621] bg-[#070B08] p-3.5 text-xs leading-relaxed text-[#A7B9AC] whitespace-pre-wrap">
            <div className="mb-1 font-bold text-[#A5F02F]">AI Scheme Eligibility &amp; Application Guidance</div>
            {aiVerdict}
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-950/30 p-3 text-xs font-semibold text-rose-200">
          {error}
        </div>
      )}

      {/* Schemes Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {loading && schemes.length === 0 ? (
          <div className="card text-xs text-[#789582]">Loading verified government schemes...</div>
        ) : filtered.length === 0 ? (
          <div className="card text-xs text-[#789582]">No schemes match your search filter.</div>
        ) : (
          filtered.map((item) => {
            const open = expandedId === item.id;
            const selected = activeScheme?.id === item.id;
            return (
              <div
                key={item.id}
                className={`card flex flex-col justify-between space-y-3 transition ${
                  selected ? "border-[#A5F02F]" : ""
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded-sm border border-[#163621] bg-[#070B08] px-2 py-0.5 text-[10px] font-bold uppercase text-[#A5F02F]">
                        {item.category || "Scheme"} • {item.state || "All India"}
                      </span>
                      <h3 className="mt-1.5 text-base font-extrabold text-[#0D2414] dark:text-white">
                        {pickL10n(item.title, lang)}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => void toggleSave(item)}
                      className="rounded-sm border border-[#163621] bg-[#070B08] p-2 text-[#A7B9AC] hover:text-[#A5F02F]"
                      aria-label="Save scheme"
                    >
                      <Bookmark className={`h-4 w-4 ${item.saved ? "fill-current text-[#A5F02F]" : ""}`} />
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-[#36503e] dark:text-[#A7B9AC]">
                    {pickL10n(item.summary, lang)}
                  </p>

                  {item.deadline && (
                    <div className="rounded-sm border border-[#163621] bg-[#070B08] px-2.5 py-1.5 text-[11px] text-amber-300">
                      Deadline: <strong>{item.deadline}</strong>{" "}
                      {item.deadlineNote ? `• ${pickL10n(item.deadlineNote, lang)}` : ""}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#163621] pt-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : item.id)}
                    className="inline-flex items-center gap-1 font-bold text-[#A5F02F] hover:underline"
                  >
                    {open ? "Hide details" : "Eligibility & Documents"}
                    {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSchemeId(item.id);
                        hydrateFromProfileAndVault();
                        document.getElementById("auto-form-filler")?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className="btn-secondary min-h-0 px-2.5 py-1 text-[11px]"
                    >
                      <Sparkles className="h-3 w-3 text-[#A5F02F]" />
                      Auto-Fill Form
                    </button>
                    <a
                      href={getSchemeYoutubeUrl(item, lang)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-sm bg-rose-600/90 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
                    >
                      <PlayCircle className="h-3.5 w-3.5" />
                      YouTube
                    </a>
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#19C765] hover:underline"
                    >
                      Portal <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>

                {open && (
                  <div className="space-y-2 border-t border-[#163621] pt-3 text-xs">
                    {item.eligibility && (
                      <div className="rounded-sm border border-[#163621] bg-[#070B08] p-2.5 text-[#A7B9AC]">
                        <strong className="text-white">Eligibility:</strong> {pickL10n(item.eligibility, lang)}
                      </div>
                    )}
                    {item.documents && (
                      <div className="rounded-sm border border-[#163621] bg-[#070B08] p-2.5 text-[#A7B9AC]">
                        <strong className="text-white">Documents:</strong> {pickL10n(item.documents, lang)}
                      </div>
                    )}
                    {item.instructions && (
                      <div className="rounded-sm border border-[#163621] bg-[#070B08] p-2.5 text-[#A7B9AC]">
                        <strong className="text-[#A5F02F]">How to Apply:</strong> {pickL10n(item.instructions, lang)}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
