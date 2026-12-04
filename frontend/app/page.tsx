"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Camera,
  Sprout,
  CloudSun,
  Droplets,
  ShoppingBag,
  IndianRupee,
  Landmark,
  BarChart3,
  MapPin,
  WifiOff,
  ArrowRight,
  Mic,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/api";
import { pickL10n, UI_TEXT } from "@/lib/i18n";

interface OverviewData {
  healthScore?: number;
  diseaseRisk?: number;
  yieldIndex?: number;
}

interface FinanceSummary {
  income?: number;
  expense?: number;
  profit?: number;
}

const FEATURE_CARDS = [
  {
    href: "/disease",
    icon: Camera,
    titleKey: "disease" as const,
    descKey: "diseaseDesc" as const,
    color: "bg-rose-50 text-rose-700",
  },
  {
    href: "/advisory",
    icon: Sprout,
    titleKey: "advisory" as const,
    descKey: "advisoryDesc" as const,
    color: "bg-emerald-50 text-emerald-700",
  },
  {
    href: "/weather",
    icon: CloudSun,
    titleKey: "weather" as const,
    descKey: "weatherDesc" as const,
    color: "bg-sky-50 text-sky-700",
  },
  {
    href: "/irrigation",
    icon: Droplets,
    titleKey: "irrigation" as const,
    descKey: "irrigationDesc" as const,
    color: "bg-cyan-50 text-cyan-700",
  },
  {
    href: "/marketplace",
    icon: ShoppingBag,
    titleKey: "marketplace" as const,
    descKey: "marketplaceDesc" as const,
    color: "bg-amber-50 text-amber-700",
  },
  {
    href: "/finance",
    icon: IndianRupee,
    titleKey: "finance" as const,
    descKey: "financeDesc" as const,
    color: "bg-lime-50 text-lime-700",
  },
  {
    href: "/schemes",
    icon: Landmark,
    titleKey: "schemes" as const,
    descKey: "schemesDesc" as const,
    color: "bg-indigo-50 text-indigo-700",
  },
  {
    href: "/analytics",
    icon: BarChart3,
    titleKey: "analytics" as const,
    descKey: "analyticsDesc" as const,
    color: "bg-purple-50 text-purple-700",
  },
  {
    href: "/farm",
    icon: MapPin,
    titleKey: "farm" as const,
    descKey: "farmDesc" as const,
    color: "bg-teal-50 text-teal-700",
  },
  {
    href: "/offline",
    icon: WifiOff,
    titleKey: "offline" as const,
    descKey: "offlineDesc" as const,
    color: "bg-slate-100 text-slate-700",
  },
];

export default function DashboardPage() {
  const { farmer, token, lang, online, pendingCount } = useAuth();
  const [analytics, setAnalytics] = useState<OverviewData | null>(null);
  const [finance, setFinance] = useState<FinanceSummary | null>(null);

  useEffect(() => {
    if (!token) return;
    apiRequest<OverviewData>("/api/analytics/overview", { cacheKey: "analytics_overview" })
      .then(setAnalytics)
      .catch(() => undefined);
    apiRequest<FinanceSummary>("/api/finance/summary", { cacheKey: "finance_summary" })
      .then(setFinance)
      .catch(() => undefined);
  }, [token]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-gradient-to-br from-emerald-800 via-emerald-700 to-lime-700 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
              <Mic className="h-3.5 w-3.5" />
              मराठी • हिन्दी • English
            </span>
            <h1 className="text-2xl font-bold sm:text-3xl">
              {farmer
                ? pickL10n(
                    {
                      en: `Namaskar, ${farmer.name}`,
                      hi: `नमस्कार, ${farmer.name}`,
                      mr: `नमस्कार, ${farmer.name}`,
                    },
                    lang
                  )
                : pickL10n(
                    {
                      en: "Welcome to ShetiSutra",
                      hi: "शेतीसूत्र में आपका स्वागत है",
                      mr: "शेतीसूत्र मध्ये स्वागत आहे",
                    },
                    lang
                  )}
            </h1>
            <p className="max-w-2xl text-sm text-emerald-50/90">
              {farmer
                ? `${farmer.village || farmer.district || farmer.state || "Maharashtra"} • ${
                    farmer.farmAreaAcres ?? 2
                  } acres • ${farmer.primaryCrop || "onion"}`
                : pickL10n(
                    {
                      en: "AI crop diagnosis, smart irrigation, weather alerts, marketplace, finance, schemes, and offline support in one platform.",
                      hi: "एआई रोग पहचान, स्मार्ट सिंचाई, मौसम अलर्ट, बाज़ार, वित्त, सरकारी योजनाएँ और ऑफ़लाइन सहायता एक साथ।",
                      mr: "एआय रोग तपासणी, स्मार्ट सिंचन, हवामान अंदाज, बाजारपेठ, हिशोब, योजना आणि ऑफलाइन सहाय्य एकाच ठिकाणी.",
                    },
                    lang
                  )}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {!farmer && (
              <Link
                href="/login"
                className="rounded-xl bg-white px-5 py-2.5 text-sm font-bold text-emerald-900 shadow hover:bg-emerald-50"
              >
                {pickL10n(UI_TEXT.signIn, lang)}
              </Link>
            )}
            <Link
              href="/disease"
              className="rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              {pickL10n(UI_TEXT.nav.disease, lang)}
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
            <div className="text-xs text-emerald-100">
              {pickL10n({ en: "Crop Health", hi: "फसल स्वास्थ्य", mr: "पीक आरोग्य" }, lang)}
            </div>
            <div className="mt-1 text-xl font-bold">
              {analytics?.healthScore != null ? `${analytics.healthScore}/100` : "84/100"}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
            <div className="text-xs text-emerald-100">
              {pickL10n({ en: "Yield Outlook", hi: "उपज सूचकांक", mr: "उत्पादन अंदाज" }, lang)}
            </div>
            <div className="mt-1 text-xl font-bold">
              {analytics?.yieldIndex != null ? `${analytics.yieldIndex}%` : "82%"}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
            <div className="text-xs text-emerald-100">
              {pickL10n({ en: "Net Profit", hi: "शुद्ध लाभ", mr: "निव्वळ नफा" }, lang)}
            </div>
            <div className="mt-1 text-xl font-bold">
              {finance?.profit != null ? `₹${finance.profit.toLocaleString()}` : "₹0"}
            </div>
          </div>
          <div className="rounded-2xl bg-white/10 p-3.5 backdrop-blur-sm">
            <div className="text-xs text-emerald-100">
              {pickL10n({ en: "Connectivity", hi: "नेटवर्क", mr: "कनेक्शन" }, lang)}
            </div>
            <div className="mt-1 text-xl font-bold">
              {online ? (pendingCount ? `${pendingCount} sync` : "Online") : "Offline"}
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURE_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="card group flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-emerald-700/30 hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-300 transition group-hover:translate-x-1 group-hover:text-emerald-700" />
                </div>
                <h2 className="mt-4 text-base font-bold text-slate-900">
                  {pickL10n(UI_TEXT.nav[card.titleKey], lang)}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {pickL10n(UI_TEXT.features[card.descKey], lang)}
                </p>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
