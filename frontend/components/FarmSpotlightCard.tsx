"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Camera,
  CheckCircle2,
  CloudSun,
  Landmark,
  ShoppingBag,
  Sparkles,
} from "lucide-react";
import { Lang, L10n, pickL10n } from "@/lib/i18n";

interface SeasonSpotlight {
  id: "kharif" | "rabi" | "summer";
  label: L10n;
  months: L10n;
  img: string;
  topCrops: L10n;
  actionTip: L10n;
  gainBadge: L10n;
}

const SEASONS: SeasonSpotlight[] = [
  {
    id: "kharif",
    label: { en: "Kharif", hi: "खरीफ", mr: "खरीप" },
    months: { en: "Jun – Oct • Monsoon", hi: "जून – अक्टू • मानसून", mr: "जून – ऑक्टो • पावसाळा" },
    img: "/images/hero-farm.jpg",
    topCrops: { en: "Soybean, Cotton, Kharif Onion, Tur", hi: "सोयाबीन, कपास, प्याज, अरहर", mr: "सोयाबीन, कापूस, लाल कांदा, तूर" },
    actionTip: {
      en: "Ridge-furrow drainage + Trichoderma seed coat protects roots during heavy rain spells.",
      hi: "मेड़-नाली जल निकास व बीज उपचार भारी बारिश में जड़ सड़न रोकता है।",
      mr: "सरी-वरंबा निचरा व बीजप्रक्रियेमुळे अतिपावसात मुळे सुरक्षित राहतात.",
    },
    gainBadge: { en: "+20% Rainwater Use", hi: "+20% वर्षा जल बचत", mr: "+२०% पावसाचे नियोजन" },
  },
  {
    id: "rabi",
    label: { en: "Rabi", hi: "रब्बी", mr: "रब्बी" },
    months: { en: "Nov – Feb • Cool Dry", hi: "नवं – फर • शीतल", mr: "नोव्हें – फेब्रु • हिवाळा" },
    img: "/images/harvest-field.jpg",
    topCrops: { en: "Wheat, Gram (Harbara), Rabi Onion, Potato", hi: "गेहूँ, चना, रब्बी प्याज, आलू", mr: "गहू, हरभरा, उन्हाळी कांदा, बटाटा" },
    actionTip: {
      en: "Precision drip at cool dawn + blight scan every 7 days maximizes size & storage life.",
      hi: "सुबह की ठंडी ड्रिप सिंचाई व हर 7 दिन पत्तियों की जाँच भंडारण क्षमता बढ़ाती है।",
      mr: "पहाटे ठिबक सिंचन व दर ७ दिवसांनी पान तपासणीमुळे माल टिकवणक्षमता वाढते.",
    },
    gainBadge: { en: "+16% Mandi Grade", hi: "+16% श्रेष्ठ ग्रेड", mr: "+१६% दर्जेदार भाव" },
  },
  {
    id: "summer",
    label: { en: "Summer", hi: "जायद / गर्मी", mr: "उन्हाळी" },
    months: { en: "Mar – May • High Heat", hi: "मार्च – मई • गर्मी", mr: "मार्च – मे • उन्हाळा" },
    img: "/images/drip-irrigation.jpg",
    topCrops: { en: "Sugarcane, Groundnut, Watermelon, Maize", hi: "गन्ना, मूंगफली, तरबूज, मक्का", mr: "ऊस, भुईमूग, कलिंगड, मका" },
    actionTip: {
      en: "Trash mulching cuts soil evaporation by 45%; run pumps before 8 AM or after 5 PM.",
      hi: "मल्चिंग से 45% नमी बचती है; सुबह 8 से पहले या शाम 5 के बाद ही सिंचाई करें।",
      mr: "आच्छादनामुळे ४५% बाष्पीभवन घटते; सकाळी ८ पूर्वी किंवा सायंकाळी पाणी द्या.",
    },
    gainBadge: { en: "48% Water Saved", hi: "48% पानी बचत", mr: "४८% पाणी बचत" },
  },
];

export function FarmSpotlightCard({
  lang,
  weatherSuitable,
  hasDocs,
}: {
  lang: Lang;
  weatherSuitable?: boolean;
  hasDocs?: boolean;
}) {
  const [seasonIdx, setSeasonIdx] = useState(1);
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    const initial: string[] = [];
    if (weatherSuitable) initial.push("spray");
    if (hasDocs) initial.push("vault");
    return initial.length ? initial : ["soil"];
  });

  const season = SEASONS[seasonIdx];

  const checklist = [
    { id: "soil", label: { en: "Soil pH & Moisture Checked", hi: "मिट्टी pH व नमी जाँच", mr: "माती pH व ओलावा तपासला" } },
    { id: "spray", label: { en: "Low-Wind Safe Spray Time", hi: "सुरक्षित छिड़काव हवामान", mr: "फवारणीसाठी सुरक्षित वारा" } },
    { id: "drip", label: { en: "Morning Drip Schedule Set", hi: "सुबह ड्रिप समय तय", mr: "सकाळचे ठिबक वेळापत्रक" } },
    { id: "vault", label: { en: "7/12 & Scheme Docs Ready", hi: "7/12 व योजना कागज़ तैयार", mr: "७/१२ व योजना कागदपत्रे तयार" } },
  ];

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const readinessPct = Math.round((checkedIds.length / checklist.length) * 100);
  const ringCircumference = 125.6;
  const ringOffset = ringCircumference - (readinessPct / 100) * ringCircumference;

  return (
    <div className="card flex h-full flex-col justify-between gap-4 p-5">
      {/* Header + Animated Readiness Ring */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#19C765]">
            <Sparkles className="h-3.5 w-3.5 animate-pulse" />
            {pickL10n({ en: "Seasonal Field Command", hi: "मौसमी कृषि कमांड", mr: "हंगामी शेत नियोजन" }, lang)}
          </span>
          <h2 className="mt-0.5 text-lg font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n(
              {
                en: "Crop Season Radar & Daily Checklist",
                hi: "फसल मौसम रडार व दैनिक जाँच सूची",
                mr: "हंगामी पीक रडार व दैनिक तपासणी",
              },
              lang
            )}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-2 rounded-md border border-[#19C765]/40 bg-[#eef6f0] px-2.5 py-1.5 dark:bg-[#051008]">
          <svg className="h-10 w-10 -rotate-90" viewBox="0 0 48 48">
            <circle cx="24" cy="24" r="20" stroke="#163621" strokeWidth="4" fill="none" />
            <circle
              cx="24"
              cy="24"
              r="20"
              stroke="#A5F02F"
              strokeWidth="4"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              strokeLinecap="round"
              fill="none"
              style={{ transition: "stroke-dashoffset 0.5s ease" }}
            />
          </svg>
          <div>
            <div className="text-[10px] font-bold uppercase text-[#4b6352] dark:text-[#98B4A0]">Ready</div>
            <div className="text-sm font-black text-[#15803d] dark:text-[#A5F02F]">{readinessPct}%</div>
          </div>
        </div>
      </div>

      {/* Interactive Season Switcher */}
      <div className="grid grid-cols-3 gap-1.5 rounded-md border border-[#c8ded0] bg-[#f4f9f5] p-1 dark:border-[#164028] dark:bg-[#050805]">
        {SEASONS.map((s, idx) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setSeasonIdx(idx)}
            className={`rounded-sm py-1.5 text-xs font-extrabold transition ${
              idx === seasonIdx
                ? "bg-[#A5F02F] text-[#050805] shadow-sm"
                : "text-[#36503e] hover:text-[#0D2414] dark:text-[#A7B9AC] dark:hover:text-white"
            }`}
          >
            {pickL10n(s.label, lang)}
          </button>
        ))}
      </div>

      {/* Animated Crop Photo Spotlight */}
      <div className="module-card-hover group relative overflow-hidden rounded-md border border-[#164028]">
        <img
          src={season.img}
          alt={pickL10n(season.label, lang)}
          className="animate-ken-burns h-36 w-full object-cover transition duration-700 group-hover:scale-105"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent" />
        <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-sm bg-black/80 px-2.5 py-0.5 text-[10px] font-bold text-[#A5F02F]">
          <Calendar className="h-3 w-3" />
          {pickL10n(season.months, lang)}
        </div>
        <div className="absolute right-3 top-3 rounded-sm bg-[#143B25]/95 px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
          {pickL10n(season.gainBadge, lang)}
        </div>
        <div className="absolute inset-x-3 bottom-3 space-y-1">
          <div className="text-xs font-extrabold text-white">{pickL10n(season.topCrops, lang)}</div>
          <p className="line-clamp-2 text-[11px] leading-snug text-[#C4D6CA]">
            {pickL10n(season.actionTip, lang)}
          </p>
        </div>
      </div>

      {/* Interactive Farmer Action Checkboxes */}
      <div className="grid grid-cols-2 gap-2">
        {checklist.map((item) => {
          const done = checkedIds.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => toggleCheck(item.id)}
              className={`flex items-center gap-2 rounded-sm border px-2.5 py-2 text-left text-[11px] font-bold transition ${
                done
                  ? "border-[#19C765] bg-[#19C765]/15 text-[#0D2414] dark:text-[#A5F02F]"
                  : "border-[#c8ded0] bg-[#f8fbf9] text-[#4b6352] hover:border-[#19C765] dark:border-[#163621] dark:bg-[#050805] dark:text-[#98B4A0]"
              }`}
            >
              <CheckCircle2
                className={`h-3.5 w-3.5 shrink-0 ${done ? "text-[#19C765]" : "opacity-35"}`}
              />
              <span className="truncate">{pickL10n(item.label, lang)}</span>
            </button>
          );
        })}
      </div>

      {/* Quick Module Launchers (zero duplicate AI route links) */}
      <div className="grid grid-cols-4 gap-2 pt-1 text-[11px] font-bold">
        <Link
          href="/weather"
          className="flex items-center justify-center gap-1 rounded-sm border border-[#c8ded0] bg-[#f4f9f5] py-2 text-[#0D2414] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#050805] dark:text-[#C4D6CA]"
        >
          <CloudSun className="h-3.5 w-3.5 text-[#19C765]" />
          <span className="truncate">{pickL10n({ en: "Weather", hi: "मौसम", mr: "हवामान" }, lang)}</span>
        </Link>
        <Link
          href="/marketplace"
          className="flex items-center justify-center gap-1 rounded-sm border border-[#c8ded0] bg-[#f4f9f5] py-2 text-[#0D2414] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#050805] dark:text-[#C4D6CA]"
        >
          <ShoppingBag className="h-3.5 w-3.5 text-[#19C765]" />
          <span className="truncate">{pickL10n({ en: "Mandi", hi: "मंडी", mr: "बाजार" }, lang)}</span>
        </Link>
        <Link
          href="/disease"
          className="flex items-center justify-center gap-1 rounded-sm border border-[#c8ded0] bg-[#f4f9f5] py-2 text-[#0D2414] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#050805] dark:text-[#C4D6CA]"
        >
          <Camera className="h-3.5 w-3.5 text-[#19C765]" />
          <span className="truncate">{pickL10n({ en: "Scan", hi: "जाँच", mr: "तपासणी" }, lang)}</span>
        </Link>
        <Link
          href="/schemes"
          className="flex items-center justify-center gap-1 rounded-sm border border-[#c8ded0] bg-[#f4f9f5] py-2 text-[#0D2414] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#050805] dark:text-[#C4D6CA]"
        >
          <Landmark className="h-3.5 w-3.5 text-[#19C765]" />
          <span className="truncate">{pickL10n({ en: "Schemes", hi: "योजना", mr: "योजना" }, lang)}</span>
        </Link>
      </div>
    </div>
  );
}
