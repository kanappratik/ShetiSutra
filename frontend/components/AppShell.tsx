"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Sprout,
  Mic,
  Wifi,
  WifiOff,
  RefreshCw,
  LogOut,
  LogIn,
  Menu,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { Lang, pickL10n, UI_TEXT } from "@/lib/i18n";
import { VoiceAssistant } from "./VoiceAssistant";

const NAV_ITEMS = [
  { href: "/", key: "home" },
  { href: "/disease", key: "disease" },
  { href: "/advisory", key: "advisory" },
  { href: "/weather", key: "weather" },
  { href: "/irrigation", key: "irrigation" },
  { href: "/marketplace", key: "marketplace" },
  { href: "/finance", key: "finance" },
  { href: "/schemes", key: "schemes" },
  { href: "/analytics", key: "analytics" },
  { href: "/farm", key: "farm" },
  { href: "/offline", key: "offline" },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const { farmer, lang, setLang, online, pendingCount, syncNow, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncNow();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMenuOpen((v) => !v)}
              className="rounded-xl p-2 text-slate-700 hover:bg-emerald-50 lg:hidden"
              aria-label="Toggle navigation"
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-700 text-white">
                <Sprout className="h-5 w-5" />
              </div>
              <div>
                <div className="text-base font-bold leading-tight text-emerald-950">
                  {pickL10n(UI_TEXT.appName, lang)}
                </div>
                <div className="text-[11px] text-slate-500">
                  {pickL10n(UI_TEXT.tagline, lang)}
                </div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                online
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-900"
              }`}
            >
              {online ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {pickL10n(online ? UI_TEXT.online : UI_TEXT.offline, lang)}
            </span>

            {pendingCount > 0 && (
              <button
                onClick={handleSync}
                disabled={!online || syncing}
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-200 disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
                {pendingCount}
              </button>
            )}

            <button
              onClick={() => setVoiceOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <Mic className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{pickL10n(UI_TEXT.voiceAssistant, lang)}</span>
            </button>

            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="rounded-xl border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
            >
              <option value="mr">मराठी</option>
              <option value="hi">हिन्दी</option>
              <option value="en">English</option>
            </select>

            {farmer ? (
              <button
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                title={farmer.name}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{farmer.name.split(" ")[0]}</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-800/20 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50"
              >
                <LogIn className="h-3.5 w-3.5" />
                {pickL10n(UI_TEXT.signIn, lang)}
              </Link>
            )}
          </div>
        </div>

        <nav className="hidden border-t border-emerald-900/5 bg-emerald-50/40 lg:block">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-1.5">
            {NAV_ITEMS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-emerald-700 text-white"
                      : "text-slate-700 hover:bg-emerald-100/70 hover:text-emerald-950"
                  }`}
                >
                  {pickL10n(UI_TEXT.nav[item.key], lang)}
                </Link>
              );
            })}
          </div>
        </nav>

        {menuOpen && (
          <nav className="border-t border-emerald-900/10 bg-white px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {NAV_ITEMS.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className={`rounded-xl px-3 py-2 text-sm font-medium ${
                      active ? "bg-emerald-700 text-white" : "bg-emerald-50/60 text-slate-800"
                    }`}
                  >
                    {pickL10n(UI_TEXT.nav[item.key], lang)}
                  </Link>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">{children}</main>

      <VoiceAssistant open={voiceOpen} onClose={() => setVoiceOpen(false)} />
    </div>
  );
}
