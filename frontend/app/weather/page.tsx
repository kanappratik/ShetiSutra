"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CloudSun, AlertTriangle, Volume2, LocateFixed } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";
import { speakText } from "@/components/VoiceAssistant";

interface ForecastDay {
  date: string;
  tempMax: number;
  tempMin: number;
  rainMm: number;
  label: L10n;
}

interface WeatherResponse {
  latitude: number;
  longitude: number;
  crop: string;
  source: string;
  days: ForecastDay[];
  alerts: { level: string; text: L10n }[];
  cropAdvice: L10n;
  voice: L10n;
}

export default function WeatherPage() {
  const { farmer, token, lang } = useAuth();
  const [lat, setLat] = useState(farmer?.latitude ?? 18.1517);
  const [lon, setLon] = useState(farmer?.longitude ?? 74.5773);
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [data, setData] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(false);

  const loadWeather = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<WeatherResponse>(
        `/api/weather/forecast?latitude=${lat}&longitude=${lon}&crop=${crop}`,
        { cacheKey: "weather" }
      );
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadWeather().catch(() => undefined);
  }, [token]);

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <CloudSun className="mx-auto h-10 w-10 text-sky-600" />
        <h1 className="text-lg font-bold">Weather Forecasting</h1>
        <p className="text-sm text-slate-600">Sign in to view 7-day GPS forecasts and crop weather alerts.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickL10n({ en: "Weather Forecasting & Alerts", hi: "मौसम पूर्वानुमान व अलर्ट", mr: "हवामान अंदाज आणि इशारे" }, lang)}
          </h1>
          <p className="text-sm text-slate-600">Open-Meteo live GPS forecast with seasonal offline fallback</p>
        </div>
        {data && (
          <button onClick={() => speakText(pickL10n(data.voice, lang), lang)} className="btn-secondary text-xs">
            <Volume2 className="h-4 w-4" />
            Listen Forecast
          </button>
        )}
      </div>

      <div className="card grid gap-3 sm:grid-cols-5">
        <input
          type="number"
          step="0.0001"
          className="input"
          value={lat}
          onChange={(e) => setLat(Number(e.target.value))}
          placeholder="Latitude"
        />
        <input
          type="number"
          step="0.0001"
          className="input"
          value={lon}
          onChange={(e) => setLon(Number(e.target.value))}
          placeholder="Longitude"
        />
        <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
          {CROPS.map((c) => (
            <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>
          ))}
        </select>
        <button
          type="button"
          onClick={() =>
            navigator.geolocation?.getCurrentPosition((p) => {
              setLat(Number(p.coords.latitude.toFixed(4)));
              setLon(Number(p.coords.longitude.toFixed(4)));
            })
          }
          className="btn-secondary text-xs"
        >
          <LocateFixed className="h-4 w-4" />
          GPS
        </button>
        <button onClick={loadWeather} disabled={loading} className="btn-primary">
          {loading ? "Loading..." : "Update"}
        </button>
      </div>

      {data && (
        <>
          {data.alerts?.length > 0 && (
            <div className="space-y-2">
              {data.alerts.map((alert, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
                >
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                  <div className="text-sm font-medium">{pickL10n(alert.text, lang)}</div>
                </div>
              ))}
            </div>
          )}

          <div className="card bg-sky-50/60">
            <div className="text-xs font-bold uppercase text-sky-900">
              Crop Advice ({data.crop} • Source: {data.source})
            </div>
            <p className="mt-1 text-sm text-slate-800">{pickL10n(data.cropAdvice, lang)}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {data.days.map((day) => (
              <div key={day.date} className="card p-4 text-center space-y-1.5">
                <div className="text-xs font-semibold text-slate-500">{day.date}</div>
                <div className="text-sm font-bold text-sky-900">{pickL10n(day.label, lang)}</div>
                <div className="text-lg font-bold text-slate-900">
                  {day.tempMax}° / {day.tempMin}°
                </div>
                <div className="text-xs font-medium text-sky-700">Rain: {day.rainMm} mm</div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
