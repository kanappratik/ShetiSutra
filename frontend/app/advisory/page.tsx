"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  BookmarkPlus,
  Calendar,
  CheckCircle2,
  FlaskConical,
  ShieldCheck,
  Sprout,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";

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

interface HarvestPred {
  crop: string;
  daysRemaining: number;
  currentStage: string;
  windowStart: string;
  windowEnd: string;
  expectedHarvestDate: string;
  guidance: L10n;
}

async function compressLabReport(file: File): Promise<string | null> {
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
}

export default function AdvisoryPage() {
  const { farmer, token, lang } = useAuth();
  const [tab, setTab] = useState<"soil" | "advisory" | "crops" | "harvest">("soil");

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

  const [sowingDate, setSowingDate] = useState(farmer?.sowingDate || "2026-10-15");
  const [variety, setVariety] = useState(farmer?.cropVariety || "");
  const [harvestPred, setHarvestPred] = useState<HarvestPred | null>(null);
  const [advError, setAdvError] = useState("");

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
      const thumb = await compressLabReport(file);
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

  const loadHarvest = async () => {
    setAdvError("");
    try {
      const res = await apiRequest<HarvestPred>(
        `/api/advisory/harvest-prediction?crop=${crop}&variety=${encodeURIComponent(variety)}&sowingDate=${sowingDate}`
      );
      setHarvestPred(res);
    } catch (err) {
      setAdvError(err instanceof Error ? err.message : "Could not estimate harvest.");
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md text-center space-y-3">
        <FlaskConical className="mx-auto h-10 w-10 text-[#19C765]" />
        <h1 className="text-lg font-extrabold text-[#0D2414] dark:text-white">Soil Test Report Locker &amp; Advisory</h1>
        <p className="text-xs text-[#4b6352] dark:text-[#98B4A0]">
          Sign in to scan laboratory soil reports with OCR, compare historical NPK/pH trends, and get verified fertilizer advice.
        </p>
        <Link href="/login" className="btn-lime inline-flex justify-center">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <FlaskConical className="h-3.5 w-3.5" />
            Soil Lab OCR Locker • Historical Comparison • Verified Advice
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n({ en: "Soil Test Report Locker & Crop Care", hi: "मिट्टी जांच लॉकर व फसल सलाह", mr: "माती परीक्षण अहवाल लॉकर व पीक सल्ला" }, lang)}
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            Upload soil lab reports, extract NPK &amp; pH using OCR, compare multi-season history, and generate verified recommendations.
          </p>
        </div>
        <Link href="/automation" className="btn-secondary text-xs">
          Open Daily Farm Tasks &amp; Automation →
        </Link>
      </div>

      {/* Mode Tabs (Zero duplicated Task Planner / Q&A) */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: "soil" as const, label: { en: "Soil Test Locker & Compare", hi: "मिट्टी रिपोर्ट लॉकर", mr: "माती अहवाल लॉकर व तुलना" } },
          { id: "advisory" as const, label: { en: "Crop & Fertilizer Care", hi: "फसल व खाद सलाह", mr: "पीक व खत सल्ला" } },
          { id: "crops" as const, label: { en: "Best Crop & Rotation", hi: "उचित फसल व चक्र", mr: "योग्य पीक फेरपालट" } },
          { id: "harvest" as const, label: { en: "Harvest Date Check", hi: "कटाई अनुमान", mr: "काढणी अंदाज" } },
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
                  Upload Soil Lab Report (OCR)
                </div>
                <label className="btn-lime cursor-pointer min-h-0 px-3 py-1.5 text-xs">
                  <Upload className="h-3.5 w-3.5" />
                  Scan Lab Photo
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
                  <label className="text-[11px] font-bold text-[#789582]">Target Crop</label>
                  <select className="input mt-1" value={crop} onChange={(e) => setCrop(e.target.value)}>
                    {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#789582]">Laboratory Name</label>
                  <input className="input mt-1" value={labName} onChange={(e) => setLabName(e.target.value)} />
                </div>
                <div>
                  <label className="text-[11px] font-bold text-[#789582]">Sample ID</label>
                  <input className="input mt-1" value={sampleCode} onChange={(e) => setSampleCode(e.target.value)} placeholder="SHC-2026-01" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div><label className="text-[11px] font-bold text-[#789582]">pH</label><input className="input mt-0.5" value={ph} onChange={(e) => setPh(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">EC (dS/m)</label><input className="input mt-0.5" value={ec} onChange={(e) => setEc(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">Org. Carbon %</label><input className="input mt-0.5" value={oc} onChange={(e) => setOc(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">Nitrogen (kg/ha)</label><input className="input mt-0.5" value={nitrogen} onChange={(e) => setNitrogen(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">Phosphorus</label><input className="input mt-0.5" value={phosphorus} onChange={(e) => setPhosphorus(e.target.value)} /></div>
                <div><label className="text-[11px] font-bold text-[#789582]">Potassium</label><input className="input mt-0.5" value={potassium} onChange={(e) => setPotassium(e.target.value)} /></div>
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
                  I have verified these NPK &amp; pH values against my printed laboratory report.
                </span>
              </label>

              <button type="submit" className="btn-lime w-full text-xs">
                <ShieldCheck className="h-4 w-4" />
                {verifiedTick ? "Save Verified Report & Generate Advice" : "Save Report to Locker"}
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
                    Compare Historical Soil Results
                  </h3>
                  {soilHistory.length >= 2 && (
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <select
                        value={compareBaseId}
                        onChange={(e) => {
                          setCompareBaseId(e.target.value);
                          runComparison(e.target.value, compareLatestId);
                        }}
                        className="input h-7 min-h-0 text-[11px]"
                      >
                        {soilHistory.map((r) => (
                          <option key={r.id} value={r.id}>Base #{r.id} ({r.testedAt.slice(0, 10)})</option>
                        ))}
                      </select>
                      <span>vs</span>
                      <select
                        value={compareLatestId}
                        onChange={(e) => {
                          setCompareLatestId(e.target.value);
                          runComparison(compareBaseId, e.target.value);
                        }}
                        className="input h-7 min-h-0 text-[11px]"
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
              Historical Soil Reports Locker ({soilHistory.length})
            </h2>
            {soilHistory.length === 0 ? (
              <p className="text-xs text-[#789582]">No soil records uploaded yet.</p>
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
              <button onClick={() => loadAdvice(false)} className="btn-lime flex-1 text-xs">Show Advice</button>
              <button onClick={() => loadAdvice(true)} className="btn-secondary" title="Save Plan">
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
                  <Volume2 className="h-4 w-4" /> Listen
                </button>
              </div>
              <div className="grid gap-3 md:grid-cols-2 text-sm">
                <div className="card-soft">
                  <div className="text-xs font-bold uppercase text-[#19C765]">Fertilizer</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#C4D6CA]">{pickL10n(advice.fertilizer, lang)}</p>
                </div>
                <div className="rounded-md border border-amber-500/30 bg-amber-950/20 p-4">
                  <div className="text-xs font-bold uppercase text-amber-400">Spray &amp; Protection</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#C4D6CA]">{pickL10n(advice.pesticide, lang)}</p>
                </div>
                <div className="rounded-md border border-sky-500/30 bg-sky-950/20 p-4">
                  <div className="text-xs font-bold uppercase text-sky-400">Watering</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#DCEFF8]">{pickL10n(advice.irrigation, lang)}</p>
                </div>
                {advice.prevention && (
                  <div className="rounded-md border border-[#163621] bg-[#f4f9f5] p-4 dark:bg-[#050805]">
                    <div className="text-xs font-bold uppercase text-[#A5F02F]">Disease Prevention</div>
                    <p className="mt-1 text-xs leading-relaxed text-[#0D2414] dark:text-[#C4D6CA]">{pickL10n(advice.prevention, lang)}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {plans.length > 0 && (
            <div className="card space-y-2">
              <h3 className="text-sm font-bold text-[#0D2414] dark:text-white">Saved Plans</h3>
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

      {/* TAB 3: BEST CROP & ROTATION */}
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
            <button onClick={loadCropRecs} className="btn-lime text-xs">Suggest Crops</button>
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

      {/* TAB 4: HARVEST ESTIMATOR */}
      {tab === "harvest" && (
        <div className="card max-w-2xl space-y-3">
          <div className="flex items-center gap-2 font-bold text-[#0D2414] dark:text-white">
            <Calendar className="h-4 w-4 text-[#19C765]" />
            Expected Harvest Window
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
            </select>
            <input className="input" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="Variety" />
            <input type="date" className="input" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} />
          </div>
          <button onClick={loadHarvest} className="btn-lime w-full text-xs">Check Harvest Date</button>
          {harvestPred && (
            <div className="rounded-md border border-[#19C765]/40 bg-[#eef6f0] p-3.5 text-xs space-y-1 dark:bg-[#07180d]">
              <div className="text-sm font-black text-[#15803d] dark:text-[#A5F02F]">
                {harvestPred.expectedHarvestDate} ({harvestPred.daysRemaining} days remaining)
              </div>
              <p className="text-[#0D2414] dark:text-[#DCE9E0]">{pickL10n(harvestPred.guidance, lang)}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
