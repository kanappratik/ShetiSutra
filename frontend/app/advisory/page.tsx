"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Sprout,
  BookmarkPlus,
  Volume2,
  CheckCircle2,
  Circle,
  FlaskConical,
  Calendar,
  MessageSquare,
  RefreshCw,
} from "lucide-react";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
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

interface FarmTask {
  id: number;
  crop: string;
  category: string;
  title: L10n;
  detail: L10n;
  dueDate: string;
  status: string;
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

interface SoilEval {
  statuses: Record<string, string>;
  recommendation: L10n;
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

export default function AdvisoryPage() {
  const { farmer, token, lang, refreshPending } = useAuth();
  const [tab, setTab] = useState<"advisory" | "planner" | "crops" | "soil" | "harvest">("advisory");

  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [issue, setIssue] = useState("general");
  const [stage, setStage] = useState("vegetative");
  const [soil, setSoil] = useState(farmer?.soilType || "loam");
  const [advice, setAdvice] = useState<AdvisoryResponse | null>(null);
  const [plans, setPlans] = useState<AdvisoryResponse[]>([]);

  const [tasks, setTasks] = useState<FarmTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDate, setNewTaskDate] = useState(new Date().toISOString().slice(0, 10));

  const [season, setSeason] = useState("rabi");
  const [waterAvail, setWaterAvail] = useState("moderate");
  const [prevCrop, setPrevCrop] = useState("soybean");
  const [cropRecs, setCropRecs] = useState<CropRec[]>([]);

  const [ph, setPh] = useState("7.2");
  const [ec, setEc] = useState("0.45");
  const [oc, setOc] = useState("0.55");
  const [nitrogen, setNitrogen] = useState("220");
  const [phosphorus, setPhosphorus] = useState("16");
  const [potassium, setPotassium] = useState("240");
  const [soilEval, setSoilEval] = useState<SoilEval | null>(null);
  const [soilNotice, setSoilNotice] = useState("");

  const [sowingDate, setSowingDate] = useState(farmer?.sowingDate || "2026-10-15");
  const [variety, setVariety] = useState(farmer?.cropVariety || "");
  const [harvestPred, setHarvestPred] = useState<HarvestPred | null>(null);
  const [question, setQuestion] = useState("");
  const [qaAnswer, setQaAnswer] = useState("");
  const [advError, setAdvError] = useState("");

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
    loadAdvice(false).catch(() => undefined);
    apiRequest<AdvisoryResponse[]>("/api/advisory/plans", { cacheKey: "advisory_plans" }).then(setPlans).catch(() => undefined);
    apiRequest<FarmTask[]>("/api/advisory/tasks", { cacheKey: "farm_tasks" }).then(setTasks).catch(() => undefined);
  }, [token]);

  const generateSchedule = async () => {
    setAdvError("");
    try {
      const res = await apiRequest<FarmTask[]>("/api/advisory/tasks/generate", {
        method: "POST",
        body: JSON.stringify({
          crop,
          sowingDate: sowingDate || null,
          soil,
          method: farmer?.irrigationMethod || "drip",
        }),
      });
      setTasks(res);
    } catch (err) {
      setAdvError(err instanceof Error ? err.message : "Could not generate task schedule.");
    }
  };

  const toggleTask = async (task: FarmTask) => {
    const nextStatus = task.status === "completed" ? "pending" : "completed";
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
    await mutateWithOfflineQueue(
      `/api/advisory/tasks/${task.id}`,
      "PUT",
      { status: nextStatus },
      `Task ${pickL10n(task.title, lang)}`
    );
    refreshPending();
  };

  const addCustomTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const res = await mutateWithOfflineQueue<FarmTask>(
      "/api/advisory/tasks",
      "POST",
      { crop, category: "general", title: newTaskTitle, detail: "", dueDate: newTaskDate },
      `Task: ${newTaskTitle}`
    );
    refreshPending();
    setNewTaskTitle("");
    if (res.data) setTasks((prev) => [...prev, res.data!]);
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

  const handleSoilOcr = async (file: File | null) => {
    if (!file) return;
    setSoilNotice("Reading soil card...");
    try {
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
      setSoilNotice(`Read ${res.fieldsExtracted} numbers. Please check before saving.`);
    } catch (err) {
      setSoilNotice(err instanceof Error ? err.message : "Could not read image");
    }
  };

  const saveSoil = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdvError("");
    try {
      const res = await apiRequest<SoilEval>("/api/advisory/soil-tests", {
        method: "POST",
        body: JSON.stringify({
          crop,
          ph: ph ? Number(ph) : null,
          ec: ec ? Number(ec) : null,
          organicCarbon: oc ? Number(oc) : null,
          nitrogen: nitrogen ? Number(nitrogen) : null,
          phosphorus: phosphorus ? Number(phosphorus) : null,
          potassium: potassium ? Number(potassium) : null,
        }),
      });
      setSoilEval(res);
      setSoilNotice("Saved! Future crop advice will use this soil report.");
    } catch (err) {
      setSoilNotice(err instanceof Error ? err.message : "Could not save soil report.");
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

  const askKnowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAdvError("");
    try {
      const res = await apiRequest<{ answer: L10n }>("/api/advisory/assistant", {
        method: "POST",
        body: JSON.stringify({ question, crop, soil }),
      });
      setQaAnswer(pickL10n(res.answer, lang));
    } catch (err) {
      setQaAnswer(err instanceof Error ? err.message : "Could not answer question right now.");
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md text-center space-y-3">
        <Sprout className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-lg font-bold">Smart Crop Advice</h1>
        <p className="text-sm text-slate-600">Sign in to view personalized fertilizer, daily tasks & soil advice.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pickL10n({ en: "Crop Advice & Planner", hi: "फसल सलाह व कार्य योजना", mr: "पीक सल्ला व नियोजन" }, lang)}
        </h1>
        <p className="text-sm text-slate-600">Pick one simple tab below to get fertilizer advice, tasks, or harvest dates</p>
      </div>

      {/* Simple horizontally scrollable pill tabs on mobile */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: "advisory", label: { en: "Crop Advice", hi: "फसल सलाह", mr: "पीक सल्ला" } },
          { id: "planner", label: { en: "Daily Tasks", hi: "दैनिक कार्य", mr: "दैनिक कामे" } },
          { id: "crops", label: { en: "Best Crop", hi: "उचित फसल", mr: "योग्य पीक" } },
          { id: "soil", label: { en: "Soil Card", hi: "मिट्टी जांच", mr: "माती तपासणी" } },
          { id: "harvest", label: { en: "Harvest & Ask", hi: "कटाई व सवाल", mr: "काढणी व प्रश्न" } },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id as typeof tab)}
            className={`whitespace-nowrap ${tab === t.id ? "btn-primary text-xs" : "btn-secondary text-xs"}`}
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

      {tab === "advisory" && (
        <div className="space-y-4 animate-fade-up">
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
              <button onClick={() => loadAdvice(false)} className="btn-primary flex-1">Show Advice</button>
              <button onClick={() => loadAdvice(true)} className="btn-secondary" title="Save Plan">
                <BookmarkPlus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {advice && (
            <div className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-emerald-950">{pickL10n(advice.title, lang)}</h2>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => speakText(`${pickL10n(advice.title, lang)}. ${pickL10n(advice.fertilizer, lang)}`, lang)}
                    className="btn-secondary px-3 py-1.5 text-xs"
                  >
                    <Volume2 className="h-4 w-4" />
                    Listen
                  </button>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2 text-sm">
                <div className="card-soft">
                  <div className="text-xs font-bold uppercase text-emerald-900">Fertilizer</div>
                  <p className="mt-1 text-slate-800">{pickL10n(advice.fertilizer, lang)}</p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-950/30">
                  <div className="text-xs font-bold uppercase text-amber-900 dark:text-amber-300">Spray & Protection</div>
                  <p className="mt-1 text-slate-800 dark:text-[#C4D6CA]">{pickL10n(advice.pesticide, lang)}</p>
                </div>
                <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4 dark:border-sky-500/30 dark:bg-[#071822]">
                  <div className="text-xs font-bold uppercase text-sky-900 dark:text-sky-300">Watering</div>
                  <p className="mt-1 text-slate-800 dark:text-[#DCEFF8]">{pickL10n(advice.irrigation, lang)}</p>
                </div>
                {advice.prevention && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-[#164028] dark:bg-[#070B08]">
                    <div className="text-xs font-bold uppercase text-slate-700 dark:text-[#A5F02F]">Disease Prevention</div>
                    <p className="mt-1 text-slate-800 dark:text-[#C4D6CA]">{pickL10n(advice.prevention, lang)}</p>
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500">{pickL10n(advice.disclaimer, lang)}</p>
            </div>
          )}

          {plans.length > 0 && (
            <div className="card space-y-2">
              <h3 className="text-sm font-bold">Saved Advice</h3>
              <div className="grid gap-2 md:grid-cols-2">
                {plans.slice(0, 4).map((p, i) => (
                  <div key={p.id ?? i} className="rounded-xl bg-slate-50 p-3 text-xs">
                    <div className="font-bold text-emerald-900">{pickL10n(p.title, lang)}</div>
                    <p className="mt-1 text-slate-700">{pickL10n(p.treatment, lang)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "planner" && (
        <div className="grid gap-6 lg:grid-cols-2 animate-fade-up">
          <div className="card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-slate-900">Your Farm Tasks</h2>
              <button onClick={generateSchedule} className="btn-secondary text-xs py-1.5">
                <RefreshCw className="h-3.5 w-3.5" />
                Auto-Create
              </button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {tasks.length === 0 ? (
                <p className="text-xs text-slate-500">Tap Auto-Create to make your weekly task list.</p>
              ) : (
                tasks.map((t) => (
                  <div key={t.id} className="flex items-start justify-between gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                    <button onClick={() => toggleTask(t)} className="flex items-start gap-2.5 text-left">
                      {t.status === "completed" ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-700" />
                      ) : (
                        <Circle className="mt-0.5 h-4 w-4 text-slate-400" />
                      )}
                      <div>
                        <div className={`font-bold ${t.status === "completed" ? "line-through text-slate-400" : "text-slate-900"}`}>
                          {pickL10n(t.title, lang)}
                        </div>
                        <div className="text-slate-600">{pickL10n(t.detail, lang)}</div>
                      </div>
                    </button>
                    <span className="font-mono text-[11px] text-emerald-800">{t.dueDate}</span>
                  </div>
                ))
              )}
            </div>
          </div>

          <form onSubmit={addCustomTask} className="card space-y-3 h-fit">
            <h2 className="font-bold text-slate-900">Add a Reminder</h2>
            <input className="input" value={newTaskTitle} onChange={(e) => setNewTaskTitle(e.target.value)} placeholder="e.g., Buy onion seed" />
            <input type="date" className="input" value={newTaskDate} onChange={(e) => setNewTaskDate(e.target.value)} />
            <button type="submit" className="btn-primary w-full">Save Task</button>
          </form>
        </div>
      )}

      {tab === "crops" && (
        <div className="space-y-4 animate-fade-up">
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
            <button onClick={loadCropRecs} className="btn-primary">Suggest Crops</button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {cropRecs.map((rec) => (
              <div key={rec.crop} className="card space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-emerald-950">{pickL10n(rec.name, lang)}</h3>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                    {rec.suitabilityScore}% match
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-700">
                  <div>Cost/acre: <strong>₹{rec.estimatedInvestmentPerAcre.toLocaleString()}</strong></div>
                  <div>Yield: <strong>{rec.expectedYieldPerAcre}</strong></div>
                  <div>Income est.: <strong>{rec.potentialRevenuePerAcre}</strong></div>
                  <div>Risk: <strong>{rec.risk}</strong></div>
                </div>
                <p className="card-soft text-xs text-emerald-950">{pickL10n(rec.rotationNote, lang)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "soil" && (
        <div className="grid gap-6 lg:grid-cols-2 animate-fade-up">
          <form onSubmit={saveSoil} className="card space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <FlaskConical className="h-4 w-4 text-emerald-700" />
                Soil Health Card
              </div>
              <label className="btn-secondary cursor-pointer px-3 py-1.5 text-xs">
                Scan Report Photo
                <input type="file" accept="image/*" className="hidden" onChange={(e) => handleSoilOcr(e.target.files?.[0] || null)} />
              </label>
            </div>
            {soilNotice && <div className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-900">{soilNotice}</div>}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div><label className="text-slate-500">pH</label><input className="input" value={ph} onChange={(e) => setPh(e.target.value)} /></div>
              <div><label className="text-slate-500">EC</label><input className="input" value={ec} onChange={(e) => setEc(e.target.value)} /></div>
              <div><label className="text-slate-500">Org. Carbon %</label><input className="input" value={oc} onChange={(e) => setOc(e.target.value)} /></div>
              <div><label className="text-slate-500">Nitrogen</label><input className="input" value={nitrogen} onChange={(e) => setNitrogen(e.target.value)} /></div>
              <div><label className="text-slate-500">Phosphorus</label><input className="input" value={phosphorus} onChange={(e) => setPhosphorus(e.target.value)} /></div>
              <div><label className="text-slate-500">Potassium</label><input className="input" value={potassium} onChange={(e) => setPotassium(e.target.value)} /></div>
            </div>
            <button type="submit" className="btn-primary w-full">Save & Get Soil Advice</button>
          </form>

          {soilEval && (
            <div className="card space-y-3">
              <h3 className="font-bold text-slate-900">Soil Result</h3>
              <div className="grid grid-cols-3 gap-2 text-xs">
                {Object.entries(soilEval.statuses).map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-slate-50 p-2.5">
                    <span className="capitalize text-slate-500">{k}</span>
                    <div className="font-bold text-emerald-900">{v}</div>
                  </div>
                ))}
              </div>
              <div className="card-soft text-sm text-emerald-950">{pickL10n(soilEval.recommendation, lang)}</div>
            </div>
          )}
        </div>
      )}

      {tab === "harvest" && (
        <div className="grid gap-6 lg:grid-cols-2 animate-fade-up">
          <div className="card space-y-3">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <Calendar className="h-4 w-4 text-emerald-700" />
              When will my crop be ready?
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
              <input className="input" value={variety} onChange={(e) => setVariety(e.target.value)} placeholder="Variety" />
              <input type="date" className="input" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} />
            </div>
            <button onClick={loadHarvest} className="btn-primary w-full">Check Harvest Date</button>
            {harvestPred && (
              <div className="card-soft space-y-1.5 text-xs">
                <div className="text-sm font-bold text-emerald-950">
                  {harvestPred.expectedHarvestDate} ({harvestPred.daysRemaining} days left)
                </div>
                <p className="text-slate-800">{pickL10n(harvestPred.guidance, lang)}</p>
              </div>
            )}
          </div>

          <form onSubmit={askKnowledge} className="card space-y-3">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <MessageSquare className="h-4 w-4 text-emerald-700" />
              Ask a Farming Question
            </div>
            <input
              className="input"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="e.g., What fertilizer should I use for onion?"
            />
            <button type="submit" className="btn-primary w-full">Get Answer</button>
            {qaAnswer && <div className="card-soft text-sm text-emerald-950">{qaAnswer}</div>}
          </form>
        </div>
      )}
    </div>
  );
}
