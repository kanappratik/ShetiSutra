"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  X,
  Search,
  Sprout,
  Cpu,
  Droplets,
  Layers,
  ShoppingBag,
  GraduationCap,
  Landmark,
  MessageSquare,
} from "lucide-react";
import { Lang, L10n, pickL10n } from "@/lib/i18n";

interface ToolItem {
  id: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: L10n;
  desc: L10n;
}

interface ToolCategory {
  id: string;
  heading: L10n;
  items: ToolItem[];
}

// Each item points cleanly to a unique destination page (zero duplicate redirects)
const TOOL_CATEGORIES: ToolCategory[] = [
  {
    id: "farm-auto",
    heading: { en: "Daily Farm Tasks & Care", hi: "दैनिक कृषि कार्य व सलाह", mr: "दैनिक शेती कामे व सल्ला" },
    items: [
      {
        id: "smart-auto",
        href: "/automation",
        icon: Cpu,
        title: { en: "Daily Farm Tasks & Calendar", hi: "दैनिक कार्य व कैलेंडर", mr: "दैनिक कामे व वेळापत्रक" },
        desc: { en: "Today's tasks, reschedule, skip & crop calendar", hi: "आज के काम, समय-बदलाव व स्वचालित कैलेंडर", mr: "आजची कामे, वेळापत्रक व ऑटोमेशन" },
      },
      {
        id: "advisory-soil",
        href: "/advisory",
        icon: Sprout,
        title: { en: "Crop & Soil Advisory", hi: "फसल व मिट्टी सलाह", mr: "पीक व माती सल्ला" },
        desc: { en: "Soil health, fertilizer & crop rotation", hi: "खाद खुराक, मिट्टी कार्ड व फसल चक्र", mr: "खत मात्रा, माती परीक्षण व पीक फेरपालट" },
      },
    ],
  },
  {
    id: "water-planting",
    heading: { en: "Water & Cultivation", hi: "सिंचाई व रोपण", mr: "पाणी व लागवड" },
    items: [
      {
        id: "irrigation-mgmt",
        href: "/irrigation",
        icon: Droplets,
        title: { en: "Irrigation Management", hi: "सिंचाई प्रबंधन", mr: "सिंचन व्यवस्थापन" },
        desc: { en: "Auto water plan & 16 irrigation methods", hi: "स्वचालित सिंचाई गणना व 16 तकनीक", mr: "पाणी गणना व १६ सिंचन पद्धती" },
      },
      {
        id: "planting-methods",
        href: "/planting",
        icon: Layers,
        title: { en: "Planting & Crop Guides", hi: "रोपण विधियाँ व फसल गाइड", mr: "लागवड पद्धती व पीक माहिती" },
        desc: { en: "12 planting spacing guides & crop manuals", hi: "12 रोपण तकनीक व 12 फसलों की जानकारी", mr: "१२ लागवड पद्धती व १२ पिकांची माहिती" },
      },
    ],
  },
  {
    id: "market-learn-govt",
    heading: { en: "Market, Learning & Schemes", hi: "बाज़ार, शिक्षा व योजनाएँ", mr: "बाजार, शिक्षण व योजना" },
    items: [
      {
        id: "mandi-rates",
        href: "/marketplace",
        icon: ShoppingBag,
        title: { en: "AI Mandi Price Check", hi: "AI मंडी भाव जाँच", mr: "AI बाजारभाव तपासणी" },
        desc: { en: "AI-predicted APMC rates, transport & best mandi (No paid API)", hi: "AI द्वारा मंडी भाव अनुमान, तुलना व परिवहन खर्च", mr: "AI आधारित बाजारभाव अंदाज, तुलना व वाहतूक खर्च" },
      },
      {
        id: "learning-hub",
        href: "/learning",
        icon: GraduationCap,
        title: { en: "Agriculture Learning Hub", hi: "कृषि लर्निंग हब", mr: "शेतीसूत्र लर्निंग हब" },
        desc: { en: "25 voice-guided farming courses", hi: "25 आवाज़-सहायक कृषि पाठ्यक्रम", mr: "२५ मराठी-हिंदी कृषी अभ्यासक्रम" },
      },
      {
        id: "govt-schemes",
        href: "/schemes",
        icon: Landmark,
        title: { en: "Government Schemes", hi: "सरकारी योजनाएँ", mr: "सरकारी योजना" },
        desc: { en: "PM-KISAN, PMFBY insurance & subsidies", hi: "पीएम-किसान, बीमा व सब्सिडी अलर्ट", mr: "पीएम-किसान, पीक विमा व अनुदान" },
      },
      {
        id: "admin-whatsapp",
        href: "/admin",
        icon: MessageSquare,
        title: { en: "Send WhatsApp Updates (+91 9359801972)", hi: "व्हाट्सएप अपडेट भेजें (+91 9359801972)", mr: "व्हॉट्सअ‍ॅप अपडेट पाठवा (+91 9359801972)" },
        desc: { en: "Official ShetiSutra sender desk to message registered users", hi: "शेतीसूत्र (+91 9359801972) से किसानों को संदेश भेजें", mr: "शेतीसूत्र (+91 9359801972) कडून शेतकऱ्यांना अपडेट पाठवा" },
      },
    ],
  },
];

export function MoreToolsModal({
  open,
  onClose,
  lang,
}: {
  open: boolean;
  onClose: () => void;
  lang: Lang;
}) {
  const [query, setQuery] = useState("");
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOOL_CATEGORIES;
    return TOOL_CATEGORIES.map((cat) => ({
      ...cat,
      items: cat.items.filter(
        (item) =>
          item.title.en.toLowerCase().includes(q) ||
          item.title.hi.toLowerCase().includes(q) ||
          item.title.mr.toLowerCase().includes(q) ||
          item.desc.en.toLowerCase().includes(q)
      ),
    })).filter((cat) => cat.items.length > 0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="More Farm Tools"
    >
      <div
        className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-md border border-[#c8ded0] bg-white text-[#0D2414] shadow-2xl dark:border-[#164028] dark:bg-[#070B08] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="border-b border-[#d1e3d6] bg-[#f4f9f5] px-5 py-3.5 dark:border-[#143B25] dark:bg-[#0A120C]">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-extrabold text-[#0D2414] dark:text-white">
              {pickL10n({ en: "More Farm Tools", hi: "अन्य कृषि सेवाएँ", mr: "इतर शेती सेवा" }, lang)}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="rounded-sm border border-[#d1e3d6] bg-white p-1.5 text-[#4b6352] transition hover:border-[#19C765] dark:border-[#143B25] dark:bg-[#050805] dark:text-[#A7B9AC]"
              aria-label="Close modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="relative mt-2.5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5e7866] dark:text-[#789582]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={pickL10n(
                { en: "Search tool...", hi: "सेवा खोजें...", mr: "सेवा शोधा..." },
                lang
              )}
              className="input h-9 min-h-0 rounded-md pl-10 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {filtered.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#5e7866] dark:text-[#789582]">
              {pickL10n({ en: "No matching tool.", hi: "कोई सेवा नहीं मिली।", mr: "सेवा सापडली नाही." }, lang)}
            </div>
          ) : (
            filtered.map((cat) => (
              <div key={cat.id} className="space-y-2">
                <h3 className="text-[11px] font-extrabold uppercase tracking-wider text-[#15803d] dark:text-[#A5F02F]">
                  {pickL10n(cat.heading, lang)}
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {cat.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        onClick={onClose}
                        className={`group flex items-center gap-3 rounded-md border p-3 transition ${
                          active
                            ? "border-[#19C765] bg-[#eef9f1] dark:border-[#A5F02F] dark:bg-[#0E1F14]"
                            : "border-[#c8ded0] bg-[#f8fcf9] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#000000] dark:hover:bg-[#0B150E]"
                        }`}
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#A5F02F] text-[#000000] shadow-sm">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-[#0D2414] dark:text-white">
                            {pickL10n(item.title, lang)}
                          </div>
                          <div className="truncate text-xs text-[#4b6352] dark:text-[#A7B9AC]">
                            {pickL10n(item.desc, lang)}
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
