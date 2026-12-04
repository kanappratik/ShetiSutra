"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sprout, BookmarkPlus, Volume2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";

interface AdvisoryResponse {
  id?: number;
  crop: string;
  issue: string;
  stage: string;
  title: L10n;
  summary: L10n;
  fertilizer: L10n;
  pesticide: L10n;
  irrigation: L10n;
  treatment: L10n;
  disclaimer: L10n;
  createdAt?: string;
}

const ISSUES = ["general", "blight", "mildew", "chlorosis", "rust", "healthy"];
const STAGES = ["sowing", "vegetative", "flowering", "harvest"];

export default function AdvisoryPage() {
  const { farmer, token, lang } = useAuth();
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [issue, setIssue] = useState("general");
  const [stage, setStage] = useState("vegetative");
  const [advice, setAdvice] = useState<AdvisoryResponse | null>(null);
  const [plans, setPlans] = useState<AdvisoryResponse[]>([]);
  const [loading, setLoading] = useState(false);

  const loadAdvice = async (save = false) => {
    setLoading(true);
    try {
      const data = await apiRequest<AdvisoryResponse>(
        `/api/advisory${save ? "/plans" : ""}?crop=${crop}&issue=${issue}&stage=${stage}`,
        { method: save ? "POST" : "GET", cacheKey: `advisory_${crop}_${issue}_${stage}` }
      );
      setAdvice(data);
      if (save) {
        const list = await apiRequest<AdvisoryResponse[]>("/api/advisory/plans", { cacheKey: "advisory_plans" });
        setPlans(list);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    loadAdvice(false).catch(() => undefined);
    apiRequest<AdvisoryResponse[]>("/api/advisory/plans", { cacheKey: "advisory_plans" })
      .then(setPlans)
      .catch(() => undefined);
  }, [token]);

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <Sprout className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-lg font-bold">Smart Crop Advisory</h1>
        <p className="text-sm text-slate-600">Sign in to access localized fertilizer, pesticide & irrigation guidance.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pickL10n({ en: "Smart Crop Advisory", hi: "स्मार्ट फसल सलाह", mr: "स्मार्ट पीक सल्ला" }, lang)}
        </h1>
        <p className="text-sm text-slate-600">
          Fertilizer, pesticide, irrigation, and stage-wise treatment guidance
        </p>
      </div>

      <div className="card grid gap-3 sm:grid-cols-4">
        <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
          {CROPS.map((c) => (
            <option key={c.id} value={c.id}>
              {pickL10n(c.label, lang)}
            </option>
          ))}
        </select>
        <select className="input" value={issue} onChange={(e) => setIssue(e.target.value)}>
          {ISSUES.map((i) => (
            <option key={i} value={i}>
              Issue: {i}
            </option>
          ))}
        </select>
        <select className="input" value={stage} onChange={(e) => setStage(e.target.value)}>
          {STAGES.map((s) => (
            <option key={s} value={s}>
              Stage: {s}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <button onClick={() => loadAdvice(false)} disabled={loading} className="btn-primary flex-1">
            Get Advice
          </button>
          <button onClick={() => loadAdvice(true)} disabled={loading} className="btn-secondary" title="Save Plan">
            <BookmarkPlus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {advice && (
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-emerald-950">{pickL10n(advice.title, lang)}</h2>
            <button
              onClick={() =>
                speakText(
                  `${pickL10n(advice.title, lang)}. ${pickL10n(advice.fertilizer, lang)}`,
                  lang
                )
              }
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <Volume2 className="h-4 w-4" />
              Listen
            </button>
          </div>
          <p className="text-sm text-slate-700">{pickL10n(advice.summary, lang)}</p>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl bg-emerald-50/70 p-4">
              <div className="text-xs font-bold uppercase text-emerald-900">Fertilizer</div>
              <p className="mt-1 text-sm text-slate-800">{pickL10n(advice.fertilizer, lang)}</p>
            </div>
            <div className="rounded-2xl bg-amber-50/70 p-4">
              <div className="text-xs font-bold uppercase text-amber-900">Plant Protection</div>
              <p className="mt-1 text-sm text-slate-800">{pickL10n(advice.pesticide, lang)}</p>
            </div>
            <div className="rounded-2xl bg-sky-50/70 p-4">
              <div className="text-xs font-bold uppercase text-sky-900">Irrigation</div>
              <p className="mt-1 text-sm text-slate-800">{pickL10n(advice.irrigation, lang)}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="text-xs font-bold uppercase text-slate-700">Stage Treatment</div>
              <p className="mt-1 text-sm text-slate-800">{pickL10n(advice.treatment, lang)}</p>
            </div>
          </div>

          <p className="text-xs text-slate-500">{pickL10n(advice.disclaimer, lang)}</p>
        </div>
      )}

      {plans.length > 0 && (
        <div className="card space-y-3">
          <h3 className="text-sm font-bold text-slate-900">Saved Advisory Plans</h3>
          <div className="grid gap-3 md:grid-cols-2">
            {plans.slice(0, 6).map((plan, idx) => (
              <div key={plan.id ?? idx} className="rounded-xl border border-emerald-900/10 p-3 text-sm">
                <div className="font-bold text-emerald-900">{pickL10n(plan.title, lang)}</div>
                <div className="text-xs text-slate-500">
                  {plan.crop} • {plan.issue} • {plan.stage}
                </div>
                <p className="mt-1 text-xs text-slate-700">{pickL10n(plan.treatment, lang)}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
