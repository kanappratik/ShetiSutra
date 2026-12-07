"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Upload,
  Volume2,
  Plane,
  AlertTriangle,
  CheckCircle2,
  Download,
  Share2,
  Video,
  VideoOff,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { validatePlantFarmImage } from "@/lib/imageGuard";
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
  symptoms?: L10n;
  causes?: L10n;
  treatment: L10n;
  prevention?: L10n;
  disclaimer: L10n;
  severity: string;
  confidence: number;
  lowConfidence?: boolean;
  recommendationNote?: L10n | null;
  affectedPct: number;
  analyzedAt?: string;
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

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  useEffect(() => {
    if (!token) return;
    apiRequest<DiseaseAnalysis[]>("/api/disease/history", { cacheKey: "disease_history" })
      .then(setHistory)
      .catch(() => undefined);
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [token]);

  const startCamera = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => undefined);
        }
      }, 50);
    } catch {
      setError("Camera access unavailable. Use the upload button or mobile camera input.");
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraActive(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const captured = new File([blob], `leaf-${Date.now()}.jpg`, { type: "image/jpeg" });
      onFileChange(captured);
      stopCamera();
    }, "image/jpeg");
  };

  const onFileChange = async (selected: File | null) => {
    setResult(null);
    setDroneResult(null);
    setError("");
    if (!selected) {
      setFile(null);
      setPreview("");
      return;
    }
    const guardErr = await validatePlantFarmImage(selected, false);
    if (guardErr) {
      setFile(null);
      setPreview("");
      setError(guardErr);
      return;
    }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const submitScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Please upload only a plant, leaf, or farm photo.");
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

  const downloadReport = (r: DiseaseAnalysis) => {
    const text = [
      "ShetiSutra Disease Screening Report",
      `Date: ${r.analyzedAt || new Date().toISOString()}`,
      `Crop: ${r.crop}`,
      `Diagnosis: ${pickL10n(r.diagnosis, lang)}`,
      `Confidence: ${Math.round(r.confidence * 100)}% | Severity: ${r.severity}`,
      `Summary: ${pickL10n(r.summary, lang)}`,
      r.symptoms ? `Symptoms: ${pickL10n(r.symptoms, lang)}` : "",
      r.causes ? `Possible Causes: ${pickL10n(r.causes, lang)}` : "",
      `Treatment: ${pickL10n(r.treatment, lang)}`,
      r.prevention ? `Prevention: ${pickL10n(r.prevention, lang)}` : "",
      `Disclaimer: ${pickL10n(r.disclaimer, lang)}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `shetisutra-${r.crop}-diagnosis.txt`;
    a.click();
  };

  const shareReport = async (r: DiseaseAnalysis) => {
    const text = `${r.crop.toUpperCase()} - ${pickL10n(r.diagnosis, lang)} (${Math.round(
      r.confidence * 100
    )}%): ${pickL10n(r.treatment, lang)}`;
    if (navigator.share) {
      await navigator.share({ title: "ShetiSutra Diagnosis", text }).catch(() => undefined);
    } else {
      await navigator.clipboard?.writeText(text);
      setError("Diagnosis summary copied to clipboard for sharing.");
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <Camera className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-lg font-bold">AI Crop Disease Detection</h1>
        <p className="text-sm text-slate-600">Sign in to capture/upload leaf photos and save scan history.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="card grid items-center gap-4 p-4 sm:grid-cols-12">
        <div className="space-y-2 sm:col-span-8">
          <h1 className="text-2xl font-bold text-[#0D2414] dark:text-white">
            {pickL10n({ en: "AI Crop Disease Detection", hi: "एआई फसल रोग पहचान", mr: "एआय पीक रोग तपासणी" }, lang)}
          </h1>
          <p className="text-sm text-[#36503e] dark:text-[#A7B9AC]">
            OpenCV HSV chlorophyll, lesion contour &amp; drone canopy vigor screening
          </p>
          <div className="inline-flex rounded-xl border border-[#d1e3d6] bg-[#eef6f0] p-1 dark:border-[#143B25] dark:bg-[#0A120C]">
            <button
              onClick={() => setScanMode("leaf")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                scanMode === "leaf" ? "bg-[#A5F02F] text-[#050805]" : "text-[#36503e] dark:text-[#A7B9AC]"
              }`}
            >
              <Camera className="mr-1.5 inline h-3.5 w-3.5" />
              Leaf Photo
            </button>
            <button
              onClick={() => setScanMode("drone")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                scanMode === "drone" ? "bg-[#A5F02F] text-[#050805]" : "text-[#36503e] dark:text-[#A7B9AC]"
              }`}
            >
              <Plane className="mr-1.5 inline h-3.5 w-3.5" />
              Drone RGB Scan
            </button>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#d1e3d6] dark:border-[#143B25] sm:col-span-4">
          <img src="/images/crop-doctor.jpg" alt="Farmer scanning plant leaf in field" className="h-32 w-full object-cover" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submitScan} className="card space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Crop</label>
              <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
                {CROPS.map((c) => (
                  <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>
                ))}
              </select>
            </div>
            <div className="flex items-end">
              {!cameraActive ? (
                <button type="button" onClick={startCamera} className="btn-secondary w-full text-xs">
                  <Video className="h-4 w-4" />
                  Open Live Camera
                </button>
              ) : (
                <button type="button" onClick={stopCamera} className="btn-secondary w-full text-xs">
                  <VideoOff className="h-4 w-4" />
                  Close Camera
                </button>
              )}
            </div>
          </div>

          {cameraActive && (
            <div className="space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-3">
              <video ref={videoRef} playsInline muted className="max-h-60 w-full rounded-xl bg-slate-900/5 object-cover" />
              <button type="button" onClick={capturePhoto} className="btn-primary w-full text-xs">
                <Camera className="h-4 w-4" />
                Capture Leaf Snapshot
              </button>
            </div>
          )}

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-emerald-700/30 bg-emerald-50/40 p-5 text-center hover:bg-emerald-50">
            <Upload className="h-7 w-7 text-emerald-700" />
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
              className="max-h-56 w-full rounded-2xl border border-emerald-900/10 object-cover"
            />
          )}

          {scanMode === "leaf" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Field Observation (optional)</label>
              <input
                className="input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g., Lower leaves showing spots after rain"
              />
            </div>
          )}

          {error && (
            <div className="rounded-md border border-rose-500/50 bg-rose-950/60 p-3 text-xs font-bold text-rose-200">
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Analyzing with OpenCV..." : scanMode === "leaf" ? "Analyze Leaf Image" : "Run Drone Canopy Scan"}
          </button>
        </form>

        <div className="space-y-4">
          {result && (
            <div className="card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      result.severity === "none" && !result.lowConfidence
                        ? "bg-emerald-100 text-emerald-800"
                        : result.severity === "high"
                        ? "bg-rose-100 text-rose-800"
                        : "bg-amber-100 text-amber-900"
                    }`}
                  >
                    {result.severity === "none" && !result.lowConfidence ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    Severity: {result.severity} • {Math.round(result.confidence * 100)}% confidence
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-slate-900">{pickL10n(result.diagnosis, lang)}</h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() =>
                      speakText(`${pickL10n(result.diagnosis, lang)}. ${pickL10n(result.treatment, lang)}`, lang)
                    }
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button onClick={() => downloadReport(result)} className="btn-secondary px-2.5 py-1.5 text-xs" title="Download report">
                    <Download className="h-4 w-4" />
                  </button>
                  <button onClick={() => shareReport(result)} className="btn-secondary px-2.5 py-1.5 text-xs" title="Share report">
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {result.lowConfidence && result.recommendationNote && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-950">
                  {pickL10n(result.recommendationNote, lang)}
                </div>
              )}

              <p className="text-sm text-slate-700">{pickL10n(result.summary, lang)}</p>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                {result.symptoms && (
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="font-bold uppercase text-slate-700">Symptoms</div>
                    <p className="mt-1 text-slate-700">{pickL10n(result.symptoms, lang)}</p>
                  </div>
                )}
                {result.causes && (
                  <div className="rounded-xl bg-slate-50 p-3">
                    <div className="font-bold uppercase text-slate-700">Possible Causes</div>
                    <p className="mt-1 text-slate-700">{pickL10n(result.causes, lang)}</p>
                  </div>
                )}
              </div>

              <div className="rounded-xl bg-emerald-50 p-3.5">
                <div className="text-xs font-bold uppercase text-emerald-900">Treatment Recommendations</div>
                <p className="mt-1 text-sm text-emerald-950">{pickL10n(result.treatment, lang)}</p>
              </div>

              {result.prevention && (
                <div className="rounded-xl border border-emerald-200 bg-white p-3.5 text-xs">
                  <div className="font-bold uppercase text-emerald-900">Preventive Measures</div>
                  <p className="mt-1 text-slate-700">{pickL10n(result.prevention, lang)}</p>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2 text-xs">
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
                <div className="card-soft">
                  <div className="text-xs text-slate-500">Canopy Coverage</div>
                  <div className="text-lg font-bold text-emerald-900">{droneResult.canopyCoveragePct}%</div>
                </div>
                <div className="rounded-2xl bg-amber-50 p-4">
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
              <h3 className="text-sm font-bold text-slate-900">Detection History</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {history.slice(0, 8).map((item, idx) => (
                  <button
                    key={item.id ?? idx}
                    onClick={() => setResult(item)}
                    className="flex w-full items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-left text-xs hover:bg-emerald-50"
                  >
                    <div>
                      <span className="font-semibold capitalize">{item.crop}</span> •{" "}
                      <span>{pickL10n(item.diagnosis, lang)}</span>
                    </div>
                    <span className="font-semibold text-slate-600">
                      {item.severity} ({Math.round((item.confidence || 0) * 100)}%)
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
