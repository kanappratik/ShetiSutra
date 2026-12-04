"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Camera, Upload, Volume2, Plane, AlertTriangle, CheckCircle2 } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";

interface DiseaseAnalysis {
  id?: number;
  crop: string;
  condition: string;
  conditionCode: string;
  diagnosis: L10n;
  summary: L10n;
  treatment: L10n;
  disclaimer: L10n;
  severity: string;
  confidence: number;
  affectedPct: number;
  metrics: {
    healthyGreenPct: number;
    chlorosisYellowPct: number;
    lesionBrownPct: number;
    mildewWhitePct: number;
    lesionSpotCount: number;
    foliageCoveragePct: number;
  };
}

interface DroneResult {
  crop: string;
  estimatedNdvi: number;
  canopyCoveragePct: number;
  stressedAreaPct: number;
  quadrants: Record<string, number>;
  status: L10n;
  disclaimer: L10n;
}

export default function DiseasePage() {
  const { farmer, token, lang } = useAuth();
  const [scanMode, setScanMode] = useState<"leaf" | "drone">("leaf");
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<DiseaseAnalysis | null>(null);
  const [droneResult, setDroneResult] = useState<DroneResult | null>(null);
  const [history, setHistory] = useState<DiseaseAnalysis[]>([]);

  useEffect(() => {
    if (!token) return;
    apiRequest<DiseaseAnalysis[]>("/api/disease/history", { cacheKey: "disease_history" })
      .then(setHistory)
      .catch(() => undefined);
  }, [token]);

  const onFileChange = (selected: File | null) => {
    setFile(selected);
    setResult(null);
    setDroneResult(null);
    if (selected) {
      setPreview(URL.createObjectURL(selected));
    } else {
      setPreview("");
    }
  };

  const submitScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please select a leaf or field image first.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("crop", crop);
      if (farmer?.latitude != null) form.append("latitude", String(farmer.latitude));
      if (farmer?.longitude != null) form.append("longitude", String(farmer.longitude));

      if (scanMode === "leaf") {
        form.append("notes", notes);
        const data = await apiRequest<DiseaseAnalysis>("/api/disease/analyze", {
          method: "POST",
          body: form,
        });
        setResult(data);
        setHistory((prev) => [data, ...prev.slice(0, 9)]);
      } else {
        form.append("acres", String(farmer?.farmAreaAcres ?? 2));
        const data = await apiRequest<DroneResult>("/api/disease/drone-scan", {
          method: "POST",
          body: form,
        });
        setDroneResult(data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Image analysis failed");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <Camera className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-lg font-bold">AI Crop Disease Detection</h1>
        <p className="text-sm text-slate-600">Sign in to upload leaf or drone photos and save scan history.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickL10n({ en: "AI Crop Disease Detection", hi: "एआई फसल रोग पहचान", mr: "एआय पीक रोग तपासणी" }, lang)}
          </h1>
          <p className="text-sm text-slate-600">
            OpenCV HSV chlorophyll, lesion contour & drone canopy vigor analysis
          </p>
        </div>

        <div className="flex rounded-xl border border-emerald-900/15 bg-white p-1">
          <button
            onClick={() => setScanMode("leaf")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              scanMode === "leaf" ? "bg-emerald-700 text-white" : "text-slate-600"
            }`}
          >
            <Camera className="mr-1.5 inline h-3.5 w-3.5" />
            Leaf Photo
          </button>
          <button
            onClick={() => setScanMode("drone")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              scanMode === "drone" ? "bg-emerald-700 text-white" : "text-slate-600"
            }`}
          >
            <Plane className="mr-1.5 inline h-3.5 w-3.5" />
            Drone RGB Scan
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submitScan} className="card space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Crop</label>
            <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>
                  {pickL10n(c.label, lang)}
                </option>
              ))}
            </select>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-700/30 bg-emerald-50/40 p-6 text-center hover:bg-emerald-50">
            <Upload className="h-8 w-8 text-emerald-700" />
            <span className="mt-2 text-sm font-semibold text-emerald-950">
              {file ? file.name : "Upload or capture leaf / field photo"}
            </span>
            <span className="mt-1 text-xs text-slate-500">JPG, PNG, WEBP</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => onFileChange(e.target.files?.[0] || null)}
            />
          </label>

          {preview && (
            <img
              src={preview}
              alt="Selected crop sample"
              className="max-h-60 w-full rounded-2xl object-cover border border-emerald-900/10"
            />
          )}

          {scanMode === "leaf" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Field Observation (optional)</label>
              <input
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Lower leaves showing purple spots after rain"
              />
            </div>
          )}

          {error && <div className="rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-800">{error}</div>}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Analyzing with OpenCV..." : scanMode === "leaf" ? "Analyze Leaf Image" : "Run Drone Canopy Scan"}
          </button>
        </form>

        <div className="space-y-4">
          {result && (
            <div className="card space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      result.severity === "none"
                        ? "bg-emerald-100 text-emerald-800"
                        : result.severity === "high"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {result.severity === "none" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    Severity: {result.severity} • {Math.round(result.confidence * 100)}% confidence
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-slate-900">
                    {pickL10n(result.diagnosis, lang)}
                  </h2>
                </div>
                <button
                  onClick={() =>
                    speakText(
                      `${pickL10n(result.diagnosis, lang)}. ${pickL10n(result.treatment, lang)}`,
                      lang
                    )
                  }
                  className="btn-secondary px-3 py-2 text-xs"
                >
                  <Volume2 className="h-4 w-4" />
                  Listen
                </button>
              </div>

              <p className="text-sm text-slate-700">{pickL10n(result.summary, lang)}</p>

              <div className="rounded-xl bg-emerald-50 p-3.5">
                <div className="text-xs font-bold uppercase text-emerald-900">Recommended Action</div>
                <p className="mt-1 text-sm text-emerald-950">{pickL10n(result.treatment, lang)}</p>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="text-slate-500">Healthy Green</span>
                  <div className="font-bold text-emerald-700">{result.metrics.healthyGreenPct}%</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="text-slate-500">Chlorosis Yellow</span>
                  <div className="font-bold text-amber-700">{result.metrics.chlorosisYellowPct}%</div>
                </div>
                <div className="rounded-xl bg-slate-50 p-2.5">
                  <span className="text-slate-500">Lesions / Spots</span>
                  <div className="font-bold text-rose-700">
                    {result.metrics.lesionBrownPct}% ({result.metrics.lesionSpotCount})
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-slate-500">{pickL10n(result.disclaimer, lang)}</p>
            </div>
          )}

          {droneResult && (
            <div className="card space-y-4">
              <h2 className="text-xl font-bold text-slate-900">
                Drone Canopy Vigor (Est. NDVI {droneResult.estimatedNdvi})
              </h2>
              <p className="text-sm font-medium text-emerald-800">{pickL10n(droneResult.status, lang)}</p>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl bg-emerald-50 p-3">
                  <div className="text-xs text-slate-500">Canopy Coverage</div>
                  <div className="text-lg font-bold text-emerald-900">{droneResult.canopyCoveragePct}%</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3">
                  <div className="text-xs text-slate-500">Stressed Zone</div>
                  <div className="text-lg font-bold text-amber-900">{droneResult.stressedAreaPct}%</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                {Object.entries(droneResult.quadrants).map(([q, score]) => (
                  <div key={q} className="rounded-xl border border-slate-200 p-2.5">
                    <span className="capitalize text-slate-500">{q}</span>
                    <div className="font-bold text-slate-900">Vigor {score}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {history.length > 0 && (
            <div className="card space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Recent Scans</h3>
              <div className="space-y-2">
                {history.slice(0, 5).map((item, idx) => (
                  <div
                    key={item.id ?? idx}
                    className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold capitalize">{item.crop}</span> •{" "}
                      <span>{pickL10n(item.diagnosis, lang)}</span>
                    </div>
                    <span className="font-semibold text-slate-600">{item.severity}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
