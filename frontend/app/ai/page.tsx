"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Cpu,
  Satellite,
  Camera,
  Sliders,
  FileCheck2,
  CheckCircle2,
  XCircle,
  Edit3,
  Volume2,
  Droplets,
  ShieldAlert,
  Sparkles,
  Database,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { useAuth } from "@/lib/auth-context";
import { getApiBase, apiRequest } from "@/lib/api";
import { validatePlantFarmImage } from "@/lib/imageGuard";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { speakText } from "@/components/VoiceAssistant";
import { FieldNdviMap } from "@/components/FieldNdviMap";

interface AiRecommendation {
  id: number;
  category: string;
  reason: string;
  supportingData: string;
  recommendation: L10n;
  confidence: string;
  dataSourceType: string;
  suggestedAction: string;
  route: string;
  status: string;
  correctionNote?: string | null;
  createdAt: string;
}

interface IntelligenceBrief {
  engine: string;
  crop: string;
  stage: string;
  satellite: {
    satelliteSource: string;
    telemetrySource: string;
    cropStressStatus: string;
    vegetationHealthNote: string;
    measuredDroneNdvi?: number | null;
    sentinel2Scenes: { sceneId: string; acquiredAt: string; cloudCoverPct: number; platform: string }[];
    telemetry: {
      tempC?: number;
      humidityPct?: number;
      windKmh?: number;
      rainMmToday?: number;
      et0MmPerDay?: number;
      surfaceSoilMoistureVwc?: number | null;
    };
  };
  predictions: {
    modelVersion: string;
    yieldPrediction: {
      crop: string;
      estimatedQtlPerAcre: number;
      uncertaintyRangeQtl: [number, number];
      totalFarmEstimateQtl: number;
      confidence: number;
    };
    riskPredictions: {
      diseaseRiskPct: number;
      pestOutbreakRiskPct: number;
      weatherRiskBand: string;
      waterShortageRisk: string;
    };
    waterBudget: {
      et0MmPerDay: number;
      cropWaterDemandMmPerDay: number;
      weeklyNetIrrigationLiters: number;
      systemEfficiencyPct: number;
      shortageRisk: string;
    };
    smartSprayingAdvisor: {
      status: string;
      guidance: L10n;
    };
    rotationAndIntercropping: string[];
    marketTrendForecast: {
      direction: string;
      note: string;
      confidence: string;
    };
  };
  knowledgeMemory: {
    previousCrops: string[];
    soilNotes: string;
    diseaseHistoryNotes: string;
    fertilizerNotes: string;
    harvestResults: string;
    financialNotes: string;
  };
  recommendations: AiRecommendation[];
}

export default function AiStudioPage() {
  const { farmer, token, lang } = useAuth();
  const [tab, setTab] = useState<"brief" | "vision" | "satellite" | "twin" | "schemes">("brief");
  const [brief, setBrief] = useState<IntelligenceBrief | null>(null);
  const [loading, setLoading] = useState(false);

  // Vision AI state
  const [visionMode, setVisionMode] = useState<"pest-weed" | "nutrient" | "harvest-maturity" | "quality-grade">("pest-weed");
  const [visionFile, setVisionFile] = useState<File | null>(null);
  const [visionResult, setVisionResult] = useState<Record<string, unknown> | null>(null);
  const [visionLoading, setVisionLoading] = useState(false);

  // Digital Twin state
  const [simCrop, setSimCrop] = useState(farmer?.primaryCrop || "onion");
  const [simIrr, setSimIrr] = useState("drip");
  const [simFert, setSimFert] = useState("split_soil_card");
  const [simShift, setSimShift] = useState(0);
  const [simBudget, setSimBudget] = useState(40000);
  const [twinRes, setTwinRes] = useState<Record<string, unknown> | null>(null);

  // Scheme Doc OCR state
  const [docFile, setDocFile] = useState<File | null>(null);
  const [docRes, setDocRes] = useState<Record<string, unknown> | null>(null);

  // Memory Editor state
  const [soilNotes, setSoilNotes] = useState("");
  const [diseaseNotes, setDiseaseNotes] = useState("");
  const [harvestNotes, setHarvestNotes] = useState("");
  const [memSaved, setMemSaved] = useState("");

  // Correction prompt state
  const [correctId, setCorrectId] = useState<number | null>(null);
  const [correctNote, setCorrectNote] = useState("");

  const [briefError, setBriefError] = useState("");
  const [twinError, setTwinError] = useState("");
  const [memError, setMemError] = useState("");

  const loadBrief = async () => {
    if (!token) return;
    setLoading(true);
    setBriefError("");
    try {
      const res = await apiRequest<IntelligenceBrief>("/api/ai/intelligence/brief", {
        method: "POST",
        body: JSON.stringify({
          crop: farmer?.primaryCrop || "onion",
          soil: farmer?.soilType || "loam",
          irrigationMethod: farmer?.irrigationMethod || "drip",
          acres: farmer?.farmAreaAcres ?? 2,
          latitude: farmer?.latitude ?? 18.1517,
          longitude: farmer?.longitude ?? 74.5773,
          stage: "vegetative",
        }),
      });
      setBrief(res);
      setSoilNotes(res.knowledgeMemory?.soilNotes || "");
      setDiseaseNotes(res.knowledgeMemory?.diseaseHistoryNotes || "");
      setHarvestNotes(res.knowledgeMemory?.harvestResults || "");
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : "Could not load AI brief.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadBrief().catch(() => undefined);
    }
  }, [token, farmer?.id]);

  const actRec = async (id: number, status: string, correctionNote?: string) => {
    try {
      await apiRequest(`/api/ai/recommendations/${id}/action`, {
        method: "POST",
        body: JSON.stringify({ status, correctionNote: correctionNote || null }),
      });
      setBrief((prev) =>
        prev
          ? {
              ...prev,
              recommendations: prev.recommendations.map((r) =>
                r.id === id ? { ...r, status, correctionNote: correctionNote ?? r.correctionNote } : r
              ),
            }
          : prev
      );
      setCorrectId(null);
      setCorrectNote("");
    } catch (err) {
      setBriefError(err instanceof Error ? err.message : "Failed to update recommendation.");
    }
  };

  const [visionError, setVisionError] = useState("");
  const [docError, setDocError] = useState("");
  const [twinLoading, setTwinLoading] = useState(false);
  const [soilN, setSoilN] = useState("");
  const [soilP, setSoilP] = useState("");
  const [soilK, setSoilK] = useState("");
  const [soilPh, setSoilPh] = useState("");

  const runVision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visionFile || !token) return;
    setVisionLoading(true);
    setVisionError("");
    try {
      const form = new FormData();
      form.append("file", visionFile);
      form.append("crop", farmer?.primaryCrop || "onion");
      if (visionMode === "nutrient") {
        if (soilN) form.append("nitrogen", soilN);
        if (soilP) form.append("phosphorus", soilP);
        if (soilK) form.append("potassium", soilK);
        if (soilPh) form.append("ph", soilPh);
      }
      const resp = await fetch(`${getApiBase()}/api/ai/vision/${visionMode}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json.detail || json.error || `Vision scan failed (${resp.status})`);
      }
      setVisionResult(json);
    } catch (err) {
      setVisionError(err instanceof Error ? err.message : "Vision scan failed");
    } finally {
      setVisionLoading(false);
    }
  };

  const runTwin = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwinLoading(true);
    setTwinError("");
    try {
      const res = await apiRequest<Record<string, unknown>>("/api/ai/digital-twin/simulate", {
        method: "POST",
        body: JSON.stringify({
          baseCrop: farmer?.primaryCrop || "onion",
          baseSoil: farmer?.soilType || "loam",
          baseIrrigation: farmer?.irrigationMethod || "flood",
          acres: farmer?.farmAreaAcres ?? 2,
          waterSource: farmer?.waterSource || "borewell",
          simCrop,
          simIrrigation: simIrr,
          fertilizerStrategy: simFert,
          plantingShiftDays: simShift,
          budgetInr: simBudget,
        }),
      });
      setTwinRes(res);
    } catch (err) {
      setTwinError(err instanceof Error ? err.message : "Simulation failed.");
    } finally {
      setTwinLoading(false);
    }
  };

  const runDocOcr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile || !token) return;
    setDocError("");
    try {
      const form = new FormData();
      form.append("file", docFile);
      const resp = await fetch(`${getApiBase()}/api/ai/schemes/analyze-doc`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(json.detail || json.error || `Document scan failed (${resp.status})`);
      }
      setDocRes(json);
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Document scan failed");
    }
  };

  const saveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setMemError("");
    setMemSaved("");
    try {
      await apiRequest("/api/ai/memory", {
        method: "PUT",
        body: JSON.stringify({
          soilNotes,
          diseaseHistoryNotes: diseaseNotes,
          harvestResults: harvestNotes,
        }),
      });
      setMemSaved("AI Knowledge Memory updated!");
    } catch (err) {
      setMemError(err instanceof Error ? err.message : "Failed to save AI memory.");
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md text-center space-y-3 py-8">
        <Cpu className="mx-auto h-10 w-10 text-[#19C765]" />
        <h1 className="text-lg font-extrabold text-[#0D2414] dark:text-white">ShetiSutra AI Studio</h1>
        <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
          Sign in to run Sentinel-2 Satellite monitoring, Computer Vision grading/deficiency detection, ML predictions, and Farm Digital Twin.
        </p>
        <Link href="/login" className="btn-lime w-full">Sign In</Link>
      </div>
    );
  }

  const riskChartData = brief
    ? [
        { metric: "Disease Risk %", value: brief.predictions.riskPredictions.diseaseRiskPct },
        { metric: "Pest Risk %", value: brief.predictions.riskPredictions.pestOutbreakRiskPct },
        { metric: "System Eff %", value: brief.predictions.waterBudget.systemEfficiencyPct },
      ]
    : [];

  return (
    <div className="space-y-4">
      <div className="card grid items-center gap-4 p-4 sm:grid-cols-12">
        <div className="space-y-1.5 sm:col-span-8">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#d1e3d6] bg-[#f4f9f5] px-3 py-1 text-xs font-bold text-[#15803d] dark:border-[#164028] dark:bg-[#000000] dark:text-[#A5F02F]">
            <Cpu className="h-3.5 w-3.5" />
            {brief?.engine || "ShetiSutra Central AI Intelligence Engine"}
          </span>
          <h1 className="text-xl font-bold text-[#0D2414] dark:text-white">
            AI Recommendations, Vision, Satellite &amp; Digital Twin
          </h1>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button type="button" onClick={loadBrief} disabled={loading} className="btn-lime min-h-0 py-2 text-xs">
              <Sparkles className="h-3.5 w-3.5" />
              {loading ? "Analyzing..." : "Refresh AI Intelligence"}
            </button>
          </div>
        </div>
        <div className="overflow-hidden rounded-md border border-[#d1e3d6] dark:border-[#164028] sm:col-span-4">
          <img src="/images/smart-greenhouse.jpg" alt="Smart farm AI analytics" className="h-28 w-full object-cover" />
        </div>
      </div>

      {briefError && (
        <div className="rounded-sm border border-rose-400 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
          {briefError}
        </div>
      )}

      {/* Sub-Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "brief" as const, label: "AI Recommendations", icon: Cpu },
            { id: "vision" as const, label: "Vision AI (Pest/Nutrient/Grade)", icon: Camera },
            { id: "satellite" as const, label: "Satellite & ML Predict", icon: Satellite },
            { id: "twin" as const, label: "Farm Digital Twin", icon: Sliders },
            { id: "schemes" as const, label: "Scheme Doc OCR & Memory", icon: FileCheck2 },
          ]
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-bold transition ${
                tab === t.id
                  ? "bg-[#A5F02F] text-[#000000]"
                  : "border border-[#d1e3d6] bg-white text-[#36503e] dark:border-[#164028] dark:bg-[#070B08] dark:text-[#C4D6CA]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: CENTRAL AI RECOMMENDATIONS + SPRAY + WATER BUDGET + ROTATION */}
      {tab === "brief" && brief && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#15803d] dark:text-[#A5F02F]">
                <Droplets className="h-4 w-4" />
                AI Water Budget
              </div>
              <div className="text-lg font-bold text-[#0D2414] dark:text-white">
                {brief.predictions.waterBudget.weeklyNetIrrigationLiters.toLocaleString()} L / week
              </div>
              <div className="text-[11px] text-[#52705b] dark:text-[#789582]">
                ET0 {brief.predictions.waterBudget.et0MmPerDay} mm/d • Shortage: {brief.predictions.waterBudget.shortageRisk}
              </div>
            </div>

            <div className="card p-4 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#15803d] dark:text-[#A5F02F]">
                <ShieldAlert className="h-4 w-4" />
                Smart Spraying Advisor
              </div>
              <div className="text-sm font-bold text-[#0D2414] dark:text-white">
                {brief.predictions.smartSprayingAdvisor.status}
              </div>
              <div className="text-[11px] text-[#36503e] dark:text-[#A7B9AC]">
                {pickL10n(brief.predictions.smartSprayingAdvisor.guidance, lang)}
              </div>
            </div>

            <div className="card p-4 space-y-1">
              <div className="text-xs font-bold text-[#15803d] dark:text-[#A5F02F]">AI Crop Rotation &amp; Intercrop</div>
              <ul className="list-disc pl-4 text-xs text-[#36503e] dark:text-[#A7B9AC]">
                {brief.predictions.rotationAndIntercropping.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
              AI Recommendations For Your Farm
            </h2>
            {brief.recommendations.map((rec) => (
              <div key={rec.id} className="card space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-sm bg-[#A5F02F] px-2.5 py-0.5 text-[10px] font-extrabold text-[#000000]">
                      {rec.category}
                    </span>
                    <span className="rounded-sm border border-[#d1e3d6] px-2.5 py-0.5 text-[10px] font-semibold text-[#52705b] dark:border-[#164028] dark:text-[#789582]">
                      {rec.dataSourceType}
                    </span>
                    <span className="text-[10px] text-[#52705b] dark:text-[#789582]">
                      Confidence: {rec.confidence} • {rec.createdAt.slice(0, 10)}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold uppercase text-[#19C765]">{rec.status}</span>
                </div>

                <p className="text-sm font-bold text-[#0D2414] dark:text-white">
                  {pickL10n(rec.recommendation, lang)}
                </p>
                <div className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
                  <strong>Reason:</strong> {rec.reason} | <strong>Data:</strong> {rec.supportingData}
                </div>
                {rec.correctionNote && (
                  <div className="text-xs text-amber-600 dark:text-amber-300">Farmer correction: {rec.correctionNote}</div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => speakText(pickL10n(rec.recommendation, lang), lang)}
                    className="btn-secondary min-h-0 px-3 py-1 text-xs"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Listen
                  </button>
                  <button type="button" onClick={() => actRec(rec.id, "completed")} className="btn-primary min-h-0 px-3 py-1 text-xs">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Complete
                  </button>
                  <button type="button" onClick={() => actRec(rec.id, "dismissed")} className="btn-secondary min-h-0 px-3 py-1 text-xs">
                    <XCircle className="h-3.5 w-3.5" />
                    Dismiss
                  </button>
                  <button type="button" onClick={() => setCorrectId(correctId === rec.id ? null : rec.id)} className="btn-secondary min-h-0 px-3 py-1 text-xs">
                    <Edit3 className="h-3.5 w-3.5" />
                    Correct
                  </button>
                </div>

                {correctId === rec.id && (
                  <div className="flex gap-2 pt-1">
                    <input value={correctNote} onChange={(e) => setCorrectNote(e.target.value)} placeholder="Enter field correction..." className="input h-9 min-h-0 flex-1 text-xs" />
                    <button type="button" onClick={() => actRec(rec.id, "corrected", correctNote)} className="btn-lime h-9 min-h-0 px-3 text-xs">
                      Save
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: ADVANCED COMPUTER VISION STUDIO */}
      {tab === "vision" && (
        <section className="card space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: "pest-weed" as const, label: "Pest & Weed Detection" },
                { id: "nutrient" as const, label: "Nutrient Deficiency (Leaf + Soil)" },
                { id: "harvest-maturity" as const, label: "Harvest Maturity Vision" },
                { id: "quality-grade" as const, label: "Harvest Quality Grading" },
              ]
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => { setVisionMode(m.id); setVisionResult(null); }}
                className={`rounded-sm px-3.5 py-1.5 text-xs font-bold ${
                  visionMode === m.id ? "bg-[#A5F02F] text-[#000000]" : "border border-[#d1e3d6] bg-[#f4f9f5] text-[#36503e] dark:border-[#164028] dark:bg-[#000000] dark:text-[#C4D6CA]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative h-24 overflow-hidden rounded-sm border border-[#164028]">
              <img src="/images/crop-doctor.jpg" alt="Crop Vision AI" className="h-full w-full object-cover opacity-70" />
              <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-[#A5F02F]" />
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/90 p-2.5 text-xs font-bold text-white">
                Vision AI Diagnostics
              </div>
            </div>
            <div className="relative h-24 overflow-hidden rounded-sm border border-[#164028]">
              <img src="/images/satellite-farm.jpg" alt="Sentinel-2 Satellite" className="h-full w-full object-cover opacity-70" />
              <div className="animate-scan-beam pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-[#19C765]" />
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/90 p-2.5 text-xs font-bold text-white">
                Sentinel-2 Satellite AI
              </div>
            </div>
            <div className="relative h-24 overflow-hidden rounded-sm border border-[#164028]">
              <img src="/images/agro-drone.jpg" alt="Drone & Spray Advisor" className="h-full w-full object-cover opacity-70" />
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/90 p-2.5 text-xs font-bold text-white">
                Spray &amp; Outbreak ML
              </div>
            </div>
            <div className="relative h-24 overflow-hidden rounded-sm border border-[#164028]">
              <img src="/images/smart-greenhouse.jpg" alt="Farm Digital Twin" className="h-full w-full object-cover opacity-70" />
              <div className="absolute inset-0 flex items-end bg-gradient-to-t from-black/90 p-2.5 text-xs font-bold text-white">
                Farm Digital Twin &amp; OCR
              </div>
            </div>
          </div>

          <form onSubmit={runVision} className="space-y-3">
            {visionMode === "nutrient" && (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <input type="number" step="1" placeholder="Nitrogen N (optional)" value={soilN} onChange={(e) => setSoilN(e.target.value)} className="input h-9 min-h-0 text-xs" />
                <input type="number" step="1" placeholder="Phosphorus P" value={soilP} onChange={(e) => setSoilP(e.target.value)} className="input h-9 min-h-0 text-xs" />
                <input type="number" step="1" placeholder="Potassium K" value={soilK} onChange={(e) => setSoilK(e.target.value)} className="input h-9 min-h-0 text-xs" />
                <input type="number" step="0.1" placeholder="Soil pH" value={soilPh} onChange={(e) => setSoilPh(e.target.value)} className="input h-9 min-h-0 text-xs" />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/*"
                onChange={async (e) => {
                  const chosen = e.target.files?.[0] || null;
                  setVisionResult(null);
                  setVisionError("");
                  if (!chosen) {
                    setVisionFile(null);
                    return;
                  }
                  const allowProduce = visionMode === "harvest-maturity" || visionMode === "quality-grade";
                  const guardErr = await validatePlantFarmImage(chosen, allowProduce);
                  if (guardErr) {
                    setVisionFile(null);
                    setVisionError(guardErr);
                    e.target.value = "";
                    return;
                  }
                  setVisionFile(chosen);
                }}
                className="input max-w-sm text-xs"
              />
              <button type="submit" disabled={!visionFile || visionLoading} className="btn-lime">
                <Camera className="h-4 w-4" />
                {visionLoading ? "Analyzing Image..." : "Run Computer Vision Model"}
              </button>
            </div>
          </form>

          {visionError && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
              {visionError}
            </div>
          )}

          {visionResult && (
            <div className="grid gap-3 rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-4 text-xs dark:border-[#143B25] dark:bg-[#0A120C] sm:grid-cols-2">
              {Object.entries(visionResult).map(([k, v]) => (
                <div key={k} className="rounded-xl border border-[#d1e3d6] bg-white p-3 dark:border-[#143B25] dark:bg-[#050805]">
                  <div className="text-[11px] font-bold uppercase text-[#15803d] dark:text-[#A5F02F]">{k}</div>
                  <div className="mt-1 text-xs text-[#0D2414] dark:text-white">
                    {typeof v === "object" && v !== null
                      ? pickL10n(v as L10n, lang) || JSON.stringify(v)
                      : String(v)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: SENTINEL-2 SATELLITE & PREDICTIVE ML */}
      {tab === "satellite" && !brief && (
        <div className="card p-6 text-center text-xs text-[#36503e] dark:text-[#A7B9AC]">
          {loading ? "Loading live Sentinel-2 satellite passes and ML predictions..." : "Tap 'Refresh AI Intelligence' above to load Sentinel-2 & ML analytics."}
        </div>
      )}
      {tab === "satellite" && brief && (
        <div className="space-y-4">
          <FieldNdviMap
            crop={brief.crop}
            avgNdvi={brief.satellite.measuredDroneNdvi ?? (brief.satellite.cropStressStatus === "Low" ? 0.72 : 0.56)}
            canopyPct={brief.satellite.cropStressStatus === "Low" ? 78 : 62}
            stressedPct={brief.predictions.riskPredictions.diseaseRiskPct > 50 ? 22 : 12}
            sourceLabel={`${brief.satellite.satelliteSource} • ${brief.satellite.telemetrySource}`}
          />

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="card space-y-3 lg:col-span-6">
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
              Sentinel-2 Satellite &amp; Open-Meteo Telemetry
            </h2>
            <p className="text-xs text-[#52705b] dark:text-[#789582]">
              {brief.satellite.satelliteSource} • {brief.satellite.telemetrySource}
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#143B25] dark:bg-[#0A120C]">
                <div className="text-[#52705b] dark:text-[#789582]">Crop Stress</div>
                <div className="font-bold text-[#15803d] dark:text-[#A5F02F]">{brief.satellite.cropStressStatus}</div>
              </div>
              <div className="rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#143B25] dark:bg-[#0A120C]">
                <div className="text-[#52705b] dark:text-[#789582]">Surface Soil Moisture</div>
                <div className="font-bold text-[#0D2414] dark:text-white">
                  {brief.satellite.telemetry.surfaceSoilMoistureVwc != null
                    ? `${brief.satellite.telemetry.surfaceSoilMoistureVwc} m³/m³`
                    : "External API offline"}
                </div>
              </div>
            </div>
            <div className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
              {brief.satellite.vegetationHealthNote}
            </div>
            {brief.satellite.sentinel2Scenes.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-[#0D2414] dark:text-white">Recent Sentinel-2 L2A Overpasses</div>
                {brief.satellite.sentinel2Scenes.map((s) => (
                  <div key={s.sceneId} className="flex justify-between rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] px-3 py-2 text-xs dark:border-[#143B25] dark:bg-[#0A120C]">
                    <span className="truncate font-mono text-[11px]">{s.sceneId}</span>
                    <span className="shrink-0 font-bold text-[#19C765]">{s.acquiredAt} ({s.cloudCoverPct}% cloud)</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card space-y-3 lg:col-span-6">
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
              ML Predictions ({brief.predictions.modelVersion})
            </h2>
            <div className="rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 text-xs dark:border-[#143B25] dark:bg-[#0A120C]">
              <div>
                <strong>Estimated Yield:</strong>{" "}
                <span className="text-[#15803d] dark:text-[#A5F02F] font-extrabold">
                  {brief.predictions.yieldPrediction.estimatedQtlPerAcre} qtl/acre
                </span>{" "}
                (Range: {brief.predictions.yieldPrediction.uncertaintyRangeQtl[0]}–{brief.predictions.yieldPrediction.uncertaintyRangeQtl[1]} qtl/ac)
              </div>
              <div className="mt-1 text-[#52705b] dark:text-[#789582]">
                {brief.predictions.marketTrendForecast.note}
              </div>
            </div>

            <ChartContainer
              config={{ value: { label: "Score %", color: "#19C765" } }}
              className="h-48 w-full"
            >
              <BarChart data={riskChartData}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="metric" tickLine={false} axisLine={false} />
                <YAxis tickLine={false} axisLine={false} width={32} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="value" fill="#19C765" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ChartContainer>
          </div>
        </div>
        </div>
      )}

      {/* TAB 4: FARM DIGITAL TWIN SIMULATOR */}
      {tab === "twin" && (
        <section className="card space-y-4">
          <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
            AI Farm Digital Twin — What-If Decision Simulator
          </h2>
          <form onSubmit={runTwin} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Test Crop</label>
              <select value={simCrop} onChange={(e) => setSimCrop(e.target.value)} className="input mt-1">
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Test Irrigation</label>
              <select value={simIrr} onChange={(e) => setSimIrr(e.target.value)} className="input mt-1">
                <option value="drip">Drip</option>
                <option value="sprinkler">Sprinkler</option>
                <option value="furrow">Furrow</option>
                <option value="flood">Flood</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Fertilizer Strategy</label>
              <select value={simFert} onChange={(e) => setSimFert(e.target.value)} className="input mt-1">
                <option value="split_soil_card">Split Dose (Soil Card)</option>
                <option value="standard">Standard Basal</option>
                <option value="organic_minimal">Organic Minimal</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Planting Shift (days)</label>
              <input type="number" value={simShift} onChange={(e) => setSimShift(Number(e.target.value))} className="input mt-1" />
            </div>
            <div>
              <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Budget (₹)</label>
              <input type="number" value={simBudget} onChange={(e) => setSimBudget(Number(e.target.value))} className="input mt-1" />
            </div>
            <div className="sm:col-span-2 lg:col-span-5">
              <button type="submit" disabled={twinLoading} className="btn-lime">
                {twinLoading ? "Simulating..." : "Simulate Digital Twin Outcome"}
              </button>
            </div>
          </form>

          {twinError && (
            <div className="rounded-sm border border-rose-400 bg-rose-50 px-3.5 py-2 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
              {twinError}
            </div>
          )}

          {twinRes && (
            <div className="grid gap-3 rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-4 text-xs dark:border-[#143B25] dark:bg-[#0A120C] md:grid-cols-3">
              {(["baseline", "simulated", "comparison"] as const).map((section) => {
                const obj = twinRes[section] as Record<string, unknown> | undefined;
                if (!obj) return null;
                return (
                  <div key={section} className="rounded-xl border border-[#d1e3d6] bg-white p-3.5 dark:border-[#143B25] dark:bg-[#050805]">
                    <div className="font-bold uppercase text-[#15803d] dark:text-[#A5F02F]">{section}</div>
                    <div className="mt-2 space-y-1 text-[#0D2414] dark:text-[#A7B9AC]">
                      {Object.entries(obj).map(([k, val]) => (
                        <div key={k} className="flex justify-between gap-2">
                          <span className="font-medium capitalize">{k.replace(/([A-Z])/g, " $1")}:</span>
                          <span className="text-right font-bold text-[#0D2414] dark:text-white">{String(val)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 5: GOVERNMENT SCHEME DOCUMENT OCR & AI KNOWLEDGE MEMORY */}
      {tab === "schemes" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="card space-y-3">
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
              Government Document OCR &amp; Scheme Readiness
            </h2>
            <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
              Upload Aadhaar, 7/12 Satbara, Bank Passbook, or Soil Health Card photo for instant document checklist verification.
            </p>
            <form onSubmit={runDocOcr} className="space-y-3">
              <input type="file" accept="image/*" onChange={(e) => setDocFile(e.target.files?.[0] || null)} className="input text-xs" />
              <button type="submit" disabled={!docFile} className="btn-lime w-full">Scan Document (OCR)</button>
            </form>
            {docError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/40 dark:text-rose-200">
                {docError}
              </div>
            )}
            {docRes && (
              <div className="space-y-2 rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-3.5 text-xs dark:border-[#143B25] dark:bg-[#0A120C]">
                {Object.entries(docRes).map(([k, v]) => (
                  <div key={k}>
                    <span className="font-bold text-[#15803d] dark:text-[#A5F02F]">{k}: </span>
                    <span className="text-[#0D2414] dark:text-white">{typeof v === "object" ? JSON.stringify(v) : String(v)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card space-y-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-[#19C765]" />
              <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">Persistent Farm Knowledge Memory</h2>
            </div>
            <form onSubmit={saveMemory} className="space-y-2.5 text-xs">
              <div>
                <label className="font-bold text-[#36503e] dark:text-[#A7B9AC]">Soil &amp; Fertilizer History</label>
                <textarea value={soilNotes} onChange={(e) => setSoilNotes(e.target.value)} rows={2} className="input mt-1" />
              </div>
              <div>
                <label className="font-bold text-[#36503e] dark:text-[#A7B9AC]">Past Disease Observations</label>
                <textarea value={diseaseNotes} onChange={(e) => setDiseaseNotes(e.target.value)} rows={2} className="input mt-1" />
              </div>
              <div>
                <label className="font-bold text-[#36503e] dark:text-[#A7B9AC]">Previous Harvest &amp; Profit Notes</label>
                <textarea value={harvestNotes} onChange={(e) => setHarvestNotes(e.target.value)} rows={2} className="input mt-1" />
              </div>
              <button type="submit" className="btn-primary w-full">Save AI Memory</button>
              {memSaved && <div className="font-bold text-[#15803d] dark:text-[#A5F02F]">{memSaved}</div>}
              {memError && <div className="font-bold text-rose-400">{memError}</div>}
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
