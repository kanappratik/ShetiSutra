"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Sprout,
  Mic,
  WifiOff,
  LogOut,
  LogIn,
  Sun,
  Moon,
  Home,
  Camera,
  CloudSun,
  LayoutGrid,
  ArrowUpRight,
  Bell,
  UserCheck,
  User,
  ChevronDown,
  Cpu,
  ShieldCheck,
  Newspaper,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { apiRequest } from "@/lib/api";
import { Lang, pickL10n, UI_TEXT } from "@/lib/i18n";
import { KrishiChatbot } from "./KrishiChatbot";
import { VoiceAssistant } from "./VoiceAssistant";
import { MoreToolsModal } from "./MoreToolsModal";
import { LocomotiveMotionProvider } from "./LocomotiveMotionProvider";
import { LoadingSpinner } from "./ui/loading-animation";
import { Badge } from "./ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import "@/src/firebase/firebase";

const PRIMARY_NAV = [
  { href: "/", key: "home" as const, icon: Home },
  { href: "/disease", key: "disease" as const, icon: Camera },
  { href: "/weather", key: "weatherFinance" as const, icon: CloudSun },
];

interface HeaderNotif {
  id: number;
  channel: string;
  category: string;
  message: string;
  status: string;
  createdAt: string;
}

interface DailyNewsItem {
  id: string;
  category: string;
  title: string;
  summary: string;
  source: string;
  url?: string;
  publishedDate: string;
}

interface DailyNewsResponse {
  date: string;
  dateLabel: string;
  lang?: string;
  sourceType: string;
  items: DailyNewsItem[];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { farmer, token, adminSession, lang, setLang, theme, toggleTheme, online, logout, logoutAdmin } = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifs, setNotifs] = useState<HeaderNotif[]>([]);
  const [newsOpen, setNewsOpen] = useState(false);
  const [newsLoading, setNewsLoading] = useState(false);
  const [dailyNews, setDailyNews] = useState<DailyNewsResponse | null>(null);

  const fetchDailyNews = async (force = false) => {
    const todayIso = new Date().toISOString().slice(0, 10);
    if (!force && dailyNews && dailyNews.date === todayIso && dailyNews.lang === lang) return;
    setNewsLoading(true);
    try {
      const qs = new URLSearchParams({
        crop: farmer?.primaryCrop || "onion",
        district: farmer?.district || "Maharashtra",
        lang,
      });
      const res = await apiRequest<DailyNewsResponse>(`/api/advisory/news/daily?${qs.toString()}`);
      if (res && Array.isArray(res.items)) {
        setDailyNews(res);
      }
    } catch {
      // ignore if offline
    } finally {
      setNewsLoading(false);
    }
  };

  useEffect(() => {
    if (newsOpen) {
      void fetchDailyNews(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, newsOpen]);

  useEffect(() => {
    const refreshHandler = () => {
      if (!token) return;
      apiRequest<HeaderNotif[]>("/api/auth/notifications")
        .then(setNotifs)
        .catch(() => undefined);
    };
    const onOpenMore = () => setMoreOpen(true);
    const onOpenVoice = () => setVoiceOpen(true);
    window.addEventListener("shetisutra:open-more", onOpenMore);
    window.addEventListener("shetisutra:open-voice", onOpenVoice);
    window.addEventListener("shetisutra:refresh-notifs", refreshHandler);
    return () => {
      window.removeEventListener("shetisutra:open-more", onOpenMore);
      window.removeEventListener("shetisutra:open-voice", onOpenVoice);
      window.removeEventListener("shetisutra:refresh-notifs", refreshHandler);
    };
  }, [token]);

  useEffect(() => {
    if (!token) {
      setNotifs([]);
      return;
    }
    apiRequest<HeaderNotif[]>("/api/auth/notifications")
      .then(setNotifs)
      .catch(() => undefined);
  }, [token, pathname]);

  const openVoiceAssistant = () => {
    setVoiceOpen(true);
  };

  const isPrimary = PRIMARY_NAV.some((p) => p.href === pathname) || pathname === "/finance";

  return (
    <div className="min-h-screen flex flex-col pb-20 lg:pb-0">
      {/* Production Sharp Black & Emerald Header */}
      <header className="sticky top-0 z-40 border-b border-[#c8ded0] bg-white/95 backdrop-blur-md dark:border-[#164028] dark:bg-[#000000]/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 group">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#A5F02F] text-[#000000] shadow-sm transition group-hover:scale-105">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <div className="text-base font-extrabold tracking-tight leading-tight text-[#0D2414] dark:text-white">
                {pickL10n(UI_TEXT.appName, lang)}
              </div>
              <div className="hidden text-[10px] font-bold uppercase tracking-wider text-[#15803d] sm:block dark:text-[#19C765]">
                {pickL10n(UI_TEXT.tagline, lang)}
              </div>
            </div>
          </Link>

          {/* Architectural Primary Navigation */}
          <nav className="hidden items-center gap-1 rounded-md border border-[#c8ded0] bg-[#eef6f0] p-1 lg:flex dark:border-[#164028] dark:bg-[#070B08]">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || (item.href === "/weather" && pathname === "/finance");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                    active
                      ? "bg-[#A5F02F] text-[#000000] shadow-sm"
                      : "text-[#2c4734] hover:bg-white/60 hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:bg-[#0e1911] dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {pickL10n(UI_TEXT.nav[item.key], lang)}
                </Link>
              );
            })}

            <Link
              href="/ai"
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                pathname === "/ai"
                  ? "bg-[#A5F02F] text-[#000000] shadow-sm"
                  : "text-[#2c4734] hover:bg-white/60 hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:bg-[#0e1911] dark:hover:text-white"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              {pickL10n({ en: "AI Tools", hi: "AI टूल्स", mr: "AI साधने" }, lang)}
            </Link>

            <span className="mx-0.5 h-4 w-px bg-[#c8ded0] dark:bg-[#164028]" aria-hidden="true" />

            <button
              onClick={() => setMoreOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                (!isPrimary && pathname !== "/ai" && pathname !== "/profile" && pathname !== "/community" && pathname !== "/admin") || moreOpen
                  ? "bg-[#A5F02F] text-[#000000] shadow-sm"
                  : "text-[#2c4734] hover:bg-white/60 hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:bg-[#0e1911] dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              {pickL10n({ en: "More Tools", hi: "सभी सेवाएँ", mr: "सर्व सेवा" }, lang)}
            </button>
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!online && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900 dark:border dark:border-amber-500/30 dark:bg-amber-950/80 dark:text-amber-300">
                <WifiOff className="h-3 w-3" />
                <span className="hidden sm:inline">{pickL10n(UI_TEXT.offline, lang)}</span>
              </span>
            )}

            {/* Daily Agriculture News Logo Trigger in Navbar */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(false);
                  const next = !newsOpen;
                  setNewsOpen(next);
                  if (next) void fetchDailyNews();
                }}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#c3d9c9] bg-white text-[#0D2414] transition hover:border-[#19C765] dark:border-[#164028] dark:bg-[#070B08] dark:text-[#A5F02F]"
                aria-label="Open Daily Agriculture News"
                title={pickL10n({ en: "Daily Agri News", hi: "दैनिक कृषि समाचार", mr: "दैनिक शेती बातम्या" }, lang)}
              >
                <Newspaper className="h-4 w-4" />
                <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#19C765]" />
              </button>

              {newsOpen && (
                <>
                  <div
                    className="fixed inset-0 z-[60] bg-black/50 backdrop-blur-[1px]"
                    onClick={() => setNewsOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="fixed right-3 top-14 z-[70] w-[calc(100vw-1.5rem)] max-w-lg rounded-lg border border-[#c8ded0] bg-white p-4 shadow-2xl sm:right-6 dark:border-[#19C765]/50 dark:bg-[#070B08]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c8ded0] pb-2.5 dark:border-[#164028]">
                      <div className="flex flex-wrap items-center gap-2">
                        <Newspaper className="h-4 w-4 text-[#19C765]" />
                        <span className="text-xs font-extrabold text-[#0D2414] dark:text-white">
                          {pickL10n({ en: "Daily Agri News", hi: "दैनिक कृषि समाचार", mr: "दैनिक शेती बातम्या" }, lang)}
                        </span>
                        <Badge variant="default">
                          {dailyNews?.dateLabel || new Date().toLocaleDateString()}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void fetchDailyNews(true)}
                          disabled={newsLoading}
                          className="inline-flex items-center gap-1 rounded-sm border border-[#164028] bg-[#000000] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F] hover:border-[#A5F02F]"
                        >
                          <RefreshCw className={`h-3 w-3 ${newsLoading ? "animate-spin" : ""}`} />
                          {pickL10n({ en: "Refresh", hi: "ताज़ा करें", mr: "ताज्या करा" }, lang)}
                        </button>
                        <button
                          type="button"
                          onClick={() => setNewsOpen(false)}
                          className="rounded-sm border border-[#164028] bg-[#000000] px-2 py-0.5 text-[10px] font-bold text-[#C4D6CA] hover:text-white"
                        >
                          {pickL10n({ en: "Close", hi: "बंद करें", mr: "बंद करा" }, lang)}
                        </button>
                      </div>
                    </div>

                    <div className="mt-2.5 max-h-[65vh] space-y-2.5 overflow-y-auto pr-1">
                      {newsLoading ? (
                        <LoadingSpinner
                          compact
                          label={pickL10n(
                            {
                              en: "Loading today's agriculture news...",
                              hi: "आज के कृषि समाचार लोड हो रहे हैं...",
                              mr: "आजच्या शेती बातम्या लोड होत आहेत...",
                            },
                            lang
                          )}
                        />
                      ) : !dailyNews || dailyNews.items.length === 0 ? (
                        <p className="py-6 text-center text-xs text-[#4b6352] dark:text-[#8aa393]">
                          {pickL10n(
                            {
                              en: "No agriculture news loaded yet.",
                              hi: "अभी कोई समाचार उपलब्ध नहीं है।",
                              mr: "सध्या कोणतीही बातमी उपलब्ध नाही.",
                            },
                            lang
                          )}
                        </p>
                      ) : (
                        dailyNews.items.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-md border border-[#c8ded0] bg-[#f4f8f5] p-3 text-xs dark:border-[#164028] dark:bg-[#000000]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-sm bg-[#A5F02F] px-1.5 py-0.5 text-[10px] font-bold text-[#000000]">
                                {item.category}
                              </span>
                              <span className="text-[10px] text-[#789582]">{item.publishedDate}</span>
                            </div>
                            <div className="mt-1.5 font-extrabold text-[#0D2414] dark:text-white">
                              {item.title}
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#36503e] dark:text-[#C4D6CA]">
                              {item.summary}
                            </p>
                            <div className="mt-2 flex items-center justify-between text-[10px] text-[#789582]">
                              <span>{item.source}</span>
                              {item.url && (
                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-0.5 font-bold text-[#19C765] hover:underline dark:text-[#A5F02F]"
                                >
                                  {pickL10n({ en: "Read", hi: "पढ़ें", mr: "वाचा" }, lang)}
                                  <ArrowUpRight className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Notification Center Bell & Fixed High-Z Popup Panel (always clickable) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNewsOpen(false);
                  const next = !notifOpen;
                  setNotifOpen(next);
                  if (next && token) {
                    apiRequest<HeaderNotif[]>("/api/auth/notifications")
                      .then(setNotifs)
                      .catch(() => undefined);
                  }
                }}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#c3d9c9] bg-white text-[#0D2414] transition hover:border-[#19C765] dark:border-[#164028] dark:bg-[#070B08] dark:text-[#A5F02F]"
                aria-label="Open Notifications Panel"
                title={pickL10n({ en: "Notifications", hi: "सूचनाएँ", mr: "सूचना" }, lang)}
              >
                <Bell className="h-4 w-4" />
                {notifs.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-sm bg-[#A5F02F] px-1 text-[10px] font-bold text-[#000000]">
                    {Math.min(notifs.length, 9)}
                  </span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    className="fixed inset-0 z-[60] bg-black/40"
                    onClick={() => setNotifOpen(false)}
                    aria-hidden="true"
                  />
                  <div className="fixed right-3 top-14 z-[70] w-[calc(100vw-1.5rem)] max-w-sm rounded-md border border-[#c8ded0] bg-white p-3.5 shadow-2xl sm:right-6 dark:border-[#19C765]/50 dark:bg-[#070B08]">
                    <div className="flex items-center justify-between border-b border-[#c8ded0] pb-2 dark:border-[#164028]">
                      <span className="text-xs font-extrabold text-[#0D2414] dark:text-white">
                        {pickL10n({ en: "Notifications", hi: "सूचनाएँ", mr: "सूचना" }, lang)} ({notifs.length})
                      </span>
                      <div className="flex items-center gap-2">
                        {token && (
                          <button
                            type="button"
                            onClick={() => {
                              apiRequest<HeaderNotif[]>("/api/auth/notifications")
                                .then(setNotifs)
                                .catch(() => undefined);
                            }}
                            className="rounded-sm border border-[#164028] bg-[#000000] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F] hover:border-[#A5F02F]"
                          >
                            {pickL10n({ en: "Refresh", hi: "ताज़ा करें", mr: "ताज्या करा" }, lang)}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="rounded-sm border border-[#164028] bg-[#000000] px-2 py-0.5 text-[10px] font-bold text-[#C4D6CA] hover:text-white"
                          aria-label="Close notifications"
                        >
                          {pickL10n({ en: "Close", hi: "बंद करें", mr: "बंद करा" }, lang)}
                        </button>
                      </div>
                    </div>
                    <div className="mt-2.5 max-h-72 space-y-2 overflow-y-auto pr-1">
                      {!token ? (
                        <div className="space-y-2 py-4 text-center">
                          <p className="text-xs text-[#4b6352] dark:text-[#A7B9AC]">
                            {pickL10n(
                              {
                                en: "Sign in or register to receive OTPs, weather alerts, and farm updates.",
                                hi: "OTP, मौसम अलर्ट और खेती अपडेट पाने के लिए लॉगिन करें।",
                                mr: "OTP, हवामान अलर्ट आणि शेती माहिती मिळवण्यासाठी लॉगिन करा.",
                              },
                              lang
                            )}
                          </p>
                          <Link
                            href="/login"
                            onClick={() => setNotifOpen(false)}
                            className="btn-lime min-h-0 inline-flex px-4 py-1.5 text-xs"
                          >
                            {pickL10n({ en: "Login / Register", hi: "लॉगिन / रजिस्टर", mr: "लॉगिन / नोंदणी" }, lang)}
                          </Link>
                        </div>
                      ) : notifs.length === 0 ? (
                        <p className="py-4 text-center text-xs text-[#4b6352] dark:text-[#8aa393]">
                          {pickL10n({ en: "No alerts recorded yet.", hi: "अभी कोई अलर्ट नहीं है।", mr: "अद्याप कोणतीही सूचना नाही." }, lang)}
                        </p>
                      ) : (
                        notifs.slice(0, 10).map((n) => (
                          <div
                            key={n.id}
                            className="rounded-sm border border-[#c8ded0] bg-[#f4f8f5] p-2.5 text-xs dark:border-[#164028] dark:bg-[#000000]"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="rounded-sm bg-[#A5F02F] px-1.5 py-0.5 text-[10px] font-bold text-[#000000]">
                                {n.channel} • {n.category}
                              </span>
                              <span
                                className={`font-mono text-[10px] font-bold ${
                                  n.status === "SENT_LIVE" ? "text-[#19C765]" : "text-amber-400"
                                }`}
                              >
                                {n.status}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-[#0D2414] dark:text-[#C4D6CA]">
                              {n.message}
                            </p>
                            <div className="mt-1 text-[10px] text-[#4b6352] dark:text-[#789582]">
                              {new Date(n.createdAt).toLocaleString()}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Separate Voice Bot Trigger (Dedicated Mic Assistant) */}
            <button
              onClick={openVoiceAssistant}
              className="inline-flex h-9 items-center gap-2 rounded-md bg-[#A5F02F] pl-3 pr-1.5 text-xs font-bold text-[#000000] shadow-sm transition hover:bg-[#b7f655]"
              aria-label="Open Voice Assistant"
            >
              <Mic className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {pickL10n({ en: "Voice Bot", hi: "आवाज़ बॉट", mr: "आवाज बॉट" }, lang)}
              </span>
              <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#000000] text-white">
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </button>

            <button
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#c3d9c9] bg-white text-[#0D2414] transition hover:border-[#19C765] dark:border-[#164028] dark:bg-[#070B08] dark:text-[#A5F02F]"
              aria-label="Toggle Light/Dark theme"
              title={theme === "dark" ? "Switch to White & Green mode" : "Switch to Black & Green Dark mode"}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <select
              aria-label="Language"
              value={lang}
              onChange={(e) => setLang(e.target.value as Lang)}
              className="h-9 rounded-md border border-[#c3d9c9] bg-white px-2 text-xs font-bold text-[#0D2414] outline-none focus:border-[#19C765] dark:border-[#164028] dark:bg-[#070B08] dark:text-white"
            >
              <option value="mr">मराठी</option>
              <option value="hi">हिन्दी</option>
              <option value="en">EN</option>
            </select>

            {adminSession ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#19C765]/50 bg-white px-2.5 text-xs font-bold text-[#0D2414] transition hover:border-[#A5F02F] dark:bg-[#070B08] dark:text-[#A5F02F]"
                    title="Admin Account Menu"
                    aria-label="Account menu"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-[#19C765]" />
                    <span className="hidden sm:inline">{adminSession.name.split(" ")[0]}</span>
                    <ChevronDown className="h-3 w-3 opacity-75" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel className="flex flex-col gap-0.5">
                    <span className="text-xs font-extrabold text-[#0D2414] dark:text-white">{adminSession.name}</span>
                    <span className="text-[10px] font-semibold text-[#19C765]">
                      {pickL10n({ en: "Admin Account", hi: "एडमिन खाता", mr: "अॅडमिन खाते" }, lang)}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => router.push("/profile")}>
                    <User className="h-3.5 w-3.5 text-[#19C765]" />
                    <span>{pickL10n({ en: "View Profile", hi: "प्रोफ़ाइल देखें", mr: "प्रोफाइल पहा" }, lang)}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      logoutAdmin();
                      router.push("/login");
                    }}
                    className="text-rose-600 focus:text-rose-500 dark:text-rose-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{pickL10n({ en: "Log out", hi: "लॉग आउट", mr: "लॉग आऊट" }, lang)}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : farmer ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#c3d9c9] bg-white px-2.5 text-xs font-semibold text-[#0D2414] transition hover:border-[#19C765] dark:border-[#164028] dark:bg-[#070B08] dark:text-white"
                    title="Farmer Account Menu"
                    aria-label="Account menu"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-[#19C765]" />
                    <span className="hidden sm:inline">{farmer.name.split(" ")[0]}</span>
                    <ChevronDown className="h-3 w-3 opacity-75" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel className="flex flex-col gap-0.5">
                    <span className="text-xs font-extrabold text-[#0D2414] dark:text-white">{farmer.name}</span>
                    <span className="text-[10px] font-semibold text-[#789582]">
                      {farmer.district || pickL10n({ en: "ShetiSutra Farmer", hi: "शेतीसूत्र किसान", mr: "शेतीसूत्र शेतकरी" }, lang)}
                    </span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => router.push("/profile")}>
                    <User className="h-3.5 w-3.5 text-[#19C765]" />
                    <span>{pickL10n({ en: "View Profile", hi: "प्रोफ़ाइल देखें", mr: "प्रोफाइल पहा" }, lang)}</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      logout();
                      router.push("/login");
                    }}
                    className="text-rose-600 focus:text-rose-500 dark:text-rose-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>{pickL10n({ en: "Log out", hi: "लॉग आउट", mr: "लॉग आऊट" }, lang)}</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                href="/login"
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#c3d9c9] bg-white px-3 text-xs font-bold text-[#0D2414] hover:border-[#19C765] dark:border-[#164028] dark:bg-[#070B08] dark:text-[#A5F02F]"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{pickL10n(UI_TEXT.signIn, lang)}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <MoreToolsModal open={moreOpen} onClose={() => setMoreOpen(false)} lang={lang} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-4 pb-8">
        <LocomotiveMotionProvider>{children}</LocomotiveMotionProvider>
      </main>

      {/* Site Trademark Footer */}
      <footer className="mt-auto border-t border-[#c8ded0] bg-white/85 pb-28 pt-5 text-xs text-[#36503e] lg:pb-12 dark:border-[#164028] dark:bg-[#030604] dark:text-[#98B4A0]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-sm bg-[#A5F02F] text-[#050805]">
              <Sprout className="h-3.5 w-3.5" />
            </span>
            <span className="font-extrabold tracking-tight text-[#0D2414] dark:text-white">
              {pickL10n(UI_TEXT.appName, lang)}™
            </span>
            <span className="text-[#789582]">×</span>
            <span className="rounded-sm border border-[#19C765]/40 bg-[#eef6f0] px-2 py-0.5 font-extrabold tracking-tight text-[#15803d] dark:bg-[#08170D] dark:text-[#A5F02F]">
              kanappratik™
            </span>
          </div>

          <div className="text-center text-[11px] sm:text-right">
            <span className="font-semibold text-[#0D2414] dark:text-[#C4D6CA]">
              © {new Date().getFullYear()} ShetiSutra™ &amp; kanappratik™.
            </span>{" "}
            <span>
              {pickL10n(
                {
                  en: "All rights reserved.",
                  hi: "सर्वाधिकार सुरक्षित।",
                  mr: "सर्व हक्क राखीव.",
                },
                lang
              )}
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-[#c8ded0] bg-white lg:hidden dark:border-[#164028] dark:bg-[#000000]">
        <div className="grid grid-cols-5 px-1 py-1.5">
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href === "/weather" && pathname === "/finance");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-sm py-1.5 text-[11px] font-semibold transition ${
                  active ? "text-[#15803d] dark:text-[#A5F02F]" : "text-[#4b6352] dark:text-[#8aa393]"
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-[68px]">{pickL10n(UI_TEXT.nav[item.key], lang)}</span>
              </Link>
            );
          })}
          <Link
            href="/ai"
            className={`flex flex-col items-center justify-center gap-0.5 rounded-sm py-1.5 text-[11px] font-semibold transition ${
              pathname === "/ai" ? "text-[#15803d] dark:text-[#A5F02F]" : "text-[#4b6352] dark:text-[#8aa393]"
            }`}
          >
            <Cpu className="h-5 w-5" />
            <span>{pickL10n({ en: "AI Tools", hi: "AI टूल्स", mr: "AI साधने" }, lang)}</span>
          </Link>
          <button
            onClick={() => setMoreOpen(true)}
            className={`flex flex-col items-center justify-center gap-0.5 rounded-sm py-1.5 text-[11px] font-semibold transition ${
              !isPrimary ? "text-[#15803d] dark:text-[#A5F02F]" : "text-[#4b6352] dark:text-[#8aa393]"
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span>{pickL10n({ en: "Tools", hi: "सेवाएँ", mr: "सेवा" }, lang)}</span>
          </button>
        </div>
      </nav>

      <VoiceAssistant open={voiceOpen} onClose={() => setVoiceOpen(false)} />
      <KrishiChatbot />
    </div>
  );
}
