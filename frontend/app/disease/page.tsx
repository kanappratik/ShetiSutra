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
  Wrench,
  BookOpen,
  Users,
  ScanLine,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { validatePlantFarmImage } from "@/lib/imageGuard";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";
import { FieldNdviMap } from "@/components/FieldNdviMap";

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
  const [hudTab, setHudTab] = useState<"diagnose" | "analysis">("diagnose");
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [taskCreatedMsg, setTaskCreatedMsg] = useState("");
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

  const createTreatmentTask = async (r: DiseaseAnalysis) => {
    setTaskCreatedMsg("");
    try {
      await apiRequest("/api/advisory/tasks", {
        method: "POST",
        body: JSON.stringify({
          crop: r.crop,
          category: "protection",
          title: `Treat ${pickL10n(r.diagnosis, "en")} (${r.crop})`,
          detail: pickL10n(r.treatment, "en"),
          dueDate: new Date().toISOString().slice(0, 10),
        }),
      });
      setTaskCreatedMsg("Treatment reminder saved to Today's Tasks ✓");
    } catch {
      setTaskCreatedMsg("Could not add treatment task.");
    }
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
            <div className="relative overflow-hidden rounded-2xl border border-[#19C765]/50 bg-black">
              <img
                src={preview}
                alt="Selected crop sample"
                className="max-h-60 w-full object-cover opacity-90"
              />
              {/* Precision Leaf Scanner HUD Overlay */}
              <div className="pointer-events-none absolute inset-4 rounded-lg border-2 border-sky-400/80 shadow-[inset_0_0_24px_rgba(56,189,248,0.25)]">
                <div className="absolute -left-0.5 -top-0.5 h-4 w-4 border-l-2 border-t-2 border-[#A5F02F]" />
                <div className="absolute -right-0.5 -top-0.5 h-4 w-4 border-r-2 border-t-2 border-[#A5F02F]" />
                <div className="absolute -bottom-0.5 -left-0.5 h-4 w-4 border-b-2 border-l-2 border-[#A5F02F]" />
                <div className="absolute -bottom-0.5 -right-0.5 h-4 w-4 border-b-2 border-r-2 border-[#A5F02F]" />
                <div className="flex items-center justify-between bg-black/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  <span className="flex items-center gap-1"><ScanLine className="h-3 w-3 text-[#A5F02F]" /> {loading ? "SCANNING LEAF..." : result ? "SCAN COMPLETE" : "READY TO SCAN"}</span>
                  {result && <span className="text-[#A5F02F]">{Math.round(result.confidence * 100)}% CONFIDENCE</span>}
                </div>
              </div>
            </div>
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
            <div className="card space-y-4 border-[#19C765]/40">
              {/* Diagnose | Analysis Switcher */}
              <div className="grid grid-cols-2 gap-1 rounded-md border border-[#c8ded0] bg-[#eef6f0] p-1 dark:border-[#164028] dark:bg-[#050805]">
                <button
                  type="button"
                  onClick={() => setHudTab("diagnose")}
                  className={`rounded-sm py-1.5 text-xs font-bold ${hudTab === "diagnose" ? "bg-[#A5F02F] text-black" : "text-[#36503e] dark:text-[#C4D6CA]"}`}
                >
                  Diagnose
                </button>
                <button
                  type="button"
                  onClick={() => setHudTab("analysis")}
                  className={`rounded-sm py-1.5 text-xs font-bold ${hudTab === "analysis" ? "bg-[#A5F02F] text-black" : "text-[#36503e] dark:text-[#C4D6CA]"}`}
                >
                  Analysis &amp; Metrics
                </button>
              </div>

              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      result.severity === "none" && !result.lowConfidence
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-[#A5F02F]"
                        : result.severity === "high"
                        ? "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
                        : "bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-300"
                    }`}
                  >
                    {result.severity === "none" && !result.lowConfidence ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    )}
                    Severity: {result.severity} • {Math.round(result.confidence * 100)}% confidence
                  </span>
                  <h2 className="mt-2 text-xl font-bold text-[#0D2414] dark:text-white">{pickL10n(result.diagnosis, lang)}</h2>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      speakText(`${pickL10n(result.diagnosis, lang)}. ${pickL10n(result.treatment, lang)}`, lang)
                    }
                    className="btn-secondary px-2.5 py-1.5 text-xs"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => downloadReport(result)} className="btn-secondary px-2.5 py-1.5 text-xs" title="Download report">
                    <Download className="h-4 w-4" />
                  </button>
                  <button type="button" onClick={() => shareReport(result)} className="btn-secondary px-2.5 py-1.5 text-xs" title="Share report">
                    <Share2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {result.lowConfidence && result.recommendationNote && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-950/30 p-3 text-xs font-semibold text-amber-200">
                  {pickL10n(result.recommendationNote, lang)}
                </div>
              )}

              {hudTab === "diagnose" ? (
                <div className="space-y-3">
                  <p className="text-sm text-[#36503e] dark:text-[#C4D6CA]">{pickL10n(result.summary, lang)}</p>

                  <div className="rounded-xl border border-[#19C765]/40 bg-[#eef6f0] p-3.5 dark:bg-[#07180d]">
                    <div className="text-xs font-bold uppercase text-[#15803d] dark:text-[#A5F02F]">Treatment Recommendations</div>
                    <p className="mt-1 text-sm text-[#0D2414] dark:text-[#DCE9E0]">{pickL10n(result.treatment, lang)}</p>
                  </div>

                  {/* Direct 1-Tap Action Strip: Treat Now, Learn More, Ask Community */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => createTreatmentTask(result)}
                      className="btn-lime min-h-0 px-3.5 py-2 text-xs"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      Treat Now (Add Task)
                    </button>
                    <Link
                      href={`/learning?cat=${encodeURIComponent("Crop Diseases")}`}
                      className="btn-secondary min-h-0 px-3.5 py-2 text-xs"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Learn More
                    </Link>
                    <Link
                      href={`/community?channel=crop-problems&crop=${encodeURIComponent(result.crop)}&title=${encodeURIComponent(pickL10n(result.diagnosis, "en") + " detected (" + Math.round(result.confidence * 100) + "%)")}&notes=${encodeURIComponent(pickL10n(result.treatment, "en"))}`}
                      className="btn-secondary min-h-0 px-3.5 py-2 text-xs"
                    >
                      <Users className="h-3.5 w-3.5" />
                      Ask Experts in Community
                    </Link>
                  </div>

                  {taskCreatedMsg && (
                    <div className="text-xs font-bold text-[#19C765]">{taskCreatedMsg}</div>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2 text-xs">
                    {result.symptoms && (
                      <div className="rounded-xl border border-[#163621] bg-[#f4f9f5] p-3 dark:bg-[#050805]">
                        <div className="font-bold uppercase text-[#19C765]">Symptoms</div>
                        <p className="mt-1 text-[#36503e] dark:text-[#C4D6CA]">{pickL10n(result.symptoms, lang)}</p>
                      </div>
                    )}
                    {result.causes && (
                      <div className="rounded-xl border border-[#163621] bg-[#f4f9f5] p-3 dark:bg-[#050805]">
                        <div className="font-bold uppercase text-[#19C765]">Possible Causes</div>
                        <p className="mt-1 text-[#36503e] dark:text-[#C4D6CA]">{pickL10n(result.causes, lang)}</p>
                      </div>
                    )}
                  </div>

                  {result.prevention && (
                    <div className="rounded-xl border border-[#19C765]/30 bg-[#f4f9f5] p-3.5 text-xs dark:bg-[#050805]">
                      <div className="font-bold uppercase text-[#15803d] dark:text-[#A5F02F]">Preventive Measures</div>
                      <p className="mt-1 text-[#36503e] dark:text-[#C4D6CA]">{pickL10n(result.prevention, lang)}</p>
                    </div>
                  )}

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-xl border border-[#163621] bg-[#f4f9f5] p-2.5 dark:bg-[#050805]">
                      <span className="text-[#789582]">Healthy Green</span>
                      <div className="font-bold text-[#19C765]">{result.metrics.healthyGreenPct}%</div>
                    </div>
                    <div className="rounded-xl border border-[#163621] bg-[#f4f9f5] p-2.5 dark:bg-[#050805]">
                      <span className="text-[#789582]">Chlorosis Yellow</span>
                      <div className="font-bold text-amber-400">{result.metrics.chlorosisYellowPct}%</div>
                    </div>
                    <div className="rounded-xl border border-[#163621] bg-[#f4f9f5] p-2.5 dark:bg-[#050805]">
                      <span className="text-[#789582]">Lesions / Spots</span>
                      <div className="font-bold text-rose-400">
                        {result.metrics.lesionBrownPct}% ({result.metrics.lesionSpotCount})
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-[11px] text-[#789582]">{pickL10n(result.disclaimer, lang)}</p>
            </div>
          )}

          {droneResult && (
            <FieldNdviMap
              crop={droneResult.crop}
              avgNdvi={droneResult.estimatedNdvi}
              canopyPct={droneResult.canopyCoveragePct}
              stressedPct={droneResult.stressedAreaPct}
              quadrants={droneResult.quadrants}
              sourceLabel={pickL10n(droneResult.status, lang)}
            />
          )}

          {history.length > 0 && (
            <div className="card space-y-3">
              <h3 className="text-sm font-bold text-[#0D2414] dark:text-white">Detection History</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {history.slice(0, 8).map((item, idx) => (
                  <button
                    key={item.id ?? idx}
                    onClick={() => setResult(item)}
                    className="flex w-full items-center justify-between rounded-xl border border-[#163621] bg-[#f4f9f5] px-3 py-2 text-left text-xs hover:border-[#A5F02F] dark:bg-[#050805]"
                  >
                    <div className="text-[#0D2414] dark:text-white">
                      <span className="font-semibold capitalize">{item.crop}</span> •{" "}
                      <span>{pickL10n(item.diagnosis, lang)}</span>
                    </div>
                    <span className="font-semibold text-[#19C765]">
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
