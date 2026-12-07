"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Cpu,
  MapPin,
  CalendarDays,
  CheckCircle2,
  Circle,
  SkipForward,
  AlertTriangle,
  CalendarClock,
  Droplets,
  IndianRupee,
  Bell,
  Sprout,
  Plus,
  RefreshCw,
  Mail,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { openPrintableFarmReport } from "@/lib/report";

interface FarmTask {
  id: number;
  crop: string;
  category: string;
  title: L10n;
  detail: L10n;
  dueDate: string;
  status: string;
  problemNote?: string | null;
}

interface AutomationSummary {
  crop: string;
  autoStage: string;
  nextStage: string;
  progressPct: number;
  daysRemaining: number;
  expectedHarvestDate: string;
  progressExplanation?: L10n;
  rainSkippedIrrigation: boolean;
  heatWarning: boolean;
  tasks: FarmTask[];
}

export default function AutomationPage() {
  const { farmer, token, lang, refreshProfile, refreshPending } = useAuth();

  const [district, setDistrict] = useState(farmer?.district || "Pune");
  const [village, setVillage] = useState(farmer?.village || "");
  const [latitude, setLatitude] = useState(farmer?.latitude ?? 18.1517);
  const [longitude, setLongitude] = useState(farmer?.longitude ?? 74.5773);
  const [acres, setAcres] = useState(farmer?.farmAreaAcres ?? 2);
  const [soilType, setSoilType] = useState(farmer?.soilType || "loam");
  const [waterSource, setWaterSource] = useState(farmer?.waterSource || "borewell");
  const [primaryCrop, setPrimaryCrop] = useState(farmer?.primaryCrop || "onion");
  const [cropVariety, setCropVariety] = useState(farmer?.cropVariety || "");
  const [sowingDate, setSowingDate] = useState(
    farmer?.sowingDate || new Date(Date.now() - 35 * 86400000).toISOString().slice(0, 10)
  );
  const [irrigationMethod, setIrrigationMethod] = useState(farmer?.irrigationMethod || "drip");
  const [plantingMethod, setPlantingMethod] = useState(farmer?.plantingMethod || "transplanting");

  const [auto, setAuto] = useState<AutomationSummary | null>(null);
  const [tasks, setTasks] = useState<FarmTask[]>([]);
  const [irrPlan, setIrrPlan] = useState<{ litersPerIrrigation?: number; recommendedNextDate?: string } | null>(null);
  const [finance, setFinance] = useState<{ profit?: number; hasData?: boolean } | null>(null);
  const [weatherAlerts, setWeatherAlerts] = useState<{ text: L10n }[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [filterTab, setFilterTab] = useState<"due" | "upcoming" | "overdue" | "completed">("due");
  const [newTitle, setNewTitle] = useState("");
  const [newDue, setNewDue] = useState(new Date().toISOString().slice(0, 10));
  const [rescheduleId, setRescheduleId] = useState<number | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState(new Date().toISOString().slice(0, 10));
  const [issueId, setIssueId] = useState<number | null>(null);
  const [issueNote, setIssueNote] = useState("");
  const [emailInput, setEmailInput] = useState(farmer?.email || "");
  const [notifySms, setNotifySms] = useState(farmer?.notifySms ?? true);
  const [notifyEmail, setNotifyEmail] = useState(farmer?.notifyEmail ?? true);
  const [notifLogs, setNotifLogs] = useState<{ id: number; channel: string; category: string; message: string; status: string; providerInfo: string; createdAt: string }[]>([]);
  const [notifStatus, setNotifStatus] = useState("");

  useEffect(() => {
    if (!farmer) return;
    setDistrict(farmer.district || "Pune");
    setVillage(farmer.village || "");
    setLatitude(farmer.latitude ?? 18.1517);
    setLongitude(farmer.longitude ?? 74.5773);
    setAcres(farmer.farmAreaAcres ?? 2);
    setSoilType(farmer.soilType || "loam");
    setWaterSource(farmer.waterSource || "borewell");
    setPrimaryCrop(farmer.primaryCrop || "onion");
    setCropVariety(farmer.cropVariety || "");
    if (farmer.sowingDate) setSowingDate(farmer.sowingDate);
    setIrrigationMethod(farmer.irrigationMethod || "drip");
    setPlantingMethod(farmer.plantingMethod || "transplanting");
    setEmailInput(farmer.email || "");
    setNotifySms(farmer.notifySms ?? true);
    setNotifyEmail(farmer.notifyEmail ?? true);
  }, [farmer]);

  const loadAllAutomationData = async () => {
    if (!token) return;
    const w = await apiRequest<{ days?: { rainMm?: number; tempMax?: number }[]; alerts?: { text: L10n }[] }>(
      `/api/weather/forecast?latitude=${latitude}&longitude=${longitude}&crop=${primaryCrop}`,
      { cacheKey: "weather" }
    ).catch(() => null);
    if (w?.alerts) setWeatherAlerts(w.alerts);

    const rainMm = w?.days?.[0]?.rainMm ?? null;
    const tempMax = w?.days?.[0]?.tempMax ?? null;

    const [autoRes, irrRes, finRes] = await Promise.all([
      apiRequest<AutomationSummary>("/api/advisory/automation/run", {
        method: "POST",
        body: JSON.stringify({
          crop: primaryCrop,
          sowingDate,
          soil: soilType,
          method: irrigationMethod,
          district,
          rainMm,
          tempMax,
        }),
      }),
      apiRequest<{ litersPerIrrigation?: number; recommendedNextDate?: string }>(
        `/api/irrigation/plan?crop=${primaryCrop}&soil=${soilType}&acres=${acres}&method=${irrigationMethod}`
      ).catch(() => null),
      apiRequest<{ profit?: number; hasData?: boolean }>(`/api/finance/summary?acres=${acres}`).catch(() => null),
    ]);

    setAuto(autoRes);
    setTasks(autoRes.tasks || []);
    if (irrRes) setIrrPlan(irrRes);
    if (finRes) setFinance(finRes);
  };

  useEffect(() => {
    loadAllAutomationData().catch(() => undefined);
    if (token) {
      apiRequest<{ id: number; channel: string; category: string; message: string; status: string; providerInfo: string; createdAt: string }[]>("/api/auth/notifications")
        .then(setNotifLogs)
        .catch(() => undefined);
    }
  }, [token]);

  const sendAlertUpdate = async () => {
    if (!token) return;
    setNotifStatus("Sending SMS & Email update...");
    try {
      await apiRequest("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify({ email: emailInput.trim() || null, notifySms, notifyEmail }),
      });
      await refreshProfile();
      const res = await apiRequest<{ dispatches: { channel: string; status: string }[] }>("/api/auth/notifications/send-update", {
        method: "POST",
        body: JSON.stringify({ category: "FARM_UPDATE" }),
      });
      const history = await apiRequest<{ id: number; channel: string; category: string; message: string; status: string; providerInfo: string; createdAt: string }[]>("/api/auth/notifications");
      setNotifLogs(history);
      setNotifStatus(`Dispatched: ${res.dispatches.map((d) => `${d.channel} (${d.status})`).join(" • ")}`);
    } catch (err) {
      setNotifStatus(err instanceof Error ? err.message : "Failed to dispatch update");
    }
  };

  const detectGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(Number(pos.coords.latitude.toFixed(4)));
      setLongitude(Number(pos.coords.longitude.toFixed(4)));
    });
  };

  const handleSaveAndGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setNotice("");
    try {
      await apiRequest("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          district,
          village,
          latitude,
          longitude,
          farmAreaAcres: acres,
          primaryCrop,
          soilType,
          irrigationMethod,
          waterSource,
          plantingMethod,
          cropVariety,
          sowingDate,
          activeCrops: primaryCrop,
        }),
      });
      await refreshProfile();
      const regenerated = await apiRequest<FarmTask[]>("/api/advisory/automation/setup", {
        method: "POST",
        body: JSON.stringify({
          crop: primaryCrop,
          sowingDate,
          soil: soilType,
          method: irrigationMethod,
          plantingMethod,
          rainMm: null,
        }),
      });
      setTasks(regenerated);
      await loadAllAutomationData();
      setNotice(
        pickL10n(
          {
            en: "Farm profile saved & 10-stage crop calendar regenerated automatically!",
            hi: "खेत विवरण सहेजा गया और 10-चरणीय फसल कैलेंडर तैयार हो गया!",
            mr: "शेत माहिती जतन झाली व १०-टप्प्यांचे पीक वेळापत्रक तयार झाले!",
          },
          lang
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const mutateTask = async (t: FarmTask, status: string, due?: string, problem?: string) => {
    setTasks((prev) =>
      prev.map((row) =>
        row.id === t.id
          ? {
              ...row,
              status,
              dueDate: due || row.dueDate,
              problemNote: problem !== undefined ? problem : row.problemNote,
            }
          : row
      )
    );
    await mutateWithOfflineQueue(
      `/api/advisory/tasks/${t.id}`,
      "PUT",
      { status, dueDate: due || null, problemNote: problem ?? null },
      `Task ${t.id} -> ${status}`
    );
    refreshPending();
  };

  const addCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = await mutateWithOfflineQueue<FarmTask>(
      "/api/advisory/tasks",
      "POST",
      {
        crop: primaryCrop,
        category: "general",
        title: newTitle.trim(),
        detail: "Added via Smart Farm Automation",
        dueDate: newDue,
      },
      `Custom task: ${newTitle.trim()}`
    );
    refreshPending();
    if (res.data) setTasks((prev) => [...prev, res.data!]);
    setNewTitle("");
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const dueTasks = tasks.filter((t) => t.status === "pending" && t.dueDate === todayStr);
  const overdueTasks = tasks.filter((t) => t.status === "pending" && t.dueDate < todayStr);
  const upcomingTasks = tasks.filter((t) => t.status === "pending" && t.dueDate > todayStr);
  const completedTasks = tasks.filter(
    (t) => t.status === "completed" || t.status === "skipped" || t.status === "issue"
  );
  const filteredTasks =
    filterTab === "due"
      ? dueTasks
      : filterTab === "overdue"
      ? overdueTasks
      : filterTab === "upcoming"
      ? upcomingTasks
      : completedTasks;

  if (!token) {
    return (
      <div className="card mx-auto max-w-md text-center space-y-3 py-10">
        <Cpu className="mx-auto h-10 w-10 text-[#15803d] dark:text-[#A5F02F]" />
        <h1 className="text-lg font-extrabold text-[#0D2414] dark:text-white">Smart Farm Automation</h1>
        <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
          Sign in to configure your farm once and automate your crop calendar, irrigation estimates, and alerts.
        </p>
        <Link href="/login" className="btn-lime w-full">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d1e3d6] dark:border-[#143B25] bg-white dark:bg-[#0B130E] px-3 py-1 text-[11px] font-bold text-[#15803d] dark:text-[#A5F02F]">
            <Cpu className="h-3.5 w-3.5" />
            Smart Farm Automation
          </span>
          <h1 className="mt-1.5 text-2xl font-black text-[#0D2414] dark:text-white">
            {pickL10n(
              {
                en: "Zero-Effort Crop Calendar & Automation",
                hi: "स्वचालित फसल कैलेंडर व फार्म ऑटोमेशन",
                mr: "स्वयंचलित पीक वेळापत्रक व शेत ऑटोमेशन",
              },
              lang
            )}
          </h1>
          <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
            Save your farm details once — ShetiSutra syncs crop schedules, irrigation volume, weather risks, and financial tracking automatically.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openPrintableFarmReport({ farmer, lang, finance, tasks })}
          className="btn-secondary text-xs"
        >
          Export Farm Report
        </button>
      </div>

      {/* Live Synced Engine Tiles */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-[#52705b] dark:text-[#789582]">
            <Sprout className="h-4 w-4 text-[#15803d] dark:text-[#A5F02F]" />
            Crop Stage &amp; Harvest
          </div>
          <div className="mt-1 text-lg font-extrabold capitalize text-[#0D2414] dark:text-white">
            {auto?.autoStage || "vegetative"} ({auto?.progressPct ?? 0}%)
          </div>
          <div className="text-[11px] text-[#19C765]">
            Next: {auto?.nextStage || "flowering"} • Est. {auto?.expectedHarvestDate || "--"}
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-[#52705b] dark:text-[#789582]">
            <Droplets className="h-4 w-4 text-[#19C765]" />
            Auto Irrigation Estimate
          </div>
          <div className="mt-1 text-lg font-extrabold text-[#0D2414] dark:text-white">
            {irrPlan?.litersPerIrrigation ? `${irrPlan.litersPerIrrigation.toLocaleString()} L` : "--"}
          </div>
          <div className="text-[11px] text-[#36503e] dark:text-[#A7B9AC]">
            Next due: {irrPlan?.recommendedNextDate || "--"} ({irrigationMethod})
          </div>
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-[#52705b] dark:text-[#789582]">
            <IndianRupee className="h-4 w-4 text-[#15803d] dark:text-[#A5F02F]" />
            Synced Farm Profit
          </div>
          <div className="mt-1 text-lg font-extrabold text-[#15803d] dark:text-[#A5F02F]">
            {finance?.hasData ? `₹${(finance.profit ?? 0).toLocaleString()}` : "₹0 logged"}
          </div>
          <div className="text-[11px] text-[#52705b] dark:text-[#789582]">Auto-linked across {acres} acres</div>
        </div>

        <div className="card p-4">
          <div className="flex items-center gap-2 text-xs text-[#52705b] dark:text-[#789582]">
            <Bell className="h-4 w-4 text-amber-400" />
            Weather Risk Status
          </div>
          <div className="mt-1 text-sm font-extrabold text-[#0D2414] dark:text-white">
            {auto?.rainSkippedIrrigation
              ? "Rain Skip Triggered"
              : auto?.heatWarning
              ? "Heat Stress Alert"
              : weatherAlerts.length > 0
              ? `${weatherAlerts.length} Active Alert(s)`
              : "Normal Conditions"}
          </div>
          <div className="text-[11px] text-[#52705b] dark:text-[#789582]">GPS synced ({district})</div>
        </div>
      </div>

      {/* Section 1: Automatic Farm Setup */}
      <section id="setup" className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">1. Automatic Farm Setup (Register Once)</h2>
            <p className="text-xs text-[#52705b] dark:text-[#789582]">
              Reused automatically across Dashboard, Irrigation Calculator, Crop Advisory, and Weather Alerts.
            </p>
          </div>
          <button type="button" onClick={detectGps} className="btn-secondary text-xs">
            <MapPin className="h-3.5 w-3.5 text-[#15803d] dark:text-[#A5F02F]" />
            Detect GPS ({latitude}, {longitude})
          </button>
        </div>

        <form onSubmit={handleSaveAndGenerate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">District / Location</label>
            <input value={district} onChange={(e) => setDistrict(e.target.value)} className="input mt-1" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Village</label>
            <input value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Optional village" className="input mt-1" />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Land Area (Acres)</label>
            <input
              type="number"
              step="0.25"
              min="0.1"
              value={acres}
              onChange={(e) => setAcres(Number(e.target.value))}
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Soil Type</label>
            <select value={soilType} onChange={(e) => setSoilType(e.target.value)} className="input mt-1">
              <option value="loam">Loam</option>
              <option value="black_cotton">Black Cotton (Regur)</option>
              <option value="clay">Clay</option>
              <option value="red">Red Soil</option>
              <option value="sandy">Sandy</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Water Source</label>
            <select value={waterSource} onChange={(e) => setWaterSource(e.target.value)} className="input mt-1">
              <option value="borewell">Borewell</option>
              <option value="well">Open Well</option>
              <option value="canal">Canal / Lift</option>
              <option value="drip_tank">Farm Pond / Drip Tank</option>
              <option value="rainfed">Rainfed</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Primary Crop</label>
            <select value={primaryCrop} onChange={(e) => setPrimaryCrop(e.target.value)} className="input mt-1">
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>
                  {pickL10n(c.label, lang)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Crop Variety</label>
            <input
              value={cropVariety}
              onChange={(e) => setCropVariety(e.target.value)}
              placeholder="e.g. Bhima Shakti, N-53"
              className="input mt-1"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Planting / Sowing Date</label>
            <input type="date" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} className="input mt-1" />
          </div>

          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Irrigation Method</label>
            <select value={irrigationMethod} onChange={(e) => setIrrigationMethod(e.target.value)} className="input mt-1">
              <option value="drip">Inline / Surface Drip</option>
              <option value="sprinkler">Sprinkler / Micro-Sprinkler</option>
              <option value="furrow">Furrow Irrigation</option>
              <option value="flood">Flood / Basin</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Planting Method</label>
            <select value={plantingMethod} onChange={(e) => setPlantingMethod(e.target.value)} className="input mt-1">
              <option value="transplanting">Transplanting</option>
              <option value="raised_bed">Raised Bed Planting</option>
              <option value="ridge_furrow">Ridge and Furrow</option>
              <option value="line_sowing">Line Sowing</option>
              <option value="dibbling">Dibbling</option>
              <option value="direct_seeding">Direct Seeding</option>
              <option value="precision_planting">Precision Planting</option>
            </select>
          </div>

          <div className="flex items-end sm:col-span-2">
            <button type="submit" disabled={saving} className="btn-lime w-full">
              <RefreshCw className={`h-4 w-4 ${saving ? "animate-spin" : ""}`} />
              {saving ? "Generating Auto Calendar..." : "Save Farm Setup & Auto-Generate Crop Calendar"}
            </button>
          </div>
        </form>

        {notice && (
          <div className="rounded-xl border border-[#19C765]/40 bg-[#f4f9f5] dark:bg-[#0A120C] px-4 py-2.5 text-xs font-bold text-[#15803d] dark:text-[#A5F02F]">
            {notice}
          </div>
        )}
      </section>

      {/* Section 2: Automatic 10-Stage Crop Calendar */}
      <section id="calendar" className="card space-y-4">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-[#15803d] dark:text-[#A5F02F]" />
          <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">2. Automatic Crop Calendar ({primaryCrop})</h2>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {tasks.slice(0, 10).map((t, idx) => (
            <div
              key={t.id}
              className={`rounded-md border p-3 ${
                t.status === "completed"
                  ? "border-[#19C765]/50 bg-[#07150C]"
                  : "border-[#d1e3d6] dark:border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08]"
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#15803d] dark:text-[#A5F02F]">
                <span>Step {idx + 1} • {t.category.replace("_", " ")}</span>
                <span>{t.dueDate}</span>
              </div>
              <div className="mt-1 text-xs font-bold text-[#0D2414] dark:text-white line-clamp-2">{pickL10n(t.title, lang)}</div>
              <div className="mt-1 text-[11px] text-[#52705b] dark:text-[#789582] line-clamp-2">{pickL10n(t.detail, lang)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Full Farm Activities Board */}
      <section id="activities" className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">3. Today&apos;s &amp; Upcoming Farm Activities</h2>
          <div className="flex flex-wrap gap-1 rounded-md border border-[#d1e3d6] dark:border-[#163621] bg-[#edf5ef] dark:bg-[#070B08] p-1 text-xs">
            {(
              [
                { id: "due" as const, label: `Due Today (${dueTasks.length})` },
                { id: "overdue" as const, label: `Overdue (${overdueTasks.length})` },
                { id: "upcoming" as const, label: `Upcoming (${upcomingTasks.length})` },
                { id: "completed" as const, label: `Completed / Other (${completedTasks.length})` },
              ]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterTab(tab.id)}
                className={`rounded-sm px-3 py-1 font-bold transition ${
                  filterTab === tab.id ? "bg-[#A5F02F] text-[#050805]" : "text-[#36503e] dark:text-[#A7B9AC]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <details className="rounded-md border border-[#163621] bg-[#070B08] px-3.5 py-2.5">
          <summary className="cursor-pointer text-xs font-bold text-[#A5F02F]">
            + Add Custom Field Activity Manually (Optional — Crop Calendar already auto-generated)
          </summary>
          <form onSubmit={addCustomTask} className="mt-3 flex flex-wrap gap-2">
            <input
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add custom field activity..."
              className="input flex-1 min-w-[200px]"
            />
            <input type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} className="input w-auto" />
            <button type="submit" className="btn-primary">
              <Plus className="h-4 w-4" />
              Add Activity
            </button>
          </form>
        </details>

        <div className="space-y-2.5">
          {filteredTasks.length === 0 ? (
            <p className="py-4 text-xs text-[#52705b] dark:text-[#789582]">No activities in this category.</p>
          ) : (
            filteredTasks.map((t) => (
              <div key={t.id} className="rounded-md border border-[#d1e3d6] dark:border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08] p-3.5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    {t.status === "completed" ? (
                      <CheckCircle2 className="mt-0.5 h-5 w-5 text-[#19C765]" />
                    ) : (
                      <Circle className="mt-0.5 h-5 w-5 text-[#52705b] dark:text-[#789582]" />
                    )}
                    <div>
                      <div className="text-sm font-bold text-[#0D2414] dark:text-white">{pickL10n(t.title, lang)}</div>
                      <div className="text-xs text-[#36503e] dark:text-[#A7B9AC]">{pickL10n(t.detail, lang)}</div>
                      <div className="mt-1 text-[11px] text-[#52705b] dark:text-[#789582]">
                        Due: {t.dueDate} • Status: <span className="capitalize text-[#15803d] dark:text-[#A5F02F]">{t.status}</span>
                        {t.problemNote ? ` • Issue: ${t.problemNote}` : ""}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => mutateTask(t, t.status === "completed" ? "pending" : "completed")}
                      className="btn-primary min-h-0 px-3 py-1.5 text-xs"
                    >
                      {t.status === "completed" ? "Reopen" : "Complete"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRescheduleId(rescheduleId === t.id ? null : t.id);
                        setRescheduleDate(t.dueDate);
                      }}
                      className="btn-secondary min-h-0 px-3 py-1.5 text-xs"
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      Reschedule
                    </button>
                    <button
                      type="button"
                      onClick={() => mutateTask(t, "skipped")}
                      className="btn-secondary min-h-0 px-3 py-1.5 text-xs"
                    >
                      <SkipForward className="h-3.5 w-3.5" />
                      Skip
                    </button>
                    <button
                      type="button"
                      onClick={() => setIssueId(issueId === t.id ? null : t.id)}
                      className="btn-secondary min-h-0 px-3 py-1.5 text-xs text-amber-300"
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Report Problem
                    </button>
                  </div>
                </div>

                {rescheduleId === t.id && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <input
                      type="date"
                      value={rescheduleDate}
                      onChange={(e) => setRescheduleDate(e.target.value)}
                      className="input h-9 min-h-0 w-auto text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await mutateTask(t, "pending", rescheduleDate);
                        setRescheduleId(null);
                      }}
                      className="btn-lime h-9 min-h-0 px-4 text-xs"
                    >
                      Save Date
                    </button>
                  </div>
                )}

                {issueId === t.id && (
                  <div className="mt-2.5 flex gap-2">
                    <input
                      value={issueNote}
                      onChange={(e) => setIssueNote(e.target.value)}
                      placeholder="Describe pump, pest, or rain issue..."
                      className="input h-9 min-h-0 flex-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        await mutateTask(t, "issue", undefined, issueNote);
                        setIssueId(null);
                        setIssueNote("");
                      }}
                      className="btn-lime h-9 min-h-0 px-4 text-xs"
                    >
                      Report
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {/* Section 4: Farmer Phone SMS & Email Update Pipeline */}
      <section className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-[#0D2414] dark:text-white">
              4. Real Farmer Phone SMS &amp; Email Updates
            </h2>
            <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
              Sends real crop stage, irrigation &amp; weather alerts directly to {farmer?.phone || "your phone"} and Email (sandbox queueing disabled; uses SMTP / Twilio in .env).
            </p>
          </div>
          <button type="button" onClick={sendAlertUpdate} className="btn-lime min-h-0 px-4 py-2 text-xs">
            <MessageSquare className="h-3.5 w-3.5" />
            Send Update Now (SMS + Email)
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#A7B9AC]">Farmer Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5e7866]" />
              <input
                type="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="farmer@example.com"
                className="input pl-9 text-xs"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 rounded-md border border-[#d1e3d6] bg-[#f4f9f5] px-3.5 py-2 text-xs font-semibold dark:border-[#163621] dark:bg-[#070B08]">
            <input type="checkbox" checked={notifySms} onChange={(e) => setNotifySms(e.target.checked)} />
            SMS Updates ({farmer?.phone})
          </label>
          <label className="flex items-center gap-2 rounded-md border border-[#d1e3d6] bg-[#f4f9f5] px-3.5 py-2 text-xs font-semibold dark:border-[#163621] dark:bg-[#070B08]">
            <input type="checkbox" checked={notifyEmail} onChange={(e) => setNotifyEmail(e.target.checked)} />
            Email Farm Alerts
          </label>
        </div>

        {notifStatus && (
          <div className="rounded-md border border-[#19C765]/40 bg-[#eef6f0] px-3.5 py-2 text-xs font-semibold text-[#15803d] dark:bg-[#07150C] dark:text-[#A5F02F]">
            {notifStatus}
          </div>
        )}

        {notifLogs.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#36503e] dark:text-[#A7B9AC]">Recent Delivery Log (PostgreSQL)</div>
            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {notifLogs.slice(0, 8).map((n) => (
                <div key={n.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d1e3d6] bg-[#f4f9f5] px-3 py-2 text-xs dark:border-[#163621] dark:bg-[#070B08]">
                  <div className="min-w-0 flex-1">
                    <span className="mr-2 rounded-sm bg-[#A5F02F] px-2 py-0.5 text-[10px] font-bold text-[#050805]">{n.channel}</span>
                    <span className="font-semibold text-[#0D2414] dark:text-white">{n.message}</span>
                    <div className="mt-0.5 text-[11px] text-[#4b6352] dark:text-[#789582]">{n.providerInfo}</div>
                  </div>
                  <span
                    className={`shrink-0 font-mono text-[11px] font-bold ${
                      n.status === "SENT_LIVE" ? "text-[#19C765]" : "text-amber-400"
                    }`}
                  >
                    {n.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}


