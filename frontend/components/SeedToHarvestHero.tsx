"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, Sprout, ArrowUpRight } from "lucide-react";
import { CROPS, Lang, L10n, pickL10n } from "@/lib/i18n";

interface StageSpec {
  id: string;
  days: L10n;
  title: L10n;
  tip: L10n;
  metric: L10n;
  progress: number;
  skyColor: string;
}

const LIFECYCLE_STAGES: StageSpec[] = [
  {
    id: "seed",
    days: { en: "Day 1–7", hi: "दिन 1–7", mr: "दिवस १–७" },
    title: { en: "Seed Sowing & Treatment", hi: "बीज उपचार व बुवाई", mr: "बीजप्रक्रिया व पेरणी" },
    tip: {
      en: "Trichoderma coating + 3–5 cm moist furrow depth boosts germination by 18%.",
      hi: "ट्राइकोडर्मा बीज उपचार व नमी वाली बुवाई से 18% बेहतर अंकुरण मिलता है।",
      mr: "ट्रायकोडर्मा बीजप्रक्रिया व योग्य खोलीवर पेरणीमुळे उगवण १८% अधिक होते.",
    },
    metric: { en: "Germination Target: 94%", hi: "अंकुरण लक्ष्य: 94%", mr: "उगवण लक्ष्य: ९४%" },
    progress: 14,
    skyColor: "#38bdf8",
  },
  {
    id: "sprout",
    days: { en: "Day 8–20", hi: "दिन 8–20", mr: "दिवस ८–२०" },
    title: { en: "Germination & Root Spread", hi: "अंकुरण व जड़ विस्तार", mr: "अंकुर व मुळांची वाढ" },
    tip: {
      en: "Gentle early-morning drip wetting prevents damping-off in tender shoots.",
      hi: "सुबह हल्की सिंचाई से कोमल पौधों में जड़ सड़न नहीं होती।",
      mr: "सकाळी हलक्या सिंचनामुळे कोवळ्या रोपांमधील मर रोग टळतो.",
    },
    metric: { en: "Root Zone Hydration On", hi: "जड़ क्षेत्र नमी सक्रिय", mr: "मुळाशी ओलावा अचूक" },
    progress: 30,
    skyColor: "#2dd4bf",
  },
  {
    id: "vegetative",
    days: { en: "Day 21–50", hi: "दिन 21–50", mr: "दिवस २१–५०" },
    title: { en: "Vegetative Canopy Growth", hi: "पत्ते व तना विकास", mr: "शाखीय व जोमदार वाढ" },
    tip: {
      en: "Balanced NPK split doses + soil aeration build dense, disease-resilient foliage.",
      hi: "संतुलित नाइट्रोजन-फास्फोरस खुराक से मजबूत व हरा-भरा पौधा बनता है।",
      mr: "संतुलित खत हप्त्यामुळे पाने हिरवीगार व रोगप्रतिकारक बनतात.",
    },
    metric: { en: "Drip Water Saved: 48%", hi: "ड्रिप जल बचत: 48%", mr: "ठिबक पाणी बचत: ४८%" },
    progress: 48,
    skyColor: "#19C765",
  },
  {
    id: "flowering",
    days: { en: "Day 51–75", hi: "दिन 51–75", mr: "दिवस ५१–७५" },
    title: { en: "Flowering & Pollination", hi: "फूल व परागण अवस्था", mr: "फुलोरा व परागीभवन" },
    tip: {
      en: "Avoid afternoon pesticide spray to protect bees; schedule Boron + micro-nutrients.",
      hi: "मधुमक्खियों की सुरक्षा हेतु शाम में छिड़काव व सूक्ष्म पोषक तत्व दें।",
      mr: "मधमाशा वाचवण्यासाठी सायंकाळी फवारणी व बोरॉन सूक्ष्म अन्नद्रव्य द्या.",
    },
    metric: { en: "Low-Wind Spray Check", hi: "शांत हवा छिड़काव अलर्ट", mr: "फवारणी हवामान तपासणी" },
    progress: 68,
    skyColor: "#facc15",
  },
  {
    id: "fruiting",
    days: { en: "Day 76–98", hi: "दिन 76–98", mr: "दिवस ७६–९८" },
    title: { en: "Bulb / Grain Filling", hi: "फल व दाना भराव", mr: "फळ व दाणे भरण्याची वेळ" },
    tip: {
      en: "Potash rich fertigation increases crop size, weight, sugar shine & shelf life.",
      hi: "पोटाश सिंचाई से फसल का वजन, आकार और चमक तेज़ी से बढ़ती है।",
      mr: "पालाश खतामुळे मालाचा आकार, वजन व टिकवणक्षमता वाढते.",
    },
    metric: { en: "NDVI Health Monitoring", hi: "सैटेलाइट स्वास्थ्य जाँच", mr: "उपग्रह पीक तपासणी" },
    progress: 86,
    skyColor: "#fb923c",
  },
  {
    id: "harvest",
    days: { en: "Day 99–115", hi: "दिन 99–115", mr: "दिवस ९९–११५" },
    title: { en: "Golden Harvest & Best Mandi", hi: "सुनहरी कटाई व मंडी बिक्री", mr: "सुवर्ण काढणी व सर्वोत्तम बाजारभाव" },
    tip: {
      en: "Shade-cure harvest + compare AI Mandi prices across nearby APMCs before dispatch.",
      hi: "कटाई के बाद छँटाई करें व बेचने से पहले नज़दीकी मंडियों के AI भाव तुलना करें।",
      mr: "काढणीनंतर प्रतवारी करा व विक्रीपूर्वी AI बाजारभाव तुलना पहा.",
    },
    metric: { en: "+15% Mandi Realization", hi: "+15% बेहतर मंडी भाव", mr: "+१५% जास्त नफा" },
    progress: 100,
    skyColor: "#A5F02F",
  },
];

export function SeedToHarvestHero({ crop, lang }: { crop?: string; lang: Lang }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % LIFECYCLE_STAGES.length);
    }, 2800);
    return () => clearInterval(timer);
  }, [playing]);

  const current = LIFECYCLE_STAGES[activeIdx];
  const stageNum = activeIdx + 1;

  return (
    <div className="mt-5 rounded-md border border-[#19C765]/35 bg-[#060C08]/95 p-4 backdrop-blur-md">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-sm bg-[#143B25] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#A5F02F]">
            <Sprout className="h-3 w-3 animate-pulse" />
            {pickL10n(
              {
                en: "Seed-to-Harvest Lifecycle",
                hi: "बीज से कटाई तक जीवन-चक्र",
                mr: "बियापासून काढणीपर्यंत जीवनचक्र",
              },
              lang
            )}
          </span>
          <span className="text-[11px] font-semibold capitalize text-[#C4D6CA]">
            {pickL10n(CROPS.find((c) => c.id === crop)?.label || { en: crop || "onion", hi: crop || "प्याज", mr: crop || "कांदा" }, lang)} • {pickL10n(current.days, lang)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            className="inline-flex items-center gap-1 rounded-sm border border-[#164028] bg-[#040805] px-2.5 py-1 text-[11px] font-bold text-[#A5F02F] transition hover:border-[#A5F02F]"
          >
            {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {playing
              ? pickL10n({ en: "Pause", hi: "रोकें", mr: "थांबवा" }, lang)
              : pickL10n({ en: "Auto-Play", hi: "चलाएँ", mr: "सुरू करा" }, lang)}
          </button>
          <Link
            href="/automation"
            className="inline-flex items-center gap-1 rounded-sm bg-[#A5F02F] px-2.5 py-1 text-[11px] font-extrabold text-[#050805] transition hover:bg-[#b8f752]"
          >
            {pickL10n({ en: "Track Crop", hi: "ट्रैक करें", mr: "नियोजन पहा" }, lang)}
            <ArrowUpRight className="h-3 w-3" />
          </Link>
        </div>
      </div>

      {/* Animated Living SVG Scene + Details */}
      <div className="grid gap-4 lg:grid-cols-12 lg:items-center">
        {/* Left Animated Farm Stage Illustration */}
        <div className="relative overflow-hidden rounded-md border border-[#164028] bg-gradient-to-b from-[#07190e] via-[#06120a] to-[#1a1107] p-2 lg:col-span-5">
          <svg
            viewBox="0 0 360 150"
            className="h-36 w-full select-none"
            role="img"
            aria-label="Seed to harvest animated crop lifecycle"
          >
            <defs>
              <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={current.skyColor} stopOpacity="0.85" />
                <stop offset="100%" stopColor={current.skyColor} stopOpacity="0" />
              </radialGradient>
              <linearGradient id="soilLayer" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#3a2514" />
                <stop offset="100%" stopColor="#1b1008" />
              </linearGradient>
            </defs>

            {/* Ambient Sun Glow moving across stages */}
            <circle
              cx={50 + activeIdx * 52}
              cy={28}
              r={34}
              fill="url(#sunGlow)"
              style={{ transition: "cx 0.7s ease" }}
            />
            <circle
              cx={50 + activeIdx * 52}
              cy={28}
              r={10}
              fill={stageNum >= 5 ? "#fbbf24" : "#fde047"}
              className="animate-pulse"
              style={{ transition: "cx 0.7s ease" }}
            />

            {/* Subtle drifting cloud */}
            <g className="opacity-45" transform={`translate(${240 - activeIdx * 12}, 22)`}>
              <ellipse cx="22" cy="8" rx="18" ry="7" fill="#d1fae5" />
              <ellipse cx="36" cy="6" rx="13" ry="6" fill="#d1fae5" />
            </g>

            {/* Rich Layered Soil Horizon */}
            <path d="M 0 108 Q 90 102 180 108 T 360 108 L 360 150 L 0 150 Z" fill="url(#soilLayer)" />
            <line x1="0" y1="108" x2="360" y2="108" stroke="#19C765" strokeOpacity="0.35" strokeWidth="1.5" />

            {/* Drip Line & Moisture Droplets (visible active stages 1..5) */}
            {stageNum <= 5 && (
              <g>
                <line x1="30" y1="104" x2="330" y2="104" stroke="#1e293b" strokeWidth="3" />
                <circle cx="115" cy="113" r="2.2" fill="#38bdf8" className="animate-bounce" />
                <circle cx="180" cy="116" r="2.6" fill="#38bdf8" className="animate-pulse" />
                <circle cx="245" cy="113" r="2.2" fill="#38bdf8" className="animate-bounce" />
              </g>
            )}

            {/* Stage 1: Seed dropping into furrow */}
            <g
              style={{
                opacity: stageNum === 1 ? 1 : 0.35,
                transition: "all 0.5s ease",
              }}
            >
              <ellipse cx="62" cy={stageNum === 1 ? 116 : 120} rx="7" ry="4.5" fill="#d97706" stroke="#fde68a" strokeWidth="1" />
              {stageNum === 1 && (
                <path d="M 62 72 L 62 98" stroke="#A5F02F" strokeDasharray="3 3" strokeWidth="1.5" className="animate-pulse" />
              )}
            </g>

            {/* Stage 2: Rooted Sprout */}
            <g
              style={{
                opacity: stageNum >= 2 ? 1 : 0.15,
                transform: `scale(${stageNum >= 2 ? 1 : 0.7})`,
                transformOrigin: "120px 108px",
                transition: "all 0.6s ease",
              }}
            >
              <path d="M 120 112 Q 112 126 105 136 M 120 112 Q 127 127 134 138" stroke="#cbd5e1" strokeWidth="1.5" fill="none" />
              <path d="M 120 108 Q 119 92 120 84" stroke="#22c55e" strokeWidth="3" strokeLinecap="round" fill="none" />
              <ellipse cx="112" cy="84" rx="8" ry="4" transform="rotate(-24 112 84)" fill="#4ade80" />
              <ellipse cx="128" cy="84" rx="8" ry="4" transform="rotate(24 128 84)" fill="#4ade80" />
            </g>

            {/* Stage 3: Lush Vegetative Plant */}
            <g
              style={{
                opacity: stageNum >= 3 ? 1 : 0.15,
                transform: `scale(${stageNum >= 3 ? 1 : 0.65})`,
                transformOrigin: "180px 108px",
                transition: "all 0.6s ease",
              }}
            >
              <path d="M 180 110 Q 170 128 162 140 M 180 110 L 180 142 M 180 110 Q 190 128 198 140" stroke="#94a3b8" strokeWidth="1.4" fill="none" />
              <path d="M 180 108 L 180 56" stroke="#16a34a" strokeWidth="4" strokeLinecap="round" />
              <ellipse cx="166" cy="82" rx="13" ry="5.5" transform="rotate(-26 166 82)" fill="#22c55e" />
              <ellipse cx="194" cy="82" rx="13" ry="5.5" transform="rotate(26 194 82)" fill="#22c55e" />
              <ellipse cx="167" cy="64" rx="11" ry="5" transform="rotate(-22 167 64)" fill="#A5F02F" />
              <ellipse cx="193" cy="64" rx="11" ry="5" transform="rotate(22 193 64)" fill="#A5F02F" />
              <circle cx="180" cy="52" r="5" fill="#A5F02F" className={stageNum === 3 ? "animate-pulse" : ""} />
            </g>

            {/* Stage 4: Flowering & Pollination */}
            <g
              style={{
                opacity: stageNum >= 4 ? 1 : 0.12,
                transform: `scale(${stageNum >= 4 ? 1 : 0.6})`,
                transformOrigin: "242px 108px",
                transition: "all 0.6s ease",
              }}
            >
              <path d="M 242 108 L 242 52" stroke="#15803d" strokeWidth="4" strokeLinecap="round" />
              <ellipse cx="229" cy="84" rx="11" ry="5" transform="rotate(-25 229 84)" fill="#22c55e" />
              <ellipse cx="255" cy="76" rx="11" ry="5" transform="rotate(25 255 76)" fill="#22c55e" />
              {/* Blossom Petals */}
              <circle cx="242" cy="48" r="5" fill="#fde047" />
              <circle cx="235" cy="48" r="4" fill="#fef08a" />
              <circle cx="249" cy="48" r="4" fill="#fef08a" />
              <circle cx="242" cy="41" r="4" fill="#fef08a" />
              <circle cx="242" cy="55" r="4" fill="#fef08a" />
              <circle cx="242" cy="48" r="3" fill="#f97316" />
              {stageNum === 4 && (
                <circle cx="262" cy="36" r="2.8" fill="#fde047" className="animate-ping" />
              )}
            </g>

            {/* Stage 5 & 6: Golden Fruit / Harvest Basket */}
            <g
              style={{
                opacity: stageNum >= 5 ? 1 : 0.12,
                transform: `scale(${stageNum >= 5 ? 1 : 0.6})`,
                transformOrigin: "305px 108px",
                transition: "all 0.6s ease",
              }}
            >
              <path d="M 305 108 L 305 56" stroke="#ca8a04" strokeWidth="4" strokeLinecap="round" />
              <ellipse cx="293" cy="80" rx="10" ry="4.5" transform="rotate(-28 293 80)" fill="#84cc16" />
              <ellipse cx="317" cy="76" rx="10" ry="4.5" transform="rotate(28 317 76)" fill="#84cc16" />
              {/* Ripe Harvest Produce */}
              <circle cx="294" cy="65" r="7" fill="#ef4444" stroke="#fca5a5" strokeWidth="1" />
              <circle cx="315" cy="60" r="8" fill="#f59e0b" stroke="#fde68a" strokeWidth="1" />
              <circle cx="304" cy="50" r="6.5" fill="#A5F02F" stroke="#ecfccb" strokeWidth="1" />
              {stageNum === 6 && (
                <g className="animate-bounce">
                  <rect x="285" y="92" width="40" height="16" rx="4" fill="#92400e" stroke="#fbbf24" strokeWidth="1.2" />
                  <circle cx="297" cy="91" r="5" fill="#ef4444" />
                  <circle cx="307" cy="89" r="5.5" fill="#f59e0b" />
                  <circle cx="316" cy="91" r="5" fill="#A5F02F" />
                </g>
              )}
            </g>
          </svg>

          {/* Animated Step Indicator Strip */}
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#102617]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#19C765] to-[#A5F02F] transition-all duration-700"
              style={{ width: `${current.progress}%` }}
            />
          </div>
        </div>

        {/* Right Interactive Stage Cards + Info */}
        <div className="space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
                {pickL10n({ en: `Stage ${stageNum} of 6`, hi: `चरण ${stageNum} / 6`, mr: `टप्पा ${stageNum} / ६` }, lang)} •{" "}
                {pickL10n(current.days, lang)}
              </div>
              <h3 className="text-lg font-extrabold text-white sm:text-xl">
                {pickL10n(current.title, lang)}
              </h3>
            </div>
            <span className="rounded-sm border border-[#19C765]/50 bg-[#143B25] px-2.5 py-1 text-[11px] font-bold text-[#A5F02F]">
              {pickL10n(current.metric, lang)}
            </span>
          </div>

          <p className="text-xs leading-relaxed text-[#C4D6CA] sm:text-sm">
            {pickL10n(current.tip, lang)}
          </p>

          {/* Clickable 6-Stage Timeline Pills */}
          <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
            {LIFECYCLE_STAGES.map((st, idx) => {
              const active = idx === activeIdx;
              const passed = idx < activeIdx;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setActiveIdx(idx);
                    setPlaying(false);
                  }}
                  className={`rounded-sm border px-2 py-1.5 text-left transition ${
                    active
                      ? "border-[#A5F02F] bg-[#A5F02F] text-[#050805] shadow-md"
                      : passed
                        ? "border-[#19C765]/50 bg-[#102617] text-[#A5F02F]"
                        : "border-[#163621] bg-[#040805] text-[#98B4A0] hover:border-[#19C765]"
                  }`}
                >
                  <div className="text-[9px] font-bold uppercase opacity-80">0{idx + 1}</div>
                  <div className="truncate text-[10px] font-extrabold">
                    {pickL10n(st.title, lang).split(" ")[0]}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
