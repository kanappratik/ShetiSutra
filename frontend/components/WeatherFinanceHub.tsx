"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CloudSun, AlertTriangle, Volume2, LocateFixed, CheckCircle2, Search, MapPin, IndianRupee } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";
import { FinanceSection } from "@/components/FinanceSection";

interface ForecastDay {
  date: string;
  tempMax: number;
  tempMin: number;
  rainMm: number;
  rainProbPct?: number;
  humidityPct?: number;
  windKmh?: number;
  label: L10n;
}

interface WeatherResponse {
  latitude: number;
  longitude: number;
  locationName?: string;
  crop: string;
  source: string;
  fetchedAt?: string;
  current?: {
    tempC: number;
    humidityPct: number;
    windKmh: number;
    rainMm: number;
    label: L10n;
  };
  days: ForecastDay[];
  alerts: { level: string; text: L10n }[];
  sprayWindow?: {
    suitable: boolean;
    windKmh: number;
    rainProbPct: number;
    advice: L10n;
  };
  cropAdvice: L10n;
  voice: L10n;
}

const QUICK_CITIES = ["Baramati", "Pune", "Nashik", "Sangli", "Kolhapur", "Nagpur", "Solapur", "Latur"];

export function WeatherFinanceHub({ initialTab = "weather" }: { initialTab?: "weather" | "finance" }) {
  const { farmer, token, lang } = useAuth();
  const [hubTab, setHubTab] = useState<"weather" | "finance">(initialTab);
  const [locationQuery, setLocationQuery] = useState(farmer?.district || farmer?.village || "Pune");
  const [lat, setLat] = useState(farmer?.latitude ?? 18.1517);
  const [lon, setLon] = useState(farmer?.longitude ?? 74.5773);
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [data, setData] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadWeatherByCoords = async (targetLat = lat, targetLon = lon, targetCrop = crop) => {
    setLoading(true);
    try {
      const res = await apiRequest<WeatherResponse>(
        `/api/weather/forecast?latitude=${targetLat}&longitude=${targetLon}&crop=${targetCrop}`,
        { cacheKey: "weather" }
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  const searchLocationWeather = async (targetCity = locationQuery, targetCrop = crop) => {
    const clean = targetCity.trim();
    if (!clean) return loadWeatherByCoords(lat, lon, targetCrop);
    setLoading(true);
    try {
      const res = await apiRequest<WeatherResponse>(
        `/api/weather/search?location=${encodeURIComponent(clean)}&crop=${encodeURIComponent(targetCrop)}`
      );
      setData(res);
      if (typeof res.latitude === "number") setLat(res.latitude);
      if (typeof res.longitude === "number") setLon(res.longitude);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (t === "finance" || t === "weather") setHubTab(t);
    }
  }, []);

  useEffect(() => {
    if (!token) return;
    const savedCrop = farmer?.primaryCrop || "onion";
    setCrop(savedCrop);
    if (farmer?.district || farmer?.village) {
      const place = farmer.village || farmer.district || "Pune";
      setLocationQuery(place);
      searchLocationWeather(place, savedCrop).catch(() => undefined);
    } else {
      const savedLat = farmer?.latitude ?? 18.1517;
      const savedLon = farmer?.longitude ?? 74.5773;
      setLat(savedLat);
      setLon(savedLon);
      loadWeatherByCoords(savedLat, savedLon, savedCrop).catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, farmer?.district, farmer?.village, farmer?.primaryCrop]);

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg space-y-3 text-center">
        <CloudSun className="mx-auto h-10 w-10 text-sky-500" />
        <h1 className="text-lg font-bold text-[#0D2414] dark:text-white">
          {pickL10n({ en: "Weather & Finance Hub", hi: "मौसम व कृषि वित्त", mr: "हवामान व शेती हिशोब" }, lang)}
        </h1>
        <p className="text-xs text-[#36503e] dark:text-[#A7B9AC]">
          Sign in to view live location weather, spray windows, bill scanning, and farm profit tracking.
        </p>
        <Link href="/login" className="btn-lime inline-flex w-full justify-center">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Merged Hub Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-md border border-[#c8ded0] bg-[#eef6f0] p-1.5 dark:border-[#164028] dark:bg-[#070B08]">
        <button
          type="button"
          onClick={() => setHubTab("weather")}
          className={`inline-flex items-center justify-center gap-2 rounded-sm py-2.5 text-xs font-extrabold transition ${
            hubTab === "weather"
              ? "bg-[#A5F02F] text-black shadow-sm"
              : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
          }`}
        >
          <CloudSun className="h-4 w-4" />
          {pickL10n({ en: "Weather & Spray Window", hi: "मौसम व छिड़काव", mr: "हवामान व फवारणी" }, lang)}
        </button>
        <button
          type="button"
          onClick={() => setHubTab("finance")}
          className={`inline-flex items-center justify-center gap-2 rounded-sm py-2.5 text-xs font-extrabold transition ${
            hubTab === "finance"
              ? "bg-[#A5F02F] text-black shadow-sm"
              : "text-[#36503e] hover:text-[#0D2414] dark:text-[#C4D6CA] dark:hover:text-white"
          }`}
        >
          <IndianRupee className="h-4 w-4" />
          {pickL10n({ en: "Finance & Bills Ledger", hi: "वित्त व बिल खाता", mr: "हिशोब व बिले" }, lang)}
        </button>
      </div>

      {hubTab === "finance" ? (
        <FinanceSection />
      ) : (
        <>
          <section className="relative overflow-hidden rounded-md border border-[#164028] bg-black p-5 text-white shadow-lg sm:p-6">
            <img
              src="/images/module-weather.jpg"
              alt="Smart agriculture weather monitoring station"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/95 via-black/80 to-black/40" />
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#19C765]/50 bg-[#050805] px-2.5 py-1 text-[11px] font-bold text-[#A5F02F]">
                  <MapPin className="h-3.5 w-3.5" />
                  {data?.locationName || `${lat.toFixed(2)}, ${lon.toFixed(2)}`}
                </span>
                <h1 className="mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">
                  {pickL10n({ en: "Weather Forecasting & Spray Window", hi: "मौसम पूर्वानुमान व छिड़काव सलाह", mr: "हवामान अंदाज आणि फवारणी सल्ला" }, lang)}
                </h1>
                <p className="text-xs text-[#C4D6CA]">
                  {data ? `Source: ${data.source} • Updated: ${data.fetchedAt ? new Date(data.fetchedAt).toLocaleTimeString() : "now"}` : "Enter any village, town, or district name"}
                </p>
              </div>
              {data && (
                <button onClick={() => speakText(pickL10n(data.voice, lang), lang)} className="btn-lime min-h-0 px-3.5 py-2 text-xs">
                  <Volume2 className="h-4 w-4" />
                  {pickL10n({ en: "Listen Forecast", hi: "मौसम सुनें", mr: "अंदाज ऐका" }, lang)}
                </button>
              )}
            </div>
          </section>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void searchLocationWeather();
            }}
            className="card space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-12 items-end">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-[11px] font-bold text-[#4b6352] dark:text-[#A7B9AC]">
                  {pickL10n({ en: "Enter Location (Village / Taluka / City)", hi: "स्थान दर्ज करें (गाँव / तहसील / शहर)", mr: "ठिकाण टाका (गाव / तालुका / शहर)" }, lang)}
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#789582]" />
                  <input
                    className="input pl-9 text-xs"
                    value={locationQuery}
                    onChange={(e) => setLocationQuery(e.target.value)}
                    placeholder="e.g. Sangli, Nashik, Baramati, Nagpur..."
                  />
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold text-[#4b6352] dark:text-[#A7B9AC]">
                  {pickL10n({ en: "Crop", hi: "फसल", mr: "पीक" }, lang)}
                </label>
                <select className="input text-xs" value={crop} onChange={(e) => setCrop(e.target.value)}>
                  {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
                </select>
              </div>

              <div className="sm:col-span-2">
                <button type="submit" disabled={loading} className="btn-lime h-10 w-full text-xs">
                  <Search className="h-3.5 w-3.5" />
                  {loading ? "Loading..." : pickL10n({ en: "Get Weather", hi: "मौसम देखें", mr: "हवामान पहा" }, lang)}
                </button>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={() =>
                    navigator.geolocation?.getCurrentPosition((p) => {
                      const nextLat = Number(p.coords.latitude.toFixed(4));
                      const nextLon = Number(p.coords.longitude.toFixed(4));
                      setLat(nextLat);
                      setLon(nextLon);
                      setLocationQuery(`${nextLat}, ${nextLon}`);
                      loadWeatherByCoords(nextLat, nextLon, crop);
                    })
                  }
                  className="btn-secondary h-10 w-full text-xs"
                >
                  <LocateFixed className="h-4 w-4 text-[#A5F02F]" />
                  Use GPS
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-[#789582]">Quick Regions:</span>
              {QUICK_CITIES.map((city) => (
                <button
                  key={city}
                  type="button"
                  onClick={() => {
                    setLocationQuery(city);
                    void searchLocationWeather(city, crop);
                  }}
                  className="rounded-sm border border-[#163621] bg-[#070B08] px-2.5 py-0.5 font-semibold text-[#C4D6CA] hover:border-[#A5F02F] hover:text-[#A5F02F] transition"
                >
                  {city}
                </button>
              ))}
            </div>
          </form>

          {data && (
            <>
              {data.current && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="card flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold uppercase text-[#19C765]">
                        {pickL10n({ en: "Current Weather", hi: "वर्तमान मौसम", mr: "सद्य हवामान" }, lang)}
                      </div>
                      <div className="mt-1 text-3xl font-bold text-[#0D2414] dark:text-white">{data.current.tempC}°C</div>
                      <div className="text-sm text-[#4b6352] dark:text-[#A7B9AC]">{pickL10n(data.current.label, lang)}</div>
                    </div>
                    <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                      <div className="rounded-md border border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08] px-3 py-2">
                        <div className="text-[#789582]">Humidity</div>
                        <div className="font-bold text-[#0D2414] dark:text-white">{data.current.humidityPct}%</div>
                      </div>
                      <div className="rounded-md border border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08] px-3 py-2">
                        <div className="text-[#789582]">Wind</div>
                        <div className="font-bold text-[#0D2414] dark:text-white">{data.current.windKmh} km/h</div>
                      </div>
                      <div className="rounded-md border border-[#163621] bg-[#f4f9f5] dark:bg-[#070B08] px-3 py-2">
                        <div className="text-[#789582]">Rain</div>
                        <div className="font-bold text-[#0D2414] dark:text-white">{data.current.rainMm} mm</div>
                      </div>
                    </div>
                  </div>

                  {data.sprayWindow && (
                    <div
                      className={`card flex items-start gap-3 ${
                        data.sprayWindow.suitable ? "border-emerald-500/40 bg-emerald-950/20" : "border-amber-500/40 bg-amber-950/20"
                      }`}
                    >
                      {data.sprayWindow.suitable ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#A5F02F]" />
                      ) : (
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                      )}
                      <div>
                        <div className="text-xs font-bold uppercase text-white">
                          {pickL10n({ en: "Spray Recommendation", hi: "छिड़काव सलाह", mr: "फवारणी सल्ला" }, lang)} (Wind {data.sprayWindow.windKmh} km/h • Rain {data.sprayWindow.rainProbPct}%)
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#C4D6CA]">{pickL10n(data.sprayWindow.advice, lang)}</p>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {data.alerts?.length > 0 && (
                <div className="space-y-2">
                  {data.alerts.map((alert, i) => (
                    <div key={i} className="flex items-start gap-3 rounded-md border border-amber-500/40 bg-amber-950/30 p-3.5 text-amber-200">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                      <div className="text-xs font-semibold">{pickL10n(alert.text, lang)}</div>
                    </div>
                  ))}
                </div>
              )}

              <div className="card-soft">
                <div className="text-xs font-bold uppercase text-[#15803d] dark:text-[#A5F02F]">
                  {pickL10n({ en: `Farming Suggestion (${data.crop})`, hi: `कृषि सलाह (${data.crop})`, mr: `पीक सल्ला (${data.crop})` }, lang)}
                </div>
                <p className="mt-1 text-xs text-[#0D2414] dark:text-white">{pickL10n(data.cropAdvice, lang)}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
                {data.days.map((day) => (
                  <div key={day.date} className="card p-3.5 text-center space-y-1">
                    <div className="text-[11px] font-semibold text-[#789582]">{day.date}</div>
                    <div className="text-xs font-bold text-[#19C765]">{pickL10n(day.label, lang)}</div>
                    <div className="text-base font-bold text-[#0D2414] dark:text-white">{day.tempMax}° / {day.tempMin}°</div>
                    <div className="text-[11px] text-sky-400">
                      Rain: {day.rainMm} mm ({day.rainProbPct ?? 0}%)
                    </div>
                    <div className="text-[11px] text-[#789582]">
                      RH {day.humidityPct ?? "--"}% • {day.windKmh ?? "--"} km/h
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
