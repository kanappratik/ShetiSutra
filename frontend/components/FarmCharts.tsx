"use client";

import React from "react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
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
  rain: {
    label: "Rain (mm)",
    color: "#19C765",
  },
  waterK: {
    label: "Water (×1000 L)",
    color: "#A5F02F",
  },
} satisfies ChartConfig;

const financeChartConfig = {
  amount: {
    label: "Amount (₹)",
    color: "#19C765",
  },
} satisfies ChartConfig;

export function FarmCharts({
  weatherDays,
  irrigationSchedule,
  income,
  expense,
  profit,
  lang,
}: {
  weatherDays?: WeatherDayPoint[];
  irrigationSchedule?: IrrigationDayPoint[];
  income?: number;
  expense?: number;
  profit?: number;
  lang: Lang;
}) {
  const waterData = (irrigationSchedule && irrigationSchedule.length > 0
    ? irrigationSchedule.map((d, idx) => ({
        day: d.date.slice(5),
        rain: Number((weatherDays?.[idx]?.rainMm ?? 0).toFixed(1)),
        waterK: Number((d.liters / 1000).toFixed(1)),
      }))
    : (weatherDays || []).slice(0, 7).map((w, idx) => ({
        day: w.date ? w.date.slice(5) : `D${idx + 1}`,
        rain: Number((w.rainMm ?? 0).toFixed(1)),
        waterK: 0,
      })));

  const financeData = [
    { label: pickL10n({ en: "Income", hi: "आय", mr: "उत्पन्न" }, lang), amount: Math.round(income ?? 0) },
    { label: pickL10n({ en: "Expense", hi: "खर्च", mr: "खर्च" }, lang), amount: Math.round(expense ?? 0) },
    { label: pickL10n({ en: "Profit", hi: "मुनाफा", mr: "नफा" }, lang), amount: Math.round(profit ?? 0) },
  ];

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {/* Shadcn UI Area Chart: 7-Day Rainfall & Irrigation Water */}
      <Card>
        <CardHeader>
          <CardTitle>
            {pickL10n(
              {
                en: "7-Day Rain & Irrigation Schedule",
                hi: "7-दिन बारिश व सिंचाई ग्राफ",
                mr: "७ दिवसांचा पाऊस व पाणी आलेख",
              },
              lang
            )}
          </CardTitle>
          <CardDescription>
            {pickL10n(
              {
                en: "Real Open-Meteo rainfall (mm) vs auto-scheduled water (×1,000 L)",
                hi: "लाइव मौसम बारिश (मिमी) बनाम स्वचालित सिंचाई पानी",
                mr: "थेट हवामान पाऊस (मिमी) आणि स्वयंचलित पाणी नियोजन",
              },
              lang
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {waterData.length === 0 ? (
            <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-[#d1e3d6] text-xs text-[#4b6352] dark:border-[#143B25] dark:text-[#789582]">
              {pickL10n(
                {
                  en: "Run 1-Click AI Auto-Pilot above to load weather & irrigation chart.",
                  hi: "चार्ट देखने के लिए ऊपर ऑटो-पायलट चलाएं।",
                  mr: "आलेख पाहण्यासाठी वर १-क्लिक ऑटो-पायलट चालवा.",
                },
                lang
              )}
            </div>
          ) : (
            <ChartContainer config={waterChartConfig} className="h-52 w-full">
              <AreaChart data={waterData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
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
                <Area
                  type="monotone"
                  dataKey="waterK"
                  stroke="#A5F02F"
                  strokeWidth={2.5}
                  fill="url(#fillWater)"
                />
                <Area
                  type="monotone"
                  dataKey="rain"
                  stroke="#19C765"
                  strokeWidth={2.5}
                  fill="url(#fillRain)"
                />
              </AreaChart>
            </ChartContainer>
          )}
        </CardContent>
      </Card>

      {/* Shadcn UI Bar Chart: Income vs Expense vs Net Profit */}
      <Card>
        <CardHeader>
          <CardTitle>
            {pickL10n(
              {
                en: "Farm Money Overview (₹)",
                hi: "खेती आय-व्यय ग्राफ (₹)",
                mr: "शेती उत्पन्न व खर्च आलेख (₹)",
              },
              lang
            )}
          </CardTitle>
          <CardDescription>
            {pickL10n(
              {
                en: "Auto-synced directly from your logged bills and harvest sales",
                hi: "आपके बिल व फसल बिक्री से स्वतः जुड़ा हिसाब",
                mr: "तुमच्या बिलांवरून आणि विक्रीवरून थेट हिशोब",
              },
              lang
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={financeChartConfig} className="h-52 w-full">
            <BarChart data={financeData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={48} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Bar dataKey="amount" fill="#19C765" radius={[10, 10, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}
