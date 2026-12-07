"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sprout,
  CloudSun,
  Droplets,
  IndianRupee,
  Bell,
  FileText,
  ArrowUpRight,
  Mic,
  MapPin,
  SlidersHorizontal,
  RefreshCw,
  Cpu,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  CheckCircle2,
  Calculator,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { CROPS, L10n, pickL10n, UI_TEXT } from "@/lib/i18n";
import { openPrintableFarmReport } from "@/lib/report";
import { saveSnapshot } from "@/lib/offline";
import { GrowthStage, PlantGrowthWidget } from "@/components/PlantGrowthWidget";
import { FarmCharts } from "@/components/FarmCharts";
import { SeedToHarvestHero } from "@/components/SeedToHarvestHero";

interface OverviewData {
  hasData?: boolean;
  healthScore?: number | null;
  status?: L10n;
}

interface FinanceSummary {
  hasData?: boolean;
  income?: number;
  expense?: number;
  profit?: number;
}

interface WeatherSummary {
  current?: { tempC?: number; label?: L10n };
  days?: { date?: string; rainMm?: number; tempMax?: number }[];
  alerts?: { level: string; text: L10n }[];
  sprayWindow?: { suitable: boolean; advice: L10n };
}

interface IrrigationSchedule {
  litersPerIrrigation?: number;
  schedule?: { date: string; liters: number }[];
}

interface FarmTask {
  id: number;
  crop: string;
  category: string;
  title: L10n;
  dueDate: string;
  status: string;
}

interface AutomationResult {
  crop: string;
  autoStage: GrowthStage;
  nextStage?: GrowthStage;
  progressPct: number;
  daysRemaining: number;
  expectedHarvestDate: string;
  wateringRecommendation?: L10n;
  fertilizerRecommendation?: L10n;
  rainSkippedIrrigation: boolean;
  needsWaterToday: boolean;
  needsFertilizerSoon: boolean;
  tasks: FarmTask[];
}

interface AiBriefSummary {
  predictions?: {
    yieldPrediction?: { estimatedQtlPerAcre?: number; uncertaintyRangeQtl?: [number, number] };
    riskPredictions?: { diseaseRiskPct?: number; pestOutbreakRiskPct?: number };
    smartSprayingAdvisor?: { status?: string; guidance?: L10n };
    rotationAndIntercropping?: string[];
  };
  satellite?: { cropStressStatus?: string };
  recommendations?: { id: number; category: string; recommendation: L10n; suggestedAction?: string }[];
}

const SIM_CROP_BENCH: Record<string, { qtlPerAc: number; avgPrice: number; waterLPerDay: number }> = {
  onion: { qtlPerAc: 110, avgPrice: 1950, waterLPerDay: 9500 },
  sugarcane: { qtlPerAc: 420, avgPrice: 325, waterLPerDay: 14000 },
  tomato: { qtlPerAc: 145, avgPrice: 1550, waterLPerDay: 10500 },
  cotton: { qtlPerAc: 14, avgPrice: 7350, waterLPerDay: 8500 },
  soybean: { qtlPerAc: 11, avgPrice: 4680, waterLPerDay: 6500 },
  grape: { qtlPerAc: 95, avgPrice: 5600, waterLPerDay: 11000 },
  wheat: { qtlPerAc: 22, avgPrice: 2650, waterLPerDay: 7200 },
};

const DAILY_TIPS: L10n[] = [
  {
    en: "Tip of the Day: Irrigate early morning (5–8 AM) or dusk to cut evaporation losses by up to 28%.",
    hi: "आज की सलाह: सुबह 5–8 बजे या शाम को सिंचाई करने से वाष्पीकरण से पानी का नुकसान 28% तक कम होता है।",
    mr: "आजची टीप: सकाळी ५–८ किंवा संध्याकाळी पाणी दिल्यास बाष्पीभवन २८% पर्यंत कमी होते.",
  },
  {
    en: "Pro Tip: Save your 7/12 Satbara & Aadhaar once in Schemes Vault — all Govt application forms auto-fill instantly.",
    hi: "प्रो टिप: योजना वॉल्ट में 7/12 व आधार एक बार सहेजें — हर सरकारी योजना का फॉर्म अपने आप भरेगा।",
    mr: "महत्त्वाची टीप: ७/१२ व आधार एकदाच योजना व्हॉल्टमध्ये जतन करा — सर्व सरकारी अर्ज आपोआप भरतील.",
  },
  {
    en: "Mandi Insight: Grading & shade-curing onions for 10 days raises APMC realization by 10–15% without extra inputs.",
    hi: "मंडी टिप: प्याज की छँटाई और 10 दिन छाया में सुखाने से मंडी में 10–15% बेहतर भाव मिलता है।",
    mr: "बाजार टीप: कांद्याची प्रतवारी व १० दिवस सावलीत सुकवणी केल्यास १०–१५% जास्त भाव मिळतो.",
  },
];

export default function DashboardPage() {
  const { farmer, token, lang, refreshProfile, refreshPending } = useAuth();
  const [analytics, setAnalytics] = useState<OverviewData | null>(null);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);
  const [weather, setWeather] = useState<WeatherSummary | null>(null);
  const [irrPlan, setIrrPlan] = useState<IrrigationSchedule | null>(null);
  const [auto, setAuto] = useState<AutomationResult | null>(null);
  const [aiBrief, setAiBrief] = useState<AiBriefSummary | null>(null);
  const [tasks, setTasks] = useState<FarmTask[]>([]);

  const [showQuickEdit, setShowQuickEdit] = useState(false);
  const [quickCrop, setQuickCrop] = useState(farmer?.primaryCrop || "onion");
  const [quickAcres, setQuickAcres] = useState(farmer?.farmAreaAcres ?? 2);
  const [quickSoil, setQuickSoil] = useState(farmer?.soilType || "loam");
  const [quickMethod, setQuickMethod] = useState(farmer?.irrigationMethod || "drip");
  const [autoSyncing, setAutoSyncing] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [tipIndex, setTipIndex] = useState(0);
  const [simCrop, setSimCrop] = useState(farmer?.primaryCrop || "onion");
  const [simAcres, setSimAcres] = useState(farmer?.farmAreaAcres ?? 2.5);
  const [simUseDrip, setSimUseDrip] = useState(true);

  useEffect(() => {
    const id = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % DAILY_TIPS.length);
    }, 6500);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!farmer) return;
    setQuickCrop(farmer.primaryCrop || "onion");
    setQuickAcres(farmer.farmAreaAcres ?? 2);
    setQuickSoil(farmer.soilType || "loam");
    setQuickMethod(farmer.irrigationMethod || "drip");
  }, [farmer]);

  const syncAllAutomatically = async (
    cropVal: string,
    acresVal: number,
    soilVal: string,
    methodVal: string,
    latVal: number,
    lonVal: number
  ) => {
    if (!token) return;
    setAutoSyncing(true);
    setAiLoading(true);
    try {
      const [analyticsRes, financeRes, weatherRes, autoRes, irrRes, aiRes] = await Promise.all([
        apiRequest<OverviewData>("/api/analytics/overview", { cacheKey: "analytics_overview" }).catch(() => null),
        apiRequest<FinanceSummary>(`/api/finance/summary?acres=${acresVal}`, { cacheKey: "finance_summary" }).catch(() => null),
        apiRequest<WeatherSummary>(
          `/api/weather/forecast?latitude=${latVal}&longitude=${lonVal}&crop=${cropVal}`,
          { cacheKey: "weather" }
        ).catch(() => null),
        apiRequest<AutomationResult>("/api/advisory/automation/run", {
          method: "POST",
          body: JSON.stringify({
            crop: cropVal,
            sowingDate: farmer?.sowingDate || null,
            soil: soilVal,
            method: methodVal,
            district: farmer?.district || "",
            rainMm: null,
            tempMax: null,
          }),
        }).catch(() => null),
        apiRequest<IrrigationSchedule>(
          `/api/irrigation/plan?crop=${cropVal}&soil=${soilVal}&acres=${acresVal}&method=${methodVal}&rainMm=0`,
          { cacheKey: "irrigation_plan" }
        ).catch(() => null),
        apiRequest<AiBriefSummary>("/api/ai/intelligence/brief", {
          method: "POST",
          body: JSON.stringify({
            crop: cropVal,
            soil: soilVal,
            irrigationMethod: methodVal,
            acres: acresVal,
            latitude: latVal,
            longitude: lonVal,
            stage: "vegetative",
          }),
        }).catch(() => null),
      ]);

      if (analyticsRes) setAnalytics(analyticsRes);
      if (financeRes) setFinance(financeRes);
      if (weatherRes) setWeather(weatherRes);
      if (autoRes) {
        setAuto(autoRes);
        setTasks(autoRes.tasks || []);
        saveSnapshot("farm_automation", autoRes);
      }
      if (irrRes) setIrrPlan(irrRes);
      if (aiRes) setAiBrief(aiRes);
    } finally {
      setAiLoading(false);
      setAutoSyncing(false);
    }
  };

  useEffect(() => {
    if (!token || !farmer) return;
    syncAllAutomatically(
      farmer.primaryCrop || "onion",
      farmer.farmAreaAcres ?? 2,
      farmer.soilType || "loam",
      farmer.irrigationMethod || "drip",
      farmer.latitude ?? 18.1517,
      farmer.longitude ?? 74.5773
    );
  }, [token, farmer?.id]);

  // Single quick change -> saves & auto-runs AI immediately without complex multi-page forms
  const applyQuickFarmChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setAutoSyncing(true);
    try {
      await apiRequest("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          primaryCrop: quickCrop,
          activeCrops: quickCrop,
          farmAreaAcres: quickAcres,
          soilType: quickSoil,
          irrigationMethod: quickMethod,
        }),
      });
      await refreshProfile();
      await apiRequest("/api/advisory/automation/setup", {
        method: "POST",
        body: JSON.stringify({
          crop: quickCrop,
          sowingDate: farmer?.sowingDate || null,
          soil: quickSoil,
          method: quickMethod,
          plantingMethod: farmer?.plantingMethod || "transplanting",
          rainMm: weather?.days?.[0]?.rainMm ?? null,
        }),
      });
      await syncAllAutomatically(
        quickCrop,
        quickAcres,
        quickSoil,
        quickMethod,
        farmer?.latitude ?? 18.1517,
        farmer?.longitude ?? 74.5773
      );
      setShowQuickEdit(false);
    } finally {
      setAutoSyncing(false);
    }
  };

  const openChat = () => {
    window.dispatchEvent(new CustomEvent("shetisutra:open-chat"));
  };

  const toggleTask = async (task: FarmTask) => {
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    await mutateWithOfflineQueue(
      `/api/advisory/tasks/${task.id}`,
      "PUT",
      { status: nextStatus },
      `Task -> ${nextStatus}`
    );
    refreshPending();
  };

  const handleWaterNow = async () => {
    const plan = await apiRequest<{ litersPerIrrigation: number; litersSavedVsFlood: number }>(
      `/api/irrigation/plan?crop=${quickCrop}&soil=${quickSoil}&acres=${quickAcres}&method=${quickMethod}&stage=${auto?.autoStage || "vegetative"}`
    );
    await mutateWithOfflineQueue(
      "/api/irrigation/logs",
      "POST",
      {
        crop: quickCrop,
        method: quickMethod,
        litersApplied: plan.litersPerIrrigation,
        litersSaved: plan.litersSavedVsFlood,
        skippedDueToRain: false,
        note: "Watered from Dashboard",
        irrigatedOn: new Date().toISOString().slice(0, 10),
      },
      `Watered ${quickCrop}`
    );
    const waterTask = tasks.find((t) => t.category === "irrigation" && t.status !== "completed");
    if (waterTask) await toggleTask(waterTask);
    refreshPending();
  };

  const handleFertilizeNow = async () => {
    const fertTask = tasks.find((t) => t.category === "nutrition" && t.status !== "completed");
    if (fertTask) {
      await toggleTask(fertTask);
    } else {
      await mutateWithOfflineQueue(
        "/api/advisory/tasks",
        "POST",
        {
          crop: quickCrop,
          category: "nutrition",
          title: "Applied fertilizer dose",
          detail: "Logged from Dashboard",
          dueDate: new Date().toISOString().slice(0, 10),
        },
        "Fertilizer logged"
      );
      refreshPending();
    }
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysTasks = tasks.filter((t) => t.dueDate <= todayStr);

  return (
    <div className="space-y-5">
      {/* 1. Real-App Command Hero with Live Readiness Telemetry & Interactive Pulse Widget */}
      <section className="relative overflow-hidden rounded-md border border-[#164028] bg-black p-5 text-white shadow-xl sm:p-8">
        <img
          src="/images/hero-farm.jpg"
          alt="Lush green Maharashtra agriculture field"
          className="animate-ken-burns pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/95 via-black/80 to-black/50" />

        <div className="relative z-10 grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="space-y-3.5 lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-sm border border-[#19C765]/60 bg-[#050805] px-3 py-1 text-xs font-bold text-[#A5F02F]">
              <Sprout className="h-3.5 w-3.5" />
              {auto
                ? `${pickL10n({ en: "AI Auto-Pilot On", hi: "AI ऑटो-पायलट चालू", mr: "AI ऑटो-पायलट सुरू" }, lang)} • ${auto.autoStage} (${auto.progressPct}%)`
                : pickL10n({ en: "Sustaining Earth • Smart Farming", hi: "स्मार्ट कृषि साथी", mr: "स्मार्ट शेती साथी" }, lang)}
            </span>

            <h1 className="text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              {pickL10n(
                {
                  en: "Grow Smarter with Real-Time Farm Intelligence",
                  hi: "स्मार्ट तकनीक से समृद्ध खेती बढ़ाएँ",
                  mr: "स्मार्ट तंत्रज्ञानाने शेतीची नवी प्रगती",
                },
                lang
              )}
            </h1>

            <p className="max-w-xl text-xs leading-relaxed text-[#C4D6CA] sm:text-sm">
              {pickL10n(
                {
                  en: "All-in-one Marathi, Hindi & English agritech command center: AI leaf doctor, location weather, AI mandi prices, automated alerts, and profile-saved scheme forms.",
                  hi: "मराठी, हिंदी व अंग्रेज़ी में आपका संपूर्ण कृषि साथी: AI रोग जाँच, शहर का मौसम, AI मंडी भाव, स्वचालित अलर्ट व सरकारी योजना ऑटो-फ़िल।",
                  mr: "मराठी, हिंदी व इंग्रजीत संपूर्ण शेती व्यासपीठ: AI पीक तपासणी, ठिकाणाचे हवामान, AI बाजारभाव, स्वयंचलित अलर्ट व सरकारी योजना ऑटो-फिल.",
                },
                lang
              )}
            </p>

            {farmer && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-white">
                <span className="rounded-sm border border-white/15 bg-[#070B08] px-3 py-1 font-bold">{farmer.name}</span>
                <span className="inline-flex items-center gap-1 rounded-sm border border-white/15 bg-[#070B08] px-3 py-1">
                  <MapPin className="h-3 w-3 text-[#A5F02F]" />
                  {[farmer.village, farmer.district || "Pune"].filter(Boolean).join(", ")}
                </span>
                <span className="rounded-sm border border-white/15 bg-[#070B08] px-3 py-1">{farmer.farmAreaAcres ?? 2} acres</span>
                <span className="rounded-sm border border-white/15 bg-[#070B08] px-3 py-1 font-bold capitalize text-[#A5F02F]">
                  {farmer.primaryCrop || "onion"}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              {!farmer ? (
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center gap-2 rounded-sm bg-[#A5F02F] pl-4 pr-1.5 text-xs font-extrabold text-[#050805] shadow-lg transition hover:bg-[#b7f655]"
                >
                  <span>{pickL10n({ en: "Login / Register", hi: "लॉगिन / रजिस्टर", mr: "लॉगिन / नोंदणी" }, lang)}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[#050805] text-white">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={openChat}
                  className="inline-flex h-10 items-center gap-2 rounded-sm bg-[#A5F02F] pl-4 pr-1.5 text-xs font-extrabold text-[#050805] shadow-lg transition hover:bg-[#b7f655]"
                >
                  <Mic className="h-3.5 w-3.5" />
                  <span>{pickL10n({ en: "Ask Marathi/Hindi AI", hi: "बोलकर पूछें", mr: "मराठीत बोला" }, lang)}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[#050805] text-white">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </button>
              )}

              <Link
                href="/ai"
                className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-[#19C765]/50 bg-[#050805] px-4 text-xs font-bold text-[#A5F02F] hover:bg-[#0D1A10]"
              >
                <Cpu className="h-3.5 w-3.5" />
                {pickL10n({ en: "AI Tools", hi: "AI टूल्स", mr: "AI साधने" }, lang)}
              </Link>

              {token && (
                <button
                  type="button"
                  onClick={() => setShowQuickEdit((v) => !v)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-white/25 bg-[#050805] px-4 text-xs font-bold text-white hover:border-[#A5F02F]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#A5F02F]" />
                  {pickL10n({ en: "Change Crop", hi: "फसल बदलें", mr: "पीक बदला" }, lang)}
                </button>
              )}

              {farmer && (
                <button
                  type="button"
                  onClick={() => openPrintableFarmReport({ farmer, lang, analytics, finance, tasks })}
                  className="inline-flex h-10 items-center gap-1.5 rounded-sm border border-white/25 bg-[#050805] px-4 text-xs font-semibold text-white hover:border-white"
                >
                  <FileText className="h-3.5 w-3.5" />
                  PDF
                </button>
              )}
            </div>

            {showQuickEdit && token && (
              <form
                onSubmit={applyQuickFarmChange}
                className="grid gap-2 rounded-md border border-[#164028] bg-[#070B08] p-3 sm:grid-cols-5"
              >
                <select value={quickCrop} onChange={(e) => setQuickCrop(e.target.value)} className="input h-9 min-h-0 text-xs">
                  {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
                </select>
                <input type="number" step="0.25" min="0.1" value={quickAcres} onChange={(e) => setQuickAcres(Number(e.target.value))} className="input h-9 min-h-0 text-xs" />
                <select value={quickSoil} onChange={(e) => setQuickSoil(e.target.value)} className="input h-9 min-h-0 text-xs">
                  <option value="loam">Loam</option>
                  <option value="black_cotton">Black Cotton</option>
                  <option value="clay">Clay</option>
                  <option value="red">Red</option>
                  <option value="sandy">Sandy</option>
                </select>
                <select value={quickMethod} onChange={(e) => setQuickMethod(e.target.value)} className="input h-9 min-h-0 text-xs">
                  <option value="drip">Drip</option>
                  <option value="sprinkler">Sprinkler</option>
                  <option value="furrow">Furrow</option>
                  <option value="flood">Flood</option>
                </select>
                <button type="submit" disabled={autoSyncing} className="btn-lime h-9 min-h-0 px-3 text-xs">
                  <RefreshCw className={`h-3.5 w-3.5 ${autoSyncing ? "animate-spin" : ""}`} />
                  Auto-Update
                </button>
              </form>
            )}
          </div>

          {/* Interactive Live Command Pulse Panel (Real-app hero visual anchor) */}
          <div className="lg:col-span-5">
            <div className="rounded-md border border-[#19C765]/40 bg-[#070E09]/92 p-4 backdrop-blur-md space-y-3 shadow-2xl">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#A5F02F]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {pickL10n({ en: "Live Farm Pulse", hi: "लाइव खेत पल्स", mr: "थेट शेत स्थिती" }, lang)}
                </span>
                <span className="inline-flex items-center gap-1 rounded-sm bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                  <CheckCircle2 className="h-3 w-3" />
                  {analytics?.healthScore ? `Score ${analytics.healthScore}%` : "AI Active"}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <Link href="/weather" className="rounded-sm border border-[#163621] bg-black/80 p-2.5 hover:border-[#A5F02F] transition">
                  <div className="text-[10px] text-[#789582]">Weather &amp; Spray</div>
                  <div className="mt-0.5 text-sm font-extrabold text-white">
                    {weather?.current?.tempC != null ? `${weather.current.tempC}°C` : "28°C"} •{" "}
                    <span className="text-[#19C765]">
                      {weather?.sprayWindow?.suitable ? "Safe Spray" : "Check City"}
                    </span>
                  </div>
                </Link>

                <Link href="/marketplace" className="rounded-sm border border-[#163621] bg-black/80 p-2.5 hover:border-[#A5F02F] transition">
                  <div className="text-[10px] text-[#789582]">AI Mandi Check</div>
                  <div className="mt-0.5 flex items-center gap-1 text-sm font-extrabold text-[#A5F02F]">
                    <TrendingUp className="h-3.5 w-3.5" />
                    {pickL10n({ en: "Live AI Rates", hi: "AI भाव देखें", mr: "AI भाव पहा" }, lang)}
                  </div>
                </Link>

                <Link href="/schemes" className="rounded-sm border border-[#163621] bg-black/80 p-2.5 hover:border-[#A5F02F] transition">
                  <div className="text-[10px] text-[#789582]">Profile Doc Vault</div>
                  <div className="mt-0.5 flex items-center gap-1 text-sm font-extrabold text-white">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#A5F02F]" />
                    {farmer?.surveyOrGatNumber || farmer?.aadhaarMasked
                      ? "Docs Synced ✓"
                      : pickL10n({ en: "Save 7/12 & IDs", hi: "कागज़ सहेजें", mr: "७/१२ जतन करा" }, lang)}
                  </div>
                </Link>

                <Link href="/irrigation" className="rounded-sm border border-[#163621] bg-black/80 p-2.5 hover:border-[#A5F02F] transition">
                  <div className="text-[10px] text-[#789582]">Today&apos;s Tasks</div>
                  <div className="mt-0.5 text-sm font-extrabold text-white">
                    {todaysTasks.length} {pickL10n({ en: "Scheduled", hi: "निर्धारित", mr: "नियोजित" }, lang)}
                  </div>
                </Link>
              </div>

              {/* Rotating Pro Tip Strip */}
              <button
                type="button"
                onClick={() => setTipIndex((prev) => (prev + 1) % DAILY_TIPS.length)}
                className="w-full rounded-sm border border-[#163621] bg-[#040805] p-2.5 text-left text-[11px] leading-relaxed text-[#C4D6CA] hover:border-[#19C765] transition"
              >
                <span className="font-bold text-[#A5F02F]">💡 </span>
                {pickL10n(DAILY_TIPS[tipIndex], lang)}
              </button>
            </div>
          </div>
        </div>

        {/* Animated Seed-to-Harvest Farm Lifecycle inside Hero Section */}
        <div className="relative z-10">
          <SeedToHarvestHero crop={quickCrop} lang={lang} />
        </div>
      </section>

      {/* 2. Live Plant Care + Simple Key Status + AI Farm Intelligence (matched column heights, zero gap) */}
      <section className="grid gap-4 lg:grid-cols-12 lg:items-stretch">
        <div className="lg:col-span-6">
          <PlantGrowthWidget
            crop={quickCrop}
            stage={auto?.autoStage || "vegetative"}
            nextStage={auto?.nextStage || "flowering"}
            progressPct={auto?.progressPct ?? 35}
            daysRemaining={auto?.daysRemaining ?? null}
            expectedHarvestDate={auto?.expectedHarvestDate ?? null}
            wateringRec={auto?.wateringRecommendation}
            fertilizerRec={auto?.fertilizerRecommendation}
            needsWater={auto?.needsWaterToday ?? false}
            needsFertilizer={auto?.needsFertilizerSoon ?? false}
            rainSkip={auto?.rainSkippedIrrigation ?? false}
            lang={lang}
            onWaterNow={handleWaterNow}
            onFertilizeNow={handleFertilizeNow}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-6">
          {/* Clean Live Farm Readouts */}
          <div className="grid grid-cols-3 gap-3">
            <div className="card flex items-center gap-2.5 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#A5F02F] text-[#050805]">
                <Droplets className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#4b6352] dark:text-[#A7B9AC]">
                  {pickL10n({ en: "Water Plan", hi: "सिंचाई", mr: "पाणी" }, lang)}
                </div>
                <div className="truncate text-sm font-bold text-[#0D2414] dark:text-white">
                  {irrPlan?.litersPerIrrigation ? `${irrPlan.litersPerIrrigation.toLocaleString()} L` : "Auto"}
                </div>
              </div>
            </div>

            <div className="card flex items-center gap-2.5 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#A5F02F] text-[#050805]">
                <CloudSun className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#4b6352] dark:text-[#A7B9AC]">
                  {pickL10n({ en: "Temp", hi: "तापमान", mr: "तापमान" }, lang)}
                </div>
                <div className="truncate text-sm font-bold text-[#0D2414] dark:text-white">
                  {weather?.current?.tempC != null ? `${weather.current.tempC}°C` : "GPS Live"}
                </div>
              </div>
            </div>

            <div className="card flex items-center gap-2.5 p-3.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#eef6f0] text-[#15803d] dark:bg-[#143B25] dark:text-[#A5F02F]">
                <IndianRupee className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#4b6352] dark:text-[#A7B9AC]">
                  {pickL10n({ en: "Net Profit", hi: "मुनाफा", mr: "नफा" }, lang)}
                </div>
                <div className="truncate text-sm font-bold text-[#15803d] dark:text-[#A5F02F]">
                  {finance?.hasData ? `₹${(finance.profit ?? 0).toLocaleString()}` : "₹0"}
                </div>
              </div>
            </div>
          </div>

          {/* ShetiSutra Central AI Intelligence Card (stretches cleanly to align bottom with PlantGrowthWidget) */}
          <div className="card flex flex-1 flex-col justify-between gap-3 p-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#A5F02F] text-[#050805]">
                    <Cpu className="h-4 w-4" />
                  </div>
                  <h2 className="text-base font-bold text-[#0D2414] dark:text-white">
                    {pickL10n({ en: "AI Farm Intelligence", hi: "AI खेत बुद्धिमत्ता", mr: "AI शेत बुद्धिमत्ता" }, lang)}
                  </h2>
                </div>
                <Link
                  href="/ai"
                  className="inline-flex items-center gap-1 rounded-sm bg-[#A5F02F] px-3.5 py-1.5 text-xs font-bold text-[#050805] hover:bg-[#b7f655]"
                >
                  {pickL10n({ en: "Open AI Tools →", hi: "AI टूल्स →", mr: "AI साधने →" }, lang)}
                </Link>
              </div>

              {!token ? (
                <p className="rounded-sm border border-[#d1e3d6] bg-[#f4f9f5] p-3.5 text-xs text-[#36503e] dark:border-[#164028] dark:bg-[#050805] dark:text-[#A7B9AC]">
                  {pickL10n(
                    {
                      en: "Use Login above to unlock live AI yield, satellite NDVI, pest risk, and spray predictions for your plots.",
                      hi: "अपने खेत के AI उत्पादन, सैटेलाइट NDVI, रोग जोखिम व स्प्रे पूर्वानुमान के लिए ऊपर लॉगिन करें।",
                      mr: "तुमच्या शेतातील AI उत्पादन, उपग्रह NDVI, रोग धोका व फवारणी माहितीसाठी वर लॉगिन करा.",
                    },
                    lang
                  )}
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-sm border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#164028] dark:bg-[#050805]">
                    <div className="text-xs font-semibold text-[#4b6352] dark:text-[#A7B9AC]">ML Yield Est.</div>
                    <div className="mt-1 text-sm font-bold text-[#15803d] dark:text-[#A5F02F]">
                      {aiBrief?.predictions?.yieldPrediction?.estimatedQtlPerAcre
                        ? `${aiBrief.predictions.yieldPrediction.estimatedQtlPerAcre} qtl/ac`
                        : aiLoading
                        ? "Analyzing..."
                        : "Ready in AI Tools"}
                    </div>
                  </div>
                  <div className="rounded-sm border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#164028] dark:bg-[#050805]">
                    <div className="text-xs font-semibold text-[#4b6352] dark:text-[#A7B9AC]">Disease / Pest Risk</div>
                    <div className="mt-1 text-sm font-bold text-[#0D2414] dark:text-white">
                      {aiBrief?.predictions?.riskPredictions
                        ? `${aiBrief.predictions.riskPredictions.diseaseRiskPct}% / ${aiBrief.predictions.riskPredictions.pestOutbreakRiskPct}%`
                        : aiLoading
                        ? "Scanning..."
                        : "Low"}
                    </div>
                  </div>
                  <div className="rounded-sm border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#164028] dark:bg-[#050805]">
                    <div className="text-xs font-semibold text-[#4b6352] dark:text-[#A7B9AC]">Spray Window</div>
                    <div className="mt-1 truncate text-sm font-bold text-[#19C765]">
                      {aiBrief?.predictions?.smartSprayingAdvisor?.status || (aiLoading ? "Checking..." : "READY")}
                    </div>
                  </div>
                  <div className="rounded-sm border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#164028] dark:bg-[#050805]">
                    <div className="text-xs font-semibold text-[#4b6352] dark:text-[#A7B9AC]">Satellite Stress</div>
                    <div className="mt-1 truncate text-sm font-bold text-[#0D2414] dark:text-white">
                      {aiBrief?.satellite?.cropStressStatus || "Normal"}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {token && aiBrief?.recommendations?.[0] && (
              <div className="rounded-sm border border-[#d1e3d6] bg-[#eef6f0] p-3 text-xs dark:border-[#164028] dark:bg-[#070B08]">
                <div className="font-bold text-[#15803d] dark:text-[#A5F02F]">
                  {aiBrief.recommendations[0].category}
                </div>
                <p className="mt-0.5 leading-relaxed text-[#0D2414] dark:text-white">
                  {pickL10n(aiBrief.recommendations[0].recommendation, lang)}
                </p>
              </div>
            )}

            {token && aiBrief?.predictions?.smartSprayingAdvisor?.guidance && (
              <div className="rounded-sm border border-[#d1e3d6] bg-[#f4f9f5] p-3 text-xs text-[#36503e] dark:border-[#164028] dark:bg-[#050805] dark:text-[#A7B9AC]">
                <span className="font-bold text-[#15803d] dark:text-[#19C765]">Spray Advisory: </span>
                {pickL10n(aiBrief.predictions.smartSprayingAdvisor.guidance, lang)}
              </div>
            )}

            {weather?.alerts?.[0] && (
              <div className="flex items-center gap-1.5 rounded-sm bg-amber-100/80 px-3 py-2 text-xs font-semibold text-amber-950 dark:bg-amber-950/50 dark:text-amber-200">
                <Bell className="h-3.5 w-3.5 shrink-0" />
                <span>{pickL10n(weather.alerts[0].text, lang)}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Shadcn UI Graphs */}
      <FarmCharts
        weatherDays={weather?.days}
        irrigationSchedule={irrPlan?.schedule}
        income={finance?.income}
        expense={finance?.expense}
        profit={finance?.profit}
        lang={lang}
      />

      {/* 4. Interactive Farmer Profit, Water & Yield Gain Simulator */}
      {(() => {
        const bench = SIM_CROP_BENCH[simCrop] || SIM_CROP_BENCH.onion;
        const estYield = Math.round(bench.qtlPerAc * simAcres * (simUseDrip ? 1.18 : 1.0));
        const extraIncome = Math.round(bench.qtlPerAc * simAcres * bench.avgPrice * (simUseDrip ? 0.18 : 0.08));
        const litersSavedDay = simUseDrip ? Math.round(bench.waterLPerDay * simAcres * 0.45) : 0;
        return (
          <section className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#A5F02F]">
                  <Calculator className="h-3.5 w-3.5" />
                  {pickL10n(
                    {
                      en: "Interactive Farm Gain Calculator",
                      hi: "किसान लाभ व पानी बचत कैलकुलेटर",
                      mr: "शेतकरी उत्पन्न व पाणी बचत गणित",
                    },
                    lang
                  )}
                </span>
                <h2 className="text-lg font-extrabold text-[#0D2414] dark:text-white">
                  {pickL10n(
                    {
                      en: "See How Much Water & Extra Harvest Income You Can Unlock",
                      hi: "जानें स्मार्ट सिंचाई व सही सलाह से कितनी पानी बचत व अतिरिक्त कमाई होगी",
                      mr: "तुमच्या एकरावर किती पाणी व जादा उत्पन्न वाढू शकते ते पहा",
                    },
                    lang
                  )}
                </h2>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
              <div className="grid gap-3 sm:grid-cols-3 lg:col-span-6">
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#4b6352] dark:text-[#A7B9AC]">Crop</label>
                  <select className="input h-10 text-xs" value={simCrop} onChange={(e) => setSimCrop(e.target.value)}>
                    {Object.keys(SIM_CROP_BENCH).map((cid) => (
                      <option key={cid} value={cid} className="capitalize">
                        {cid.toUpperCase()}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-bold text-[#4b6352] dark:text-[#A7B9AC]">
                    Land: <strong className="text-[#A5F02F]">{simAcres} Acres</strong>
                  </label>
                  <input
                    type="range"
                    min={0.5}
                    max={20}
                    step={0.5}
                    value={simAcres}
                    onChange={(e) => setSimAcres(Number(e.target.value))}
                    className="mt-2 w-full accent-[#A5F02F]"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setSimUseDrip((v) => !v)}
                    className={`h-10 w-full rounded-md border px-3 text-xs font-extrabold transition ${
                      simUseDrip
                        ? "border-[#A5F02F] bg-[#A5F02F] text-black"
                        : "border-[#163621] bg-[#070B08] text-[#C4D6CA]"
                    }`}
                  >
                    {simUseDrip ? "Smart Drip + AI: ON" : "Flood Mode (Switch to Drip)"}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 lg:col-span-6">
                <div className="rounded-md border border-[#164028] bg-[#f4f9f5] p-3 text-center dark:bg-[#050805]">
                  <div className="text-[10px] font-bold uppercase text-[#789582]">Est. Harvest</div>
                  <div className="mt-0.5 text-lg font-black text-[#0D2414] dark:text-white">{estYield.toLocaleString()} qtl</div>
                </div>
                <div className="rounded-md border border-[#19C765]/40 bg-[#eef6f0] p-3 text-center dark:bg-[#07180d]">
                  <div className="text-[10px] font-bold uppercase text-[#19C765]">Extra Gain / Season</div>
                  <div className="mt-0.5 text-lg font-black text-[#15803d] dark:text-[#A5F02F]">
                    +₹{extraIncome.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-md border border-[#164028] bg-[#f4f9f5] p-3 text-center dark:bg-[#050805]">
                  <div className="text-[10px] font-bold uppercase text-[#789582]">Water Saved / Day</div>
                  <div className="mt-0.5 text-lg font-black text-sky-500">{litersSavedDay.toLocaleString()} L</div>
                </div>
              </div>
            </div>
          </section>
        );
      })()}
    </div>
  );
}
