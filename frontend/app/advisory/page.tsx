"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  BookmarkPlus,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";
import { FarmInputPlanner } from "@/components/FarmInputPlanner";

interface AdvisoryResponse {
  id?: number;
  crop: string;
  issue: string;
  stage: string;
  soil?: string;
  title: L10n;
  summary: L10n;
  fertilizer: L10n;
  pesticide: L10n;
  irrigation: L10n;
  maintenance?: L10n;
  prevention?: L10n;
  treatment: L10n;
  disclaimer: L10n;
}

interface CropRec {
  crop: string;
  name: L10n;
  suitabilityScore: number;
  estimatedInvestmentPerAcre: number;
  expectedYieldPerAcre: string;
  potentialRevenuePerAcre: string;
  risk: string;
  rotationNote: L10n;
}

interface SoilRecord {
  id: number;
  crop: string;
  ph?: number | null;
  ec?: number | null;
  organicCarbon?: number | null;
  nitrogen?: number | null;
  phosphorus?: number | null;
  potassium?: number | null;
  labName?: string | null;
  sampleCode?: string | null;
  fileName?: string | null;
  previewDataUrl?: string | null;
  verifiedByFarmer?: boolean;
  statuses?: Record<string, string>;
  recommendation?: L10n;
  testedAt: string;
}

interface SoilCompareResult {
  baseline: SoilRecord;
  latest: SoilRecord;
  deltas: {
    phDelta?: number | null;
    ecDelta?: number | null;
    ocDelta?: number | null;
    nDelta?: number | null;
    pDelta?: number | null;
    kDelta?: number | null;
  };
  insights: string[];
}

export default function AdvisoryPage() {
  const { farmer, token, lang } = useAuth();
  const [tab, setTab] = useState<"soil" | "advisory" | "inputs" | "crops">("soil");

  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [issue, setIssue] = useState("general");
  const [stage, setStage] = useState("vegetative");
  const [soil, setSoil] = useState(farmer?.soilType || "loam");
  const [advice, setAdvice] = useState<AdvisoryResponse | null>(null);
  const [plans, setPlans] = useState<AdvisoryResponse[]>([]);

  const [season, setSeason] = useState("rabi");
  const [waterAvail, setWaterAvail] = useState("moderate");
  const [prevCrop, setPrevCrop] = useState("soybean");
  const [cropRecs, setCropRecs] = useState<CropRec[]>([]);

  // Soil Test Report Locker states
  const [labName, setLabName] = useState("District Soil Testing Lab");
  const [sampleCode, setSampleCode] = useState("");
  const [fileName, setFileName] = useState("");
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [ph, setPh] = useState("7.2");
  const [ec, setEc] = useState("0.45");
  const [oc, setOc] = useState("0.55");
  const [nitrogen, setNitrogen] = useState("220");
  const [phosphorus, setPhosphorus] = useState("16");
  const [potassium, setPotassium] = useState("240");
  const [verifiedTick, setVerifiedTick] = useState(false);
  const [soilEval, setSoilEval] = useState<SoilRecord | null>(null);
  const [soilHistory, setSoilHistory] = useState<SoilRecord[]>([]);
  const [compareBaseId, setCompareBaseId] = useState<string>("");
  const [compareLatestId, setCompareLatestId] = useState<string>("");
  const [comparison, setComparison] = useState<SoilCompareResult | null>(null);
  const [soilNotice, setSoilNotice] = useState("");
  const [advError, setAdvError] = useState("");

  // Keep lab compression cleanly in component scope
  const compressLab = async (file: File): Promise<string | null> => {
    if (!file.type.startsWith("image/")) return null;
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const maxSide = 600;
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(null);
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
  };

  const loadSoilLocker = async () => {
    if (!token) return;
    const rows = await apiRequest<SoilRecord[]>("/api/advisory/soil-tests", { cacheKey: "soil_history" });
    setSoilHistory(rows || []);
    if (rows && rows.length >= 2) {
      const latestId = compareLatestId || String(rows[0].id);
      const baseId = compareBaseId || String(rows[1].id);
      setCompareLatestId(latestId);
      setCompareBaseId(baseId);
      const comp = await apiRequest<SoilCompareResult>(
        `/api/advisory/soil-tests/compare?baseId=${baseId}&latestId=${latestId}`
      ).catch(() => null);
      setComparison(comp);
    } else {
      setComparison(null);
    }
  };

  const loadAdvice = async (save = false) => {
    setAdvError("");
    try {
      const district = encodeURIComponent(farmer?.district || "");
      const data = await apiRequest<AdvisoryResponse>(
        `/api/advisory${save ? "/plans" : ""}?crop=${crop}&issue=${issue}&stage=${stage}&soil=${soil}&district=${district}`,
        { method: save ? "POST" : "GET", cacheKey: `advisory_${crop}_${issue}_${stage}` }
      );
      setAdvice(data);
      if (save) {
        const list = await apiRequest<AdvisoryResponse[]>("/api/advisory/plans", { cacheKey: "advisory_plans" });
        setPlans(list);
      }
    } catch (err) {
      setAdvError(err instanceof Error ? err.message : "Could not load advisory.");
    }
  };

  useEffect(() => {
    if (!token) return;
    loadSoilLocker().catch(() => undefined);
    loadAdvice(false).catch(() => undefined);
    apiRequest<AdvisoryResponse[]>("/api/advisory/plans", { cacheKey: "advisory_plans" }).then(setPlans).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleSoilOcr = async (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    setSoilNotice("Running Tesseract OCR on laboratory soil report...");
    setVerifiedTick(false);
    try {
      const thumb = await compressLab(file);
      setPreviewDataUrl(thumb);

      const form = new FormData();
      form.append("file", file);
      const res = await apiRequest<{
        ph?: number;
        ec?: number;
        organicCarbon?: number;
        nitrogen?: number;
        phosphorus?: number;
        potassium?: number;
        fieldsExtracted: number;
      }>("/api/disease/ocr-soil", { method: "POST", body: form });

      if (res.ph != null) setPh(String(res.ph));
      if (res.ec != null) setEc(String(res.ec));
      if (res.organicCarbon != null) setOc(String(res.organicCarbon));
      if (res.nitrogen != null) setNitrogen(String(res.nitrogen));
      if (res.phosphorus != null) setPhosphorus(String(res.phosphorus));
      if (res.potassium != null) setPotassium(String(res.potassium));
      setSoilNotice(
        `OCR extracted ${res.fieldsExtracted} lab metrics. Verify NPK & pH values below and check "Verify Extracted Results" before saving.`
      );
    } catch (err) {
      setSoilNotice(err instanceof Error ? err.message : "Could not run OCR; you can enter lab values manually below.");
    }
  };

  const saveSoil = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdvError("");
    try {
      const res = await apiRequest<SoilRecord>("/api/advisory/soil-tests", {
        method: "POST",
        body: JSON.stringify({
          crop,
          ph: ph ? Number(ph) : null,
          ec: ec ? Number(ec) : null,
          organicCarbon: oc ? Number(oc) : null,
          nitrogen: nitrogen ? Number(nitrogen) : null,
          phosphorus: phosphorus ? Number(phosphorus) : null,
          potassium: potassium ? Number(potassium) : null,
          labName: labName.trim() || null,
          sampleCode: sampleCode.trim() || null,
          fileName: fileName || null,
          previewDataUrl,
          verifiedByFarmer: verifiedTick,
        }),
      });
      setSoilEval(res);
      setSoilNotice(
        verifiedTick
          ? "Verified Soil Report saved! Recommendations calibrated for your farm."
          : "Soil report saved to Locker. Tap 'Verify' on the record to lock verified recommendations."
      );
      await loadSoilLocker();
    } catch (err) {
      setSoilNotice(err instanceof Error ? err.message : "Could not save soil report.");
    }
  };

  const verifyExistingRecord = async (rec: SoilRecord) => {
    const updated = await apiRequest<SoilRecord>(`/api/advisory/soil-tests/${rec.id}/verify`, {
      method: "PUT",
      body: JSON.stringify({
        crop: rec.crop,
        ph: rec.ph,
        ec: rec.ec,
        organicCarbon: rec.organicCarbon,
        nitrogen: rec.nitrogen,
        phosphorus: rec.phosphorus,
        potassium: rec.potassium,
        labName: rec.labName,
        sampleCode: rec.sampleCode,
      }),
    });
    setSoilEval(updated);
    await loadSoilLocker();
  };

  const deleteSoilRecord = async (id: number) => {
    await apiRequest(`/api/advisory/soil-tests/${id}`, { method: "DELETE" });
    await loadSoilLocker();
  };

  const runComparison = async (baseId: string, latestId: string) => {
    if (!baseId || !latestId) return;
    const comp = await apiRequest<SoilCompareResult>(
      `/api/advisory/soil-tests/compare?baseId=${baseId}&latestId=${latestId}`
    ).catch(() => null);
    setComparison(comp);
  };

  const loadCropRecs = async () => {
    setAdvError("");
    try {
      const data = await apiRequest<CropRec[]>(
        `/api/advisory/recommend-crops?soil=${soil}&season=${season}&water=${waterAvail}&previousCrop=${prevCrop}&district=${encodeURIComponent(
          farmer?.district || ""
        )}`
      );
      setCropRecs(data);
    } catch (err) {
      setAdvError(err instanceof Error ? err.message : "Could not load crop recommendations.");
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md text-center space-y-3">
        <FlaskConical className="mx-auto h-10 w-10 text-[#19C765]" />
        <h1 className="text-lg font-extrabold text-[#0D2414] dark:text-white">
          {pickL10n({ en: "Soil Test Report Locker & Crop Care", hi: "मिट्टी जांच लॉकर व फसल सलाह", mr: "माती परीक्षण अहवाल लॉकर व पीक सल्ला" }, lang)}
        </h1>
        <p className="text-xs text-[#4b6352] dark:text-[#98B4A0]">
          {pickL10n(
            {
              en: "Sign in to scan laboratory soil reports with OCR, calculate exact seed/fertilizer bags, and get verified crop advice.",
              hi: "लैब रिपोर्ट OCR से स्कैन करने, सही बीज व खाद बोरियाँ गिनने और प्रमाणित फसल सलाह पाने के लिए साइन इन करें।",
              mr: "प्रयोगशाळा माती अहवाल OCR ने स्कॅन करण्यासाठी, अचूक बियाणे-खत गोण्या मोजण्यासाठी आणि पीक सल्ल्यासाठी साइन इन करा.",
            },
            lang
          )}
        </p>
        <Link href="/login" className="btn-lime inline-flex justify-center">
          {pickL10n({ en: "Sign In", hi: "साइन इन करें", mr: "साइन इन करा" }, lang)}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <FlaskConical className="h-3.5 w-3.5" />
            {pickL10n(
              {
                en: "Soil Lab OCR Locker • Historical Comparison • Seed & NPK Calculator",
                hi: "मिट्टी लैब OCR लॉकर • ऐतिहासिक तुलना • बीज व खाद कैलकुलेटर",
                mr: "माती लॅब OCR लॉकर • ऐतिहासिक तुलना • बियाणे व खत गणक",
              },
              lang
            )}
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n({ en: "Soil Test Report Locker & Crop Care", hi: "मिट्टी जांच लॉकर व फसल सलाह", mr: "माती परीक्षण अहवाल लॉकर व पीक सल्ला" }, lang)}
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            {pickL10n(
              {
                en: "Upload soil lab reports, extract NPK & pH via OCR, compute 50kg fertilizer bags, and generate verified advice.",
                hi: "मिट्टी रिपोर्ट अपलोड करें, OCR से NPK व pH निकालें, 50kg खाद बोरियाँ गिनें और प्रमाणित सलाह पाएँ।",
                mr: "माती चाचणी अहवाल अपलोड करा, OCR ने NPK व pH काढा, ५० किलो खत गोण्या मोजा आणि अचूक सल्ला मिळवा.",
              },
              lang
            )}
          </p>
        </div>
        <Link href="/automation" className="btn-secondary text-xs">
          {pickL10n({ en: "Open Daily Farm Tasks & Automation →", hi: "दैनिक खेती कार्य व ऑटोमेशन खोलें →", mr: "दैनिक शेती कामे व ऑटोमेशन उघडा →" }, lang)}
        </Link>
      </div>

      {/* Mode Tabs (Seed Rate & Fertilizer Bags placed cleanly as 3rd option) */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: "soil" as const, label: { en: "1. Soil Test Locker & Compare", hi: "1. मिट्टी रिपोर्ट लॉकर", mr: "१. माती अहवाल लॉकर व तुलना" } },
          { id: "advisory" as const, label: { en: "2. Crop & Fertilizer Care", hi: "2. फसल व खाद सलाह", mr: "२. पीक व खत सल्ला" } },
          { id: "inputs" as const, label: { en: "3. Seed Rate, 50kg Bags & Bio-Shield", hi: "3. बीज मात्रा, खाद बोरी व सुरक्षा", mr: "३. बियाणे, खत गोण्या व सापळा पीक" } },
          { id: "crops" as const, label: { en: "4. Best Crop & Rotation", hi: "4. उचित फसल व चक्र", mr: "४. योग्य पीक फेरपालट" } },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`whitespace-nowrap rounded-sm px-3.5 py-2 text-xs font-bold transition ${
              tab === t.id
                ? "bg-[#A5F02F] text-black"
                : "border border-[#c8ded0] bg-[#f4f9f5] text-[#36503e] hover:border-[#19C765] dark:border-[#163621] dark:bg-[#050805] dark:text-[#C4D6CA]"
            }`}
          >
            {pickL10n(t.label, lang)}
          </button>
        ))}
      </div>

      {advError && (
        <div className="rounded-sm border border-rose-400 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
          {advError}
        </div>
      )}

      {/* TAB 1: SOIL TEST REPORT LOCKER */}
      {tab === "soil" && (
        <div className="space-y-5">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Upload + OCR Verify Form */}
            <form onSubmit={saveSoil} className="card space-y-3 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-extrabold text-[#0D2414] dark:text-white text-sm">
                  <FlaskConical className="h-4 w-4 text-[#19C765]" />
                  {pickL10n({ en: "Upload Soil Lab Report (OCR)", hi: "मिट्टी लैब रिपोर्ट अपलोड (OCR)", mr: "माती अहवाल अपलोड (OCR)" }, lang)}
                </div>
                <label className="btn-lime cursor-pointer min-h-0 px-3 py-1.5 text-xs">
                  <Upload className="h-3.5 w-3.5" />
                  {pickL10n({ en: "Scan Lab Photo", hi: "रिपोर्ट स्कैन करें", mr: "फोटो स्कॅन करा" }, lang)}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => handleSoilOcr(e.target.files?.[0] || null)} />
                </label>
              </div>

              {soilNotice && (
                <div className="rounded-sm border border-[#19C765]/40 bg-[#eef6f0] p-2.5 text-xs font-semibold text-[#15803d] dark:bg-[#07180d] dark:text-[#A5F02F]">
                  {soilNotice}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-3">
                <div>
                  <label className="text-[11px] font-bold text-[#789582]">
                    {pickL10n({ en: "Target Crop", hi: "लक्ष्य फसल", mr: "लक्ष्य पीक" }, lang)}
                  </label>
                  <select className="input mt-1" value={crop} onChange={(e) => setCrop(e.target.value)}>
                    {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#789582]">
                    {pickL10n({ en: "Laboratory Name", hi: "प्रयोगशाला का नाम", mr: "प्रयोगशाळेचे नाव" }, lang)}
                  </label>
                  <input className="input mt-1" value={labName} onChange={(e) => setLabName(e.target.value)} />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#789582]">
                    {pickL10n({ en: "Sample ID", hi: "नमूना क्रमांक", mr: "नमुना क्रमांक" }, lang)}
                  </label>
                  <input className="input mt-1" value={sampleCode} onChange={(e) => setSampleCode(e.target.value)} placeholder="SHC-2026-01" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div><label className="text-[11px] font-bold text-[#789582]">pH</label><input className="input mt-0.5" value={ph} onChange={(e) => setPh(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">EC (dS/m)</label><input className="input mt-0.5" value={ec} onChange={(e) => setEc(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">{pickL10n({ en: "Org. Carbon %", hi: "जैविक कार्बन %", mr: "सेंद्रिय कर्ब %" }, lang)}</label><input className="input mt-0.5" value={oc} onChange={(e) => setOc(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">{pickL10n({ en: "Nitrogen (kg/ha)", hi: "नाइट्रोजन (kg/ha)", mr: "नत्र (kg/ha)" }, lang)}</label><input className="input mt-0.5" value={nitrogen} onChange={(e) => setNitrogen(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">{pickL10n({ en: "Phosphorus", hi: "फास्फोरस", mr: "स्फुरद" }, lang)}</label><input className="input mt-0.5" value={phosphorus} onChange={(e) => setPhosphorus(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">{pickL10n({ en: "Potassium", hi: "पोटाश", mr: "पालाश" }, lang)}</label><input className="input mt-0.5" value={potassium} onChange={(e) => setPotassium(e.target.value)} /></div>
              </div>

              {previewDataUrl && (
                <img src={previewDataUrl} alt="Soil Lab Report" className="h-28 w-full rounded-sm border border-[#163621] object-cover" />
              )}

              <label className="flex cursor-pointer items-center gap-2 rounded-sm border border-[#19C765]/30 bg-[#f4f9f5] p-2.5 text-xs dark:bg-[#050805]">
                <input
                  type="checkbox"
                  checked={verifiedTick}
                  onChange={(e) => setVerifiedTick(e.target.checked)}
                  className="h-4 w-4 accent-[#A5F02F]"
                />
                <span className="font-semibold text-[#0D2414] dark:text-[#C4D6CA]">
                  {pickL10n(
                    {
                      en: "I have verified these NPK & pH values against my printed laboratory report.",
                      hi: "मैंने प्रिंटेड लैब रिपोर्ट से इन NPK व pH मानों का मिलान कर लिया है।",
                      mr: "मी माझ्या लॅब अहवालातून या NPK आणि pH मूल्यांची पडताळणी केली आहे.",
                    },
                    lang
                  )}
                </span>
              </label>

              <button type="submit" className="btn-lime w-full text-xs">
                <ShieldCheck className="h-4 w-4" />
                {verifiedTick
                  ? pickL10n({ en: "Save Verified Report & Generate Advice", hi: "सत्यापित रिपोर्ट सहेजें व सलाह पाएँ", mr: "पडताळलेला अहवाल जतन करा व सल्ला मिळवा" }, lang)
                  : pickL10n({ en: "Save Report to Locker", hi: "लॉकर में रिपोर्ट सहेजें", mr: "अहवाल लॉकरमध्ये जतन करा" }, lang)}
              </button>
            </form>

            {/* Right: Verified Recommendations & Side-by-Side Comparison */}
            <div className="space-y-4 lg:col-span-6">
              {soilEval && (
                <div className="card space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-extrabold text-[#0D2414] dark:text-white">
                      {soilEval.verifiedByFarmer ? "Verified Soil Recommendations ✓" : "Draft Soil Analysis (Verify to Lock)"}
                    </h3>
                    {!soilEval.verifiedByFarmer && (
                      <button
                        type="button"
                        onClick={() => verifyExistingRecord(soilEval)}
                        className="btn-lime min-h-0 px-3 py-1 text-[11px]"
                      >
                        Mark Verified
                      </button>
                    )}
                  </div>
                  {soilEval.statuses && (
                    <div className="grid grid-cols-3 gap-2 text-xs">
                      {Object.entries(soilEval.statuses).map(([k, v]) => (
                        <div key={k} className="rounded-sm border border-[#163621] bg-[#f4f9f5] p-2 dark:bg-[#050805]">
                          <span className="capitalize text-[10px] text-[#789582]">{k}</span>
                          <div className="font-bold text-[#15803d] dark:text-[#A5F02F]">{v}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {soilEval.recommendation && (
                    <div className="rounded-md border border-[#19C765]/30 bg-[#eef6f0] p-3 text-xs leading-relaxed text-[#0D2414] dark:bg-[#07180d] dark:text-[#DCE9E0]">
                      {pickL10n(soilEval.recommendation, lang)}
                    </div>
                  )}
                </div>
              )}

              {/* Historical Comparison Matrix */}
              <div className="card space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
                    <ArrowLeftRight className="h-4 w-4 text-[#A5F02F]" />
                    {pickL10n({ en: "Compare Historical Soil Results", hi: "पुरानी मिट्टी रिपोर्ट की तुलना", mr: "मागील माती चाचण्यांची तुलना" }, lang)}
                  </h3>
                  {soilHistory.length >= 2 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <select
                        value={compareBaseId}
                        onChange={(e) => {
                          setCompareBaseId(e.target.value);
                          runComparison(e.target.value, compareLatestId);
                        }}
                        className="rounded-sm border border-[#c3d9c9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0d2414] outline-none focus:border-[#19c765] dark:border-[#1b4d30] dark:bg-black dark:text-white"
                      >
                        {soilHistory.map((r) => (
                          <option key={r.id} value={r.id}>Base #{r.id} ({r.testedAt.slice(0, 10)})</option>
                        ))}
                      </select>
                      <span className="font-bold text-[#789582]">vs</span>
                      <select
                        value={compareLatestId}
                        onChange={(e) => {
                          setCompareLatestId(e.target.value);
                          runComparison(compareBaseId, e.target.value);
                        }}
                        className="rounded-sm border border-[#c3d9c9] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0d2414] outline-none focus:border-[#19c765] dark:border-[#1b4d30] dark:bg-black dark:text-white"
                      >
                        {soilHistory.map((r) => (
                          <option key={r.id} value={r.id}>New #{r.id} ({r.testedAt.slice(0, 10)})</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {soilHistory.length < 2 ? (
                  <p className="text-xs text-[#789582]">
                    Save at least 2 soil test reports in your Locker to compare NPK, Organic Carbon, EC &amp; pH changes over time.
                  </p>
                ) : comparison ? (
                  <div className="space-y-3 text-xs">
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                      {[
                        { label: "pH Δ", val: comparison.deltas.phDelta },
                        { label: "EC Δ", val: comparison.deltas.ecDelta },
                        { label: "OC % Δ", val: comparison.deltas.ocDelta },
                        { label: "N Δ", val: comparison.deltas.nDelta },
                        { label: "P Δ", val: comparison.deltas.pDelta },
                        { label: "K Δ", val: comparison.deltas.kDelta },
                      ].map((d) => (
                        <div key={d.label} className="rounded-sm border border-[#163621] bg-[#f4f9f5] p-2 text-center dark:bg-[#050805]">
                          <div className="text-[10px] text-[#789582]">{d.label}</div>
                          <div className={`font-black ${(d.val ?? 0) > 0 ? "text-[#19C765]" : (d.val ?? 0) < 0 ? "text-amber-400" : "text-[#0D2414] dark:text-white"}`}>
                            {d.val == null ? "—" : d.val > 0 ? `+${d.val}` : d.val}
                          </div>
                        </div>
                      ))}
                    </div>
                    <ul className="list-disc pl-4 space-y-1 text-[11px] text-[#36503e] dark:text-[#C4D6CA]">
                      {comparison.insights.map((ins, i) => <li key={i}>{ins}</li>)}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Locker History Table */}
          <div className="card space-y-3">
            <h2 className="text-sm font-extrabold text-[#0D2414] dark:text-white">
              {pickL10n({ en: "Historical Soil Reports Locker", hi: "सहेजी गई मिट्टी जांच रिपोर्ट", mr: "जतन केलेले माती अहवाल लॉकर" }, lang)} ({soilHistory.length})
            </h2>
            {soilHistory.length === 0 ? (
              <p className="text-xs text-[#789582]">
                {pickL10n({ en: "No soil records uploaded yet.", hi: "अभी कोई मिट्टी रिपोर्ट नहीं है।", mr: "अद्याप कोणताही माती अहवाल नाही." }, lang)}
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {soilHistory.map((row) => (
                  <div key={row.id} className="rounded-md border border-[#c8ded0] bg-[#f4f9f5] p-3 text-xs space-y-2 dark:border-[#163621] dark:bg-[#050805]">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-extrabold text-[#0D2414] dark:text-white">
                            #{row.id} • {row.labName || "Soil Lab Report"}
                          </span>
                          {row.verifiedByFarmer ? (
                            <span className="inline-flex items-center gap-0.5 rounded-sm bg-[#143B25] px-1.5 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                              <CheckCircle2 className="h-3 w-3" /> Verified
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => verifyExistingRecord(row)}
                              className="rounded-sm bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-400 hover:bg-amber-500/30"
                            >
                              Click to Verify
                            </button>
                          )}
                        </div>
                        <div className="text-[11px] text-[#789582]">
                          {row.crop.toUpperCase()} • {new Date(row.testedAt).toLocaleDateString()} {row.sampleCode ? `• ${row.sampleCode}` : ""}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteSoilRecord(row.id)}
                        className="rounded-sm p-1 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-6 gap-1 text-center text-[10px]">
                      <div className="rounded bg-black/5 p-1 dark:bg-black">pH <strong>{row.ph ?? "—"}</strong></div>
                      <div className="rounded bg-black/5 p-1 dark:bg-black">EC <strong>{row.ec ?? "—"}</strong></div>
                      <div className="rounded bg-black/5 p-1 dark:bg-black">OC <strong>{row.organicCarbon ?? "—"}</strong></div>
                      <div className="rounded bg-black/5 p-1 dark:bg-black">N <strong>{row.nitrogen ?? "—"}</strong></div>
                      <div className="rounded bg-black/5 p-1 dark:bg-black">P <strong>{row.phosphorus ?? "—"}</strong></div>
                      <div className="rounded bg-black/5 p-1 dark:bg-black">K <strong>{row.potassium ?? "—"}</strong></div>
                    </div>
                    {row.recommendation && (
                      <p className="text-[11px] text-[#36503e] dark:text-[#C4D6CA]">
                        {pickL10n(row.recommendation, lang)}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CROP CARE */}
      {tab === "advisory" && (
        <div className="space-y-4">
          <div className="card grid gap-3 sm:grid-cols-5">
            <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
            </select>
            <select className="input" value={issue} onChange={(e) => setIssue(e.target.value)}>
              {["general", "blight", "powdery_mildew", "yellowing", "leaf_spot", "healthy"].map((i) => (
                <option key={i} value={i}>{i.replace("_", " ")}</option>
              ))}
            </select>
            <select className="input" value={stage} onChange={(e) => setStage(e.target.value)}>
              {["sowing", "vegetative", "flowering", "harvest"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select className="input" value={soil} onChange={(e) => setSoil(e.target.value)}>
              <option value="black_cotton">Black Cotton</option>
              <option value="loam">Loam</option>
              <option value="clay">Clay</option>
              <option value="sandy">Sandy</option>
            </select>
            <div className="flex gap-2">
              <button onClick={() => loadAdvice(false)} className="btn-lime flex-1 text-xs">
                {pickL10n({ en: "Show Advice", hi: "सलाह देखें", mr: "सल्ला पहा" }, lang)}
              </button>
              <button onClick={() => loadAdvice(true)} className="btn-secondary" title={pickL10n({ en: "Save Plan", hi: "योजना सहेजें", mr: "योजना जतन करा" }, lang)}>
                <BookmarkPlus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {advice && (
            <div className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0D2414] dark:text-white">{pickL10n(advice.title, lang)}</h2>
                <button
                  onClick={() => speakText(`${pickL10n(advice.title, lang)}. ${pickL10n(advice.fertilizer, lang)}`, lang)}
                  className="btn-secondary px-3 py-1.5 text-xs"
                >
                  <Volume2 className="h-4 w-4" /> {pickL10n({ en: "Listen", hi: "सुनें", mr: "ऐका" }, lang)}
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 text-sm">
                <div className="card-soft">
                  <div className="text-xs font-bold uppercase text-[#19C765]">
                    {pickL10n({ en: "Fertilizer", hi: "खाद", mr: "खत नियोजन" }, lang)}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#C4D6CA]">{pickL10n(advice.fertilizer, lang)}</p>
                </div>
                <div className="rounded-md border border-amber-500/30 bg-amber-950/20 p-4">
                  <div className="text-xs font-bold uppercase text-amber-400">
                    {pickL10n({ en: "Spray & Protection", hi: "छिड़काव व सुरक्षा", mr: "फवारणी व संरक्षण" }, lang)}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#C4D6CA]">{pickL10n(advice.pesticide, lang)}</p>
                </div>
                <div className="rounded-md border border-sky-500/30 bg-sky-950/20 p-4">
                  <div className="text-xs font-bold uppercase text-sky-400">
                    {pickL10n({ en: "Watering", hi: "सिंचाई", mr: "पाणी व्यवस्थापन" }, lang)}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#DCEFF8]">{pickL10n(advice.irrigation, lang)}</p>
                </div>
                {advice.prevention && (
                  <div className="rounded-md border border-[#163621] bg-[#f4f9f5] p-4 dark:bg-[#050805]">
                    <div className="text-xs font-bold uppercase text-[#A5F02F]">
                      {pickL10n({ en: "Disease Prevention", hi: "रोग रोकथाम", mr: "रोग प्रतिबंध" }, lang)}
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#C4D6CA]">{pickL10n(advice.prevention, lang)}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {plans.length > 0 && (
            <div className="card space-y-2">
              <h3 className="text-sm font-bold text-[#0D2414] dark:text-white">
                {pickL10n({ en: "Saved Plans", hi: "सहेजी गई योजनाएँ", mr: "जतन केलेल्या योजना" }, lang)}
              </h3>
              <div className="grid gap-2 md:grid-cols-2">
                {plans.slice(0, 4).map((p, i) => (
                  <div key={p.id ?? i} className="rounded-sm border border-[#163621] bg-[#f4f9f5] p-3 text-xs dark:bg-[#050805]">
                    <div className="font-bold text-[#19C765]">{pickL10n(p.title, lang)}</div>
                    <p className="mt-1 text-[#36503e] dark:text-[#C4D6CA]">{pickL10n(p.treatment, lang)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: SEED RATE, 50KG BAGS & COMPANION BIO-SHIELD */}
      {tab === "inputs" && (
        <FarmInputPlanner
          lang={lang}
          initialCrop={farmer?.primaryCrop || crop}
          initialAcres={farmer?.farmAreaAcres ?? 2}
        />
      )}

      {/* TAB 4: BEST CROP & ROTATION */}
      {tab === "crops" && (
        <div className="space-y-4">
          <div className="card grid gap-3 sm:grid-cols-5">
            <select className="input" value={soil} onChange={(e) => setSoil(e.target.value)}>
              <option value="black_cotton">Black Cotton Soil</option>
              <option value="loam">Loam Soil</option>
              <option value="clay">Clay Soil</option>
              <option value="sandy">Sandy Soil</option>
            </select>
            <select className="input" value={season} onChange={(e) => setSeason(e.target.value)}>
              <option value="kharif">Kharif (Monsoon)</option>
              <option value="rabi">Rabi (Winter)</option>
              <option value="zaid">Zaid (Summer)</option>
            </select>
            <select className="input" value={waterAvail} onChange={(e) => setWaterAvail(e.target.value)}>
              <option value="low">Low Water</option>
              <option value="moderate">Moderate Water</option>
              <option value="high">Plenty of Water</option>
            </select>
            <select className="input" value={prevCrop} onChange={(e) => setPrevCrop(e.target.value)}>
              {CROPS.map((c) => <option key={c.id} value={c.id}>Last: {pickL10n(c.label, lang)}</option>)}
            </select>
            <button onClick={loadCropRecs} className="btn-lime text-xs">
              {pickL10n({ en: "Suggest Crops", hi: "फसल सुझाएँ", mr: "योग्य पिके सुचवा" }, lang)}
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {cropRecs.map((rec) => (
              <div key={rec.crop} className="card space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-[#0D2414] dark:text-white">{pickL10n(rec.name, lang)}</h3>
                  <span className="rounded-sm bg-[#143B25] px-2.5 py-0.5 text-xs font-bold text-[#A5F02F]">
                    {rec.suitabilityScore}% match
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#36503e] dark:text-[#C4D6CA]">
                  <div>Cost/acre: <strong>₹{rec.estimatedInvestmentPerAcre.toLocaleString()}</strong></div>
                  <div>Yield: <strong>{rec.expectedYieldPerAcre}</strong></div>
                  <div>Income est.: <strong>{rec.potentialRevenuePerAcre}</strong></div>
                  <div>Risk: <strong>{rec.risk}</strong></div>
                </div>
                <p className="rounded-sm border border-[#163621] bg-[#eef6f0] p-2.5 text-xs text-[#0D2414] dark:bg-[#050805] dark:text-[#C4D6CA]">
                  {pickL10n(rec.rotationNote, lang)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
