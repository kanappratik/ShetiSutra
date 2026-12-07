"use client";

import React, { useEffect, useState } from "react";
import { Droplets, Sparkles, Sprout, CheckCircle2, Volume2, ArrowRight } from "lucide-react";
import { L10n, Lang, pickL10n } from "@/lib/i18n";
import { speakText } from "./VoiceAssistant";

export type GrowthStage = "sowing" | "vegetative" | "flowering" | "fruiting" | "harvest";

const STAGES: { id: GrowthStage; label: L10n }[] = [
  { id: "sowing", label: { en: "Seedling", hi: "अंकुरण", mr: "उगवण" } },
  { id: "vegetative", label: { en: "Growing", hi: "बढ़वार", mr: "वाढ" } },
  { id: "flowering", label: { en: "Flowering", hi: "फूल", mr: "फुलोरा" } },
  { id: "fruiting", label: { en: "Fruiting", hi: "फल विकास", mr: "फळधारणा" } },
  { id: "harvest", label: { en: "Harvest", hi: "कटाई", mr: "काढणी" } },
];

export function PlantGrowthWidget({
  crop,
  stage,
  nextStage,
  progressPct,
  daysRemaining,
  expectedHarvestDate,
  progressExplanation,
  wateringRec,
  fertilizerRec,
  needsWater,
  needsFertilizer,
  rainSkip,
  lang,
  onWaterNow,
  onFertilizeNow,
}: {
  crop: string;
  stage: GrowthStage;
  nextStage?: GrowthStage;
  progressPct: number;
  daysRemaining: number | null;
  expectedHarvestDate: string | null;
  progressExplanation?: L10n | null;
  wateringRec?: L10n | null;
  fertilizerRec?: L10n | null;
  needsWater: boolean;
  needsFertilizer: boolean;
  rainSkip: boolean;
  lang: Lang;
  onWaterNow: () => Promise<void>;
  onFertilizeNow: () => Promise<void>;
}) {
  const [previewStage, setPreviewStage] = useState<GrowthStage>(stage);
  const [wateringAnim, setWateringAnim] = useState(needsWater);
  const [fertAnim, setFertAnim] = useState(needsFertilizer);
  const [busy, setBusy] = useState<"water" | "fert" | null>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    setPreviewStage(stage);
  }, [stage]);

  useEffect(() => {
    setWateringAnim(needsWater);
  }, [needsWater]);

  useEffect(() => {
    setFertAnim(needsFertilizer);
  }, [needsFertilizer]);

  const stageScale =
    previewStage === "sowing"
      ? 0.56
      : previewStage === "vegetative"
      ? 0.78
      : previewStage === "flowering"
      ? 0.92
      : previewStage === "fruiting"
      ? 1.0
      : 1.06;

  const currentStageLabel = pickL10n(
    STAGES.find((s) => s.id === previewStage)?.label || STAGES[1].label,
    lang
  );
  const nextStageLabel = pickL10n(
    STAGES.find((s) => s.id === (nextStage || "harvest"))?.label || STAGES[4].label,
    lang
  );

  const speakCropSummary = () => {
    const waterAdviceText = pickL10n(wateringRec, lang);
    const fertAdviceText = pickL10n(fertilizerRec, lang);
    const basisText = pickL10n(progressExplanation, lang);

    const msg = pickL10n(
      {
        en: `${crop} is in ${currentStageLabel} stage (${progressPct}% progress). Next stage: ${nextStageLabel}. ${basisText} ${waterAdviceText} ${fertAdviceText}`,
        hi: `आपकी ${crop} फसल अभी ${currentStageLabel} अवस्था में है (${progressPct}% प्रगति)। अगली अवस्था: ${nextStageLabel}। ${basisText} ${waterAdviceText} ${fertAdviceText}`,
        mr: `तुमचे ${crop} पीक सध्या ${currentStageLabel} अवस्थेत आहे (${progressPct}% वाढ). पुढील अवस्था: ${nextStageLabel}. ${basisText} ${waterAdviceText} ${fertAdviceText}`,
      },
      lang
    );
    speakText(msg, lang);
  };

  const triggerWater = async () => {
    setWateringAnim(true);
    setBusy("water");
    setFeedback("");
    try {
      await onWaterNow();
      const msg = pickL10n(
        {
          en: "Watering logged! Soil moisture updated.",
          hi: "सिंचाई दर्ज हो गई है।",
          mr: "पाणी दिल्याची नोंद झाली आहे.",
        },
        lang
      );
      setFeedback(msg);
      speakText(msg, lang);
    } finally {
      setBusy(null);
    }
  };

  const triggerFert = async () => {
    setFertAnim(true);
    setBusy("fert");
    setFeedback("");
    try {
      await onFertilizeNow();
      const msg = pickL10n(
        {
          en: "Fertilizer step marked done!",
          hi: "खाद की खुराक दर्ज हो गई है।",
          mr: "खत दिल्याची नोंद झाली आहे.",
        },
        lang
      );
      setFeedback(msg);
      speakText(msg, lang);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-md border border-[#c8ded0] bg-white p-5 text-[#0D2414] shadow-xl dark:border-[#164028] dark:bg-[#070B08] dark:text-white">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d1e3d6] bg-[#eef6f0] px-3 py-1 text-[11px] font-bold text-[#15803d] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A5F02F]">
              <Sprout className="h-3.5 w-3.5" />
              <span className="capitalize">{crop}</span> • {currentStageLabel}
            </span>
            {nextStage && previewStage !== "harvest" && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[#d1e3d6] bg-[#f7fbf8] px-2.5 py-1 text-xs font-semibold text-[#36503e] dark:border-[#143B25] dark:bg-[#050805] dark:text-[#A7B9AC]">
                <ArrowRight className="h-3 w-3 text-[#19C765]" />
                {nextStageLabel}
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-base font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n(
              {
                en: "Live Plant Growth & Care",
                hi: "जीवंत पौधा विकास और देखभाल",
                mr: "पीक वाढ व थेट काळजी",
              },
              lang
            )}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div className="text-right text-xs">
            <div className="font-extrabold text-[#15803d] dark:text-[#A5F02F]">
              {daysRemaining != null
                ? `${daysRemaining}d ${pickL10n({ en: "to harvest", hi: "कटाई बाकी", mr: "काढणी बाकी" }, lang)}`
                : `${progressPct}%`}
            </div>
            {expectedHarvestDate && (
              <div className="text-[11px] text-[#52705b] dark:text-[#789582]">
                Est. {expectedHarvestDate}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={speakCropSummary}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#A5F02F] text-[#050805] shadow-sm transition hover:bg-[#b7f655]"
            title="Audio explanation"
            aria-label="Listen to crop stage & care explanation"
          >
            <Volume2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Animated SVG Plant Scene */}
      <div className="mt-3 flex flex-col items-center justify-center rounded-sm border border-[#c8ded0] bg-gradient-to-b from-[#eef9f1] via-[#f7fbf8] to-[#e1f3e6] p-3 dark:border-[#164028] dark:from-[#000000] dark:via-[#040905] dark:to-[#07100A]">
        <svg viewBox="0 0 360 210" className="h-48 w-full max-w-md" aria-label="Animated crop growth diagram">
          <g transform="translate(314 34)">
            <circle cx="0" cy="0" r="13" fill="#facc15" opacity="0.9" />
            <circle cx="0" cy="0" r="20" fill="#fde047" opacity="0.22" className="animate-pulse" />
          </g>
          <g className="animate-cloud-drift" opacity="0.6">
            <ellipse cx="78" cy="36" rx="18" ry="8" fill="#19C765" opacity="0.28" />
            <ellipse cx="92" cy="34" rx="14" ry="7" fill="#A5F02F" opacity="0.25" />
          </g>

          <line x1="60" y1="20" x2="300" y2="20" stroke="#143B25" strokeWidth="4" strokeLinecap="round" />
          <rect x="132" y="16" width="12" height="9" rx="3" fill="#19C765" />
          <rect x="216" y="16" width="12" height="9" rx="3" fill="#19C765" />

          {previewStage !== "sowing" && (
            <g className="animate-flutter" transform="translate(242 74)">
              <ellipse cx="-3" cy="0" rx="5" ry="3.5" fill="#A5F02F" />
              <ellipse cx="4" cy="0" rx="5" ry="3.5" fill="#fde047" />
              <line x1="0.5" y1="-3" x2="0.5" y2="4" stroke="#050805" strokeWidth="1.2" />
            </g>
          )}

          {wateringAnim && (
            <g>
              <path d="M138 28 C134 36 134 42 138 44 C142 42 142 36 138 28Z" fill="#38bdf8" className="animate-water-drop" />
              <path d="M222 28 C218 36 218 42 222 44 C226 42 226 36 222 28Z" fill="#0ea5e9" className="animate-water-drop" style={{ animationDelay: "0.45s" }} />
              <path d="M180 30 C176 38 176 44 180 46 C184 44 184 38 180 30Z" fill="#7dd3fc" className="animate-water-drop" style={{ animationDelay: "0.9s" }} />
            </g>
          )}

          {/* Soil */}
          <path d="M25 176 Q180 150 335 176 L335 208 L25 208 Z" fill="#1a1612" opacity="0.96" />
          <path d="M40 178 Q180 158 320 178" stroke="#19C765" strokeOpacity="0.4" strokeWidth="2.5" fill="none" />

          {wateringAnim && (
            <g>
              <ellipse cx="180" cy="168" rx="34" ry="7" fill="none" stroke="#38bdf8" strokeWidth="2" className="animate-soil-ripple" />
              <ellipse cx="180" cy="168" rx="22" ry="5" fill="none" stroke="#0ea5e9" strokeWidth="2" className="animate-soil-ripple" style={{ animationDelay: "0.7s" }} />
            </g>
          )}

          {fertAnim && (
            <g>
              <circle cx="152" cy="171" r="4" fill="#A5F02F" className="animate-fert-rise" />
              <circle cx="206" cy="174" r="4.5" fill="#facc15" className="animate-fert-rise" style={{ animationDelay: "0.35s" }} />
              <circle cx="168" cy="164" r="3.5" fill="#19C765" className="animate-fert-rise" style={{ animationDelay: "0.75s" }} />
              <circle cx="192" cy="166" r="3.5" fill="#fde047" className="animate-fert-rise" style={{ animationDelay: "1.15s" }} />
            </g>
          )}

          <g
            transform={`translate(180 168) scale(${stageScale}) translate(-180 -168)`}
            className="transition-transform duration-700 ease-out"
          >
            <path d="M180 168 Q170 182 156 192 M180 168 Q180 186 182 196 M180 168 Q194 182 206 191" stroke="#A5F02F" strokeOpacity="0.55" strokeWidth="2.5" fill="none" strokeLinecap="round" />

            <g className="animate-leaf-sway">
              <path d="M180 168 Q178 124 180 76" stroke="#19C765" strokeWidth="6" strokeLinecap="round" fill="none" />
              <path d="M180 141 C148 131 128 114 122 100 C144 100 166 114 180 134 Z" fill="#19C765" />
              <path d="M180 138 C212 128 232 111 238 96 C216 97 194 112 180 132 Z" fill="#149f50" />

              {previewStage !== "sowing" && (
                <>
                  <path d="M180 112 C144 98 126 78 128 62 C150 68 168 86 180 106 Z" fill="#A5F02F" />
                  <path d="M180 108 C216 94 234 74 232 58 C210 64 192 84 180 102 Z" fill="#4ade80" />
                </>
              )}

              <path d="M180 82 C168 60 172 44 180 38 C188 44 192 60 180 82 Z" fill="#A5F02F" />

              {(previewStage === "flowering" || previewStage === "fruiting" || previewStage === "harvest") && (
                <g>
                  <circle cx="144" cy="78" r="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.5" />
                  <circle cx="216" cy="74" r="6" fill="#fef08a" stroke="#eab308" strokeWidth="1.5" />
                  <circle cx="180" cy="44" r="6.5" fill="#fef9c3" stroke="#eab308" strokeWidth="1.5" />
                </g>
              )}

              {(previewStage === "fruiting" || previewStage === "harvest") && (
                <g>
                  <circle cx="155" cy="122" r={previewStage === "harvest" ? 10 : 7} fill="#f97316" />
                  <circle cx="205" cy="118" r={previewStage === "harvest" ? 10 : 7} fill="#ea580c" />
                  {previewStage === "harvest" && (
                    <ellipse cx="180" cy="162" rx="16" ry="11" fill="#f59e0b" />
                  )}
                </g>
              )}
            </g>
          </g>
        </svg>

        {/* 5 Growth Stages Interactive Selector */}
        <div className="mt-1 flex flex-wrap justify-center gap-1.5">
          {STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setPreviewStage(s.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                previewStage === s.id
                  ? "bg-[#A5F02F] text-[#050805] shadow-sm"
                  : "border border-[#d1e3d6] bg-white text-[#36503e] hover:text-[#0D2414] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A7B9AC] dark:hover:text-white"
              }`}
            >
              {pickL10n(s.label, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* Crop Progress */}
      <div className="mt-3 space-y-1.5">
        <div className="flex justify-between text-xs font-semibold text-[#36503e] dark:text-[#A7B9AC]">
          <span>{pickL10n({ en: "Crop Growth Progress", hi: "फसल प्रगति", mr: "पीक वाढ प्रगती" }, lang)}</span>
          <span className="font-bold text-[#15803d] dark:text-[#A5F02F]">{progressPct}%</span>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full border border-[#d1e3d6] bg-[#eef6f0] dark:border-[#143B25] dark:bg-[#050805]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#19C765] to-[#A5F02F] transition-all duration-700"
            style={{ width: `${Math.max(8, progressPct)}%` }}
          />
        </div>
      </div>

      {/* Watering & Fertilizer Specific Guidance */}
      {(wateringRec || fertilizerRec) && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {wateringRec && (
            <div className="rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 text-xs text-[#36503e] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A7B9AC]">
              <span className="font-bold text-[#15803d] dark:text-[#19C765] block mb-0.5">
                {pickL10n({ en: "Watering Guide", hi: "सिंचाई सलाह", mr: "पाणी सल्ला" }, lang)}
              </span>
              <span className="line-clamp-2">{pickL10n(wateringRec, lang)}</span>
            </div>
          )}
          {fertilizerRec && (
            <div className="rounded-xl border border-[#d1e3d6] bg-[#f4f9f5] p-3 text-xs text-[#36503e] dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A7B9AC]">
              <span className="font-bold text-[#15803d] dark:text-[#A5F02F] block mb-0.5">
                {pickL10n({ en: "Fertilizer Guide", hi: "खाद सलाह", mr: "खत सल्ला" }, lang)}
              </span>
              <span className="line-clamp-2">{pickL10n(fertilizerRec, lang)}</span>
            </div>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={triggerWater}
          disabled={busy !== null}
          className={`flex-1 min-w-[140px] ${wateringAnim ? "btn-lime" : "btn-secondary"}`}
        >
          <Droplets className={`h-4 w-4 ${wateringAnim ? "animate-bounce" : ""}`} />
          {rainSkip
            ? pickL10n({ en: "Rain Expected (Hold)", hi: "बारिश (सिंचाई रोकें)", mr: "पाऊस शक्य (थांबा)" }, lang)
            : busy === "water"
            ? "..."
            : pickL10n({ en: "Water Crop Now", hi: "पानी दें", mr: "पाणी द्या" }, lang)}
        </button>

        <button
          type="button"
          onClick={triggerFert}
          disabled={busy !== null}
          className={`flex-1 min-w-[140px] ${fertAnim ? "btn-primary" : "btn-secondary"}`}
        >
          <Sparkles className={`h-4 w-4 ${fertAnim ? "animate-pulse" : ""}`} />
          {busy === "fert"
            ? "..."
            : pickL10n({ en: "Fertilize / Feed", hi: "खाद डालें", mr: "खत द्या" }, lang)}
        </button>
      </div>

      {feedback && (
        <div className="mt-3 flex items-center gap-1.5 rounded-xl border border-[#d1e3d6] bg-[#eef6f0] px-3 py-2 text-xs font-semibold text-[#15803d] animate-fade-up dark:border-[#143B25] dark:bg-[#0A120C] dark:text-[#A5F02F]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#19C765]" />
          {feedback}
        </div>
      )}
    </div>
  );
}
