"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, MicOff, Volume2, VolumeX, X, Send, Sparkles, ArrowUpRight } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { L10n, Lang, pickL10n } from "@/lib/i18n";
import { loadSnapshot } from "@/lib/offline";

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const VOICE_LANG_CODE: Record<Lang, string> = {
  mr: "mr-IN",
  hi: "hi-IN",
  en: "en-IN",
};

const QUICK_PROMPTS: Record<Lang, string[]> = {
  mr: [
    "आज पिकाला पाणी देऊ का?",
    "आज पाऊस पडणार आहे का?",
    "पिकासाठी कोणते खत टाकावे?",
    "माझा शेती नफा किती आहे?",
    "बाजारभाव तपासा",
    "रोग तपासा",
  ],
  hi: [
    "आज फसल को पानी दूँ क्या?",
    "आज बारिश होगी क्या?",
    "फसल के लिए कौन सी खाद डालें?",
    "मेरा खेती मुनाफा कितना है?",
    "मंडी भाव दिखाओ",
    "रोग जांच खोलो",
  ],
  en: [
    "Should I water my crop today?",
    "Will it rain today?",
    "Which fertilizer should I apply?",
    "How much profit am I making?",
    "Open Mandi prices",
    "Open Leaf Disease AI",
  ],
};

function selectPreferredVoice(voices: SpeechSynthesisVoice[], lang: Lang): SpeechSynthesisVoice | undefined {
  const byPrefix = (prefix: string) =>
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix.toLowerCase()));

  if (lang === "mr") {
    // Prefer Marathi voice; fallback to Hindi voice so Devanagari script still reads clearly
    return byPrefix("mr-IN") || byPrefix("mr") || byPrefix("hi-IN") || byPrefix("hi");
  }
  if (lang === "hi") {
    return byPrefix("hi-IN") || byPrefix("hi") || byPrefix("mr-IN");
  }
  return byPrefix("en-IN") || byPrefix("en-GB") || byPrefix("en");
}

export function speakText(
  text: string,
  lang: Lang,
  onStart?: () => void,
  onEnd?: () => void
): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const speakNow = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = VOICE_LANG_CODE[lang];
      utterance.rate = 0.94;
      utterance.pitch = 1;
      const voices = synth.getVoices();
      const matched = selectPreferredVoice(voices, lang);
      if (matched) utterance.voice = matched;
      utterance.onstart = () => onStart?.();
      utterance.onend = () => onEnd?.();
      utterance.onerror = () => onEnd?.();
      synth.speak(utterance);
    };

    if (synth.getVoices().length === 0) {
      let triggered = false;
      const handler = () => {
        if (triggered) return;
        triggered = true;
        synth.onvoiceschanged = null;
        speakNow();
      };
      synth.onvoiceschanged = handler;
      setTimeout(handler, 120);
    } else {
      speakNow();
    }
  } catch {
    onEnd?.();
  }
}

export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export function VoiceAssistant({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { farmer, token, lang } = useAuth();
  const [voiceLang, setVoiceLang] = useState<Lang>(lang);
  const router = useRouter();
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [query, setQuery] = useState("");
  const [reply, setReply] = useState("");
  const [routeTarget, setRouteTarget] = useState<string | null>(null);

  useEffect(() => {
    setVoiceLang(lang);
  }, [lang]);

  if (!open) return null;

  const triggerSpeak = (text: string, targetLang: Lang) => {
    speakText(
      text,
      targetLang,
      () => setSpeaking(true),
      () => setSpeaking(false)
    );
  };

  const handleCommand = async (rawText: string, overrideLang?: Lang) => {
    const activeLang = overrideLang || voiceLang;
    const q = rawText.trim();
    setQuery(rawText);
    if (!q) return;

    const weatherSnap = loadSnapshot<{
      days?: { rainMm?: number; tempMax?: number }[];
      voice?: L10n;
    }>("weather");
    const financeSnap = loadSnapshot<{ profit?: number; hasData?: boolean }>("finance_summary");
    const irrSnap = loadSnapshot<{ recommendedNextDate?: string; litersPerIrrigation?: number }>(
      "irrigation_plan"
    );

    const rainMm = weatherSnap?.data?.days?.[0]?.rainMm ?? null;
    const tempMax = weatherSnap?.data?.days?.[0]?.tempMax ?? null;
    const profit = financeSnap?.data?.hasData ? financeSnap.data.profit ?? null : null;
    const irrSummary = irrSnap?.data?.recommendedNextDate
      ? `Next irrigation ${irrSnap.data.recommendedNextDate} (${irrSnap.data.litersPerIrrigation} L)`
      : "";

    setThinking(true);
    try {
      const chatRes = await apiRequest<{ route: string; answer: L10n }>("/api/ai/chat", {
        method: "POST",
        body: JSON.stringify({
          question: q,
          lang: activeLang,
          crop: farmer?.primaryCrop || "onion",
          soil: farmer?.soilType || "loam",
          irrigationMethod: farmer?.irrigationMethod || "drip",
          acres: farmer?.farmAreaAcres ?? 2,
          district: farmer?.district || farmer?.village || "",
          latitude: farmer?.latitude ?? 18.1517,
          longitude: farmer?.longitude ?? 74.5773,
          profit,
          irrigationSummary: irrSummary,
        }),
      });
      const text = pickL10n(chatRes.answer, activeLang);
      setReply(text);
      setRouteTarget(chatRes.route);
      triggerSpeak(text, activeLang);
      return;
    } catch {
      if (token) {
        try {
          const res = await apiRequest<{ route: string; answer: L10n }>("/api/advisory/assistant", {
            method: "POST",
            body: JSON.stringify({
              question: q,
              crop: farmer?.primaryCrop || "onion",
              soil: farmer?.soilType || "loam",
              rainMm,
              tempMax,
              profit,
              irrigationSummary: irrSummary,
            }),
          });
          const text = pickL10n(res.answer, activeLang);
          setReply(text);
          setRouteTarget(res.route);
          triggerSpeak(text, activeLang);
          return;
        } catch {
          // Fall through
        }
      }
    } finally {
      setThinking(false);
    }

    const lower = q.toLowerCase();
    let target = "/";
    let responseText = pickL10n(
      {
        en: "Sign in to get personalized farm answers, or choose a tool below.",
        hi: "अपनी खेती की व्यक्तिगत सलाह सुनने के लिए लॉगिन करें, या नीचे सेवा चुनें।",
        mr: "तुमच्या शेताची वैयक्तिक माहिती ऐकण्यासाठी लॉगिन करा, किंवा खालील सेवा निवडा.",
      },
      activeLang
    );

    if (lower.match(/weather|rain|हवामान|पाऊस|मौसम|बारिश/)) {
      target = "/weather";
      responseText =
        pickL10n(weatherSnap?.data?.voice, activeLang) ||
        pickL10n(
          { en: "Opening 7-day weather forecast.", hi: "7 दिन का मौसम पूर्वानुमान खोल रहा हूँ।", mr: "७ दिवसांचा हवामान अंदाज उघडत आहे." },
          activeLang
        );
    } else if (lower.match(/irrigat|water|पाणी|सिंचन|पानी|सिंचाई/)) {
      target = "/irrigation";
      responseText =
        irrSummary ||
        pickL10n(
          { en: "Opening Smart Watering planner.", hi: "स्मार्ट सिंचाई योजना खोल रहा हूँ।", mr: "स्मार्ट पाणी नियोजन उघडत आहे." },
          activeLang
        );
    } else if (lower.match(/profit|finance|money|bill|नफा|हिशोब|खर्च|मुनाफा|हिसाब/)) {
      target = "/finance";
      responseText =
        profit != null
          ? pickL10n(
              {
                en: `Your net farm profit is ₹${profit}.`,
                hi: `आपका शुद्ध खेती मुनाफा ${profit} रुपये है।`,
                mr: `तुमचा निव्वळ शेती नफा ${profit} रुपये आहे.`,
              },
              activeLang
            )
          : pickL10n(
              { en: "Opening Farm Money & Bills.", hi: "खेती आय-व्यय खाता खोल रहा हूँ।", mr: "शेती हिशोब व बिल स्कॅन उघडत आहे." },
              activeLang
            );
    } else if (lower.match(/disease|leaf|spot|रोग|पाने|पान|पत्ती|जांच/)) {
      target = "/disease";
      responseText = pickL10n(
        { en: "Opening Leaf Disease Scanner.", hi: "पत्ती रोग जांच कैमरा खोल रहा हूँ।", mr: "पानाचा रोग तपासणी कॅमेरा उघडत आहे." },
        activeLang
      );
    } else if (lower.match(/mandi|market|price|sell|बाजार|भाव|मंडी|विक्री/)) {
      target = "/marketplace";
      responseText = pickL10n(
        { en: "Opening Mandi rates & market.", hi: "मंडी भाव और बाज़ार खोल रहा हूँ।", mr: "बाजारभाव आणि खरेदी-विक्री उघडत आहे." },
        activeLang
      );
    } else if (lower.match(/scheme|subsidy|pm|योजना|अनुदान|सब्सिडी|विमा|बीमा/)) {
      target = "/schemes";
      responseText = pickL10n(
        { en: "Opening Government Schemes.", hi: "सरकारी कृषि योजनाएँ खोल रहा हूँ।", mr: "सरकारी शेती योजना उघडत आहे." },
        activeLang
      );
    }

    setReply(responseText);
    setRouteTarget(target);
    triggerSpeak(responseText, activeLang);
  };

  const startMic = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setReply(
        pickL10n(
          {
            en: "Microphone not supported in this browser. Tap a question below to hear the voice answer.",
            hi: "इस ब्राउज़र में माइक समर्थित नहीं है। आवाज़ में सुनने के लिए नीचे प्रश्न पर टैप करें।",
            mr: "या ब्राउझरमध्ये माइक उपलब्ध नाही. आवाजात ऐकण्यासाठी खालील प्रश्नावर टॅप करा.",
          },
          lang
        )
      );
      return;
    }

    stopSpeaking();
    setSpeaking(false);
    const rec = new SpeechRec();
    rec.lang = VOICE_LANG_CODE[voiceLang];
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setListening(true);
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || "";
      setListening(false);
      handleCommand(transcript);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  const switchVoiceLang = (next: Lang) => {
    setVoiceLang(next);
    const greeting = pickL10n(
      {
        en: "English voice ready. Tap the mic and ask.",
        hi: "हिन्दी आवाज़ तैयार है। माइक दबाकर पूछें।",
        mr: "मराठी आवाज तयार आहे. माइक दाबून विचारा.",
      },
      next
    );
    setReply(greeting);
    triggerSpeak(greeting, next);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 backdrop-blur-xs sm:items-center">
      <div className="animate-fade-up w-full max-w-lg rounded-md border border-green-600/25 bg-white p-6 shadow-2xl dark:border-[#163621] dark:bg-[#000000]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm bg-[#A5F02F] text-neutral-950 shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-neutral-950 dark:text-white">
                {pickL10n(
                  { en: "Marathi & Hindi Voice Helper", hi: "मराठी व हिन्दी आवाज़ सहायक", mr: "मराठी व हिंदी आवाज सहाय्यक" },
                  voiceLang
                )}
              </h2>
              <p className="text-xs text-green-700 dark:text-[#A5F02F]">
                {VOICE_LANG_CODE[voiceLang]} • Voice Bot (Separate from Chatbot)
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              stopSpeaking();
              setSpeaking(false);
              onClose();
            }}
            className="rounded-sm p-2 text-neutral-500 hover:bg-green-50 dark:text-green-300 dark:hover:bg-[#070B08]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 1-Tap Marathi / Hindi / English Voice Language Selector (Voice Bot Only) */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {(
            [
              { code: "mr" as const, label: "मराठी आवाज" },
              { code: "hi" as const, label: "हिन्दी आवाज़" },
              { code: "en" as const, label: "English" },
            ]
          ).map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => switchVoiceLang(item.code)}
              className={`rounded-sm px-3 py-2 text-xs font-bold transition ${
                voiceLang === item.code
                  ? "bg-[#A5F02F] text-neutral-950 shadow-sm"
                  : "border border-green-700/20 bg-green-50/70 text-green-950 hover:bg-green-100 dark:border-[#163621] dark:bg-[#070B08] dark:text-[#A7B9AC] dark:hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Large Tap-to-Speak Microphone Zone */}
        <div className="mt-4 flex flex-col items-center gap-3 rounded-md border border-green-600/15 bg-green-50/60 p-5 text-center dark:border-[#163621] dark:bg-[#070B08]">
          <button
            onClick={startMic}
            className={`flex h-16 w-16 items-center justify-center rounded-md shadow-lg transition ${
              listening
                ? "animate-pulse bg-rose-600 text-white"
                : "bg-[#A5F02F] text-neutral-950 hover:scale-105 hover:bg-[#b7f655]"
            }`}
          >
            {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>

          {(listening || speaking) && (
            <div className="flex h-4 items-end gap-1" aria-hidden="true">
              <span className="h-3 w-1 rounded-sm bg-green-600 animate-sound-bar dark:bg-[#A5F02F]" />
              <span className="h-4 w-1 rounded-sm bg-green-600 animate-sound-bar dark:bg-[#A5F02F]" style={{ animationDelay: "0.15s" }} />
              <span className="h-2.5 w-1 rounded-sm bg-green-600 animate-sound-bar dark:bg-[#A5F02F]" style={{ animationDelay: "0.3s" }} />
              <span className="h-4 w-1 rounded-sm bg-green-600 animate-sound-bar dark:bg-[#A5F02F]" style={{ animationDelay: "0.45s" }} />
            </div>
          )}

          <p className="text-sm font-semibold text-green-950 dark:text-green-100">
            {listening
              ? pickL10n({ en: "Listening...", hi: "सुन रहा हूँ, बोलिए...", mr: "ऐकत आहे, बोला..." }, voiceLang)
              : thinking
              ? pickL10n({ en: "Checking your farm...", hi: "खेती जानकारी देख रहा हूँ...", mr: "शेती माहिती तपासत आहे..." }, voiceLang)
              : pickL10n(
                  {
                    en: "Tap the green mic & speak naturally",
                    hi: "हरा माइक दबाएँ और बोलकर पूछें",
                    mr: "हिरवा माइक दाबा आणि मराठीत बोला",
                  },
                  voiceLang
                )}
          </p>
        </div>

        {/* Type or Tap a Quick Voice Prompt */}
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            handleCommand(query);
          }}
        >
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={pickL10n(
              { en: "Ask about water, rain, fertilizer...", hi: "सिंचाई, बारिश, खाद पूछें...", mr: "पाणी, पाऊस, खत विचारा..." },
              voiceLang
            )}
            className="input"
          />
          <button type="submit" disabled={thinking} className="btn-primary px-4">
            <Send className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {QUICK_PROMPTS[voiceLang].map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleCommand(prompt)}
              className="rounded-sm border border-green-700/20 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-950 transition hover:bg-lime-200 dark:border-[#163621] dark:bg-[#070B08] dark:text-[#A7B9AC] dark:hover:text-white"
            >
              {prompt}
            </button>
          ))}
        </div>

        {reply && (
          <div className="mt-4 rounded-md border border-green-600/25 bg-green-50/70 p-4 dark:border-[#163621] dark:bg-[#070B08]">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-medium leading-relaxed text-neutral-900 dark:text-green-50">{reply}</p>
              <div className="flex shrink-0 gap-1">
                {speaking ? (
                  <button
                    onClick={() => {
                      stopSpeaking();
                      setSpeaking(false);
                    }}
                    className="rounded-sm bg-rose-100 p-2 text-rose-700 dark:bg-rose-950 dark:text-rose-300"
                    title="Stop voice"
                  >
                    <VolumeX className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    onClick={() => triggerSpeak(reply, voiceLang)}
                    className="rounded-sm bg-[#A5F02F] p-2 text-neutral-950 hover:bg-[#b7f655]"
                    title="Play Marathi/Hindi voice"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
            {routeTarget && (
              <button
                onClick={() => {
                  router.push(routeTarget);
                  onClose();
                }}
                className="btn-lime mt-3 w-full"
              >
                {pickL10n(
                  { en: `Open ${routeTarget}`, hi: `${routeTarget} खोलें`, mr: `${routeTarget} उघडा` },
                  voiceLang
                )}
                <ArrowUpRight className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
