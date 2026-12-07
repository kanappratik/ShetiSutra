"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/api";
import { Lang, pickL10n } from "@/lib/i18n";
import {
  formatAdminNotificationWhatsApp,
  normalizeIndianWhatsAppDigits,
  SHETISUTRA_WHATSAPP_DISPLAY,
} from "@/lib/whatsapp";

function WhatsAppIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.01 2.67c-7.36 0-13.34 5.98-13.34 13.34 0 2.35.61 4.64 1.78 6.67L2.67 29.33l6.82-1.79a13.28 13.28 0 0 0 6.52 1.7h.01c7.36 0 13.34-5.98 13.34-13.34 0-3.56-1.39-6.91-3.91-9.43a13.26 13.26 0 0 0-9.44-3.8zm0 24.33h-.01a11.03 11.03 0 0 1-5.63-1.54l-.4-.24-4.05 1.06 1.08-3.95-.26-.41a10.97 10.97 0 0 1-1.69-5.86c0-6.09 4.96-11.05 11.06-11.05 2.95 0 5.73 1.15 7.81 3.24a10.98 10.98 0 0 1 3.23 7.82c0 6.1-4.96 11.05-11.14 11.05zm6.06-8.28c-.33-.17-1.97-.97-2.27-1.08-.31-.11-.53-.17-.75.17-.22.33-.86 1.08-1.05 1.3-.19.22-.39.25-.72.08-.33-.17-1.4-.52-2.67-1.65-.99-.88-1.65-1.97-1.85-2.3-.19-.33-.02-.51.14-.68.15-.15.33-.39.5-.58.17-.19.22-.33.33-.56.11-.22.06-.42-.03-.58-.08-.17-.75-1.81-1.03-2.48-.27-.65-.55-.56-.75-.57h-.64c-.22 0-.58.08-.89.42-.31.33-1.17 1.14-1.17 2.78 0 1.64 1.19 3.22 1.36 3.44.17.22 2.35 3.59 5.69 5.03.8.34 1.42.55 1.9.7.8.25 1.53.22 2.1.13.64-.1 1.97-.81 2.24-1.58.28-.78.28-1.44.2-1.58-.08-.14-.3-.22-.64-.39z" />
    </svg>
  );
}

interface AdminFarmerRow {
  id: number;
  name: string;
  phone: string;
  district?: string;
  village?: string;
  state?: string;
  primaryCrop?: string;
  farmAreaAcres?: number;
  language?: string;
}

interface PreparedHistoryItem {
  logId?: number;
  farmerId: number;
  farmerName: string;
  phone: string;
  category: string;
  language: Lang;
  preparedAt: string;
  preparedUrl: string;
  message: string;
}

const NOTIFICATION_CATEGORIES = [
  { id: "FARM_UPDATE", en: "Daily Farm Advisory", hi: "दैनिक कृषि सलाह", mr: "दैनिक शेती सल्ला" },
  { id: "WEATHER_ALERT", en: "Weather & Rain Alert", hi: "मौसम व बारिश अलर्ट", mr: "हवामान व पाऊस इशारा" },
  { id: "MANDI_ALERT", en: "AI Mandi Rate Alert", hi: "AI मंडी भाव अलर्ट", mr: "AI बाजारभाव अलर्ट" },
  { id: "SCHEME_ALERT", en: "Govt Scheme Deadline", hi: "सरकारी योजना सूचना", mr: "सरकारी योजना सूचना" },
  { id: "IRRIGATION", en: "Irrigation Reminder", hi: "सिंचाई रिमाइंडर", mr: "सिंचन आठवण" },
  { id: "DISEASE_ALERT", en: "Pest & Disease Alert", hi: "रोग व कीट चेतावनी", mr: "रोग व कीड इशारा" },
];

export default function AdminWhatsAppPage() {
  const { farmer, token, lang } = useAuth();
  const [farmers, setFarmers] = useState<AdminFarmerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFarmerId, setSelectedFarmerId] = useState<number | null>(null);
  const [category, setCategory] = useState("FARM_UPDATE");
  const [msgLang, setMsgLang] = useState<Lang>(lang);
  const [messageText, setMessageText] = useState("");
  const [preparing, setPreparing] = useState(false);
  const [lastPrepared, setLastPrepared] = useState<{
    warning: string;
    preparedUrl: string;
    farmerName: string;
    phone: string;
    logId?: number;
  } | null>(null);
  const [history, setHistory] = useState<PreparedHistoryItem[]>([]);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  const loadFarmers = async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const list = await apiRequest<AdminFarmerRow[]>("/api/auth/admin/farmers");
      setFarmers(list || []);
      if (list && list.length > 0 && selectedFarmerId === null) {
        const selfMatch = farmer ? list.find((row) => row.id === farmer.id) : list[0];
        const initial = selfMatch || list[0];
        setSelectedFarmerId(initial.id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load registered farmers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      void loadFarmers();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const filteredFarmers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return farmers;
    return farmers.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.phone.includes(q) ||
        (f.district || "").toLowerCase().includes(q) ||
        (f.primaryCrop || "").toLowerCase().includes(q)
    );
  }, [farmers, searchTerm]);

  const selectedFarmer = useMemo(
    () => farmers.find((f) => f.id === selectedFarmerId) || null,
    [farmers, selectedFarmerId]
  );

  // Auto-generate draft whenever selected farmer, category, or message language changes
  useEffect(() => {
    if (!selectedFarmer) return;
    const generated = formatAdminNotificationWhatsApp({
      farmerName: selectedFarmer.name,
      crop: selectedFarmer.primaryCrop || "onion",
      district: selectedFarmer.district || selectedFarmer.state || "Maharashtra",
      acres: selectedFarmer.farmAreaAcres ?? 2,
      category,
      lang: msgLang,
    });
    setMessageText(generated);
    setConfirmDuplicate(false);
    setLastPrepared(null);
  }, [selectedFarmer, category, msgLang]);

  const alreadyPreparedForSameFarmerCategory = useMemo(() => {
    if (!selectedFarmer) return false;
    return history.some(
      (h) => h.farmerId === selectedFarmer.id && h.category === category
    );
  }, [history, selectedFarmer, category]);

  const handleRegenerateTemplate = () => {
    if (!selectedFarmer) return;
    setMessageText(
      formatAdminNotificationWhatsApp({
        farmerName: selectedFarmer.name,
        crop: selectedFarmer.primaryCrop || "onion",
        district: selectedFarmer.district || selectedFarmer.state || "Maharashtra",
        acres: selectedFarmer.farmAreaAcres ?? 2,
        category,
        lang: msgLang,
      })
    );
    setConfirmDuplicate(false);
  };

  const handleOpenWhatsAppDraft = async () => {
    if (!selectedFarmer || !messageText.trim()) return;
    if (alreadyPreparedForSameFarmerCategory && !confirmDuplicate) {
      setConfirmDuplicate(true);
      return;
    }

    setPreparing(true);
    setError(null);
    try {
      const res = await apiRequest<{
        ok: boolean;
        logId?: number;
        farmerId: number;
        farmerName: string;
        phone: string;
        preparedUrl: string;
        delivered: boolean;
        status: string;
        warning: string;
      }>("/api/auth/admin/whatsapp-prepare", {
        method: "POST",
        body: JSON.stringify({
          farmerId: selectedFarmer.id,
          category,
          lang: msgLang,
          message: messageText.trim(),
        }),
      });

      setLastPrepared({
        warning: res.warning,
        preparedUrl: res.preparedUrl,
        farmerName: res.farmerName,
        phone: res.phone,
        logId: res.logId,
      });

      setHistory((prev) => [
        {
          logId: res.logId,
          farmerId: selectedFarmer.id,
          farmerName: selectedFarmer.name,
          phone: selectedFarmer.phone,
          category,
          language: msgLang,
          preparedAt: new Date().toLocaleTimeString(),
          preparedUrl: res.preparedUrl,
          message: messageText.trim(),
        },
        ...prev.slice(0, 14),
      ]);
      setConfirmDuplicate(false);

      // Only open WhatsApp directly from user click — never auto-send in background
      window.open(res.preparedUrl, "_blank", "noopener,noreferrer");
    } catch (e) {
      // Fallback client URL if backend unavailable
      const waDigits = normalizeIndianWhatsAppDigits(selectedFarmer.phone);
      const fallbackUrl = `https://wa.me/${waDigits}?text=${encodeURIComponent(messageText.trim())}`;
      setLastPrepared({
        warning:
          "WhatsApp draft prepared locally. Message is NOT delivered until you press Send inside WhatsApp.",
        preparedUrl: fallbackUrl,
        farmerName: selectedFarmer.name,
        phone: selectedFarmer.phone,
      });
      setError(e instanceof Error ? e.message : "Could not log draft on server, opened WhatsApp directly.");
      window.open(fallbackUrl, "_blank", "noopener,noreferrer");
    } finally {
      setPreparing(false);
    }
  };

  if (!token) {
    return (
      <div className="card space-y-4 p-6 text-center">
        <h1 className="text-xl font-extrabold text-[#0D2414] dark:text-white">
          {pickL10n(
            {
              en: "Admin WhatsApp Management",
              hi: "एडमिन व्हाट्सएप प्रबंधन",
              mr: "अ‍ॅडमिन व्हॉट्सअ‍ॅप व्यवस्थापन",
            },
            lang
          )}
        </h1>
        <p className="text-sm text-[#4F6B57] dark:text-[#C4D6CA]">
          {pickL10n(
            {
              en: "Sign in first to view registered farmers and prepare personalized WhatsApp Click-to-Chat messages.",
              hi: "पंजीकृत किसानों की सूची देखने व व्यक्तिगत व्हाट्सएप संदेश तैयार करने के लिए पहले लॉगिन करें।",
              mr: "नोंदणीकृत शेतकरी पाहण्यासाठी आणि व्हॉट्सअ‍ॅप संदेश तयार करण्यासाठी कृपया लॉगिन करा.",
            },
            lang
          )}
        </p>
        <Link href="/login" className="btn-lime inline-flex px-5 py-2.5 text-sm">
          {pickL10n({ en: "Login to Continue", hi: "लॉगिन करें", mr: "लॉगिन करा" }, lang)}
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#25D366]">
            <WhatsAppIcon className="h-3.5 w-3.5" />
            {pickL10n(
              {
                en: "FREE CLICK-TO-CHAT • NO PAID API",
                hi: "निःशुल्क क्लिक-टू-चैट • कोई पेड API नहीं",
                mr: "मोफत क्लिक-टू-चॅट • कोणतेही शुल्क नाही",
              },
              lang
            )}
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n(
              {
                en: "ShetiSutra WhatsApp Sender Desk",
                hi: "शेतीसूत्र व्हाट्सएप संदेश कक्ष",
                mr: "शेतीसूत्र व्हॉट्सअ‍ॅप संदेश कक्ष",
              },
              lang
            )}
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            {pickL10n(
              {
                en: `Send official updates from ShetiSutra (${SHETISUTRA_WHATSAPP_DISPLAY}) directly to any registered user (e.g. XYZ) in Marathi, Hindi, or English.`,
                hi: `पंजीकृत उपयोगकर्ताओं (जैसे XYZ) को सीधे शेतीसूत्र (${SHETISUTRA_WHATSAPP_DISPLAY}) से मराठी, हिंदी या अंग्रेज़ी अपडेट भेजें।`,
                mr: `नोंदणीकृत वापरकर्त्यांना (उदा. XYZ) थेट शेतीसूत्र (${SHETISUTRA_WHATSAPP_DISPLAY}) कडून मराठी, हिंदी किंवा इंग्रजी अपडेट पाठवा.`,
              },
              lang
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={loadFarmers}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-sm border border-[#19C765]/40 bg-[#f0f7f2] px-3 py-2 text-xs font-bold text-[#0D2414] hover:border-[#19C765] dark:bg-[#07180d] dark:text-[#A5F02F]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {pickL10n({ en: "Refresh Farmers", hi: "सूची ताज़ा करें", mr: "शेतकरी यादी रिफ्रेश" }, lang)}
        </button>
      </div>

      {/* Explicit Honest Delivery Notice Banner */}
      <div className="flex items-start gap-3 rounded-md border border-amber-500/45 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
        <div>
          <strong className="font-extrabold">
            {pickL10n(
              {
                en: "Manual Review & Send Required:",
                hi: "मैन्युअल समीक्षा व भेजना आवश्यक:",
                mr: "स्वतः तपासून पाठवणे आवश्यक:",
              },
              lang
            )}
          </strong>{" "}
          {pickL10n(
            {
              en: "ShetiSutra NEVER sends automated WhatsApp messages without your action. Clicking 'Open WhatsApp to Review & Send' prepares the message ONLY — it is NOT delivered until you manually press Send inside WhatsApp.",
              hi: "शेतीसूत्र बिना आपकी अनुमति के संदेश नहीं भेजता। बटन दबाने पर केवल ड्राफ्ट खुलता है — जब तक आप व्हाट्सएप में Send न दबाएँ, संदेश डिलीवर नहीं होता।",
              mr: "शेतीसूत्र तुमच्या परवानगीशिवाय संदेश पाठवत नाही. बटण दाबल्यावर फक्त मसुदा तयार होतो — तुम्ही व्हॉट्सअ‍ॅपमध्ये Send दाबेपर्यंत संदेश पोहोचत नाही.",
            },
            lang
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-md border border-red-500/40 bg-red-500/10 p-3 text-xs font-semibold text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Farmer Selector & Details */}
        <div className="card space-y-3 p-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
              <UserCheck className="h-4 w-4 text-[#19C765]" />
              {pickL10n({ en: "1. Select Registered Farmer", hi: "1. पंजीकृत किसान चुनें", mr: "१. नोंदणीकृत शेतकरी निवडा" }, lang)}
            </h2>
            <span className="rounded-sm bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
              {farmers.length}
            </span>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[#789582]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={pickL10n(
                {
                  en: "Search name, mobile, district or crop...",
                  hi: "नाम, मोबाइल, जिला या फसल खोजें...",
                  mr: "नाव, मोबाईल, जिल्हा किंवा पीक शोधा...",
                },
                lang
              )}
              className="input h-9 min-h-0 pl-8 text-xs"
            />
          </div>

          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {filteredFarmers.map((f) => {
              const selected = f.id === selectedFarmerId;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSelectedFarmerId(f.id)}
                  className={`w-full rounded-md border p-2.5 text-left transition ${
                    selected
                      ? "border-[#25D366] bg-[#25D366]/10 dark:bg-[#0d2415]"
                      : "border-[#c8ded0] bg-[#f8fbf9] hover:border-[#19C765] dark:border-[#163621] dark:bg-[#050906]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0D2414] dark:text-white">{f.name}</span>
                    <span className="inline-flex items-center gap-1 rounded-sm bg-[#143B25] px-1.5 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                      <Phone className="h-2.5 w-2.5" />
                      +91 {f.phone}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-[#4F6B57] dark:text-[#98B4A0]">
                    <span className="capitalize">{f.primaryCrop || "onion"}</span>
                    <span>• {f.farmAreaAcres ?? 2} ac</span>
                    <span>• {f.district || f.state || "Maharashtra"}</span>
                  </div>
                </button>
              );
            })}
            {!loading && filteredFarmers.length === 0 && (
              <p className="py-6 text-center text-xs text-[#789582]">
                {pickL10n({ en: "No matching farmers found.", hi: "कोई किसान नहीं मिला।", mr: "शेतकरी सापडला नाही." }, lang)}
              </p>
            )}
          </div>
        </div>

        {/* Right: Category, Language, Preview & Send Action */}
        <div className="card space-y-4 p-4 lg:col-span-7">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
            <MessageSquare className="h-4 w-4 text-[#25D366]" />
            {pickL10n({ en: "2. Prepare Personalized Message", hi: "2. व्यक्तिगत संदेश तैयार करें", mr: "२. वैयक्तिकृत संदेश तयार करा" }, lang)}
          </h2>

          {selectedFarmer && (
            <div className="grid gap-2 rounded-md border border-[#19C765]/35 bg-[#eef7f1] p-3 text-xs dark:border-[#163621] dark:bg-[#06120a] sm:grid-cols-3">
              <div>
                <div className="text-[10px] font-bold uppercase text-[#789582]">Official Sender (ShetiSutra)</div>
                <div className="font-extrabold text-[#15803d] dark:text-[#25D366]">{SHETISUTRA_WHATSAPP_DISPLAY}</div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#789582]">To User ({selectedFarmer.name})</div>
                <div className="font-extrabold text-[#0D2414] dark:text-white">
                  +91 {selectedFarmer.phone}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-[#789582]">Farm Context</div>
                <div className="font-bold capitalize text-[#0D2414] dark:text-[#C4D6CA]">
                  {selectedFarmer.primaryCrop || "onion"} ({selectedFarmer.farmAreaAcres ?? 2} ac)
                </div>
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-[#4F6B57] dark:text-[#98B4A0]">
                {pickL10n({ en: "Notification Category", hi: "सूचना श्रेणी", mr: "सूचना प्रकार" }, lang)}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="input h-9 min-h-0 text-xs"
              >
                {NOTIFICATION_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {pickL10n(c, lang)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase text-[#4F6B57] dark:text-[#98B4A0]">
                {pickL10n({ en: "Message Language", hi: "संदेश भाषा", mr: "संदेश भाषा" }, lang)}
              </label>
              <div className="flex gap-1.5">
                {(["mr", "hi", "en"] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setMsgLang(code)}
                    className={`flex-1 rounded-sm border py-2 text-xs font-extrabold uppercase transition ${
                      msgLang === code
                        ? "border-[#25D366] bg-[#25D366] text-white"
                        : "border-[#c8ded0] bg-white text-[#36503e] dark:border-[#163621] dark:bg-[#050805] dark:text-[#C4D6CA]"
                    }`}
                  >
                    {code === "mr" ? "मराठी" : code === "hi" ? "हिंदी" : "English"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="text-[11px] font-bold uppercase text-[#4F6B57] dark:text-[#98B4A0]">
                {pickL10n({ en: "Editable WhatsApp Draft", hi: "संपादन योग्य ड्राफ्ट", mr: "संपादित करण्यायोग्य मसुदा" }, lang)}
              </label>
              <button
                type="button"
                onClick={handleRegenerateTemplate}
                className="text-[11px] font-bold text-[#19C765] hover:underline"
              >
                {pickL10n({ en: "Reset Template", hi: "टेम्पलेट रीसेट", mr: "टेम्प्लेट रिसेट" }, lang)}
              </button>
            </div>
            <textarea
              rows={6}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="input w-full text-xs leading-relaxed"
            />
          </div>

          {confirmDuplicate && (
            <div className="flex items-center justify-between gap-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-2.5 text-xs text-amber-800 dark:text-amber-200">
              <span className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4 text-amber-500" />
                {pickL10n(
                  {
                    en: "You already prepared this category for this farmer today. Click again to open WhatsApp anyway.",
                    hi: "आपने आज इस किसान के लिए यह श्रेणी पहले ही तैयार की है। फिर से खोलने के लिए दुबारा क्लिक करें।",
                    mr: "या शेतकऱ्यासाठी ही सूचना आज आधीच तयार केली आहे. पुन्हा उघडण्यासाठी परत क्लिक करा.",
                  },
                  lang
                )}
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={!selectedFarmer || !messageText.trim() || preparing}
              onClick={handleOpenWhatsAppDraft}
              className="inline-flex items-center gap-2 rounded-sm bg-[#25D366] px-5 py-2.5 text-xs font-extrabold text-white shadow-md transition hover:scale-[1.01] hover:bg-[#1ebe5d] disabled:opacity-50"
            >
              <WhatsAppIcon className="h-4 w-4" />
              {preparing
                ? pickL10n({ en: "Preparing Draft...", hi: "तैयार हो रहा है...", mr: "तयार होत आहे..." }, lang)
                : confirmDuplicate
                  ? pickL10n({ en: "Confirm Re-Open WhatsApp", hi: "दोबारा व्हाट्सएप खोलें", mr: "पुन्हा व्हॉट्सअ‍ॅप उघडा" }, lang)
                  : pickL10n({ en: "Open WhatsApp to Review & Send", hi: "जाँचने व भेजने हेतु व्हाट्सएप खोलें", mr: "तपासून पाठवण्यासाठी व्हॉट्सअ‍ॅप उघडा" }, lang)}
              <ExternalLink className="h-3.5 w-3.5" />
            </button>

            <span className="text-[11px] font-medium text-[#789582]">
              https://wa.me/{normalizeIndianWhatsAppDigits(selectedFarmer?.phone || "")}
            </span>
          </div>

          {lastPrepared && (
            <div className="rounded-md border border-amber-500/45 bg-amber-500/10 p-3 text-xs text-amber-900 dark:text-amber-100">
              <div className="flex items-center justify-between gap-2 font-extrabold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-amber-500" />
                  Prepared for {lastPrepared.farmerName} (+91 {lastPrepared.phone}) • Status: NOT DELIVERED YET
                </span>
                {lastPrepared.logId && (
                  <span className="rounded-sm bg-black/20 px-2 py-0.5 text-[10px]">Log #{lastPrepared.logId}</span>
                )}
              </div>
              <p className="mt-1 text-[11px] opacity-90">{lastPrepared.warning}</p>
            </div>
          )}
        </div>
      </div>

      {/* Session Prepared Drafts Audit Table (Prevents Duplicates) */}
      {history.length > 0 && (
        <div className="card space-y-3 p-4">
          <h3 className="text-sm font-extrabold text-[#0D2414] dark:text-white">
            {pickL10n(
              {
                en: "Prepared Drafts Log (Manual Send Pending in WhatsApp)",
                hi: "तैयार ड्राफ्ट इतिहास (व्हाट्सएप से भेजना बाकी)",
                mr: "तयार मसुद्यांची नोंद (व्हॉट्सअ‍ॅपमधून पाठवणे बाकी)",
              },
              lang
            )}
          </h3>
          <div className="grid gap-2 md:grid-cols-2">
            {history.map((item, idx) => (
              <div
                key={`${item.farmerId}-${item.preparedAt}-${idx}`}
                className="flex items-center justify-between gap-3 rounded-md border border-[#c8ded0] bg-[#f8fbf9] p-2.5 text-xs dark:border-[#163621] dark:bg-[#050805]"
              >
                <div className="min-w-0">
                  <div className="font-bold text-[#0D2414] dark:text-white">
                    {item.farmerName} (+91 {item.phone})
                  </div>
                  <div className="truncate text-[11px] text-[#789582]">
                    {item.category} • {item.language.toUpperCase()} • {item.preparedAt} •{" "}
                    <span className="text-amber-500">Prepared (Not Auto-Delivered)</span>
                  </div>
                </div>
                <a
                  href={item.preparedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="shrink-0 rounded-sm bg-[#25D366]/15 px-2.5 py-1 text-[11px] font-bold text-[#15803d] hover:bg-[#25D366]/25 dark:text-[#25D366]"
                >
                  Open
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
