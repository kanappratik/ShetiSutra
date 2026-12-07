"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Download, Smartphone, X } from "lucide-react";
import { Lang, pickL10n } from "@/lib/i18n";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function DownloadAppBanner({ lang }: { lang: Lang }) {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowGuide(false);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if (window.matchMedia?.("(display-mode: standalone)")?.matches) {
      setInstalled(true);
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const triggerInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      if (res.outcome === "accepted") {
        setInstalled(true);
        setDeferredPrompt(null);
        return;
      }
    }
    setShowGuide(true);
  };

  return (
    <section
      id="download-app"
      className="module-card-hover overflow-hidden rounded-md border border-[#19C765]/50 bg-gradient-to-r from-[#06150b] via-[#050805] to-[#0b1f13] p-4 text-white shadow-lg sm:px-6 sm:py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-sm border border-[#19C765]/50 hidden sm:block">
            <img
              src="/images/module-schemes.jpg"
              alt="ShetiSutra App"
              className="h-full w-full object-cover"
            />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-sm bg-[#A5F02F] px-2 py-0.5 text-[10px] font-black uppercase text-black">
                <Smartphone className="h-3 w-3" />
                Free Phone App
              </span>
              <span className="text-[11px] font-semibold text-[#19C765]">Offline • Marathi/Hindi Voice • No Ads</span>
            </div>
            <h2 className="text-base font-extrabold text-white sm:text-lg">
              {pickL10n(
                {
                  en: "Install ShetiSutra App — Weather, AI Mandi & Crop Doctor in 1 Tap",
                  hi: "शेतीसूत्र ऐप इंस्टॉल करें — मौसम, मंडी भाव व रोग जाँच जेब में",
                  mr: "शेतीसूत्र अ‍ॅप इंस्टॉल करा — हवामान, बाजारभाव व रोग तपासणी एका क्लिकवर",
                },
                lang
              )}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void triggerInstall()}
          className="btn-lime h-10 shrink-0 px-4 text-xs font-extrabold shadow-md"
        >
          {installed ? <CheckCircle2 className="h-4 w-4" /> : <Download className="h-4 w-4" />}
          {installed
            ? pickL10n({ en: "Install Steps", hi: "इंस्टॉल गाइड", mr: "इंस्टॉल माहिती" }, lang)
            : pickL10n({ en: "Download App (<2 MB)", hi: "ऐप डाउनलोड करें", mr: "अ‍ॅप डाउनलोड करा" }, lang)}
        </button>
      </div>

      {showGuide && (
        <div className="mt-3 rounded-sm border border-[#19C765]/40 bg-black/80 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#A5F02F]">Quick Add to Home Screen:</span>
            <button type="button" onClick={() => setShowGuide(false)} className="text-[#8aa393] hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-1.5 grid gap-1.5 sm:grid-cols-3 text-[11px] text-[#C4D6CA]">
            <div><strong>Android Chrome:</strong> Menu (⋮) → Install app</div>
            <div><strong>iPhone Safari:</strong> Share → Add to Home Screen</div>
            <div><strong>Desktop:</strong> Click Install icon in URL bar</div>
          </div>
        </div>
      )}
    </section>
  );
}
