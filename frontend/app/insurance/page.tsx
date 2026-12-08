"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Calculator,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Plus,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { apiRequest, FarmerDoc } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";

interface InsurancePolicy {
  id: number;
  schemeName: string;
  insurerName: string;
  policyNumber: string;
  crop: string;
  season: string;
  acresInsured: number;
  sumInsuredInr: number;
  premiumPaidInr: number;
  validFrom?: string | null;
  validTo?: string | null;
  status: string;
}

interface InsuranceClaim {
  id: number;
  policyId?: number | null;
  crop: string;
  causeOfLoss: string;
  incidentDate?: string | null;
  affectedAcres: number;
  estimatedLossPct: number;
  estimatedClaimInr: number;
  damagePhotos: string[];
  checklist: Record<string, boolean>;
  applicationRef?: string | null;
  claimStatus: string;
  notes?: string | null;
  updatedAt: string;
}

const CLAIM_STAGES = [
  "Draft",
  "Intimated (72h)",
  "Survey Pending",
  "Docs Submitted",
  "Approved",
  "Settled",
];

async function compressDamagePhoto(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return null;
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      try {
        const maxSide = 600;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.68));
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export default function CropInsurancePage() {
  const { farmer, token, lang } = useAuth();
  const [policies, setPolicies] = useState<InsurancePolicy[]>([]);
  const [claims, setClaims] = useState<InsuranceClaim[]>([]);
  const [vaultDocs, setVaultDocs] = useState<FarmerDoc[]>([]);

  // Policy Form
  const [schemeName, setSchemeName] = useState("PMFBY (Pradhan Mantri Fasal Bima Yojana)");
  const [insurerName, setInsurerName] = useState("Agriculture Insurance Company (AIC)");
  const [policyNumber, setPolicyNumber] = useState("");
  const [policyCrop, setPolicyCrop] = useState(farmer?.primaryCrop || "onion");
  const [season, setSeason] = useState("Kharif");
  const [acresInsured, setAcresInsured] = useState(String(farmer?.farmAreaAcres ?? 2));
  const [sumInsuredInr, setSumInsuredInr] = useState("45000");
  const [premiumPaidInr, setPremiumPaidInr] = useState("900");

  // Loss Estimator & New Claim Form
  const [selectedPolicyId, setSelectedPolicyId] = useState<string>("");
  const [claimCrop, setClaimCrop] = useState(farmer?.primaryCrop || "onion");
  const [causeOfLoss, setCauseOfLoss] = useState("Unseasonal Rain");
  const [affectedAcres, setAffectedAcres] = useState(1.5);
  const [lossPct, setLossPct] = useState(45);
  const [claimPhotos, setClaimPhotos] = useState<string[]>([]);
  const [applicationRef, setApplicationRef] = useState("");
  const [claimNotes, setClaimNotes] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const loadAll = async () => {
    if (!token) return;
    try {
      const [pols, cls, docs] = await Promise.all([
        apiRequest<InsurancePolicy[]>("/api/schemes/insurance/policies"),
        apiRequest<InsuranceClaim[]>("/api/schemes/insurance/claims"),
        apiRequest<FarmerDoc[]>("/api/auth/documents").catch(() => []),
      ]);
      setPolicies(pols || []);
      setClaims(cls || []);
      setVaultDocs(docs || []);
      if (pols && pols.length > 0 && !selectedPolicyId) {
        setSelectedPolicyId(String(pols[0].id));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load insurance data.");
    }
  };

  useEffect(() => {
    loadAll().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const linkedPolicy = policies.find((p) => String(p.id) === selectedPolicyId) || policies[0] || null;
  const activeInsuredAcres = linkedPolicy ? Math.max(0.1, linkedPolicy.acresInsured) : 2.0;
  const activeSumInsured = linkedPolicy ? linkedPolicy.sumInsuredInr : 45000;
  const previewEstPayout = Math.round(
    activeSumInsured * (Math.min(activeInsuredAcres, affectedAcres) / activeInsuredAcres) * (lossPct / 100)
  );

  // Check Profile Vault docs to pre-verify PMFBY checklist items automatically
  const has712 = Boolean(farmer?.surveyOrGatNumber || vaultDocs.some((d) => /7\/12|satbara/i.test(d.docType)));
  const hasIdBank = Boolean(farmer?.aadhaarMasked || farmer?.bankIfsc);

  const savePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/schemes/insurance/policies", {
        method: "POST",
        body: JSON.stringify({
          schemeName,
          insurerName,
          policyNumber,
          crop: policyCrop,
          season,
          acresInsured: Number(acresInsured) || 2,
          sumInsuredInr: Number(sumInsuredInr) || 45000,
          premiumPaidInr: Number(premiumPaidInr) || 900,
        }),
      });
      setPolicyNumber("");
      setNotice("Insurance policy saved cleanly.");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save policy.");
    }
  };

  const fileClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const initialChecklist: Record<string, boolean> = {
      "72-Hour Crop Loss Intimation (PMFBY / Helpline 14447)": true,
      "7/12 Land Extract (Satbara) / Tenant Agreement": has712,
      "Insurance Policy Receipt / Proposal Copy": Boolean(linkedPolicy),
      "Aadhaar Card & Bank Passbook (DBT Linked)": hasIdBank,
      "Damage Field Photographs (Timestamped)": claimPhotos.length > 0,
      "Sowing / Crop Cut Certificate (Patwari / Talathi)": false,
    };
    try {
      await apiRequest("/api/schemes/insurance/claims", {
        method: "POST",
        body: JSON.stringify({
          policyId: linkedPolicy?.id || null,
          crop: linkedPolicy?.crop || claimCrop,
          causeOfLoss,
          affectedAcres,
          estimatedLossPct: lossPct,
          damagePhotos: claimPhotos,
          checklist: initialChecklist,
          applicationRef: applicationRef.trim() || null,
          claimStatus: "Intimated (72h)",
          notes: claimNotes.trim() || null,
        }),
      });
      setClaimPhotos([]);
      setApplicationRef("");
      setClaimNotes("");
      setNotice("Claim filed! Estimated payout & PMFBY checklist generated automatically.");
      await loadAll();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create claim.");
    }
  };

  const updateClaimChecklist = async (claim: InsuranceClaim, itemKey: string) => {
    const nextChecklist = { ...claim.checklist, [itemKey]: !claim.checklist[itemKey] };
    await apiRequest(`/api/schemes/insurance/claims/${claim.id}`, {
      method: "PUT",
      body: JSON.stringify({ checklist: nextChecklist }),
    });
    await loadAll();
  };

  const updateClaimStatus = async (claim: InsuranceClaim, nextStatus: string) => {
    await apiRequest(`/api/schemes/insurance/claims/${claim.id}`, {
      method: "PUT",
      body: JSON.stringify({ claimStatus: nextStatus }),
    });
    await loadAll();
  };

  const deleteClaim = async (id: number) => {
    await apiRequest(`/api/schemes/insurance/claims/${id}`, { method: "DELETE" });
    await loadAll();
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-[#19C765]" />
        <h1 className="text-lg font-extrabold text-[#0D2414] dark:text-white">Crop Insurance &amp; Claim Assistant</h1>
        <p className="text-xs text-[#4b6352] dark:text-[#98B4A0]">
          Sign in to store PMFBY policy details, estimate crop loss claims, keep damage photos, and track claim progress.
        </p>
        <Link href="/login" className="btn-lime inline-flex justify-center">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <ShieldCheck className="h-3.5 w-3.5" />
            PMFBY &amp; Government Policy Claim Desk
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            Crop Insurance &amp; Claim Assistant
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            Store policies, estimate crop loss payouts, keep damage photos, auto-fill PMFBY checklists from your Vault, and track claim stages.
          </p>
        </div>

        <Link href="/schemes" className="btn-secondary text-xs">
          Open Govt Schemes &amp; Doc Vault
        </Link>
      </div>

      {/* Vault Sync Status Banner */}
      <div className="rounded-md border border-[#19C765]/40 bg-[#eef6f0] p-3 text-xs flex flex-wrap items-center justify-between gap-2 dark:bg-[#07180d]">
        <div className="flex items-center gap-2 text-[#15803d] dark:text-[#A5F02F] font-bold">
          <FileCheck2 className="h-4 w-4" />
          Profile Document Auto-Check: 7/12 Extract ({has712 ? "Ready ✓" : "Missing"}) • Aadhaar &amp; Bank DBT ({hasIdBank ? "Ready ✓" : "Missing"})
        </div>
        {(!has712 || !hasIdBank) && (
          <Link href="/schemes" className="font-extrabold text-[#19C765] underline">
            Upload Docs in Vault →
          </Link>
        )}
      </div>

      {notice && (
        <div className="rounded-md border border-[#19C765]/40 bg-[#eef6f0] p-3 text-xs font-semibold text-[#15803d] dark:bg-[#07180d] dark:text-[#A5F02F]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Store Policy */}
        <form onSubmit={savePolicy} className="card space-y-3 lg:col-span-5">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
            <Plus className="h-4 w-4 text-[#19C765]" />
            Store Crop Insurance Policy
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2 text-xs">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Government Scheme</label>
              <input className="input" value={schemeName} onChange={(e) => setSchemeName(e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Policy Number *</label>
              <input required className="input" value={policyNumber} onChange={(e) => setPolicyNumber(e.target.value)} placeholder="e.g. PMFBY-MH-2026-88341" />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Insurer Company</label>
              <input className="input" value={insurerName} onChange={(e) => setInsurerName(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Insured Crop</label>
              <select className="input" value={policyCrop} onChange={(e) => setPolicyCrop(e.target.value)}>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Season</label>
              <select className="input" value={season} onChange={(e) => setSeason(e.target.value)}>
                <option value="Kharif">Kharif</option>
                <option value="Rabi">Rabi</option>
                <option value="Summer">Summer</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Insured Acres</label>
              <input type="number" step="0.25" min="0.25" className="input" value={acresInsured} onChange={(e) => setAcresInsured(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Sum Insured (₹)</label>
              <input type="number" min="1000" className="input" value={sumInsuredInr} onChange={(e) => setSumInsuredInr(e.target.value)} />
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Premium Paid (₹)</label>
              <input type="number" min="0" className="input" value={premiumPaidInr} onChange={(e) => setPremiumPaidInr(e.target.value)} />
            </div>
          </div>
          <button type="submit" className="btn-secondary w-full text-xs">Save Policy Details</button>

          {policies.length > 0 && (
            <div className="space-y-2 border-t border-[#c8ded0] pt-3 dark:border-[#163621]">
              <div className="text-[11px] font-bold uppercase text-[#789582]">Saved Policies ({policies.length})</div>
              {policies.map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-sm border border-[#163621] bg-[#f4f9f5] p-2.5 text-xs dark:bg-[#050805]">
                  <div>
                    <div className="font-extrabold text-[#0D2414] dark:text-white">{p.policyNumber}</div>
                    <div className="text-[11px] text-[#789582]">
                      {p.crop.toUpperCase()} • {p.season} • {p.acresInsured} ac • Sum ₹{p.sumInsuredInr.toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => apiRequest(`/api/schemes/insurance/policies/${p.id}`, { method: "DELETE" }).then(loadAll)}
                    className="text-rose-500 p-1 hover:bg-rose-500/10 rounded-sm"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </form>

        {/* Right: Crop Loss Estimator & Claim Filing */}
        <form onSubmit={fileClaim} className="card space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
                <Calculator className="h-4 w-4 text-[#A5F02F]" />
                Crop Loss Estimator &amp; New Claim Filing
              </h2>
              <p className="text-[11px] text-[#789582]">
                Calculate estimated compensation and attach field damage photographs within 72 hours.
              </p>
            </div>
            <div className="rounded-md border border-[#19C765]/40 bg-[#07180d] px-3 py-1.5 text-right">
              <div className="text-[10px] font-bold uppercase text-[#98B4A0]">Est. Claim Payout</div>
              <div className="text-base font-black text-[#A5F02F]">₹{previewEstPayout.toLocaleString()}</div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Linked Policy</label>
              <select className="input" value={selectedPolicyId} onChange={(e) => setSelectedPolicyId(e.target.value)}>
                <option value="">No Policy Linked (Default Estimate ₹45k)</option>
                {policies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.policyNumber} ({p.crop.toUpperCase()} • ₹{p.sumInsuredInr.toLocaleString()})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Cause of Crop Loss</label>
              <select className="input" value={causeOfLoss} onChange={(e) => setCauseOfLoss(e.target.value)}>
                <option value="Unseasonal Rain">Unseasonal Rain</option>
                <option value="Hailstorm">Hailstorm</option>
                <option value="Flood / Inundation">Flood / Inundation</option>
                <option value="Drought / Dry Spell">Drought / Dry Spell</option>
                <option value="Pest & Disease Outbreak">Pest &amp; Disease Outbreak</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">
                Damaged Area: <strong className="text-[#19C765]">{affectedAcres} Acres</strong>
              </label>
              <input
                type="range"
                min={0.25}
                max={activeInsuredAcres}
                step={0.25}
                value={Math.min(activeInsuredAcres, affectedAcres)}
                onChange={(e) => setAffectedAcres(Number(e.target.value))}
                className="w-full accent-[#A5F02F]"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">
                Estimated Crop Loss: <strong className="text-amber-400">{lossPct}%</strong>
              </label>
              <input
                type="range"
                min={10}
                max={100}
                step={5}
                value={lossPct}
                onChange={(e) => setLossPct(Number(e.target.value))}
                className="w-full accent-[#A5F02F]"
              />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Docket / Ref ID (if intimated via 14447)</label>
              <input className="input" value={applicationRef} onChange={(e) => setApplicationRef(e.target.value)} placeholder="Optional ref number" />
            </div>

            <div>
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Crop Type</label>
              <select className="input" value={claimCrop} onChange={(e) => setClaimCrop(e.target.value)}>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-[#36503e] dark:text-[#A7B9AC]">Damage Notes &amp; Survey Details</label>
              <input className="input" value={claimNotes} onChange={(e) => setClaimNotes(e.target.value)} placeholder="e.g. Heavy hail lodging damaged standing onion crop across Gat No. 42..." />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="btn-secondary cursor-pointer min-h-0 px-3 py-2 text-xs">
              <Camera className="h-3.5 w-3.5" />
              Attach Damage Photo ({claimPhotos.length}/4)
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const dataUrl = await compressDamagePhoto(f);
                  if (dataUrl) setClaimPhotos((prev) => [...prev.slice(0, 3), dataUrl]);
                }}
              />
            </label>

            <button type="submit" className="btn-lime text-xs">
              <ClipboardCheck className="h-4 w-4" />
              Start Claim &amp; Generate Checklist
            </button>
          </div>

          {claimPhotos.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pt-1">
              {claimPhotos.map((src, i) => (
                <img key={i} src={src} alt={`Damage ${i + 1}`} className="h-16 w-24 rounded-sm border border-[#19C765]/40 object-cover" />
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Claims & Checklists */}
      <section className="space-y-3">
        <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
          Tracked Insurance Claims &amp; Document Checklists ({claims.length})
        </h2>

        {claims.length === 0 ? (
          <div className="card p-6 text-center text-xs text-[#789582]">
            No insurance claims started yet. File a claim intimation above to track documents and status.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {claims.map((c) => {
              const stageIdx = Math.max(0, CLAIM_STAGES.indexOf(c.claimStatus));
              return (
                <div key={c.id} className="card space-y-3 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-sm bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                        {c.crop.toUpperCase()} • {c.causeOfLoss}
                      </span>
                      <div className="mt-1 text-base font-black text-[#0D2414] dark:text-white">
                        Est. Payout: ₹{c.estimatedClaimInr.toLocaleString()}
                      </div>
                      <div className="text-[11px] text-[#789582]">
                        {c.affectedAcres} ac • {c.estimatedLossPct}% loss • Ref: {c.applicationRef || "Pending"}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        value={c.claimStatus}
                        onChange={(e) => updateClaimStatus(c, e.target.value)}
                        className="input h-8 min-h-0 text-[11px] font-bold"
                      >
                        {CLAIM_STAGES.map((st) => <option key={st} value={st}>{st}</option>)}
                      </select>
                      <button
                        type="button"
                        onClick={() => deleteClaim(c.id)}
                        className="rounded-sm border border-rose-500/30 p-1.5 text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Visual Stage Progress */}
                  <div className="grid grid-cols-6 gap-1">
                    {CLAIM_STAGES.map((st, idx) => (
                      <div key={st} className="space-y-1 text-center">
                        <div className={`h-1.5 rounded-full ${idx <= stageIdx ? "bg-[#A5F02F]" : "bg-[#c8ded0] dark:bg-[#163621]"}`} />
                        <div className={`truncate text-[9px] font-bold ${idx === stageIdx ? "text-[#15803d] dark:text-[#A5F02F]" : "text-[#789582]"}`}>
                          {st.split(" ")[0]}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Damage Photos */}
                  {c.damagePhotos && c.damagePhotos.length > 0 && (
                    <div className="flex gap-2 overflow-x-auto">
                      {c.damagePhotos.map((src, i) => (
                        <img key={i} src={src} alt={`Claim Damage ${i + 1}`} className="h-16 w-24 rounded-sm border border-[#163621] object-cover" />
                      ))}
                    </div>
                  )}

                  {/* Interactive Document Checklist */}
                  <div className="rounded-md border border-[#c8ded0] bg-[#f4f9f5] p-3 space-y-1.5 dark:border-[#163621] dark:bg-[#050805]">
                    <div className="text-[10px] font-extrabold uppercase text-[#789582]">
                      Government Claim Document Checklist
                    </div>
                    {Object.entries(c.checklist || {}).map(([docLabel, checked]) => (
                      <button
                        key={docLabel}
                        type="button"
                        onClick={() => updateClaimChecklist(c, docLabel)}
                        className="flex w-full items-center gap-2 text-left text-[11px]"
                      >
                        {checked ? (
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#19C765]" />
                        ) : (
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                        )}
                        <span className={checked ? "line-through text-[#789582]" : "font-semibold text-[#0D2414] dark:text-[#DCE9E0]"}>
                          {docLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
