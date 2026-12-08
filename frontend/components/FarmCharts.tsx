"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Droplets, PieChart as PieIcon, TrendingUp } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Lang, pickL10n } from "@/lib/i18n";

export interface WeatherDayPoint {
  date?: string;
  rainMm?: number;
  tempMax?: number;
}

export interface IrrigationDayPoint {
  date: string;
  liters: number;
}

const waterChartConfig = {
  rain: { label: "Rain (mm)", color: "#19C765" },
  waterK: { label: "Water (×1000 L)", color: "#A5F02F" },
} satisfies ChartConfig;

const financeChartConfig = {
  amount: { label: "Amount (₹)", color: "#19C765" },
} satisfies ChartConfig;

const PIE_PALETTE = ["#A5F02F", "#19C765", "#38BDF8", "#F59E0B", "#FB7185", "#A78BFA"];

const SAMPLE_COST_SPLIT = [
  { name: "Fertilizer", value: 28 },
  { name: "Labour", value: 24 },
  { name: "Irrigation", value: 18 },
  { name: "Seeds", value: 16 },
  { name: "Protection", value: 14 },
];

export function FarmCharts({
  weatherDays,
  irrigationSchedule,
  income,
  expense,
  profit,
  byCategory,
  lang,
}: {
  weatherDays?: WeatherDayPoint[];
  irrigationSchedule?: IrrigationDayPoint[];
  income?: number;
  expense?: number;
  profit?: number;
  byCategory?: Record<string, number>;
  lang: Lang;
}) {
  const waterData =
    irrigationSchedule && irrigationSchedule.length > 0
      ? irrigationSchedule.map((d, idx) => ({
          day: d.date.slice(5),
          rain: Number((weatherDays?.[idx]?.rainMm ?? 0).toFixed(1)),
          waterK: Number((d.liters / 1000).toFixed(1)),
        }))
      : (weatherDays || []).slice(0, 7).map((w, idx) => ({
          day: w.date ? w.date.slice(5) : `D${idx + 1}`,
          rain: Number((w.rainMm ?? 0).toFixed(1)),
          waterK: 0,
        }));

  const financeData = [
    { label: pickL10n({ en: "Income", hi: "आय", mr: "उत्पन्न" }, lang), amount: Math.round(income ?? 0), fill: "#19C765" },
    { label: pickL10n({ en: "Expense", hi: "खर्च", mr: "खर्च" }, lang), amount: Math.round(expense ?? 0), fill: "#FB7185" },
    { label: pickL10n({ en: "Profit", hi: "मुनाफा", mr: "नफा" }, lang), amount: Math.round(profit ?? 0), fill: "#A5F02F" },
  ];

  const liveEntries = byCategory
    ? Object.entries(byCategory)
        .filter(([, v]) => v > 0)
        .map(([name, value]) => ({ name, value: Math.round(value) }))
    : [];

  const isSamplePie = liveEntries.length === 0;
  const pieData = isSamplePie ? SAMPLE_COST_SPLIT : liveEntries;
  const pieTotal = pieData.reduce((s, d) => s + d.value, 0);

  return (
    <section className="space-y-4">
      {/* Studio Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#19C765]/40 bg-[#eef6f0] px-3 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#15803d] dark:bg-[#08170D] dark:text-[#A5F02F]">
            Live Farm Visual Studio
          </span>
          <h2 className="mt-1 text-lg font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n(
              {
                en: "Telemetry, Expense Pie & Profit Insights",
                hi: "लाइव मौसम, खर्च पाई चार्ट व मुनाफा विश्लेषण",
                mr: "थेट हवामान, खर्च पाय चार्ट व नफा विश्लेषण",
              },
              lang
            )}
          </h2>
        </div>
      </div>

      {/* Fresh 3-Card Bento Grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Card 1: Area Chart */}
        <Card className="relative overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md lg:col-span-5 dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
          <div className="h-1 w-full bg-gradient-to-r from-[#19C765] via-[#A5F02F] to-sky-400" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#19C765]">
                <Droplets className="h-3.5 w-3.5" /> Rain &amp; Water
              </span>
              <span className="rounded-full bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">7-Day Trend</span>
            </div>
            <CardTitle className="text-base">
              {pickL10n({ en: "Rain vs Irrigation Schedule", hi: "बारिश व सिंचाई ग्राफ", mr: "पाऊस व पाणी नियोजन" }, lang)}
            </CardTitle>
            <CardDescription className="text-xs">
              {pickL10n({ en: "Rainfall (mm) vs auto water (×1,000 L)", hi: "लाइव बारिश बनाम सिंचाई पानी", mr: "पाऊस (मिमी) आणि ठिबक पाणी" }, lang)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {waterData.length === 0 ? (
              <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-[#c8ded0] text-xs text-[#4b6352] dark:border-[#163621] dark:text-[#789582]">
                {pickL10n({ en: "Sign in to load live 7-day weather & water flow.", hi: "लाइव ग्राफ देखने के लिए लॉगिन करें।", mr: "थेट आलेख पाहण्यासाठी लॉगिन करा." }, lang)}
              </div>
            ) : (
              <ChartContainer config={waterChartConfig} className="h-52 w-full">
                <AreaChart data={waterData} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fillRain" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#19C765" stopOpacity={0.55} />
                      <stop offset="95%" stopColor="#19C765" stopOpacity={0.05} />
                    </linearGradient>
                    <linearGradient id="fillWater" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#A5F02F" stopOpacity={0.5} />
                      <stop offset="95%" stopColor="#A5F02F" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
                  <YAxis tickLine={false} axisLine={false} width={36} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area type="monotone" dataKey="waterK" stroke="#A5F02F" strokeWidth={2.5} fill="url(#fillWater)" />
                  <Area type="monotone" dataKey="rain" stroke="#19C765" strokeWidth={2.5} fill="url(#fillRain)" />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        {/* Card 2: Interactive Donut Pie Chart */}
        <Card className="relative overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md lg:col-span-4 dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
          <div className="h-1 w-full bg-gradient-to-r from-[#A5F02F] via-amber-400 to-[#19C765]" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#A5F02F]">
                <PieIcon className="h-3.5 w-3.5" /> Cost Mix Pie
              </span>
              <span className="rounded-full bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                {isSamplePie ? "Sample Split" : "Live Ledger"}
              </span>
            </div>
            <CardTitle className="text-base">
              {pickL10n({ en: "Farm Cost & Activity Share", hi: "खर्च श्रेणी पाई चार्ट", mr: "खर्च विभागणी पाय चार्ट" }, lang)}
            </CardTitle>
            <CardDescription className="text-xs">
              {isSamplePie
                ? pickL10n({ en: "Typical season ratio (log bills for your live share)", hi: "मौसमी अनुपात (लाइव चार्ट हेतु बिल जोड़ें)", mr: "हंगामी प्रमाण (थेट चार्टसाठी बिल नोंदवा)" }, lang)
                : pickL10n({ en: "Share across Seeds, Fertilizer, Irrigation & Sales", hi: "बीज, खाद, सिंचाई व अन्य श्रेणियाँ", mr: "बियाणे, खत, पाणी व इतर श्रेण्या" }, lang)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip
                    contentStyle={{ backgroundColor: "#070E09", border: "1px solid #19C765", borderRadius: 8, fontSize: 12, color: "#fff" }}
                    formatter={(val: unknown) => {
                      const n = Number(val ?? 0);
                      return isSamplePie ? `${n}%` : `₹${n.toLocaleString()}`;
                    }}
                  />
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={72}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {pieData.map((_, idx) => (
                      <Cell key={idx} fill={PIE_PALETTE[idx % PIE_PALETTE.length]} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px]">
              {pieData.slice(0, 6).map((entry, idx) => {
                const pct = pieTotal > 0 ? Math.round((entry.value / pieTotal) * 100) : 0;
                return (
                  <span key={entry.name} className="inline-flex items-center gap-1.5 text-[#36503e] dark:text-[#C4D6CA]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: PIE_PALETTE[idx % PIE_PALETTE.length] }} />
                    <strong className="text-[#0D2414] dark:text-white">{entry.name}</strong>
                    <span className="text-[#789582]">{pct}%</span>
                  </span>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Color-Coded Bar Chart */}
        <Card className="relative overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md lg:col-span-3 dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
          <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-[#19C765] to-[#A5F02F]" />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#19C765]">
                <TrendingUp className="h-3.5 w-3.5" /> Net Return
              </span>
              <span className="rounded-full bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">₹ Balance</span>
            </div>
            <CardTitle className="text-base">
              {pickL10n({ en: "Money Overview", hi: "आय-व्यय ग्राफ", mr: "उत्पन्न व खर्च" }, lang)}
            </CardTitle>
            <CardDescription className="text-xs">
              {pickL10n({ en: "Synced from Weather & Finance", hi: "वित्त खाते से जुड़ा", mr: "हिशोबावरून थेट" }, lang)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={financeChartConfig} className="h-52 w-full">
              <BarChart data={financeData} margin={{ top: 8, right: 6, left: -8, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                <YAxis tickLine={false} axisLine={false} width={44} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                  {financeData.map((d, i) => (
                    <Cell key={i} fill={d.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
