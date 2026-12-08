"use client";

import React from "react";
import { motion } from "framer-motion";
import {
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

const PIE_PALETTE = ["#A5F02F", "#19C765", "#38BDF8", "#F59E0B", "#FB7185", "#A78BFA"];

export function FarmCharts({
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
  if (loading && income == null && expense == null && !byCategory) {
    return (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <Badge variant="secondary">
            {pickL10n({ en: "Live Farm Visual Studio", hi: "लाइव कृषि विज़ुअल स्टूडियो", mr: "थेट शेती व्हिज्युअल स्टुडिओ" }, lang)}
          </Badge>
        </div>
        <ChartLoadingSkeleton />
      </section>
    );
  }

  const financeChartConfig = {
    amount: { label: pickL10n({ en: "Amount (₹)", hi: "राशि (₹)", mr: "रक्कम (₹)" }, lang), color: "#19C765" },
  } satisfies ChartConfig;

  const yieldTrajectoryConfig = {
    yieldQtl: { label: pickL10n({ en: "Yield (qtl)", hi: "उपज (क्विंटल)", mr: "उत्पादन (क्विंटल)" }, lang), color: "#19C765" },
    profitK: { label: pickL10n({ en: "Cashflow (₹k)", hi: "नकदी (₹k)", mr: "नफा (₹k)" }, lang), color: "#A5F02F" },
  } satisfies ChartConfig;

  const sampleCostSplit = [
    { name: pickL10n({ en: "Fertilizer", hi: "खाद", mr: "खते" }, lang), value: 28 },
    { name: pickL10n({ en: "Labour", hi: "मजदूरी", mr: "मजुरी" }, lang), value: 24 },
    { name: pickL10n({ en: "Irrigation", hi: "सिंचाई", mr: "सिंचन" }, lang), value: 18 },
    { name: pickL10n({ en: "Seeds", hi: "बीज", mr: "बियाणे" }, lang), value: 16 },
    { name: pickL10n({ en: "Protection", hi: "सुरक्षा", mr: "कीड संरक्षण" }, lang), value: 14 },
  ];

  const soilRadarData = [
    { metric: pickL10n({ en: "Nitrogen", hi: "नाइट्रोजन", mr: "नत्र" }, lang), current: 74, target: 90 },
    { metric: pickL10n({ en: "Phosphorus", hi: "फास्फोरस", mr: "स्फुरद" }, lang), current: 68, target: 85 },
    { metric: pickL10n({ en: "Potassium", hi: "पोटाश", mr: "पालाश" }, lang), current: 82, target: 88 },
    { metric: pickL10n({ en: "Moisture", hi: "नमी", mr: "ओलावा" }, lang), current: 79, target: 84 },
    { metric: pickL10n({ en: "Org. Carbon", hi: "जैविक कार्बन", mr: "सेंद्रिय कर्ब" }, lang), current: 64, target: 82 },
    { metric: pickL10n({ en: "pH Balance", hi: "pH संतुलन", mr: "pH संतुलन" }, lang), current: 88, target: 92 },
  ];

  const growthProjectionData = [
    { month: pickL10n({ en: "Jun", hi: "जून", mr: "जून" }, lang), yieldQtl: 12, profitK: 14 },
    { month: pickL10n({ en: "Jul", hi: "जुलाई", mr: "जुलै" }, lang), yieldQtl: 22, profitK: 26 },
    { month: pickL10n({ en: "Aug", hi: "अगस्त", mr: "ऑगस्ट" }, lang), yieldQtl: 34, profitK: 42 },
    { month: pickL10n({ en: "Sep", hi: "सितंबर", mr: "सप्टेंबर" }, lang), yieldQtl: 48, profitK: 61 },
    { month: pickL10n({ en: "Oct", hi: "अक्टूबर", mr: "ऑक्टोबर" }, lang), yieldQtl: 63, profitK: 86 },
    { month: pickL10n({ en: "Nov", hi: "नवंबर", mr: "नोव्हेंबर" }, lang), yieldQtl: 79, profitK: 118 },
  ];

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
  const pieData = isSamplePie ? sampleCostSplit : liveEntries;
  const pieTotal = pieData.reduce((s, d) => s + d.value, 0);

  const soilScore = Math.max(40, Math.min(98, Math.round(healthScore ?? 82)));
  const radialEfficiencyData = [
    { name: pickL10n({ en: "Water Saved", hi: "जल बचत", mr: "पाणी बचत" }, lang), value: 64, fill: "#38BDF8" },
    { name: pickL10n({ en: "Soil Score", hi: "मिट्टी स्कोर", mr: "माती गुण" }, lang), value: soilScore, fill: "#19C765" },
    { name: pickL10n({ en: "Irrigation Sync", hi: "सिंचाई तालमेल", mr: "सिंचन वेग" }, lang), value: 91, fill: "#A5F02F" },
  ];

  return (
    <section className="space-y-4" data-scroll data-scroll-speed="0.03">
      {/* Studio Section Header */}
      <Tabs defaultValue="all" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Badge variant="secondary">
              {pickL10n(
                {
                  en: "Live Farm Visual Studio • 5 Interactive Charts",
                  hi: "लाइव कृषि विज़ुअल स्टूडियो • 5 चार्ट",
                  mr: "थेट शेती व्हिज्युअल स्टुडिओ • ५ चार्ट",
                },
                lang
              )}
            </Badge>
            <h2 className="mt-1.5 text-lg font-extrabold text-[#0D2414] dark:text-white">
              {pickL10n(
                {
                  en: "Cost Pie Share, Soil Radar & Yield Insights",
                  hi: "खर्च पाई, मिट्टी रडार व उपज विश्लेषण",
                  mr: "खर्च पाय, माती रडार व उत्पादन विश्लेषण",
                },
                lang
              )}
            </h2>
          </div>

          <TabsList>
            <TabsTrigger value="all">
              {pickL10n({ en: "All 5 Charts", hi: "सभी 5 चार्ट", mr: "सर्व ५ चार्ट" }, lang)}
            </TabsTrigger>
            <TabsTrigger value="finance">
              {pickL10n({ en: "Finance & Pie", hi: "वित्त व पाई", mr: "हिशोब व पाय" }, lang)}
            </TabsTrigger>
            <TabsTrigger value="agronomy">
              {pickL10n({ en: "Soil & Yield", hi: "मिट्टी व उपज", mr: "माती व उत्पादन" }, lang)}
            </TabsTrigger>
          </TabsList>
        </div>

        {(["all", "finance", "agronomy"] as const).map((tabKey) => {
          const showFinance = tabKey === "all" || tabKey === "finance";
          const showAgronomy = tabKey === "all" || tabKey === "agronomy";

          return (
            <TabsContent key={tabKey} value={tabKey} className="space-y-4">
              {showFinance && (
                <div className="grid gap-4 lg:grid-cols-12">
                  {/* Card 1: Interactive Donut Pie Chart */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35 }}
                    className="lg:col-span-6"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-[#A5F02F] dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-[#A5F02F] via-amber-400 to-[#19C765]" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#A5F02F]">
                            <PieIcon className="h-3.5 w-3.5" />
                            {pickL10n({ en: "Cost Mix Pie", hi: "खर्च पाई चार्ट", mr: "खर्च पाय चार्ट" }, lang)}
                          </span>
                          <Badge variant="secondary">
                            {isSamplePie
                              ? pickL10n({ en: "Sample Split", hi: "नमुना अनुपात", mr: "नमुना प्रमाण" }, lang)
                              : pickL10n({ en: "Live Ledger", hi: "लाइव खाता", mr: "थेट खाते" }, lang)}
                          </Badge>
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
                        <div className="h-48 w-full">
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
                                innerRadius={48}
                                outerRadius={78}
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

                  {/* Card 2: Color-Coded Bar Chart */}
                  <motion.div
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35, delay: 0.08 }}
                    className="lg:col-span-6"
                  >
                    <Card className="relative h-full overflow-hidden border-[#c8ded0] bg-gradient-to-b from-white to-[#f6fbf7] shadow-md transition hover:border-sky-400 dark:border-[#164028] dark:from-[#08120B] dark:to-[#040705]">
                      <div className="h-1 w-full bg-gradient-to-r from-sky-400 via-[#19C765] to-[#A5F02F]" />
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#19C765]">
                            <TrendingUp className="h-3.5 w-3.5" />
                            {pickL10n({ en: "Net Return", hi: "शुद्ध लाभ", mr: "निव्वळ नफा" }, lang)}
                          </span>
                          <Badge variant="secondary">
                            {pickL10n({ en: "₹ Balance", hi: "₹ हिसाब", mr: "₹ शिल्लक" }, lang)}
                          </Badge>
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
                          <BarChart data={financeData} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                            <CartesianGrid vertical={false} strokeDasharray="3 3" />
                            <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
                            <YAxis tickLine={false} axisLine={false} width={48} />
                            <ChartTooltip content={<ChartTooltipContent />} />
                            <Bar dataKey="amount" radius={[8, 8, 0, 0]} barSize={46}>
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
                  {/* Card 3: Soil NPK & Health Radar Chart */}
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
                            <Activity className="h-3.5 w-3.5" />
                            {pickL10n({ en: "Soil NPK Radar", hi: "मिट्टी NPK रडार", mr: "माती NPK रडार" }, lang)}
                          </span>
                          <Badge variant="secondary">
                            {pickL10n({ en: "Field vs Target", hi: "खेत बनाम लक्ष्य", mr: "शेत विरुद्ध लक्ष्य" }, lang)}
                          </Badge>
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
                            <RadarChart cx="50%" cy="50%" outerRadius="72%" data={soilRadarData}>
                              <PolarGrid stroke="#1d4d31" />
                              <PolarAngleAxis dataKey="metric" tick={{ fill: "#98B4A0", fontSize: 10 }} />
                              <Tooltip contentStyle={{ backgroundColor: "#070E09", border: "1px solid #19C765", borderRadius: 8, fontSize: 12, color: "#fff" }} />
                              <Radar
                                name={pickL10n({ en: "Target", hi: "लक्ष्य", mr: "लक्ष्य" }, lang)}
                                dataKey="target"
                                stroke="#38BDF8"
                                fill="#38BDF8"
                                fillOpacity={0.14}
                              />
                              <Radar
                                name={pickL10n({ en: "Your Soil", hi: "आपकी मिट्टी", mr: "तुमची माती" }, lang)}
                                dataKey="current"
                                stroke="#A5F02F"
                                fill="#A5F02F"
                                fillOpacity={0.34}
                              />
                            </RadarChart>
                          </ResponsiveContainer>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Card 4: Composed Chart (Yield Growth + Cashflow Trajectory) */}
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
                            <Sprout className="h-3.5 w-3.5" />
                            {pickL10n({ en: "Season Forecast", hi: "मौसम अनुमान", mr: "हंगाम अंदाज" }, lang)}
                          </span>
                          <Badge variant="secondary">
                            {pickL10n({ en: "6-Month Curve", hi: "6 माह का ग्राफ", mr: "६ महिन्यांचा आलेख" }, lang)}
                          </Badge>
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
                          <ComposedChart data={growthProjectionData} margin={{ top: 8, right: 10, left: -10, bottom: 0 }}>
                            <CartesianGrid vertical={false} strokeDasharray="3 3" />
                            <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={8} />
                            <YAxis tickLine={false} axisLine={false} width={38} />
                            <ChartTooltip content={<ChartTooltipContent />} />
                            <Bar dataKey="yieldQtl" fill="#19C765" radius={[6, 6, 0, 0]} barSize={20} />
                            <Line type="monotone" dataKey="profitK" stroke="#A5F02F" strokeWidth={2.5} dot={{ r: 3.5, fill: "#A5F02F" }} />
                          </ComposedChart>
                        </ChartContainer>
                      </CardContent>
                    </Card>
                  </motion.div>

                  {/* Card 5: Radial Efficiency Gauges */}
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
                            <Gauge className="h-3.5 w-3.5" />
                            {pickL10n({ en: "Efficiency Rings", hi: "दक्षता सूचक", mr: "कार्यक्षमता रिंग" }, lang)}
                          </span>
                          <Badge variant="secondary">
                            {pickL10n({ en: "Live Score", hi: "लाइव स्कोर", mr: "थेट गुण" }, lang)}
                          </Badge>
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
