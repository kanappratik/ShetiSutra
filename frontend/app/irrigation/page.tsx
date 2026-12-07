"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Droplets, CheckCircle2, Clock, Calendar } from "lucide-react";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";

interface IrrigationPlan {
  crop: string;
  soil: string;
  method: string;
  stage: string;
  areaAcres: number;
  litersPerIrrigation: number;
  waterSavedPct: number;
  frequencyDays: number;
  durationMinutes: number;
  recommendedNextDate: string;
  schedule: { date: string; action: string; liters: number }[];
  note: L10n;
}

interface WaterLogsResponse {
  totalLitersApplied: number;
  totalLitersSaved: number;
  logs: {
    id: number;
    crop: string;
    method: string;
    litersApplied: number;
    litersSaved: number;
    skippedDueToRain: boolean;
    irrigatedOn: string;
  }[];
}

interface IrrigationMethodInfo {
  id: string;
  group: "Surface" | "Drip" | "Sprinkler" | "Other";
  name: string;
  howItWorks: string;
  crops: string;
  cost: string;
  savingPotential: string;
}

const METHODS: IrrigationMethodInfo[] = [
  { id: "flood", group: "Surface", name: "Flood Irrigation", howItWorks: "Water flows over levelled plots by gravity.", crops: "Rice, Jute", cost: "₹1,500–₹3,000 / acre", savingPotential: "0% (Baseline)" },
  { id: "basin", group: "Surface", name: "Basin Irrigation", howItWorks: "Bunded basins around orchards/beds filled quickly.", crops: "Orchards, Rice", cost: "₹2,500–₹4,500 / acre", savingPotential: "10–15% saved" },
  { id: "border", group: "Surface", name: "Border Irrigation", howItWorks: "Low ridges guide a slow water sheet down strips.", crops: "Wheat, Jowar", cost: "₹3,000–₹5,000 / acre", savingPotential: "15–20% saved" },
  { id: "furrow", group: "Surface", name: "Furrow Irrigation", howItWorks: "Channels between ridges soak plant roots sideways.", crops: "Sugarcane, Cotton, Potato", cost: "₹3,500–₹6,000 / acre", savingPotential: "20–30% saved" },
  { id: "surface_drip", group: "Drip", name: "Surface Drip", howItWorks: "Laterals on soil deliver slow drops directly to roots.", crops: "Onion, Tomato, Cotton", cost: "₹28,000–₹42,000 / acre", savingPotential: "45–55% saved" },
  { id: "subsurface_drip", group: "Drip", name: "Subsurface Drip", howItWorks: "Buried driplines eliminate surface evaporation.", crops: "Sugarcane, Turmeric", cost: "₹45,000–₹65,000 / acre", savingPotential: "55–60% saved" },
  { id: "inline_drip", group: "Drip", name: "Inline Drip", howItWorks: "Emitters built inside pipe every 30–60 cm.", crops: "Onion, Vegetables, Groundnut", cost: "₹26,000–₹38,000 / acre", savingPotential: "45–55% saved" },
  { id: "point_drip", group: "Drip", name: "Point-Source Drip", howItWorks: "External button drippers punched beside orchard trees.", crops: "Mango, Grape, Citrus", cost: "₹22,000–₹32,000 / acre", savingPotential: "50% saved" },
  { id: "conventional_sprinkler", group: "Sprinkler", name: "Conventional Sprinkler", howItWorks: "Rotating nozzles spray gentle uniform rain.", crops: "Soybean, Wheat, Groundnut", cost: "₹14,000–₹22,000 / acre", savingPotential: "30–35% saved" },
  { id: "rain_gun", group: "Sprinkler", name: "Rain Gun", howItWorks: "High-pressure jet covers wide 24–36m radius.", crops: "Sugarcane, Fodder Maize", cost: "₹12,000–₹18,000 / unit", savingPotential: "20–25% saved" },
  { id: "micro_sprinkler", group: "Sprinkler", name: "Micro-Sprinkler", howItWorks: "Fine low mist cools seedlings and orchards.", crops: "Nurseries, Leafy Greens", cost: "₹25,000–₹36,000 / acre", savingPotential: "35–45% saved" },
  { id: "center_pivot", group: "Sprinkler", name: "Center Pivot", howItWorks: "Motorized truss rotates around a central pivot.", crops: "Wheat, Maize (Large farms)", cost: "₹65,000+ / acre", savingPotential: "35% saved" },
  { id: "lateral_move", group: "Sprinkler", name: "Lateral Move", howItWorks: "Linear boom moves straight across rectangular plots.", crops: "Potato, Vegetables", cost: "₹70,000+ / acre", savingPotential: "35–40% saved" },
  { id: "subsurface", group: "Other", name: "Porous Pitcher / Seepage", howItWorks: "Buried porous pots slowly seep water near roots.", crops: "Arid orchards, Cucurbits", cost: "₹4,000–₹8,000 / acre", savingPotential: "60%+ saved" },
  { id: "manual", group: "Other", name: "Manual Watering", howItWorks: "Watering cans or hand hoses for nurseries.", crops: "Protrays, Kitchen plots", cost: "₹800–₹2,000", savingPotential: "Nursery precision" },
  { id: "gravity", group: "Other", name: "Gravity Drip", howItWorks: "Elevated farm tank gravity drives drip without electricity.", crops: "Terraced vegetables", cost: "₹18,000–₹28,000 / acre", savingPotential: "45% + zero power" },
];

export default function IrrigationPage() {
  const { farmer, token, lang, refreshPending } = useAuth();
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [soil, setSoil] = useState(farmer?.soilType || "loam");
  const [acres, setAcres] = useState(farmer?.farmAreaAcres ?? 2);
  const [method, setMethod] = useState(farmer?.irrigationMethod || "inline_drip");
  const [stage, setStage] = useState("vegetative");
  const [rainMm, setRainMm] = useState(0);

  const [activeGroup, setActiveGroup] = useState<"Surface" | "Drip" | "Sprinkler" | "Other">("Drip");
  const [selectedGuide, setSelectedGuide] = useState<IrrigationMethodInfo>(METHODS[6]);
  const [plan, setPlan] = useState<IrrigationPlan | null>(null);
  const [waterLogs, setWaterLogs] = useState<WaterLogsResponse | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!farmer) return;
    setCrop(farmer.primaryCrop || "onion");
    setSoil(farmer.soilType || "loam");
    setAcres(farmer.farmAreaAcres ?? 2);
    if (farmer.irrigationMethod) setMethod(farmer.irrigationMethod);
  }, [farmer]);

  // Auto-sync weather rain & auto-calculate plan whenever selections change
  useEffect(() => {
    if (!token) return;
    const lat = farmer?.latitude ?? 18.1517;
    const lon = farmer?.longitude ?? 74.5773;
    apiRequest<{ days?: { rainMm?: number }[] }>(
      `/api/weather/forecast?latitude=${lat}&longitude=${lon}&crop=${crop}`,
      { cacheKey: "weather" }
    )
      .then((w) => setRainMm(w.days?.[0]?.rainMm ?? 0))
      .catch(() => undefined);

    apiRequest<WaterLogsResponse>("/api/irrigation/logs", { cacheKey: "irrigation_logs" })
      .then(setWaterLogs)
      .catch(() => undefined);
  }, [token, farmer]);

  useEffect(() => {
    if (!token) return;
    apiRequest<IrrigationPlan>(
      `/api/irrigation/plan?crop=${crop}&soil=${soil}&acres=${acres}&method=${method}&stage=${stage}&rainMm=${rainMm}`,
      { cacheKey: "irrigation_plan" }
    )
      .then(setPlan)
      .catch(() => undefined);
  }, [token, crop, soil, acres, method, stage, rainMm]);

  const logExecution = async (skipped: boolean) => {
    if (!plan) return;
    const res = await mutateWithOfflineQueue(
      "/api/irrigation/logs",
      "POST",
      {
        crop,
        method,
        litersApplied: skipped ? 0 : plan.litersPerIrrigation,
        litersSaved: skipped ? plan.litersPerIrrigation : Math.round(plan.litersPerIrrigation * 0.4),
        skippedDueToRain: skipped,
        note: skipped ? "Skipped irrigation" : "Applied scheduled irrigation",
        irrigatedOn: new Date().toISOString().slice(0, 10),
      },
      skipped ? `Skipped irrigation (${crop})` : `Irrigated ${plan.litersPerIrrigation}L`
    );
    refreshPending();
    setNotice(res.queued ? "Saved offline — will sync automatically." : "Watering recorded!");
    if (!res.queued) {
      apiRequest<WaterLogsResponse>("/api/irrigation/logs").then(setWaterLogs).catch(() => undefined);
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md text-center space-y-3 py-8">
        <Droplets className="mx-auto h-10 w-10 text-[#19C765]" />
        <h1 className="text-lg font-extrabold text-[#0D2414] dark:text-white">Irrigation Management</h1>
        <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">Sign in to view your auto-calculated irrigation schedule.</p>
        <Link href="/login" className="btn-lime w-full">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="card grid items-center gap-4 p-4 sm:grid-cols-12">
        <div className="space-y-1.5 sm:col-span-8">
          <h1 className="text-xl font-bold text-[#0D2414] dark:text-white">
            {pickL10n({ en: "Auto Irrigation Schedule", hi: "स्वचालित सिंचाई योजना", mr: "स्वयंचलित सिंचन वेळापत्रक" }, lang)}
          </h1>
          <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
            Automatically calculated from your farm profile and live GPS rain forecast ({Math.round(rainMm)} mm today).
          </p>
          {waterLogs && (
            <div className="inline-flex rounded-full border border-[#d1e3d6] bg-[#eef6f0] px-3.5 py-1 text-xs font-bold text-[#15803d] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A5F02F]">
              Saved: {waterLogs.totalLitersSaved.toLocaleString()} L
            </div>
          )}
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#d1e3d6] dark:border-[#143B25] sm:col-span-4">
          <img src="/images/drip-irrigation.jpg" alt="Precision drip irrigation field" className="h-28 w-full object-cover" />
        </div>
      </div>

      {/* Auto-Synced Quick Adjust Strip */}
      <section className="card space-y-4 p-4">
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select value={crop} onChange={(e) => setCrop(e.target.value)} className="input h-10 min-h-0 text-xs">
            {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
          </select>
          <input type="number" step="0.25" min="0.1" value={acres} onChange={(e) => setAcres(Number(e.target.value))} className="input h-10 min-h-0 text-xs" />
          <select value={soil} onChange={(e) => setSoil(e.target.value)} className="input h-10 min-h-0 text-xs">
            <option value="loam">Loam Soil</option>
            <option value="black_cotton">Black Cotton</option>
            <option value="clay">Clay</option>
            <option value="red">Red</option>
            <option value="sandy">Sandy</option>
          </select>
          <select value={method} onChange={(e) => setMethod(e.target.value)} className="input h-10 min-h-0 text-xs">
            {METHODS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <select value={stage} onChange={(e) => setStage(e.target.value)} className="input h-10 min-h-0 text-xs">
            <option value="sowing">Seedling</option>
            <option value="vegetative">Growing</option>
            <option value="flowering">Flowering</option>
            <option value="fruiting">Fruiting</option>
            <option value="harvest">Harvest</option>
          </select>
        </div>

        {plan && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#143B25] dark:bg-[#0A120C]">
                <div className="text-[11px] text-[#52705b] dark:text-[#789582]">Water Needed</div>
                <div className="text-lg font-black text-[#15803d] dark:text-[#A5F02F]">{plan.litersPerIrrigation.toLocaleString()} L</div>
              </div>
              <div className="rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#143B25] dark:bg-[#0A120C]">
                <div className="text-[11px] text-[#52705b] dark:text-[#789582]">Run Duration</div>
                <div className="flex items-center gap-1 text-lg font-black text-[#0D2414] dark:text-white"><Clock className="h-4 w-4 text-[#19C765]" />{plan.durationMinutes} min</div>
              </div>
              <div className="rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#143B25] dark:bg-[#0A120C]">
                <div className="text-[11px] text-[#52705b] dark:text-[#789582]">Frequency</div>
                <div className="flex items-center gap-1 text-lg font-black text-[#0D2414] dark:text-white"><Calendar className="h-4 w-4 text-[#19C765]" />Every {plan.frequencyDays}d</div>
              </div>
              <div className="rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 dark:border-[#143B25] dark:bg-[#0A120C]">
                <div className="text-[11px] text-[#52705b] dark:text-[#789582]">Water Saved</div>
                <div className="text-lg font-black text-[#19C765]">{plan.waterSavedPct}% vs Flood</div>
              </div>
            </div>

            <div className="rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] px-3.5 py-2.5 text-xs text-[#36503e] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A7B9AC]">
              {pickL10n(plan.note, lang)}
            </div>

            <div className="grid grid-cols-3 gap-2 sm:grid-cols-7">
              {plan.schedule.map((d) => (
                <div
                  key={d.date}
                  className={`rounded-xl border p-2 text-center text-xs ${
                    d.action === "irrigate"
                      ? "border-[#19C765]/60 bg-[#e3f4e8] text-[#0D2414] dark:bg-[#0A1A0F] dark:text-white"
                      : "border-[#d1e3d6] bg-[#f8fcf9] text-[#52705b] dark:border-[#143B25] dark:bg-[#050805] dark:text-[#789582]"
                  }`}
                >
                  <div className="font-bold">{d.date.slice(5)}</div>
                  <div className="text-[10px] font-extrabold uppercase text-[#15803d] dark:text-[#A5F02F]">{d.action}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => logExecution(false)} className="btn-lime min-h-0 py-2 text-xs">
                <CheckCircle2 className="h-4 w-4" />
                Mark Watered Today
              </button>
              <button type="button" onClick={() => logExecution(true)} className="btn-secondary min-h-0 py-2 text-xs">
                Skip Today (Rain)
              </button>
            </div>
            {notice && <div className="text-xs font-bold text-[#15803d] dark:text-[#A5F02F]">{notice}</div>}
          </div>
        )}
      </section>

      {/* Clean Concise 16 Methods Selector */}
      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#0D2414] dark:text-white">Compare Irrigation Methods (16 Types)</h2>
          <div className="flex flex-wrap gap-1.5">
            {(["Surface", "Drip", "Sprinkler", "Other"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => {
                  setActiveGroup(g);
                  const first = METHODS.find((m) => m.group === g);
                  if (first) setSelectedGuide(first);
                }}
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  activeGroup === g ? "bg-[#A5F02F] text-[#050805]" : "border border-[#d1e3d6] bg-[#f4f9f5] text-[#36503e] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A7B9AC]"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-3 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-2 lg:col-span-5 lg:grid-cols-1">
            {METHODS.filter((m) => m.group === activeGroup).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => { setSelectedGuide(m); setMethod(m.id); }}
                className={`rounded-xl border p-2.5 text-left text-xs transition ${
                  selectedGuide.id === m.id
                    ? "border-[#19C765] bg-[#e3f4e8] font-bold text-[#0D2414] dark:border-[#A5F02F] dark:bg-[#102215] dark:text-white"
                    : "border-[#d1e3d6] bg-[#f4f9f5] text-[#36503e] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A7B9AC]"
                }`}
              >
                <div>{m.name}</div>
                <div className="text-[10px] text-[#52705b] dark:text-[#789582]">{m.savingPotential}</div>
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-[#d1e3d6] bg-[#f4f9f5] p-4 space-y-2 text-xs lg:col-span-7 dark:border-[#143B25] dark:bg-[#0A120C]">
            <h3 className="text-base font-extrabold text-[#15803d] dark:text-[#A5F02F]">{selectedGuide.name}</h3>
            <p className="text-[#36503e] dark:text-[#A7B9AC]">{selectedGuide.howItWorks}</p>
            <div><strong className="text-[#0D2414] dark:text-white">Best Crops:</strong> <span className="text-[#36503e] dark:text-[#A7B9AC]">{selectedGuide.crops}</span></div>
            <div><strong className="text-[#0D2414] dark:text-white">Est. Cost:</strong> <span className="text-[#15803d] dark:text-[#A5F02F]">{selectedGuide.cost}</span></div>
            <div><strong className="text-[#0D2414] dark:text-white">Water Savings:</strong> <span className="text-[#19C765]">{selectedGuide.savingPotential}</span></div>
          </div>
        </div>
      </section>
    </div>
  );
}
