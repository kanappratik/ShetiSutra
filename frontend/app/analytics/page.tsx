"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { BarChart3 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { L10n, pickL10n } from "@/lib/i18n";

interface Prediction {
  key: string;
  score: number;
  label: L10n;
  advice: L10n;
}

interface FarmEvent {
  id: number;
  eventType: string;
  crop?: string;
  severity?: string;
  metricValue?: number;
  summary: string;
  occurredAt: string;
}

interface AnalyticsOverview {
  healthScore: number;
  band: string;
  status: L10n;
  diseaseRisk: number;
  waterStress: number;
  yieldIndex: number;
  latestNdvi: number;
  latestMoisture: number | null;
  totalEvents: number;
  predictions: Prediction[];
  recentEvents: FarmEvent[];
}

export default function AnalyticsPage() {
  const { token, lang } = useAuth();
  const [data, setData] = useState<AnalyticsOverview | null>(null);

  const loadAnalytics = async () => {
    const res = await apiRequest<AnalyticsOverview>("/api/analytics/overview", {
      cacheKey: "analytics_overview",
    });
    setData(res);
  };

  useEffect(() => {
    if (token) loadAnalytics().catch(() => undefined);
  }, [token]);

  const loadSample = async () => {
    const res = await apiRequest<AnalyticsOverview>("/api/analytics/sample", { method: "POST" });
    setData(res);
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <BarChart3 className="mx-auto h-10 w-10 text-purple-700" />
        <h1 className="text-lg font-bold">Farm Analytics</h1>
        <p className="text-sm text-slate-600">Sign in to view crop health scores, predictions, and Kafka-aggregated farm history.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickL10n({ en: "Farm Analytics & Predictions", hi: "खेत विश्लेषण व पूर्वानुमान", mr: "शेती विश्लेषण व अंदाज" }, lang)}
          </h1>
          <p className="text-sm text-slate-600">
            Real-time crop health index aggregated from AI disease scans, weather alerts, IoT sensors, and drone surveys
          </p>
        </div>
        <button onClick={loadSample} className="btn-secondary text-xs">Seed Sample History</button>
      </div>

      {data && (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="card bg-emerald-50/70">
              <div className="text-xs font-semibold text-emerald-800">Crop Health Score</div>
              <div className="mt-1 text-3xl font-bold text-emerald-950">{data.healthScore}/100</div>
              <div className="mt-1 text-xs font-medium text-emerald-700">{pickL10n(data.status, lang)}</div>
            </div>
            <div className="card">
              <div className="text-xs font-semibold text-slate-500">Yield Outlook</div>
              <div className="mt-1 text-3xl font-bold text-slate-900">{data.yieldIndex}%</div>
            </div>
            <div className="card">
              <div className="text-xs font-semibold text-slate-500">Latest Drone NDVI</div>
              <div className="mt-1 text-3xl font-bold text-emerald-700">{data.latestNdvi}</div>
            </div>
            <div className="card">
              <div className="text-xs font-semibold text-slate-500">Tracked Events</div>
              <div className="mt-1 text-3xl font-bold text-slate-900">{data.totalEvents}</div>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {data.predictions.map((pred) => (
              <div key={pred.key} className="card space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900">{pickL10n(pred.label, lang)}</span>
                  <span className="font-mono text-sm font-bold text-emerald-800">{pred.score}%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{ width: `${Math.min(100, Math.max(5, pred.score))}%` }}
                  />
                </div>
                <p className="text-xs text-slate-600">{pickL10n(pred.advice, lang)}</p>
              </div>
            ))}
          </div>

          <div className="card space-y-3">
            <h2 className="font-bold text-slate-900">Farm History Timeline</h2>
            {data.recentEvents.length === 0 ? (
              <p className="text-xs text-slate-500">No events logged yet. Scan a leaf, log a sensor, or seed sample history.</p>
            ) : (
              <div className="space-y-2">
                {data.recentEvents.map((ev) => (
                  <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 font-bold uppercase text-emerald-900">
                        {ev.eventType}
                      </span>
                      <span className="font-medium text-slate-900">{ev.summary}</span>
                    </div>
                    <span className="text-slate-500">{new Date(ev.occurredAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
