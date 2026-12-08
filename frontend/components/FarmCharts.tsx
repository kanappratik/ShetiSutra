"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  Droplets,
  Gauge,
  PieChart as PieIcon,
  Sprout,
  TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { ChartLoadingSkeleton } from "@/components/ui/loading-animation";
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

const yieldTrajectoryConfig = {
  yieldQtl: { label: "Yield (qtl)", color: "#19C765" },
  profitK: { label: "Cashflow (₹k)", color: "#A5F02F" },
} satisfies ChartConfig;

const PIE_PALETTE = ["#A5F02F", "#19C765", "#38BDF8", "#F59E0B", "#FB7185", "#A78BFA"];

const SAMPLE_COST_SPLIT = [
  { name: "Fertilizer", value: 28 },
  { name: "Labour", value: 24 },
  { name: "Irrigation", value: 18 },
  { name: "Seeds", value: 16 },
  { name: "Protection", value: 14 },
];

const SOIL_RADAR_DATA = [
  { metric: "Nitrogen", current: 74, target: 90 },
  { metric: "Phosphorus", current: 68, target: 85 },
  { metric: "Potassium", current: 82, target: 88 },
  { metric: "Moisture", current: 79, target: 84 },
  { metric: "Org. Carbon", current: 64, target: 82 },
  { metric: "pH Balance", current: 88, target: 92 },
];

const GROWTH_PROJECTION_DATA = [
  { month: "Jun", yieldQtl: 12, profitK: 14 },
  { month: "Jul", yieldQtl: 22, profitK: 26 },
  { month: "Aug", yieldQtl: 34, profitK: 42 },
  { month: "Sep", yieldQtl: 48, profitK: 61 },
  { month: "Oct", yieldQtl: 63, profitK: 86 },
  { month: "Nov", yieldQtl: 79, profitK: 118 },
];

export function FarmCharts({
  weatherDays,
  irrigationSchedule,
  income,
  expense,
  profit,
  byCategory,
  healthScore,
  loading = false,
  lang,
}: {
  weatherDays?: WeatherDayPoint[];
  irrigationSchedule?: IrrigationDayPoint[];
  income?: number;
  expense?: number;
  profit?: number;
  byCategory?: Record<string, number>;
  healthScore?: number | null;
  loading?: boolean;
  lang: Lang;
}) {
  if (loading && (!weatherDays || weatherDays.length === 0)) {
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">Live Farm Visual Studio</Badge>
        </div>
        <ChartLoadingSkeleton />
      </section>
    );
  }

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

  const soilScore = Math.max(40, Math.min(98, Math.round(healthScore ?? 82)));
  const radialEfficiencyData = [
    { name: "Water Saved", value: 64, fill: "#38BDF8" },
    { name: "Soil Score", value: soilScore, fill: "#19C765" },
    { name: "Irrigation Sync", value: 91, fill: "#A5F02F" },
  ];

  return (
    <section className="space-y-4" data-scroll data-scroll-speed="0.03">
      {/* Studio Section Header */}
      <Tabs defaultValue="all" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="secondary">Live Farm Visual Studio • 6 Interactive Charts</Badge>
            <h2 className="mt-1.5 text-lg font-extrabold text-[#0D2414] dark:text-white">
              {pickL10n(
                {
                  en: "Telemetry, Pie Share, Soil Radar & Yield Insights",
                  hi: "लाइव मौसम, खर्च पाई, मिट्टी रडार व उपज विश्लेषण",
                  mr: "थेट हवामान, खर्च पाय, माती रडार व उत्पादन विश्लेषण",
                },
                lang
              )}
            </h2>
          </div>

          <TabsList>
            <TabsTrigger value="all">
              {pickL10n({ en: "All 6 Charts", hi: "सभी 6 चार्ट", mr: "सर्व ६ चार्ट" }, lang)}
            </TabsTrigger>
            <TabsTrigger value="telemetry">
              {pickL10n({ en: "Water & Finance", hi: "सिंचाई व वित्त", mr: "पाणी व हिशोब" }, lang)}
            </TabsTrigger>
            <TabsTrigger value="agronomy">
              {pickL10n({ en: "Soil & Yield", hi: "मिट्टी व उपज", mr: "माती व उत्पादन" }, lang)}
            </TabsTrigger>
          </TabsList>
        </div>

        {(["all", "telemetry", "agronomy"] as const).map((tabKey) => {
          const showTelemetry = tabKey === "all" || tabKey === "telemetry";
          const showAgronomy = tabKey === "all" || tabKey === "agronomy";

          return (
            <TabsContent key={tabKey} value={tabKey} className="space-y-4">
              {showTelemetry && (
                <div className="grid gap-4 lg:grid-cols-12">
                  {/* Card 1: Area Chart */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35 }}
                    className="lg:col-span-5"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-[#19C765] dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-[#19C765] via-[#A5F02F] to-sky-400" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#19C765]">
                            <Droplets className="h-3.5 w-3.5" /> Rain &amp; Water
                          </span>
                          <Badge variant="secondary">7-Day Trend</Badge>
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
                                <linearGradient id={`fillRain-${tabKey}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#19C765" stopOpacity={0.55} />
                                  <stop offset="95%" stopColor="#19C765" stopOpacity={0.05} />
                                </linearGradient>
                                <linearGradient id={`fillWater-${tabKey}`} x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#A5F02F" stopOpacity={0.5} />
                                  <stop offset="95%" stopColor="#A5F02F" stopOpacity={0.05} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid vertical={false} strokeDasharray="3 3" />
                              <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8} />
                              <YAxis tickLine={false} axisLine={false} width={36} />
                              <ChartTooltip content={<ChartTooltipContent />} />
                              <Area type="monotone" dataKey="waterK" stroke="#A5F02F" strokeWidth={2.5} fill={`url(#fillWater-${tabKey})`} />
                              <Area type="monotone" dataKey="rain" stroke="#19C765" strokeWidth={2.5} fill={`url(#fillRain-${tabKey})`} />
                            </AreaChart>
                          </ChartContainer>
                        )}
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Card 2: Interactive Donut Pie Chart */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35, delay: 0.06 }}
                    className="lg:col-span-4"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-[#A5F02F] dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-[#A5F02F] via-amber-400 to-[#19C765]" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#A5F02F]">
                            <PieIcon className="h-3.5 w-3.5" /> Cost Mix Pie
                          </span>
                          <Badge variant="secondary">{isSamplePie ? "Sample Split" : "Live Ledger"}</Badge>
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
                  </motion.div>

                  {/* Card 3: Color-Coded Bar Chart */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35, delay: 0.12 }}
                    className="lg:col-span-3"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-sky-400 dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-[#19C765] to-[#A5F02F]" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#19C765]">
                            <TrendingUp className="h-3.5 w-3.5" /> Net Return
                          </span>
                          <Badge variant="secondary">₹ Balance</Badge>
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
                  </motion.div>
                </div>
              )}

              {showAgronomy && (
                <div className="grid gap-4 lg:grid-cols-12">
                  {/* Card 4: Soil NPK & Health Radar Chart */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35 }}
                    className="lg:col-span-4"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-[#19C765] dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-[#A78BFA] via-[#19C765] to-[#A5F02F]" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#A5F02F]">
                            <Activity className="h-3.5 w-3.5" /> Soil NPK Radar
                          </span>
                          <Badge variant="secondary">Field vs Target</Badge>
                        </div>
                        <CardTitle className="text-base">
                          {pickL10n({ en: "Soil Fertility Balance", hi: "मिट्टी उर्वरता रडार", mr: "माती सुपीकता रडार" }, lang)}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {pickL10n({ en: "Nitrogen, P, K, Moisture & Organic Carbon index", hi: "NPK, नमी व जैविक कार्बन संतुलन", mr: "NPK, ओलावा व सेंद्रिय कर्ब निर्देशांक" }, lang)}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="h-52 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={SOIL_RADAR_DATA}>
                              <PolarGrid stroke="#1d4d31" />
                              <PolarAngleAxis dataKey="metric" tick={{ fill: "#98B4A0", fontSize: 10 }} />
                              <Tooltip contentStyle={{ backgroundColor: "#070E09", border: "1px solid #19C765", borderRadius: 8, fontSize: 12, color: "#fff" }} />
                              <Radar name="Target" dataKey="target" stroke="#38BDF8" fill="#38BDF8" fillOpacity={0.14} />
                              <Radar name="Your Soil" dataKey="current" stroke="#A5F02F" fill="#A5F02F" fillOpacity={0.34} />
                            </RadarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Card 5: Composed Chart (Yield Growth + Cashflow Trajectory) */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35, delay: 0.06 }}
                    className="lg:col-span-5"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-[#A5F02F] dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-[#19C765] via-emerald-400 to-[#A5F02F]" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#19C765]">
                            <Sprout className="h-3.5 w-3.5" /> Season Forecast
                          </span>
                          <Badge variant="secondary">6-Month Curve</Badge>
                        </div>
                        <CardTitle className="text-base">
                          {pickL10n({ en: "Yield Growth & Profit Curve", hi: "उपज और मुनाफा प्रगति", mr: "उत्पादन व नफा आलेख" }, lang)}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {pickL10n({ en: "Estimated quintals harvested vs net cashflow (₹k)", hi: "अनुमानित उपज (क्विंटल) बनाम मुनाफा (₹k)", mr: "अंदाजे उत्पादन (क्विंटल) आणि नफा (₹k)" }, lang)}
                        </CardDescription>
                      </CardHeader>
                      <CardContent>
                        <ChartContainer config={yieldTrajectoryConfig} className="h-52 w-full">
                          <ComposedChart data={GROWTH_PROJECTION_DATA} margin={{ top: 8, right: 10, left: -16, bottom: 0 }}>
                            <CartesianGrid vertical={false} strokeDasharray="3 3" />
                            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                            <YAxis tickLine={false} axisLine={false} width={36} />
                            <ChartTooltip content={<ChartTooltipContent />} />
                            <Bar dataKey="yieldQtl" fill="#19C765" radius={[6, 6, 0, 0]} barSize={20} />
                            <Line type="monotone" dataKey="profitK" stroke="#A5F02F" strokeWidth={2.5} dot={{ r: 3.5, fill: "#A5F02F" }} />
                          </ComposedChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Card 6: Radial Efficiency Gauges */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35, delay: 0.12 }}
                    className="lg:col-span-3"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-amber-400 dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-amber-400 via-[#A5F02F] to-sky-400" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-400">
                            <Gauge className="h-3.5 w-3.5" /> Efficiency Rings
                          </span>
                          <Badge variant="secondary">Live Score</Badge>
                        </div>
                        <CardTitle className="text-base">
                          {pickL10n({ en: "Farm Resource Score", hi: "संसाधन दक्षता स्कोर", mr: "शेती कार्यक्षमता गुण" }, lang)}
                        </CardTitle>
                        <CardDescription className="text-xs">
                          {pickL10n({ en: "Irrigation sync, soil index & water savings", hi: "सिंचाई, मिट्टी और जल बचत सूचकांक", mr: "पाणी बचत, माती आरोग्य आणि सिंचन वेग" }, lang)}
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        <div className="h-44 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <RadialBarChart
                              cx="50%"
                              cy="50%"
                              innerRadius="30%"
                              outerRadius="95%"
                              barSize={11}
                              data={radialEfficiencyData}
                              startAngle={90}
                              endAngle={-270}
                            >
                              <Tooltip
                                contentStyle={{ backgroundColor: "#070E09", border: "1px solid #19C765", borderRadius: 8, fontSize: 12, color: "#fff" }}
                                formatter={(v: unknown) => `${Number(v ?? 0)}%`}
                              />
                              <RadialBar background={{ fill: "#12291B" }} dataKey="value" cornerRadius={8} />
                            </RadialBarChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[11px]">
                          {radialEfficiencyData.map((r) => (
                            <span key={r.name} className="inline-flex items-center gap-1.5 text-[#36503e] dark:text-[#C4D6CA]">
                              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: r.fill }} />
                              <span>{r.name}</span>
                              <strong className="text-[#0D2414] dark:text-white">{r.value}%</strong>
                            </span>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </div>
              )}
            </TabsContent>
          );
        })}
      </Tabs>
    </section>
  );
}
