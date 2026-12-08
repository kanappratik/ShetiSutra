"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sprout,
  CloudSun,
  Bell,
  FileText,
  ArrowUpRight,
  ChevronDown,
  Newspaper,
  MapPin,
  SlidersHorizontal,
  RefreshCw,
  Cpu,
  TrendingUp,
  Sparkles,
  CheckCircle2,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { CROPS, L10n, pickL10n, UI_TEXT } from "@/lib/i18n";
import { openPrintableFarmReport } from "@/lib/report";
import { saveSnapshot } from "@/lib/offline";
import { FarmInputPlanner } from "@/components/FarmInputPlanner";
import { FarmCharts } from "@/components/FarmCharts";
import { SeedToHarvestHero } from "@/components/SeedToHarvestHero";
import { LoadingSpinner, PageLoadingView } from "@/components/ui/loading-animation";
import { Badge } from "@/components/ui/badge";
import { AnimatePresence, motion } from "framer-motion";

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
  byCategory?: Record<string, number>;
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
  autoStage: string;
  nextStage?: string;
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

interface DailyNewsItem {
  id: string;
  category: string;
  title: string;
  summary: string;
  source: string;
  url?: string;
  publishedDate: string;
}

interface DailyNewsResponse {
  date: string;
  dateLabel: string;
  sourceType: string;
  cropFocus: string;
  region: string;
  items: DailyNewsItem[];
}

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
  const { farmer, token, lang, refreshProfile, refreshPending, ready } = useAuth();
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
  const [newsOpen, setNewsOpen] = useState(false);
  const [newsLoading, setNewsLoading] = useState(false);
  const [dailyNews, setDailyNews] = useState<DailyNewsResponse | null>(null);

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

      // Automatically generate deduplicated Irrigation / Fertilizer / Harvest reminders once per day
      if (farmer?.id && typeof window !== "undefined") {
        const remindKey = `shetisutra_autoremind_${farmer.id}_${new Date().toISOString().slice(0, 10)}`;
        if (!sessionStorage.getItem(remindKey)) {
          sessionStorage.setItem(remindKey, "1");
          apiRequest("/api/auth/notifications/auto-reminders", {
            method: "POST",
            body: JSON.stringify({
              rainMm: weatherRes?.days?.[0]?.rainMm ?? null,
              tempMax: weatherRes?.days?.[0]?.tempMax ?? null,
            }),
          })
            .then(() => window.dispatchEvent(new CustomEvent("shetisutra:refresh-notifs")))
            .catch(() => undefined);
        }
      }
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

  const fetchDailyNews = async (force = false) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (!force && dailyNews && dailyNews.date === todayIso) return;
    setNewsLoading(true);
    try {
      const qs = new URLSearchParams({
        crop: quickCrop || farmer?.primaryCrop || "onion",
        district: farmer?.district || "Maharashtra",
        lang,
      });
      const res = await apiRequest<DailyNewsResponse>(`/api/advisory/news/daily?${qs.toString()}`);
      if (res && Array.isArray(res.items)) {
        setDailyNews(res);
      }
    } catch {
      // ignore if offline
    } finally {
      setNewsLoading(false);
    }
  };

  const toggleDailyNews = () => {
    const next = !newsOpen;
    setNewsOpen(next);
    if (next) {
      void fetchDailyNews();
    }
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

  if (!ready) {
    return <PageLoadingView label="Loading ShetiSutra Farm Intelligence..." />;
  }

  return (
    <div className="space-y-5">
      {/* 1. Real-App Command Hero with Live Readiness Telemetry & Interactive Pulse Widget */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        data-scroll
        data-scroll-speed="0.02"
        className="relative overflow-hidden rounded-md border border-[#164028] bg-black p-5 text-white shadow-xl sm:p-8"
      >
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
              {!farmer && (
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center gap-2 rounded-sm bg-[#A5F02F] pl-4 pr-1.5 text-xs font-extrabold text-[#050805] shadow-lg transition hover:bg-[#b7f655]"
                >
                  <span>{pickL10n({ en: "Login / Register", hi: "लॉगिन / रजिस्टर", mr: "लॉगिन / नोंदणी" }, lang)}</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[#050805] text-white">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              )}

              <button
                type="button"
                onClick={toggleDailyNews}
                aria-expanded={newsOpen}
                className="inline-flex h-10 items-center gap-2 rounded-sm bg-[#A5F02F] pl-3.5 pr-1.5 text-xs font-extrabold text-[#050805] shadow-lg transition hover:bg-[#b7f655]"
              >
                <Newspaper className="h-3.5 w-3.5" />
                <span>{pickL10n({ en: "Daily Agri News", hi: "दैनिक कृषि समाचार", mr: "दैनिक शेती बातम्या" }, lang)}</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-sm bg-[#050805] text-[#A5F02F]">
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-200 ${newsOpen ? "rotate-180" : ""}`}
                  />
                </span>
              </button>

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

        {/* Expandable Daily Agriculture & Farming News Feed (Updated Daily) */}
        <AnimatePresence initial={false}>
          {newsOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25 }}
              className="relative z-10 mt-5 overflow-hidden"
            >
              <div className="rounded-lg border border-[#19C765]/40 bg-[#070E09]/95 p-4 backdrop-blur-md space-y-3 shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#164028] pb-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Newspaper className="h-4 w-4 text-[#A5F02F]" />
                    <span className="text-sm font-extrabold text-white">
                      {pickL10n({ en: "Daily Agriculture & Farming News", hi: "दैनिक कृषि व खेती समाचार", mr: "दैनिक शेती आणि कृषी बातम्या" }, lang)}
                    </span>
                    <Badge variant="default">
                      {dailyNews?.dateLabel || new Date().toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}
                    </Badge>
                    {dailyNews?.sourceType && (
                      <Badge variant="secondary">{dailyNews.sourceType}</Badge>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchDailyNews(true)}
                    disabled={newsLoading}
                    className="inline-flex items-center gap-1 rounded-sm border border-[#164028] bg-black px-2.5 py-1 text-[11px] font-bold text-[#A5F02F] hover:border-[#A5F02F]"
                  >
                    <RefreshCw className={`h-3 w-3 ${newsLoading ? "animate-spin" : ""}`} />
                    {pickL10n({ en: "Refresh Today", hi: "ताज़ा करें", mr: "ताज्या करा" }, lang)}
                  </button>
                </div>

                {newsLoading && !dailyNews ? (
                  <LoadingSpinner compact label="Fetching today's agriculture & farming news..." />
                ) : !dailyNews || dailyNews.items.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#8aa393]">
                    {pickL10n({ en: "No daily farming bulletins available right now.", hi: "अभी कोई समाचार उपलब्ध नहीं है।", mr: "सध्या कोणतीही बातमी उपलब्ध नाही." }, lang)}
                  </p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {dailyNews.items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between rounded-md border border-[#164028] bg-black/80 p-3 text-xs transition hover:border-[#A5F02F]"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                              {item.category}
                            </span>
                            <span className="text-[10px] text-[#789582]">{item.publishedDate}</span>
                          </div>
                          <h3 className="font-bold leading-snug text-white">{item.title}</h3>
                          <p className="text-[11px] leading-relaxed text-[#A7B9AC]">{item.summary}</p>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between border-t border-[#163621] pt-2 text-[10px] text-[#789582]">
                          <span>{item.source}</span>
                          {item.url && (
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-0.5 font-bold text-[#A5F02F] hover:underline"
                            >
                              Read <ArrowUpRight className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated Seed-to-Harvest Farm Lifecycle inside Hero Section */}
        <div className="relative z-10">
          <SeedToHarvestHero crop={quickCrop} lang={lang} />
        </div>
      </motion.section>

      {/* 2. Smart Seed Rate, 50kg Bag & Companion Bio-Shield Calculator */}
      <motion.section
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.15 }}
        transition={{ duration: 0.35 }}
        data-scroll
        data-scroll-speed="0.03"
        className="space-y-4"
      >
        <FarmInputPlanner lang={lang} initialCrop={quickCrop} initialAcres={quickAcres} />
      </motion.section>

      {/* 3. Fresh Visual Analytics Studio (6 Interactive Charts) */}
      <FarmCharts
        weatherDays={weather?.days}
        irrigationSchedule={irrPlan?.schedule}
        income={finance?.income}
        expense={finance?.expense}
        profit={finance?.profit}
        byCategory={finance?.byCategory}
        healthScore={analytics?.healthScore}
        loading={autoSyncing || aiLoading}
        lang={lang}
      />
    </div>
  );
}
