"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Mic, MicOff, Volume2, X, Send, Sparkles } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Lang, pickL10n } from "@/lib/i18n";
import { loadSnapshot } from "@/lib/offline";

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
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
  mr: ["आजचे हवामान सांगा", "पानांचा रोग तपासा", "सिंचन वेळापत्रक उघडा", "नफा तोटा हिशोब"],
  hi: ["आज का मौसम बताओ", "पत्ती रोग जांच खोलो", "सिंचाई योजना दिखाओ", "खेती मुनाफा हिसाब"],
  en: ["Check weather forecast", "Scan leaf disease", "Open irrigation planner", "Show farm profit"],
};

export function speakText(text: string, lang: Lang): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = VOICE_LANG_CODE[lang];
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore TTS failures on unsupported devices
  }
}

export function VoiceAssistant({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { lang } = useAuth();
  const router = useRouter();
  const [listening, setListening] = useState(false);
  const [query, setQuery] = useState("");
  const [reply, setReply] = useState("");
  const [routeTarget, setRouteTarget] = useState<string | null>(null);

  if (!open) return null;

  const handleCommand = (rawText: string) => {
    const q = rawText.trim().toLowerCase();
    setQuery(rawText);
    if (!q) return;

    let target = "/";
    let responseText = "";

    if (q.match(/weather|rain|forecast|हवामान|पाऊस|थंडी|उष्ण|मौसम|बारिश/)) {
      target = "/weather";
      const cached = loadSnapshot<{ voice?: { en: string; hi: string; mr: string } }>("weather");
      responseText =
        pickL10n(cached?.data?.voice, lang) ||
        pickL10n(
          {
            en: "Opening 7-day weather forecast and crop alerts.",
            hi: "7-दिन का मौसम पूर्वानुमान और फसल अलर्ट खोल रहा हूँ।",
            mr: "७ दिवसांचा हवामान अंदाज आणि पीक इशारे उघडत आहे.",
          },
          lang
        );
    } else if (q.match(/disease|leaf|scan|blight|रोग|पाने|पान|करपा|कीड|पत्ती|रोग/)) {
      target = "/disease";
      responseText = pickL10n(
        {
          en: "Opening AI Crop Disease Detection. Upload a clear leaf photo.",
          hi: "एआई फसल रोग पहचान खोल रहा हूँ। पत्ती की साफ फोटो अपलोड करें।",
          mr: "एआय पीक रोग तपासणी उघडत आहे. पानाचा स्वच्छ फोटो अपलोड करा.",
        },
        lang
      );
    } else if (q.match(/irrigat|water|moisture|sensor|सिंचन|पाणी|ओलावा|ठिबक|सिंचाई|पानी|नमी/)) {
      target = "/irrigation";
      responseText = pickL10n(
        {
          en: "Opening Smart Irrigation planner and soil sensor log.",
          hi: "स्मार्ट सिंचाई योजना और मिट्टी सेंसर लॉग खोल रहा हूँ।",
          mr: "स्मार्ट सिंचन वेळापत्रक आणि माती सेंसर नोंदी उघडत आहे.",
        },
        lang
      );
    } else if (q.match(/advis|fertil|pesticide|spray|सल्ला|खत|फवारणी|सलाह|खाद|दवा/)) {
      target = "/advisory";
      responseText = pickL10n(
        {
          en: "Opening Smart Crop Advisory for fertilizer and treatment tips.",
          hi: "खाद, कीटनाशक और उपचार के लिए स्मार्ट फसल सलाह खोल रहा हूँ।",
          mr: "खत, कीटकनाशक आणि उपचारासाठी स्मार्ट पीक सल्ला उघडत आहे.",
        },
        lang
      );
    } else if (q.match(/market|sell|buy|shop|price|बाजार|विक्री|खरेदी|बाज़ार|मंडी|बेच|खरीद/)) {
      target = "/marketplace";
      responseText = pickL10n(
        {
          en: "Opening Farmer Marketplace to buy inputs or sell crops.",
          hi: "कृषि उत्पाद खरीदने और फसल बेचने के लिए किसान बाज़ार खोल रहा हूँ।",
          mr: "शेती साहित्य खरेदी आणि पीक विक्रीसाठी बाजारपेठ उघडत आहे.",
        },
        lang
      );
    } else if (q.match(/financ|profit|loss|expense|income|money|हिशोब|नफा|तोटा|खर्च|उत्पन्न|वित्त|मुनाफा|हिसाब/)) {
      target = "/finance";
      const cached = loadSnapshot<{ income?: number; expense?: number; profit?: number }>("finance_summary");
      if (cached?.data && typeof cached.data.profit === "number") {
        responseText = pickL10n(
          {
            en: `Opening Financial Management. Current income ₹${cached.data.income}, expense ₹${cached.data.expense}, net profit ₹${cached.data.profit}.`,
            hi: `वित्त प्रबंधन खोल रहा हूँ। कुल आय ₹${cached.data.income}, खर्च ₹${cached.data.expense}, शुद्ध लाभ ₹${cached.data.profit}।`,
            mr: `शेती हिशोब उघडत आहे. एकूण उत्पन्न ₹${cached.data.income}, खर्च ₹${cached.data.expense}, निव्वळ नफा ₹${cached.data.profit}.`,
          },
          lang
        );
      } else {
        responseText = pickL10n(
          {
            en: "Opening Financial Management ledger.",
            hi: "खेती वित्त और लाभ-हानि खाता खोल रहा हूँ।",
            mr: "शेती खर्च आणि नफा-तोटा हिशोब उघडत आहे.",
          },
          lang
        );
      }
    } else if (q.match(/scheme|subsidy|pm-kisan|yojana|योजना|अनुदान|विमा|सब्सिडी|बीमा/)) {
      target = "/schemes";
      responseText = pickL10n(
        {
          en: "Opening Government Agricultural Schemes directory.",
          hi: "सरकारी कृषि योजनाएँ और सब्सिडी सूची खोल रहा हूँ।",
          mr: "शासकीय कृषी योजना व अनुदान यादी उघडत आहे.",
        },
        lang
      );
    } else if (q.match(/analytic|health|history|predict|विश्लेषण|आरोग्य|इतिहास|स्वास्थ्य/)) {
      target = "/analytics";
      responseText = pickL10n(
        {
          en: "Opening Farm Analytics and crop health predictions.",
          hi: "फसल स्वास्थ्य विश्लेषण और पूर्वानुमान खोल रहा हूँ।",
          mr: "पीक आरोग्य विश्लेषण आणि अंदाज उघडत आहे.",
        },
        lang
      );
    } else if (q.match(/drone|gps|map|iot|ड्रोन|जीपीएस|नकाशा|नक्शा/)) {
      target = "/farm";
      responseText = pickL10n(
        {
          en: "Opening GPS Farm Map, IoT sensors, and Drone survey hub.",
          hi: "जीपीएस खेत नक्शा, सेंसर और ड्रोन सर्वेक्षण खोल रहा हूँ।",
          mr: "जीपीएस शेत नकाशा, आयओटी सेंसर आणि ड्रोन केंद्र उघडत आहे.",
        },
        lang
      );
    } else if (q.match(/offline|sync|ऑफलाइन|सिंक|ऑफ़लाइन/)) {
      target = "/offline";
      responseText = pickL10n(
        {
          en: "Opening Offline Support and sync queue.",
          hi: "ऑफ़लाइन सहायता और सिंक कतार खोल रहा हूँ।",
          mr: "ऑफलाइन सहाय्य आणि सिंक यादी उघडत आहे.",
        },
        lang
      );
    } else {
      responseText = pickL10n(
        {
          en: "Try asking about weather, crop disease, irrigation, advisory, market, finance, schemes, or drone map.",
          hi: "मौसम, रोग जाँच, सिंचाई, सलाह, बाज़ार, वित्त, योजना या ड्रोन नक्शा के बारे में पूछें।",
          mr: "हवामान, पीक रोग, सिंचन, सल्ला, बाजारपेठ, हिशोब, योजना किंवा ड्रोन नकाशाबद्दल विचारा.",
        },
        lang
      );
    }

    setReply(responseText);
    setRouteTarget(target);
    speakText(responseText, lang);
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
            en: "Voice microphone is not supported in this browser. Type or tap a command below.",
            hi: "इस ब्राउज़र में माइक्रोफ़ोन समर्थित नहीं है। नीचे लिखें या विकल्प चुनें।",
            mr: "या ब्राउझरमध्ये माइक समर्थित नाही. खाली टाइप करा किंवा पर्याय निवडा.",
          },
          lang
        )
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = VOICE_LANG_CODE[lang];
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

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div className="w-full max-w-lg rounded-3xl border border-emerald-900/15 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {pickL10n({ en: "Voice Assistant", hi: "वॉइस असिस्टेंट", mr: "आवाज सहाय्यक" }, lang)}
              </h2>
              <p className="text-xs text-slate-500">मराठी • हिन्दी • English ({VOICE_LANG_CODE[lang]})</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 flex flex-col items-center gap-3 rounded-2xl bg-emerald-50/70 p-5 text-center">
          <button
            onClick={startMic}
            className={`flex h-16 w-16 items-center justify-center rounded-full shadow-md transition ${
              listening
                ? "animate-pulse bg-rose-600 text-white"
                : "bg-emerald-700 text-white hover:bg-emerald-800"
            }`}
          >
            {listening ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
          <p className="text-sm font-medium text-emerald-950">
            {listening
              ? pickL10n({ en: "Listening...", hi: "सुन रहा हूँ...", mr: "ऐकत आहे..." }, lang)
              : pickL10n(
                  {
                    en: "Tap the mic and speak in Marathi, Hindi, or English",
                    hi: "माइक दबाएँ और मराठी, हिन्दी या अंग्रेज़ी में बोलें",
                    mr: "माइक दाबा आणि मराठी, हिंदी किंवा इंग्रजीत बोला",
                  },
                  lang
                )}
          </p>
        </div>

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
              { en: "Or type a question...", hi: "या प्रश्न लिखें...", mr: "किंवा प्रश्न टाइप करा..." },
              lang
            )}
            className="input"
          />
          <button type="submit" className="btn-primary px-3.5">
            <Send className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-3 flex flex-wrap gap-2">
          {QUICK_PROMPTS[lang].map((prompt) => (
            <button
              key={prompt}
              onClick={() => handleCommand(prompt)}
              className="rounded-full border border-emerald-800/15 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
            >
              {prompt}
            </button>
          ))}
        </div>

        {reply && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm text-slate-800">{reply}</p>
              <button
                onClick={() => speakText(reply, lang)}
                className="shrink-0 rounded-lg p-1.5 text-emerald-700 hover:bg-emerald-100"
                title="Replay voice"
              >
                <Volume2 className="h-4 w-4" />
              </button>
            </div>
            {routeTarget && (
              <button
                onClick={() => {
                  router.push(routeTarget);
                  onClose();
                }}
                className="btn-primary mt-3 w-full"
              >
                {pickL10n(
                  { en: `Go to ${routeTarget}`, hi: `${routeTarget} खोलें`, mr: `${routeTarget} उघडा` },
                  lang
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
