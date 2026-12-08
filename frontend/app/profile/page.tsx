"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCircle2, FileText, LocateFixed, Mail, Save, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { LoadingSpinner } from "@/components/ui/loading-animation";
import { apiRequest, FarmerDoc } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, Lang, pickL10n } from "@/lib/i18n";

interface NotifRow {
  id: number;
  channel: string;
  category: string;
  subject?: string | null;
  message: string;
  status: string;
  providerInfo: string;
  createdAt: string;
}

export default function ProfilePage() {
  const { farmer, token, adminSession, lang, refreshProfile, ready } = useAuth();
  const [name, setName] = useState(farmer?.name || "");
  const [email, setEmail] = useState(farmer?.email || "");
  const [language, setLanguage] = useState<Lang>(farmer?.language || lang);
  const [state, setState] = useState(farmer?.state || "Maharashtra");
  const [district, setDistrict] = useState(farmer?.district || "");
  const [village, setVillage] = useState(farmer?.village || "");
  const [latitude, setLatitude] = useState(farmer?.latitude ?? 18.1517);
  const [longitude, setLongitude] = useState(farmer?.longitude ?? 74.5773);
  const [acres, setAcres] = useState(farmer?.farmAreaAcres ?? 2);
  const [primaryCrop, setPrimaryCrop] = useState(farmer?.primaryCrop || "onion");
  const [soilType, setSoilType] = useState(farmer?.soilType || "loam");
  const [irrigationMethod, setIrrigationMethod] = useState(farmer?.irrigationMethod || "drip");
  const [waterSource, setWaterSource] = useState(farmer?.waterSource || "borewell");
  const [plantingMethod, setPlantingMethod] = useState(farmer?.plantingMethod || "transplanting");
  const [cropVariety, setCropVariety] = useState(farmer?.cropVariety || "");
  const [sowingDate, setSowingDate] = useState(farmer?.sowingDate || "");
  const [notifyEmail, setNotifyEmail] = useState(farmer?.notifyEmail ?? true);

  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [notifs, setNotifs] = useState<NotifRow[]>([]);
  const [vaultDocs, setVaultDocs] = useState<FarmerDoc[]>([]);
  const [alertCat, setAlertCat] = useState("FARM_UPDATE");
  const [customMsg, setCustomMsg] = useState("");

  useEffect(() => {
    if (!farmer) return;
    setName(farmer.name || "");
    setEmail(farmer.email || "");
    setLanguage(farmer.language || lang);
    setState(farmer.state || "Maharashtra");
    setDistrict(farmer.district || "");
    setVillage(farmer.village || "");
    setLatitude(farmer.latitude ?? 18.1517);
    setLongitude(farmer.longitude ?? 74.5773);
    setAcres(farmer.farmAreaAcres ?? 2);
    setPrimaryCrop(farmer.primaryCrop || "onion");
    setSoilType(farmer.soilType || "loam");
    setIrrigationMethod(farmer.irrigationMethod || "drip");
    setWaterSource(farmer.waterSource || "borewell");
    setPlantingMethod(farmer.plantingMethod || "transplanting");
    setCropVariety(farmer.cropVariety || "");
    setSowingDate(farmer.sowingDate || "");
    setNotifyEmail(farmer.notifyEmail ?? true);
  }, [farmer, lang]);

  const loadNotifs = async () => {
    if (!token) return;
    const [rows, docs] = await Promise.all([
      apiRequest<NotifRow[]>("/api/auth/notifications").catch(() => []),
      apiRequest<FarmerDoc[]>("/api/auth/documents").catch(() => []),
    ]);
    setNotifs(rows);
    setVaultDocs(docs);
  };

  const removeVaultDoc = async (docId: number) => {
    try {
      await apiRequest(`/api/auth/documents/${docId}`, { method: "DELETE" });
      setVaultDocs((prev) => prev.filter((d) => d.id !== docId));
      setMsg("Document removed from your Profile Vault.");
    } catch {
      // Ignore error
    }
  };

  useEffect(() => {
    loadNotifs();
  }, [token]);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setMsg("");
    try {
      await apiRequest("/api/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          name,
          email: email.trim() || null,
          language,
          state,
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
          sowingDate: sowingDate || null,
          activeCrops: primaryCrop,
          notifyEmail,
        }),
      });
      await refreshProfile();
      setMsg("Farmer profile & notification settings saved in PostgreSQL.");
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not save profile");
    } finally {
      setSaving(false);
    }
  };

  const sendUpdate = async () => {
    if (!token) return;
    setSaving(true);
    setMsg("");
    try {
      const res = await apiRequest<{ dispatches: { channel: string; status: string }[]; notice?: string }>(
        "/api/auth/notifications/send-update",
        {
          method: "POST",
          body: JSON.stringify({
            category: alertCat,
            message: customMsg.trim() || null,
            lang: language || lang,
          }),
        }
      );
      setCustomMsg("");
      await loadNotifs();
      const summary = res.dispatches.map((d) => `${d.channel} (${d.status})`).join(" • ");
      setMsg(res.notice ? `${summary} — ${res.notice}` : `Update sent: ${summary}`);
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Dispatch failed");
    } finally {
      setSaving(false);
    }
  };

  if (!ready) {
    return <LoadingSpinner label="Loading profile..." />;
  }

  if (!token && adminSession) {
    return (
      <div className="mx-auto max-w-2xl space-y-4 py-4">
        <div className="card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#A5F02F] text-black shadow">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#19C765]">
                  ShetiSutra Admin Profile • ID #{adminSession.id}
                </span>
                <h1 className="text-xl font-extrabold text-[#0D2414] dark:text-white">
                  {adminSession.name}
                </h1>
              </div>
            </div>
            <Link href="/admin" className="btn-lime min-h-0 px-4 py-2 text-xs">
              Open Admin Console
            </Link>
          </div>
          <div className="grid gap-3 text-xs sm:grid-cols-2">
            <div className="rounded-md border border-[#c8ded0] bg-[#f4f8f5] p-3 dark:border-[#164028] dark:bg-[#050805]">
              <div className="text-[10px] font-bold uppercase text-[#789582]">Admin Login ID</div>
              <div className="mt-1 font-bold text-[#0D2414] dark:text-white">{adminSession.email}</div>
            </div>
            <div className="rounded-md border border-[#c8ded0] bg-[#f4f8f5] p-3 dark:border-[#164028] dark:bg-[#050805]">
              <div className="text-[10px] font-bold uppercase text-[#789582]">Audit Alert Inbox</div>
              <div className="mt-1 font-bold text-[#15803d] dark:text-[#A5F02F]">
                {adminSession.notificationEmail || "System Configured Inbox"}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1">
            <Link href="/admin" className="btn-secondary min-h-0 px-4 py-2 text-xs">
              Manage Users &amp; Communities
            </Link>
            <Link href="/community" className="btn-secondary min-h-0 px-4 py-2 text-xs">
              Open Community Hub
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="card mx-auto max-w-md space-y-3 py-8 text-center">
        <UserCheck className="mx-auto h-10 w-10 text-[#19C765]" />
        <h1 className="text-lg font-bold text-[#0D2414] dark:text-white">Farmer Profile &amp; Notifications</h1>
        <p className="text-xs text-[#36503e] dark:text-[#C4D6CA]">
          Sign in or register an account to manage your farm details, OTP login, and Email notifications.
        </p>
        <Link href="/login" className="btn-lime w-full">Sign In / Register</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="card grid items-center gap-4 p-4 sm:grid-cols-12">
        <div className="space-y-1 sm:col-span-8">
          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#c8ded0] bg-[#eef6f0] px-2.5 py-1 text-xs font-bold text-[#15803d] dark:border-[#164028] dark:bg-[#000000] dark:text-[#A5F02F]">
            <UserCheck className="h-3.5 w-3.5" />
            Database Farmer Record • ID #{farmer?.id}
          </span>
          <h1 className="text-xl font-bold text-[#0D2414] dark:text-white">
            {farmer?.name} — Profile, Farm Info &amp; Notifications
          </h1>
          <p className="text-xs text-[#36503e] dark:text-[#C4D6CA]">
            Registered Mobile: <strong>{farmer?.phone}</strong> • Email:{" "}
            <strong>{farmer?.email || "Not set"}</strong>
          </p>
          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={() => document.getElementById("profile-form")?.scrollIntoView({ behavior: "smooth" })}
              className="btn-lime min-h-0 px-3.5 py-1.5 text-xs"
            >
              <Save className="h-3.5 w-3.5" />
              Update Profile
            </button>
            <button
              type="button"
              onClick={() => document.getElementById("notifications")?.scrollIntoView({ behavior: "smooth" })}
              className="btn-secondary min-h-0 px-3.5 py-1.5 text-xs"
            >
              <Bell className="h-3.5 w-3.5 text-[#A5F02F]" />
              Notifications ({notifs.length})
            </button>
          </div>
        </div>
        <div className="relative h-28 overflow-hidden rounded-md border border-[#164028] sm:col-span-4">
          <img
            src="/images/agro-drone.jpg"
            alt="Precision farm monitoring"
            className="animate-ken-burns h-full w-full object-cover"
          />
        </div>
      </div>

      {msg && (
        <div className="flex items-center gap-2 rounded-md border border-[#19C765] bg-[#eef6f0] px-4 py-2.5 text-xs font-semibold text-[#15803d] dark:bg-[#07150C] dark:text-[#A5F02F]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {msg}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        <form id="profile-form" onSubmit={saveProfile} className="card space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#0D2414] dark:text-white">User &amp; Farm Details</h2>
            <button type="submit" disabled={saving} className="btn-lime min-h-0 px-3 py-1.5 text-xs">
              <Save className="h-3.5 w-3.5" />
              {saving ? "Updating..." : "Update Profile"}
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Full Name</label>
              <input className="input text-xs" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Email Address (OTP &amp; Alerts)</label>
              <input type="email" className="input text-xs" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="farmer@example.com" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Language</label>
              <select className="input text-xs" value={language} onChange={(e) => setLanguage(e.target.value as Lang)}>
                <option value="mr">मराठी</option>
                <option value="hi">हिन्दी</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Primary Crop</label>
              <select className="input text-xs" value={primaryCrop} onChange={(e) => setPrimaryCrop(e.target.value)}>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">State</label>
              <input className="input text-xs" value={state} onChange={(e) => setState(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">District</label>
              <input className="input text-xs" value={district} onChange={(e) => setDistrict(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Village</label>
              <input className="input text-xs" value={village} onChange={(e) => setVillage(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Area (Acres)</label>
              <input type="number" step="0.1" className="input text-xs" value={acres} onChange={(e) => setAcres(Number(e.target.value))} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Soil Type</label>
              <select className="input text-xs" value={soilType} onChange={(e) => setSoilType(e.target.value)}>
                <option value="loam">Loam</option>
                <option value="black_cotton">Black Cotton</option>
                <option value="clay">Clay</option>
                <option value="sandy">Sandy</option>
                <option value="red">Red</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Irrigation</label>
              <select className="input text-xs" value={irrigationMethod} onChange={(e) => setIrrigationMethod(e.target.value)}>
                <option value="drip">Drip</option>
                <option value="sprinkler">Sprinkler</option>
                <option value="furrow">Furrow</option>
                <option value="flood">Flood</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Crop Variety</label>
              <input className="input text-xs" value={cropVariety} onChange={(e) => setCropVariety(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#36503e] dark:text-[#C4D6CA]">Sowing Date</label>
              <input type="date" className="input text-xs" value={sowingDate} onChange={(e) => setSowingDate(e.target.value)} />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className="flex items-center gap-2 rounded-sm border border-[#c8ded0] bg-[#f4f8f5] px-3 py-2 text-xs font-semibold dark:border-[#164028] dark:bg-[#000000]">
              <input type="checkbox" checked={notifyEmail} onChange={(e) => setNotifyEmail(e.target.checked)} />
              Email Notifications
            </label>
            <button
              type="button"
              onClick={() =>
                navigator.geolocation?.getCurrentPosition((p) => {
                  setLatitude(Number(p.coords.latitude.toFixed(4)));
                  setLongitude(Number(p.coords.longitude.toFixed(4)));
                })
              }
              className="btn-secondary min-h-0 px-3 py-2 text-xs"
            >
              <LocateFixed className="h-3.5 w-3.5" />
              GPS ({latitude}, {longitude})
            </button>
          </div>

          <button type="submit" disabled={saving} className="btn-lime w-full">
            <Save className="h-4 w-4" />
            {saving ? "Saving Updates..." : "Update & Save Profile to Database"}
          </button>
        </form>

        <section id="notifications" className="card space-y-3 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0D2414] dark:text-white">
              <Bell className="h-4 w-4 text-[#A5F02F]" />
              Notification Center &amp; Dispatch
            </h2>
            <button type="button" onClick={() => void loadNotifs()} className="btn-secondary min-h-0 px-2.5 py-1 text-[11px]">
              Refresh
            </button>
          </div>

          <div className="space-y-2 rounded-md border border-[#c8ded0] bg-[#f4f8f5] p-3 dark:border-[#164028] dark:bg-[#000000]">
            <select value={alertCat} onChange={(e) => setAlertCat(e.target.value)} className="input h-9 min-h-0 text-xs">
              <option value="FARM_UPDATE">Crop &amp; Water Summary Update</option>
              <option value="WEATHER_ALERT">Weather &amp; Spray Alert</option>
              <option value="IRRIGATION">Irrigation Schedule Reminder</option>
              <option value="TASK_DUE">Daily Task Reminder</option>
            </select>
            <textarea
              rows={2}
              value={customMsg}
              onChange={(e) => setCustomMsg(e.target.value)}
              placeholder="Optional custom farm alert text (leave empty for AI auto-summary)..."
              className="input text-xs"
            />
            <button type="button" onClick={sendUpdate} disabled={saving} className="btn-primary w-full text-xs">
              <Mail className="h-3.5 w-3.5" />
              Send Email Alert
            </button>
            <p className="text-[11px] text-[#789582]">
              Instant multilingual HTML Email alerts (Marathi / Hindi / English) are delivered straight to your registered inbox.
            </p>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#36503e] dark:text-[#C4D6CA]">
              Delivery Audit Log ({notifs.length})
            </div>
            <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {notifs.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#4b6352] dark:text-[#8aa393]">
                  No notifications recorded yet.
                </p>
              ) : (
                notifs.map((n) => (
                  <div key={n.id} className="rounded-sm border border-[#c8ded0] bg-[#f4f8f5] p-2.5 text-xs dark:border-[#164028] dark:bg-[#000000]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-sm bg-[#A5F02F] px-1.5 py-0.5 text-[10px] font-bold text-[#000000]">
                        {n.channel} • {n.category}
                      </span>
                      <span className={`font-mono text-[10px] font-bold ${n.status === "SENT_LIVE" ? "text-[#19C765]" : "text-amber-400"}`}>
                        {n.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#0D2414] dark:text-white">{n.message}</p>
                    <div className="mt-1 text-[10px] text-[#4b6352] dark:text-[#8aa393]">
                      {n.providerInfo} • {new Date(n.createdAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Saved Document Vault (Synced directly with Government Schemes Auto-Fill) */}
      <section id="vault" className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0D2414] dark:text-white">
              <ShieldCheck className="h-4 w-4 text-[#A5F02F]" />
              {pickL10n(
                {
                  en: "Saved Farmer Document Vault",
                  hi: "सहेजे गए किसान दस्तावेज़ वॉल्ट",
                  mr: "जतन केलेले शेतकरी कागदपत्र व्हॉल्ट",
                },
                lang
              )}
              <span className="rounded-sm bg-[#143B25] px-2 py-0.5 text-[11px] font-bold text-[#A5F02F]">
                {vaultDocs.length}
              </span>
            </h2>
            <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
              Documents uploaded in Government Schemes save here in PostgreSQL for 1-click auto-fetch across official scheme websites.
            </p>
          </div>
          <Link href="/schemes#auto-form-filler" className="btn-lime min-h-0 px-3.5 py-1.5 text-xs">
            <FileText className="h-3.5 w-3.5" />
            Upload / Auto-Fill Schemes
          </Link>
        </div>

        {(farmer?.surveyOrGatNumber || farmer?.aadhaarMasked || farmer?.bankIfsc) && (
          <div className="grid gap-2 sm:grid-cols-4 text-xs">
            <div className="rounded-sm border border-[#164028] bg-[#f4f8f5] dark:bg-[#000000] p-2.5">
              <div className="text-[10px] uppercase text-[#789582]">Saved 7/12 Survey/Gat</div>
              <div className="font-bold text-[#0D2414] dark:text-white">{farmer?.surveyOrGatNumber || "--"}</div>
            </div>
            <div className="rounded-sm border border-[#164028] bg-[#f4f8f5] dark:bg-[#000000] p-2.5">
              <div className="text-[10px] uppercase text-[#789582]">Saved Aadhaar Mask</div>
              <div className="font-bold text-[#0D2414] dark:text-white">{farmer?.aadhaarMasked || "--"}</div>
            </div>
            <div className="rounded-sm border border-[#164028] bg-[#f4f8f5] dark:bg-[#000000] p-2.5">
              <div className="text-[10px] uppercase text-[#789582]">Saved Bank IFSC</div>
              <div className="font-bold text-[#0D2414] dark:text-white">{farmer?.bankIfsc || "--"}</div>
            </div>
            <div className="rounded-sm border border-[#164028] bg-[#f4f8f5] dark:bg-[#000000] p-2.5">
              <div className="text-[10px] uppercase text-[#789582]">Saved PAN Ref</div>
              <div className="font-bold text-[#0D2414] dark:text-white">{farmer?.panMasked || "--"}</div>
            </div>
          </div>
        )}

        {vaultDocs.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#164028] bg-[#f4f8f5] dark:bg-[#000000] p-5 text-center text-xs text-[#4b6352] dark:text-[#8aa393]">
            No documents vaulted yet. Upload your 7/12 Satbara, Aadhaar, PAN, or Bank Passbook on the Government Schemes page and it will auto-save here.
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {vaultDocs.map((doc) => (
              <div
                key={doc.id}
                className="flex items-start justify-between gap-3 rounded-md border border-[#c8ded0] bg-[#f4f8f5] p-3 text-xs dark:border-[#164028] dark:bg-[#000000]"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {doc.previewDataUrl ? (
                    <img
                      src={doc.previewDataUrl}
                      alt={doc.docType}
                      className="h-14 w-14 shrink-0 rounded-sm border border-[#164028] object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-sm bg-[#143B25] text-[#A5F02F]">
                      <FileText className="h-6 w-6" />
                    </div>
                  )}
                  <div className="min-w-0 space-y-0.5">
                    <div className="truncate font-bold text-[#0D2414] dark:text-white">{doc.docType}</div>
                    <div className="truncate text-[11px] text-[#789582]">{doc.fileName}</div>
                    <div className="truncate text-[11px] font-semibold text-[#19C765]">
                      {[doc.surveyOrGatNumber, doc.aadhaarMasked, doc.bankIfsc, doc.panMasked].filter(Boolean).join(" • ") || "Verified OCR Record"}
                    </div>
                    <div className="text-[10px] text-[#789582]">{new Date(doc.createdAt).toLocaleDateString()}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void removeVaultDoc(doc.id)}
                  className="rounded-sm p-1.5 text-[#789582] hover:text-rose-500"
                  aria-label="Delete document"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
