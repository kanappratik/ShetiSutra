"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Pause, Play, Volume2, ArrowUpRight, Film } from "lucide-react";
import { Lang, pickL10n } from "@/lib/i18n";
import { speakText } from "./VoiceAssistant";

const SCENES = [
  {
    id: "field",
    img: "/images/hero-farm.jpg",
    href: "/advisory",
    tag: { en: "Smart Crop Care", hi: "स्मार्ट फसल देखभाल", mr: "स्मार्ट पीक काळजी" },
    title: {
      en: "Morning Field Monitoring & Soil Health",
      hi: "सुबह खेत निरीक्षण और मिट्टी स्वास्थ्य",
      mr: "सकाळची शेत पाहणी व माती आरोग्य",
    },
    caption: {
      en: "Check daily crop stage, timely split fertilizers, and prevent leaf diseases early.",
      hi: "दैनिक फसल अवस्था देखें, समय पर खाद डालें और पत्तियों के रोग से बचाव करें।",
      mr: "दररोजची पीक अवस्था पहा, वेळेवर खत द्या आणि पानांवरील रोग वेळीच रोखा.",
    },
  },
  {
    id: "drip",
    img: "/images/drip-irrigation.jpg",
    href: "/irrigation",
    tag: { en: "Precision Drip Water", hi: "सटीक ड्रिप सिंचाई", mr: "अचूक ठिबक सिंचन" },
    title: {
      en: "Save Water with Root-Zone Drip Scheduling",
      hi: "जड़ के पास ड्रिप सिंचाई से पानी बचाएँ",
      mr: "मुळापाशी ठिबक पाण्याने ५०% पाणी वाचवा",
    },
    caption: {
      en: "Auto-Pilot skips irrigation automatically when rain is expected in your area.",
      hi: "बारिश की संभावना होने पर ऑटो-पायलट सिंचाई अपने-आप रोक देता है।",
      mr: "पावसाची शक्यता असल्यास ऑटो-पायलट पाणी देणे आपोआप थांबवतो.",
    },
  },
  {
    id: "harvest",
    img: "/images/harvest-field.jpg",
    href: "/marketplace",
    tag: { en: "Healthy Harvest & Mandi", hi: "स्वस्थ उपज व मंडी", mr: "उत्तम काढणी व बाजार" },
    title: {
      en: "Grade-A Harvest Straight to Best Mandi Price",
      hi: "ताज़ा कटाई सीधे सही मंडी भाव तक",
      mr: "ताजे उत्पादन थेट योग्य बाजारभावापर्यंत",
    },
    caption: {
      en: "Track harvest maturity days, compare local mandi rates, and calculate net profit easily.",
      hi: "कटाई के दिन ट्रैक करें, मंडी भाव देखें और शुद्ध मुनाफा गिनें।",
      mr: "काढणीचे दिवस मोजा, बाजारभाव पहा आणि निव्वळ नफा सहज तपासा.",
    },
  },
];

export function FarmingReel({ lang }: { lang: Lang }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % SCENES.length);
    }, 5200);
    return () => clearInterval(timer);
  }, [playing]);

  const current = SCENES[index];

  return (
    <section className="card overflow-hidden p-0">
      <div className="grid lg:grid-cols-12">
        {/* Animated Ken Burns Video-Like Viewport */}
        <div className="relative h-56 overflow-hidden sm:h-64 lg:col-span-7 lg:h-72">
          <img
            key={current.id}
            src={current.img}
            alt={pickL10n(current.title, lang)}
            className={`h-full w-full object-cover ${playing ? "animate-ken-burns" : ""}`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

          {/* Top Controls */}
          <div className="absolute left-3 right-3 top-3 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/65 px-3 py-1 text-[11px] font-bold text-lime-400 backdrop-blur-md">
              <Film className="h-3.5 w-3.5" />
              {pickL10n(current.tag, lang)}
            </span>

            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md hover:bg-black/85"
              aria-label={playing ? "Pause farming reel" : "Play farming reel"}
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
          </div>

          {/* Bottom Caption Overlay */}
          <div className="absolute bottom-3 left-4 right-4 text-white">
            <h3 className="text-base font-extrabold sm:text-lg">{pickL10n(current.title, lang)}</h3>
          </div>
        </div>

        {/* Right Controls & Scene Switcher */}
        <div className="flex flex-col justify-between space-y-4 p-5 lg:col-span-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wide text-[#15803d] dark:text-[#A5F02F]">
                {pickL10n({ en: "Farming Visual Guide", hi: "खेती विज़ुअल गाइड", mr: "शेती दृश्य मार्गदर्शन" }, lang)}
              </span>
              <button
                type="button"
                onClick={() =>
                  speakText(
                    `${pickL10n(current.title, lang)}. ${pickL10n(current.caption, lang)}`,
                    lang
                  )
                }
                className="inline-flex items-center gap-1 rounded-full bg-[#A5F02F] px-3 py-1 text-[11px] font-extrabold text-[#050805] hover:bg-[#b7f655]"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {pickL10n({ en: "Listen", hi: "सुनें", mr: "ऐका" }, lang)}
              </button>
            </div>

            <p className="text-sm leading-relaxed text-[#36503e] dark:text-[#A7B9AC]">
              {pickL10n(current.caption, lang)}
            </p>

            <Link href={current.href} className="btn-primary inline-flex px-4 py-2 text-xs">
              {pickL10n({ en: "Open Tool", hi: "सेवा खोलें", mr: "सेवा उघडा" }, lang)}
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {/* Scene Thumbnails */}
          <div className="grid grid-cols-3 gap-2">
            {SCENES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setIndex(idx)}
                className={`group overflow-hidden rounded-xl border-2 transition ${
                  idx === index
                    ? "border-lime-400 shadow-sm"
                    : "border-transparent opacity-70 hover:opacity-100"
                }`}
              >
                <img
                  src={s.img}
                  alt={pickL10n(s.tag, lang)}
                  className="h-12 w-full object-cover transition group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
