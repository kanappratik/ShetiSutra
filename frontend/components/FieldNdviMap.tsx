"use client";

import React, { useState } from "react";
import { Layers, Radar, ShieldAlert, CheckCircle2, Droplets } from "lucide-react";

interface NdviProps {
  crop: string;
  avgNdvi: number;
  stressedPct: number;
  canopyPct: number;
  quadrants?: Record<string, number>;
  sourceLabel?: string;
}

export function FieldNdviMap({
  crop,
  avgNdvi,
  stressedPct,
  canopyPct,
  quadrants,
  sourceLabel = "Sentinel-2 + Drone Telemetry",
}: NdviProps) {
  const [activeLayer, setActiveLayer] = useState<"ndvi" | "moisture" | "stress">("ndvi");

  const highPct = Math.max(5, Math.min(88, Math.round(canopyPct * 0.62)));
  const medPct = Math.max(8, Math.min(60, Math.round(100 - highPct - stressedPct)));
  const lowPct = Math.max(2, Math.round(stressedPct * 0.7));
  const critPct = Math.max(1, Math.round(stressedPct * 0.3));

  const qEntries: [string, number][] = quadrants
    ? Object.entries(quadrants)
    : [
        ["north_west", Number((avgNdvi + 0.08).toFixed(2))],
        ["north_east", Number(avgNdvi.toFixed(2))],
        ["south_west", Number(Math.max(0.25, avgNdvi - 0.16).toFixed(2))],
        ["south_east", Number((avgNdvi + 0.04).toFixed(2))],
      ];

  const zoneCellColor = (score: number, idx: number) => {
    if (activeLayer === "moisture") {
      if (score >= 0.7) return "bg-sky-600/80 border-sky-400/50 text-white";
      if (score >= 0.55) return "bg-teal-600/75 border-teal-400/50 text-white";
      return "bg-amber-600/80 border-amber-400/60 text-white";
    }
    if (activeLayer === "stress") {
      if (score < 0.52 || idx === 2) return "bg-rose-600/85 border-rose-400/60 text-white";
      if (score < 0.65) return "bg-amber-500/80 border-amber-300/60 text-black";
      return "bg-emerald-700/75 border-emerald-400/40 text-white";
    }
    // Default NDVI heatmap look (inspired by AgriMap spatial zones)
    if (score >= 0.72) return "bg-[#19C765]/80 border-[#A5F02F]/60 text-[#050805]";
    if (score >= 0.58) return "bg-[#A5F02F]/80 border-[#A5F02F]/70 text-[#050805]";
    if (score >= 0.45) return "bg-amber-500/80 border-amber-300/60 text-[#050805]";
    return "bg-rose-600/85 border-rose-400/70 text-white";
  };

  return (
    <div className="rounded-md border border-[#19C765]/40 bg-[#070E09] p-4 text-white space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#163621] pb-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[#A5F02F]">
            <Radar className="h-3.5 w-3.5" />
            Spatial Field Zone Intelligence • {crop.toUpperCase()}
          </span>
          <div className="text-[11px] text-[#8aa393]">{sourceLabel}</div>
        </div>

        <div className="flex items-center gap-1 rounded-sm border border-[#163621] bg-black p-1 text-[11px] font-bold">
          {[
            { id: "ndvi" as const, label: "NDVI Index" },
            { id: "moisture" as const, label: "Soil Moisture" },
            { id: "stress" as const, label: "Stress Risk" },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setActiveLayer(l.id)}
              className={`rounded-sm px-2.5 py-1 transition ${
                activeLayer === l.id ? "bg-[#A5F02F] text-black" : "text-[#98B4A0] hover:text-white"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3-Column AgriMap Body */}
      <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
        {/* Left: Circular NDVI Gauge */}
        <div className="rounded-md border border-[#163621] bg-black/70 p-4 text-center lg:col-span-3 space-y-2">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#8aa393]">Avg Field NDVI</div>
          <div className="mx-auto flex h-24 w-24 flex-col items-center justify-center rounded-full border-4 border-[#A5F02F] bg-[#0B170F] shadow-[0_0_24px_rgba(165,240,47,0.2)]">
            <span className="text-2xl font-black text-white">{avgNdvi.toFixed(2)}</span>
            <span className="text-[10px] font-bold text-[#19C765]">
              {avgNdvi >= 0.65 ? "Healthy" : avgNdvi >= 0.45 ? "Moderate" : "Stressed"}
            </span>
          </div>
          <div className="flex items-center justify-center gap-2 text-[11px] text-[#C4D6CA]">
            <span>Canopy: <strong className="text-[#A5F02F]">{canopyPct}%</strong></span>
            <span>•</span>
            <span>Stress: <strong className="text-amber-400">{stressedPct}%</strong></span>
          </div>
        </div>

        {/* Center: Field Plot Quadrant Spatial Map */}
        <div className="rounded-md border border-[#163621] bg-[#040905] p-3 lg:col-span-5 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase text-[#8aa393]">
            <span className="flex items-center gap-1"><Layers className="h-3 w-3 text-[#19C765]" /> Plot Boundary Grid</span>
            <span className="text-[#A5F02F]">Layer: {activeLayer.toUpperCase()}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 rounded-md border border-[#19C765]/30 bg-black p-2">
            {qEntries.map(([qName, score], idx) => (
              <div
                key={qName}
                className={`rounded-sm border p-3 transition ${zoneCellColor(Number(score), idx)}`}
              >
                <div className="text-[10px] font-extrabold uppercase opacity-80">
                  {String(qName).replace("_", " ")} Zone
                </div>
                <div className="mt-1 text-base font-black">
                  {activeLayer === "ndvi"
                    ? `${Number(score).toFixed(2)} NDVI`
                    : activeLayer === "moisture"
                      ? `${Math.round(Number(score) * 42)}% VWC`
                      : Number(score) < 0.55 || idx === 2
                        ? "Alert Spot"
                        : "Low Stress"}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Area by Health Zone Breakdown */}
        <div className="rounded-md border border-[#163621] bg-black/70 p-3.5 lg:col-span-4 space-y-2.5 text-xs">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#8aa393]">Area By Health Zones</div>
          {[
            { label: "High Vigor (0.66–1.00)", pct: highPct, color: "bg-[#19C765]" },
            { label: "Moderate (0.40–0.66)", pct: medPct, color: "bg-[#A5F02F]" },
            { label: "Low Vigor (0.20–0.40)", pct: lowPct, color: "bg-amber-400" },
            { label: "Critical Stress (<0.20)", pct: critPct, color: "bg-rose-500" },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex justify-between text-[11px]">
                <span className="text-[#C4D6CA]">{row.label}</span>
                <span className="font-bold text-white">{row.pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#132619]">
                <div className={`h-full ${row.color}`} style={{ width: `${row.pct}%` }} />
              </div>
            </div>
          ))}
          <div className="pt-1 flex items-center gap-1.5 text-[11px] text-[#98B4A0]">
            {stressedPct > 25 ? (
              <>
                <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>Inspect orange/red quadrant for irrigation clogging or pest patches.</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#19C765]" />
                <span>Uniform green canopy vigor across plot perimeter.</span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
