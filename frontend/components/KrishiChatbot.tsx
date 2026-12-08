"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Bot,
  Send,
  Volume2,
  VolumeX,
  X,
  ArrowUpRight,
  MessageCircle,
  Sparkles,
  Users,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { L10n, Lang, pickL10n } from "@/lib/i18n";
import { loadSnapshot } from "@/lib/offline";
import { speakText, stopSpeaking } from "./VoiceAssistant";

interface ChatMessage {
  id: string;
  role: "user" | "bot";
  text: string;
  route?: string | null;
}

const SUGGESTIONS: Record<Lang, string[]> = {
  mr: [
    "माझ्या शेतासाठी कोणती सिंचन पद्धत उत्तम आहे?",
    "कांदा लागवड कशी करावी?",
    "ठिबक आणि तुषार सिंचनात काय फरक आहे?",
    "पिकाला खत कोणते द्यावे?",
    "मातीचे आरोग्य कसे सुधारावे?",
    "शेती खर्च कमी कसा करावा?",
  ],
  hi: [
    "मेरे खेत के लिए कौन सी सिंचाई सबसे अच्छी है?",
    "प्याज की बुवाई/रोपाई कैसे करें?",
    "ड्रिप और स्प्रिंकलर सिंचाई में क्या अंतर है?",
    "फसल के लिए कौन सी खाद डालें?",
    "मिट्टी की सेहत कैसे सुधारें?",
    "खेती लागत कम कैसे करें?",
  ],
  en: [
    "Which irrigation system is best for my farm?",
    "How should I plant onions?",
    "What is the difference between drip and sprinkler irrigation?",
    "How much water does my crop need?",
    "How can I improve soil health?",
    "How can I reduce cultivation costs?",
  ],
};

function welcomeText(lang: Lang): string {
  return pickL10n(
    {
      mr: "नमस्कार! मी कृषी मित्र चॅटबॉट आहे. पाणी, खत, पाऊस, रोग किंवा बाजारभावाबद्दल मराठीत विचारा किंवा टाइप करा.",
      hi: "नमस्कार! मैं कृषि मित्र चैटबॉट हूँ। सिंचाई, खाद, बारिश, रोग या मंडी भाव के बारे में पूछें या बोलें।",
      en: "Namaskar! I am Krishi Mitra Chatbot. Ask any question by typing or speaking in Marathi, Hindi, or English.",
    },
    lang
  );
}

export function KrishiChatbot() {
  const { farmer, token, lang } = useAuth();
  const [chatLang, setChatLang] = useState<Lang>(lang);
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    { id: "welcome", role: "bot", text: welcomeText(lang) },
  ]);
  const endRef = useRef<HTMLDivElement | null>(null);
  const lastNonCommunityRef = useRef<string>("/");

  useEffect(() => {
    if (pathname && pathname !== "/community") {
      lastNonCommunityRef.current = pathname;
      try {
        sessionStorage.setItem("shetisutra_prev_route", pathname);
      } catch {
        // ignore storage errors
      }
    }
  }, [pathname]);

  const toggleCommunityPage = () => {
    if (pathname === "/community") {
      let target = lastNonCommunityRef.current || "/";
      try {
        const stored = sessionStorage.getItem("shetisutra_prev_route");
        if (stored && stored !== "/community") target = stored;
      } catch {
        // ignore storage errors
      }
      router.push(target === "/community" ? "/" : target);
    } else {
      if (pathname) {
        lastNonCommunityRef.current = pathname;
        try {
          sessionStorage.setItem("shetisutra_prev_route", pathname);
        } catch {
          // ignore storage errors
        }
      }
      router.push("/community");
    }
  };

  // One-way sync: changing app language updates chatbot language; changing chatbot language does NOT change app language
  useEffect(() => {
    setChatLang(lang);
    setMessages((prev) =>
      prev.map((m) => (m.id === "welcome" ? { ...m, text: welcomeText(lang) } : m))
    );
  }, [lang]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    const onOpenChat = () => setOpen(true);
    window.addEventListener("shetisutra:open-chat", onOpenChat);
    return () => {
      window.removeEventListener("shetisutra:open-chat", onOpenChat);
    };
  }, []);

  useEffect(() => {
    if (!token) return;
    apiRequest<{ id: number; question: string; answer: L10n; route: string }[]>("/api/ai/chat/history")
      .then((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        const loaded: ChatMessage[] = [{ id: "welcome", role: "bot", text: welcomeText(chatLang) }];
        for (const r of rows) {
          loaded.push({ id: `hu-${r.id}`, role: "user", text: r.question });
          loaded.push({ id: `hb-${r.id}`, role: "bot", text: pickL10n(r.answer, chatLang), route: r.route });
        }
        setMessages(loaded);
      })
      .catch(() => undefined);
  }, [token]);

  const offlineReply = (q: string, activeLang: Lang): { text: string; route: string } => {
    const lower = q.toLowerCase();
    const weatherSnap = loadSnapshot<{ days?: { rainMm?: number }[]; voice?: L10n }>("weather");
    const financeSnap = loadSnapshot<{ profit?: number; hasData?: boolean }>("finance_summary");
    const irrSnap = loadSnapshot<{ recommendedNextDate?: string; litersPerIrrigation?: number }>("irrigation_plan");

    if (lower.match(/weather|rain|हवामान|पाऊस|मौसम|बारिश/)) {
      return {
        route: "/weather",
        text:
          pickL10n(weatherSnap?.data?.voice, activeLang) ||
          pickL10n(
            {
              en: "Check the 7-day weather & spray window in Weather.",
              hi: "मौसम में 7-दिन का पूर्वानुमान और छिड़काव समय देखें।",
              mr: "हवामान विभागात ७ दिवसांचा पाऊस आणि फवारणी अंदाज पहा.",
            },
            activeLang
          ),
      };
    }
    if (lower.match(/irrigat|water|पाणी|सिंचन|पानी|सिंचाई/)) {
      return {
        route: "/irrigation",
        text: irrSnap?.data?.recommendedNextDate
          ? pickL10n(
              {
                en: `Next irrigation due ${irrSnap.data.recommendedNextDate} (${irrSnap.data.litersPerIrrigation} L).`,
                hi: `अगली सिंचाई ${irrSnap.data.recommendedNextDate} को (${irrSnap.data.litersPerIrrigation} लीटर) करें।`,
                mr: `पुढील पाणी ${irrSnap.data.recommendedNextDate} रोजी (${irrSnap.data.litersPerIrrigation} लिटर) द्या.`,
              },
              activeLang
            )
          : pickL10n(
              {
                en: "Water in the cool morning using drip and skip if >10 mm rain is forecast.",
                hi: "सुबह ठंडे समय में ड्रिप से सिंचाई करें; भारी बारिश हो तो सिंचाई रोकें।",
                mr: "सकाळी थंड वेळी ठिबकने पाणी द्या; पाऊस असल्यास सिंचन थांबवा.",
              },
              activeLang
            ),
      };
    }
    if (lower.match(/disease|leaf|spot|रोग|पाने|पान|डाग|पत्ती|धब्बे/)) {
      return {
        route: "/disease",
        text: pickL10n(
          {
            en: "Take a clear photo of the affected leaf in Disease Scan to identify blight, spots, or pests and get spray care.",
            hi: "रोग जांच में प्रभावित पत्ती की साफ़ फोटो डालें और तुरंत उपचार जानें।",
            mr: "रोग तपासणी विभागात पानाचा स्पष्ट फोटो काढा, लगेच रोग आणि औषध सल्ला मिळेल.",
          },
          activeLang
        ),
      };
    }
    if (lower.match(/fertil|urea|खाद|खत|soil|माती/)) {
      return {
        route: "/advisory",
        text: pickL10n(
          {
            en: "Apply nitrogen in 2–3 split doses with potash/micronutrients based on your Soil Health Card.",
            hi: "मृदा स्वास्थ्य कार्ड के अनुसार 2-3 बार में विभाजित खाद और सूक्ष्म पोषक तत्व दें।",
            mr: "माती आरोग्य पत्रिकेनुसार खत २-३ हप्त्यांत विभागून द्या.",
          },
          activeLang
        ),
      };
    }
    if (lower.match(/profit|finance|money|bill|नफा|हिशोब|खर्च|मुनाफा|हिसाब/)) {
      return {
        route: "/finance",
        text:
          financeSnap?.data?.hasData && financeSnap.data.profit != null
            ? pickL10n(
                {
                  en: `Your recorded net farm profit is ₹${financeSnap.data.profit}.`,
                  hi: `आपका दर्ज शुद्ध खेती मुनाफा ₹${financeSnap.data.profit} है।`,
                  mr: `तुमचा नोंदवलेला निव्वळ शेती नफा ₹${financeSnap.data.profit} आहे.`,
                },
                activeLang
              )
            : pickL10n(
                {
                  en: "Open Farm Profit to scan bills or log seeds, fertilizer, and crop sales.",
                  hi: "बिल स्कैन करने और आय-व्यय जोड़ने के लिए आय व खर्च खोलें।",
                  mr: "बिल स्कॅन करण्यासाठी आणि खर्च-उत्पन्न पाहण्यासाठी शेती हिशोब उघडा.",
                },
                activeLang
              ),
      };
    }
    if (lower.match(/mandi|market|price|sell|बाजार|भाव|मंडी|विक्री/)) {
      return {
        route: "/marketplace",
        text: pickL10n(
          {
            en: "Open Mandi Rates to check local prices, transport cost, and list crops for sale.",
            hi: "स्थानीय भाव और परिवहन खर्च देखने के लिए मंडी भाव खोलें।",
            mr: "बाजारभाव आणि वाहतूक खर्च पाहण्यासाठी बाजारपेठ उघडा.",
          },
          activeLang
        ),
      };
    }
    if (lower.match(/scheme|subsidy|pm|योजना|अनुदान|सब्सिडी|विमा|बीमा/)) {
      return {
        route: "/schemes",
        text: pickL10n(
          {
            en: "Check PM-KISAN, Namo Shetkari, PMFBY crop insurance, and drip subsidies under Schemes.",
            hi: "पीएम-किसान, फसल बीमा और ड्रिप सब्सिडी की जानकारी सरकारी योजनाओं में देखें।",
            mr: "पीएम-किसान, नमो शेतकरी, पीक विमा व ठिबक अनुदानाची माहिती योजना विभागात पहा.",
          },
          activeLang
        ),
      };
    }
    return {
      route: "/advisory",
      text: pickL10n(
        {
          en: "I can help with crop watering, fertilizers, rain forecast, leaf disease, mandi prices, and farm profit.",
          hi: "मैं सिंचाई, खाद, बारिश, रोग जांच, मंडी भाव और मुनाफे के बारे में मदद कर सकता हूँ।",
          mr: "मी तुम्हाला पाणी, खत, पाऊस, पानांवरील रोग, बाजारभाव आणि नफ्याबद्दल मदत करू शकतो.",
        },
        activeLang
      ),
    };
  };

  const askBot = async (raw: string, activeLang: Lang = chatLang) => {
    const q = raw.trim();
    if (!q || thinking) return;

    setInput("");
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: "user", text: q };
    setMessages((prev) => [...prev, userMsg]);

    const weatherSnap = loadSnapshot<{ days?: { rainMm?: number; tempMax?: number }[] }>("weather");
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
    const autoSnap = loadSnapshot<{ autoStage?: string }>("farm_automation");

    if (q.toLowerCase().match(/report|health|summary|अहवाल|रिपोर्ट|आरोग्य|स्वास्थ्य/)) {
      setThinking(true);
      try {
        if (token) {
          const brief = await apiRequest<{
            crop: string;
            predictions?: {
              yieldPrediction?: { estimatedQtlPerAcre?: number };
              riskPredictions?: { diseaseRiskPct?: number };
              smartSprayingAdvisor?: { status?: string };
            };
          }>("/api/ai/intelligence/brief", {
            method: "POST",
            body: JSON.stringify({
              crop: farmer?.primaryCrop || "onion",
              soil: farmer?.soilType || "loam",
              irrigationMethod: farmer?.irrigationMethod || "drip",
              acres: farmer?.farmAreaAcres ?? 2,
              latitude: farmer?.latitude ?? 18.1517,
              longitude: farmer?.longitude ?? 74.5773,
              stage: "vegetative",
            }),
          });
          const yld = brief.predictions?.yieldPrediction?.estimatedQtlPerAcre ?? "--";
          const dr = brief.predictions?.riskPredictions?.diseaseRiskPct ?? "--";
          const spr = brief.predictions?.smartSprayingAdvisor?.status ?? "--";
          const text = pickL10n(
            {
              en: `Today's AI Farm Report for ${brief.crop}: Yield estimate ${yld} qtl/acre, Disease risk ${dr}%, Spray status ${spr}. Open AI Studio for full details.`,
              hi: `आज की ${brief.crop} AI रिपोर्ट: अनुमानित उपज ${yld} क्विंटल/एकड़, रोग जोखिम ${dr}%, छिड़काव स्थिति ${spr}।`,
              mr: `आजचा ${brief.crop} AI अहवाल: अंदाजे उत्पादन ${yld} क्विंटल/एकर, रोग धोका ${dr}%, फवारणी स्थिती ${spr}.`,
            },
            activeLang
          );
          setMessages((prev) => [...prev, { id: `b-${Date.now()}`, role: "bot", text, route: "/ai" }]);
          if (autoSpeak) speakText(text, activeLang);
          return;
        }
      } catch {
        // Fallback below
      } finally {
        setThinking(false);
      }
    }

    setThinking(true);
    try {
      const chatRes = await apiRequest<{ route: string; answer: L10n; engine?: string }>("/api/ai/chat", {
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
          stage: autoSnap?.data?.autoStage || "vegetative",
          profit,
          irrigationSummary: irrSummary,
        }),
      });
      const text = pickL10n(chatRes.answer, activeLang);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, role: "bot", text, route: chatRes.route },
      ]);
      if (autoSpeak) speakText(text, activeLang);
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
              acres: farmer?.farmAreaAcres ?? 2,
              district: farmer?.district || farmer?.village || "",
              stage: autoSnap?.data?.autoStage || "vegetative",
            }),
          });
          const text = pickL10n(res.answer, activeLang);
          setMessages((prev) => [
            ...prev,
            { id: `b-${Date.now()}`, role: "bot", text, route: res.route },
          ]);
          if (autoSpeak) speakText(text, activeLang);
          return;
        } catch {
          // Fallback below
        }
      }
    } finally {
      setThinking(false);
    }

    const fb = offlineReply(q, activeLang);
    setMessages((prev) => [
      ...prev,
      { id: `b-${Date.now()}`, role: "bot", text: fb.text, route: fb.route },
    ]);
    if (autoSpeak) speakText(fb.text, activeLang);
  };

  const changeLang = (next: Lang) => {
    setChatLang(next);
    const note = welcomeText(next);
    setMessages((prev) => [...prev, { id: `l-${Date.now()}`, role: "bot", text: note }]);
    if (autoSpeak) speakText(note, next);
  };

  return (
    <>
      {/* Floating Community Circle Logo + AI Chatbot Launcher Stack */}
      {!open && (
        <div className="no-print fixed bottom-[72px] right-3 z-40 flex flex-col items-end gap-2 sm:bottom-20 sm:right-4 lg:bottom-5 lg:right-6">
          <motion.button
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.94 }}
            onClick={toggleCommunityPage}
            className={`group relative flex h-10 w-10 items-center justify-center rounded-full border-2 shadow-xl transition-colors duration-200 sm:h-12 sm:w-12 ${
              pathname === "/community"
                ? "border-white bg-[#A5F02F] text-black shadow-[0_0_24px_rgba(165,240,47,0.55)]"
                : "border-[#A5F02F] bg-[#07150D] text-[#A5F02F] shadow-[0_0_20px_rgba(25,199,101,0.3)] hover:bg-[#102919]"
            }`}
            aria-label={pathname === "/community" ? "Close Community & Return" : "Open Community Channels & Direct Chat"}
            title={
              pathname === "/community"
                ? pickL10n({ en: "Close Community (Return)", hi: "समुदाय बंद करें (वापस जाएँ)", mr: "समुदाय बंद करा (मागे जा)" }, chatLang)
                : pickL10n({ en: "Community & Direct Chat", hi: "किसान समुदाय व 1-on-1 चैट", mr: "शेतकरी समुदाय व थेट चॅट" }, chatLang)
            }
          >
            <Users className="h-4 w-4 sm:h-5 sm:w-5" />
            <span
              className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#050805] sm:h-3 sm:w-3 ${
                pathname === "/community" ? "animate-ping bg-white" : "bg-[#19C765]"
              }`}
            />
            <span className="pointer-events-none absolute right-14 hidden whitespace-nowrap rounded-full border border-[#19C765]/50 bg-[#050805] px-3 py-1 text-[11px] font-bold text-[#A5F02F] shadow-lg group-hover:inline-block">
              {pathname === "/community"
                ? pickL10n({ en: "Click to Exit Community", hi: "समुदाय से बाहर जाएँ", mr: "समुदाय बंद करा" }, chatLang)
                : pickL10n({ en: "Community & 1-on-1 Chat", hi: "किसान समुदाय व चैट", mr: "समुदाय व थेट चॅट" }, chatLang)}
            </span>
          </motion.button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#19C765] bg-[#A5F02F] px-3 py-2 text-[11px] font-extrabold text-[#000000] shadow-xl transition hover:bg-[#b7f655] sm:gap-2 sm:px-4 sm:py-2.5 sm:text-xs"
            aria-label="Open Krishi Chatbot"
          >
            <MessageCircle className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="sm:hidden">{pickL10n({ en: "AI Chat", hi: "AI चैट", mr: "AI चॅट" }, chatLang)}</span>
            <span className="hidden sm:inline">{pickL10n({ en: "Ask AI Chatbot", hi: "कृषि चैटबॉट", mr: "कृषी चॅटबॉट" }, chatLang)}</span>
          </motion.button>
        </div>
      )}

      {/* Sharp Architectural Pure-Black Chatbot Panel */}
      {open && (
        <div className="no-print fixed bottom-20 right-3 z-50 flex h-[540px] max-h-[80vh] w-[calc(100vw-1.5rem)] max-w-md flex-col overflow-hidden rounded-md border border-[#164028] bg-white shadow-2xl animate-fade-up lg:bottom-6 lg:right-6 dark:border-[#19C765]/50 dark:bg-[#000000]">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-[#c8ded0] bg-[#eef6f0] px-4 py-3 text-[#0D2414] dark:border-[#164028] dark:bg-[#070B08] dark:text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-[#A5F02F] text-[#000000]">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-extrabold leading-tight">
                  {pickL10n({ en: "Krishi AI Chatbot", hi: "कृषि AI चैटबॉट", mr: "कृषी AI चॅटबॉट" }, chatLang)}
                </div>
                <div className="text-[11px] text-[#15803d] dark:text-[#A5F02F]">
                  Chatbot Only • मराठी • हिन्दी • English
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak) stopSpeaking();
                  setAutoSpeak((v) => !v);
                }}
                className="rounded-sm border border-[#c8ded0] bg-white p-1.5 text-[#0D2414] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#000000] dark:text-[#A5F02F]"
                title={autoSpeak ? "Mute readout" : "Read replies aloud"}
              >
                {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setOpen(false);
                }}
                className="rounded-sm border border-[#c8ded0] bg-white p-1.5 text-[#0D2414] hover:border-rose-500 dark:border-[#164028] dark:bg-[#000000] dark:text-white"
                aria-label="Close chatbot"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 1-Tap Chatbot Language Tabs (Changes Chatbot Only) */}
          <div className="grid grid-cols-3 gap-1 border-b border-[#c8ded0] bg-[#f4f8f5] px-3 py-1.5 dark:border-[#164028] dark:bg-[#050805]">
            {(
              [
                { code: "mr" as const, label: "मराठी" },
                { code: "hi" as const, label: "हिन्दी" },
                { code: "en" as const, label: "English" },
              ]
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => changeLang(item.code)}
                className={`rounded-sm py-1 text-xs font-bold transition ${
                  chatLang === item.code
                    ? "bg-[#A5F02F] text-[#000000]"
                    : "text-[#2c4734] hover:bg-[#e5f1e8] dark:text-[#C4D6CA] dark:hover:bg-[#0d170f]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Conversation History */}
          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-sm px-3.5 py-2.5 text-xs leading-relaxed ${
                    m.role === "user"
                      ? "border border-[#A5F02F] bg-[#A5F02F] font-semibold text-[#000000]"
                      : "border border-[#c8ded0] bg-[#f4f8f5] text-[#0D2414] dark:border-[#164028] dark:bg-[#070B08] dark:text-white"
                  }`}
                >
                  <p>{m.text}</p>
                  {m.role === "bot" && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakText(m.text, chatLang)}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#c8ded0] bg-white px-2.5 py-1 text-[11px] font-bold text-[#15803d] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#000000] dark:text-[#A5F02F]"
                      >
                        <Volume2 className="h-3 w-3" />
                        {pickL10n({ en: "Listen", hi: "सुनें", mr: "ऐका" }, chatLang)}
                      </button>
                      {m.route && (
                        <button
                          type="button"
                          onClick={() => {
                            router.push(m.route!);
                            setOpen(false);
                          }}
                          className="inline-flex items-center gap-1 rounded-sm bg-[#A5F02F] px-2.5 py-1 text-[11px] font-extrabold text-[#000000] hover:bg-[#b7f655]"
                        >
                          {pickL10n({ en: "Open Tool", hi: "खोलें", mr: "उघडा" }, chatLang)}
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {thinking && (
              <div className="flex items-center gap-2 text-xs font-semibold text-[#15803d] dark:text-[#A5F02F]">
                <Sparkles className="h-3.5 w-3.5 animate-spin" />
                {pickL10n({ en: "Thinking...", hi: "जवाब तैयार कर रहा हूँ...", mr: "उत्तर शोधत आहे..." }, chatLang)}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Quick Question Chips */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-[#c8ded0] px-3 py-2 dark:border-[#164028]">
            {SUGGESTIONS[chatLang].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => askBot(chip, chatLang)}
                className="shrink-0 rounded-sm border border-[#c8ded0] bg-[#f4f8f5] px-2.5 py-1 text-[11px] font-semibold text-[#0D2414] hover:border-[#A5F02F] dark:border-[#164028] dark:bg-[#070B08] dark:text-[#C4D6CA] dark:hover:text-white"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Sharp Text Input + Send Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              askBot(input, chatLang);
            }}
            className="flex items-center gap-2 border-t border-[#c8ded0] bg-white p-2.5 dark:border-[#164028] dark:bg-[#070B08]"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={pickL10n(
                {
                  en: "Type any farming question...",
                  hi: "खेती से जुड़ा प्रश्न लिखें...",
                  mr: "शेतीविषयी प्रश्न टाइप करा...",
                },
                chatLang
              )}
              className="input h-9 min-h-0 flex-1 rounded-sm py-1.5 text-xs"
            />

            <button
              type="submit"
              disabled={!input.trim() || thinking}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm bg-[#A5F02F] text-[#000000] disabled:opacity-40 hover:bg-[#b7f655]"
              aria-label="Send question"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
