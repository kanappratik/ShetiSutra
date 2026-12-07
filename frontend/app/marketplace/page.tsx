"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, TrendingUp, Truck, Volume2, Award, MapPin } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";

interface MandiAiRow {
  mandi: string;
  district: string;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  trend: string;
}

interface MandiAiResponse {
  crop: string;
  district: string;
  state: string;
  engine: string;
  paidApiUsed: boolean;
  minPrice: number;
  modalPrice: number;
  maxPrice: number;
  trend: string;
  bestMandi: MandiAiRow;
  estimatedLotValue: number;
  quantityQuintal: number;
  records: MandiAiRow[];
  advice: L10n;
  sellTiming: L10n;
  disclaimer: L10n;
  checkedAt: string;
}

export default function MarketplacePage() {
  const { farmer, token, lang } = useAuth();
  const [mandiCrop, setMandiCrop] = useState(farmer?.primaryCrop || "onion");
  const [districtInput, setDistrictInput] = useState(farmer?.district || "Pune");
  const [lotQty, setLotQty] = useState(20);
  const [mandi, setMandi] = useState<MandiAiResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const [distKm, setDistKm] = useState(35);
  const [transport, setTransport] = useState<{ totalEstimatedCost: number; costPerQuintal: number } | null>(null);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (farmer?.primaryCrop) setMandiCrop(farmer.primaryCrop);
    if (farmer?.district) setDistrictInput(farmer.district);
  }, [farmer?.primaryCrop, farmer?.district]);

  const checkAiMandi = async (targetCrop = mandiCrop, targetDistrict = districtInput, targetQty = lotQty) => {
    setLoading(true);
    setNotice("");
    try {
      const res = await apiRequest<MandiAiResponse>("/api/ai/mandi-predict", {
        method: "POST",
        body: JSON.stringify({
          crop: targetCrop,
          district: targetDistrict.trim() || farmer?.district || "Pune",
          state: farmer?.state || "Maharashtra",
          lang,
          quantityQuintal: Math.max(1, targetQty),
        }),
      });
      setMandi(res);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not check AI mandi prediction.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!token) return;
    checkAiMandi(farmer?.primaryCrop || "onion", farmer?.district || "Pune", 20).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const calcTransport = async () => {
    try {
      const res = await apiRequest<{ totalEstimatedCost: number; costPerQuintal: number }>(
        `/api/marketplace/transport-estimate?distanceKm=${distKm}&quantityQuintal=${lotQty}`
      );
      setTransport(res);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Could not estimate transport.");
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <TrendingUp className="mx-auto h-10 w-10 text-[#A5F02F]" />
        <h1 className="text-lg font-bold text-[#0D2414] dark:text-white">
          {pickL10n({ en: "AI Mandi Price Check", hi: "AI मंडी भाव जाँच", mr: "AI बाजारभाव तपासणी" }, lang)}
        </h1>
        <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
          {pickL10n(
            {
              en: "Sign in to view instant AI APMC mandi rates, best market comparison, and sell-timing advice.",
              hi: "AI द्वारा मंडी भाव अनुमान और सही बिक्री समय जानने के लिए लॉगिन करें।",
              mr: "AI आधारित बाजारभाव अंदाज आणि विक्री सल्ला पाहण्यासाठी लॉगिन करा.",
            },
            lang
          )}
        </p>
        <Link href="/login" className="btn-lime inline-flex w-full">
          {pickL10n({ en: "Sign In", hi: "लॉगिन करें", mr: "लॉगिन करा" }, lang)}
        </Link>
      </div>
    );
  }

  const maxChartPrice = mandi?.records?.length
    ? Math.max(...mandi.records.map((r) => r.modalPrice || 1))
    : 1;

  return (
    <div className="space-y-5">
      {/* Module Visual Banner */}
      <section className="relative overflow-hidden rounded-md border border-[#164028] bg-black p-5 text-white shadow-lg sm:p-6">
        <img
          src="/images/module-mandi.jpg"
          alt="Indian APMC agricultural mandi market"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/95 via-black/80 to-black/45" />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#19C765]/60 bg-[#050805] px-2.5 py-1 text-[11px] font-bold text-[#A5F02F]">
              <Sparkles className="h-3.5 w-3.5" />
              {pickL10n(
                {
                  en: "100% AI Mandi Price Engine • Zero Paid API",
                  hi: "100% AI मंडी भाव इंजन • कोई पेड API नहीं",
                  mr: "१००% AI बाजारभाव प्रणाली • मोफत वापर",
                },
                lang
              )}
            </span>
            <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
              {pickL10n({ en: "AI Mandi Price Check", hi: "AI मंडी भाव जाँच", mr: "AI बाजारभाव तपासणी" }, lang)}
            </h1>
            <p className="max-w-xl text-xs text-[#C4D6CA]">
              {pickL10n(
                {
                  en: "Get AI-powered modal APMC rates, regional market comparison, and best hold-vs-sell guidance tailored to your crop.",
                  hi: "अपनी फसल के लिए AI अनुमानित मंडी भाव, आस-पास की मंडियों की तुलना और बेचने की सलाह पाएँ।",
                  mr: "तुमच्या पिकासाठी AI बाजारभाव अंदाज, जवळच्या बाजार समित्यांची तुलना आणि विक्रीचा योग्य सल्ला मिळवा.",
                },
                lang
              )}
            </p>
          </div>

          {mandi && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  speakText(
                    `${mandi.crop} modal price in ${mandi.district} is rupees ${mandi.modalPrice} per quintal. Best market ${mandi.bestMandi.mandi} at rupees ${mandi.bestMandi.modalPrice}. ${pickL10n(mandi.advice, lang)}`,
                    lang
                  )
                }
                className="btn-lime min-h-0 px-3.5 py-2 text-xs"
              >
                <Volume2 className="h-4 w-4" />
                {pickL10n({ en: "Listen AI Rate", hi: "भाव सुनें", mr: "भाव ऐका" }, lang)}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* AI Check Controls */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void checkAiMandi();
        }}
        className="card grid gap-3 sm:grid-cols-4 items-end"
      >
        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#4b6352] dark:text-[#A7B9AC]">
            {pickL10n({ en: "Select Crop", hi: "फसल चुनें", mr: "पीक निवडा" }, lang)}
          </label>
          <select className="input text-xs" value={mandiCrop} onChange={(e) => setMandiCrop(e.target.value)}>
            {CROPS.map((c) => (
              <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#4b6352] dark:text-[#A7B9AC]">
            {pickL10n({ en: "District / Mandi Location", hi: "जिला / मंडी स्थान", mr: "जिल्हा / बाजारपेठ" }, lang)}
          </label>
          <input
            className="input text-xs"
            value={districtInput}
            onChange={(e) => setDistrictInput(e.target.value)}
            placeholder="Pune, Nashik, Sangli, Latur..."
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-bold text-[#4b6352] dark:text-[#A7B9AC]">
            {pickL10n({ en: "Quantity (Quintals)", hi: "मात्रा (क्विंटल)", mr: "माल प्रमाण (क्विंटल)" }, lang)}
          </label>
          <input
            type="number"
            min={1}
            className="input text-xs"
            value={lotQty}
            onChange={(e) => setLotQty(Number(e.target.value) || 1)}
          />
        </div>

        <button type="submit" disabled={loading} className="btn-lime h-10 text-xs">
          <Sparkles className="h-4 w-4" />
          {loading
            ? pickL10n({ en: "Analyzing with AI...", hi: "AI विश्लेषण जारी...", mr: "AI तपासणी सुरू..." }, lang)
            : pickL10n({ en: "Check AI Price", hi: "AI भाव देखें", mr: "AI भाव पहा" }, lang)}
        </button>
      </form>

      {notice && (
        <div className="rounded-md border border-amber-400 bg-amber-950/30 p-3 text-xs font-semibold text-amber-200">
          {notice}
        </div>
      )}

      {mandi && (
        <div className="space-y-5 animate-fade-up">
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="card p-4">
              <div className="text-xs text-[#789582]">
                {pickL10n({ en: "AI Min Price", hi: "न्यूनतम भाव", mr: "किमान भाव" }, lang)}
              </div>
              <div className="mt-1 text-xl font-bold text-[#0D2414] dark:text-white">₹{mandi.minPrice}</div>
              <div className="text-[11px] text-[#789582]">/ quintal</div>
            </div>

            <div className="card-soft p-4">
              <div className="text-xs font-bold text-[#15803d] dark:text-[#A5F02F]">
                {pickL10n({ en: "AI Modal Price", hi: "औसत मॉडल भाव", mr: "सरासरी बाजारभाव" }, lang)}
              </div>
              <div className="mt-1 text-xl font-extrabold text-[#15803d] dark:text-[#A5F02F]">₹{mandi.modalPrice}</div>
              <div className="text-[11px] uppercase font-bold text-[#19C765]">Trend: {mandi.trend}</div>
            </div>

            <div className="card p-4">
              <div className="text-xs text-[#789582]">
                {pickL10n({ en: "AI Max Grade-A", hi: "अधिकतम ग्रेड-A", mr: "कमाल ग्रेड-A भाव" }, lang)}
              </div>
              <div className="mt-1 text-xl font-bold text-[#0D2414] dark:text-white">₹{mandi.maxPrice}</div>
              <div className="text-[11px] text-[#789582]">/ quintal</div>
            </div>

            <div className="card p-4">
              <div className="text-xs text-[#789582]">
                {pickL10n({ en: "Est. Lot Revenue", hi: "अनुमानित कुल मूल्य", mr: "अंदाजे एकूण रक्कम" }, lang)}
              </div>
              <div className="mt-1 text-xl font-extrabold text-[#19C765]">₹{mandi.estimatedLotValue.toLocaleString()}</div>
              <div className="text-[11px] text-[#789582]">{mandi.quantityQuintal} quintals</div>
            </div>
          </div>

          {/* Best Mandi & AI Strategy */}
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="card space-y-2">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase text-[#A5F02F]">
                  <Award className="h-4 w-4" />
                  {pickL10n({ en: "Top Recommended Mandi", hi: "सर्वश्रेष्ठ मंडी सुझाव", mr: "सर्वोत्तम बाजार समिती" }, lang)}
                </span>
                <span className="text-[10px] font-semibold text-[#789582]">{mandi.engine}</span>
              </div>
              <div className="flex items-center justify-between rounded-md border border-[#163621] bg-[#070B08] p-3">
                <div>
                  <div className="text-sm font-extrabold text-white">{mandi.bestMandi.mandi}</div>
                  <div className="inline-flex items-center gap-1 text-xs text-[#A7B9AC]">
                    <MapPin className="h-3 w-3 text-[#19C765]" />
                    {mandi.bestMandi.district}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-black text-[#A5F02F]">₹{mandi.bestMandi.modalPrice}/qtl</div>
                  <div className="text-[11px] text-[#789582]">Range ₹{mandi.bestMandi.minPrice}–₹{mandi.bestMandi.maxPrice}</div>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#36503e] dark:text-[#C4D6CA]">
                {pickL10n(mandi.advice, lang)}
              </p>
              <div className="rounded-sm border border-[#163621] bg-[#07150C] px-3 py-2 text-xs font-semibold text-[#A5F02F]">
                {pickL10n(mandi.sellTiming, lang)}
              </div>
            </div>

            {/* Mandi Comparison Bars */}
            <div className="card space-y-3">
              <h2 className="text-sm font-bold text-[#0D2414] dark:text-white">
                {pickL10n({ en: "AI Regional Mandi Comparison (₹/quintal)", hi: "AI क्षेत्रीय मंडी तुलना (₹/क्विंटल)", mr: "AI प्रादेशिक बाजारभाव तुलना (₹/क्विंटल)" }, lang)}
              </h2>
              {mandi.records.map((r, i) => (
                <div key={`${r.mandi}-${i}`} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold text-[#36503e] dark:text-[#A7B9AC]">
                      {r.mandi} ({r.district})
                    </span>
                    <span className="font-bold text-[#15803d] dark:text-[#A5F02F]">₹{r.modalPrice}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-sm border border-[#163621] bg-[#070B08]">
                    <div
                      className="h-full bg-[#19C765]"
                      style={{ width: `${Math.min(100, (r.modalPrice / maxChartPrice) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-[#789582]">{pickL10n(mandi.disclaimer, lang)}</p>
            </div>
          </div>

          {/* Transport Cost Calculator */}
          <div className="card flex flex-wrap items-end justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0D2414] dark:text-white">
                <Truck className="h-4 w-4 text-[#A5F02F]" />
                {pickL10n({ en: "Mandi Transport Estimator", hi: "मंडी परिवहन खर्च अनुमान", mr: "बाजार वाहतूक खर्च अंदाज" }, lang)}
              </div>
              <p className="text-xs text-[#789582]">
                {pickL10n({ en: "Check whether traveling to a higher-rate APMC increases net profit.", hi: "अधिक भाव वाली मंडी तक भाड़े के बाद शुद्ध लाभ जाँचें।", mr: "जास्त भाव असलेल्या बाजारात नेण्याचा वाहतूक खर्च मोजा." }, lang)}
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-[#789582]">Distance (km)</label>
                <input type="number" className="input w-28 text-xs" value={distKm} onChange={(e) => setDistKm(Number(e.target.value))} />
              </div>
              <button type="button" onClick={calcTransport} className="btn-lime h-10 text-xs">
                {pickL10n({ en: "Calculate", hi: "गणना करें", mr: "मोजा" }, lang)}
              </button>
              {transport && (
                <div className="rounded-md border border-[#163621] bg-[#070B08] px-3 py-2 text-xs font-bold text-[#A5F02F]">
                  Est: ₹{transport.totalEstimatedCost} (₹{transport.costPerQuintal}/qtl)
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
