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
  Boxes,
  ShoppingBag,
  GraduationCap,
  Landmark,
  Users,
  ShieldCheck,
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

// Each item maps cleanly 1-to-1 to a unique destination page (zero repeated modules/redirection)
const TOOL_CATEGORIES: ToolCategory[] = [
  {
    id: "farm-auto",
    heading: { en: "Automation, Soil & Stock", hi: "ऑटोमेशन, मिट्टी व स्टॉक", mr: "ऑटोमेशन, माती व साठा" },
    items: [
      {
        id: "smart-auto",
        href: "/automation",
        icon: Cpu,
        title: { en: "Daily Farm Tasks & Alerts", hi: "दैनिक कार्य व स्वचालित अलर्ट", mr: "दैनिक कामे व अलर्ट" },
        desc: { en: "Auto lifecycle tasks & deduplicated reminders", hi: "स्वचालित फसल कैलेंडर व अलर्ट", mr: "स्वयंचलित पीक वेळापत्रक व स्मरणपत्रे" },
      },
      {
        id: "advisory-soil",
        href: "/advisory",
        icon: Sprout,
        title: { en: "Soil Test Locker & Crop Care", hi: "मिट्टी रिपोर्ट लॉकर व सलाह", mr: "माती अहवाल लॉकर व सल्ला" },
        desc: { en: "Lab OCR soil records, comparison & verified NPK", hi: "OCR मिट्टी जाँच, तुलना व खाद सलाह", mr: "OCR माती तपासणी, तुलना व खत सल्ला" },
      },
      {
        id: "smart-inventory",
        href: "/inventory",
        icon: Boxes,
        title: { en: "Smart Inventory Management", hi: "स्मार्ट इन्वेंटरी प्रबंधन", mr: "स्मार्ट साठा व्यवस्थापन" },
        desc: { en: "Seeds/fertilizer stock, expiry & crop deficit alerts", hi: "बीज/खाद स्टॉक, एक्सपायरी व कम स्टॉक अलर्ट", mr: "बियाणे/खत साठा, मुदत व कमतरता अलर्ट" },
      },
      {
        id: "irrigation-mgmt",
        href: "/irrigation",
        icon: Droplets,
        title: { en: "Irrigation Management", hi: "सिंचाई प्रबंधन", mr: "सिंचन व्यवस्थापन" },
        desc: { en: "Auto water plan & 16 irrigation methods", hi: "स्वचालित सिंचाई गणना व 16 तकनीक", mr: "पाणी गणना व १६ सिंचन पद्धती" },
      },
    ],
  },
  {
    id: "community-insurance-learn",
    heading: { en: "Community, Insurance, Market & Academy", hi: "समुदाय, बीमा, बाज़ार व शिक्षा", mr: "समुदाय, विमा, बाजार व शिक्षण" },
    items: [
      {
        id: "farmer-community",
        href: "/community",
        icon: Users,
        title: { en: "Farmer Community & Experts", hi: "किसान समुदाय व विशेषज्ञ मंच", mr: "शेतकरी समुदाय व तज्ज्ञ सल्ला" },
        desc: { en: "Channels to ask experts & discuss crop problems", hi: "कृषि विशेषज्ञों से सवाल, फोटो व स्थानीय चर्चा", mr: "कृषी तज्ज्ञांना प्रश्न व शेती चर्चा गट" },
      },
      {
        id: "crop-insurance",
        href: "/insurance",
        icon: ShieldCheck,
        title: { en: "Crop Insurance & Claims", hi: "फसल बीमा व क्लेम सहायक", mr: "पीक विमा व नुकसान भरपाई" },
        desc: { en: "Store policies, loss calculator & damage photos", hi: "बीमा पॉलिसी, नुकसान गणना व क्लेम ट्रैकर", mr: "विमा पॉलिसी, नुकसान अंदाज व दावा ट्रॅकर" },
      },
      {
        id: "learning-hub",
        href: "/learning",
        icon: GraduationCap,
        title: { en: "University, 12 Planting & Playbooks", hi: "कृषि विश्वविद्यालय, 12 रोपण व गाइड", mr: "कृषी विद्यापीठ, १२ लागवड व पीक गाइड" },
        desc: { en: "Courses, 12 planting techniques & 12 playbooks in one", hi: "25 कोर्स, 12 रोपण विधियाँ व 12 फसल गाइड एक जगह", mr: "२५ अभ्यासक्रम, १२ लागवड पद्धती व १२ पीक मार्गदर्शिका" },
      },
      {
        id: "mandi-rates",
        href: "/marketplace",
        icon: ShoppingBag,
        title: { en: "AI Mandi Price Check", hi: "AI मंडी भाव जाँच", mr: "AI बाजारभाव तपासणी" },
        desc: { en: "AI APMC rates, transport & best mandi comparison", hi: "AI मंडी भाव अनुमान, तुलना व परिवहन खर्च", mr: "AI बाजारभाव अंदाज, तुलना व वाहतूक खर्च" },
      },
      {
        id: "govt-schemes",
        href: "/schemes",
        icon: Landmark,
        title: { en: "Government Schemes & Vault", hi: "सरकारी योजनाएँ व दस्तावेज़", mr: "सरकारी योजना व कागदपत्रे" },
        desc: { en: "PM-KISAN, subsidies & 1-tap OCR doc vault", hi: "पीएम-किसान, सब्सिडी व दस्तावेज़ वॉल्ट", mr: "पीएम-किसान, अनुदान व कागदपत्रे व्हॉल्ट" },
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
