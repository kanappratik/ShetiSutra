"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { LocateFixed, MapPin, Plane } from "lucide-react";
import { apiRequest, FarmerProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";
import { FarmMap, SensorPin } from "@/components/FarmMap";

export default function FarmHubPage() {
  const { farmer, token, lang, online, refreshProfile } = useAuth();
  const [lat, setLat] = useState(farmer?.latitude ?? 18.1517);
  const [lon, setLon] = useState(farmer?.longitude ?? 74.5773);
  const [acres, setAcres] = useState(farmer?.farmAreaAcres ?? 3.5);
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [sensors, setSensors] = useState<SensorPin[]>([]);
  const [ndvi, setNdvi] = useState(0.78);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!token) return;
    apiRequest<{ id: number; sensorId: string; soilMoisture: number; latitude?: number; longitude?: number }[]>(
      "/api/irrigation/readings",
      { cacheKey: "irrigation_readings" }
    )
      .then((rows) =>
        setSensors(
          rows.slice(0, 4).map((r) => ({
            id: String(r.id),
            label: r.sensorId,
            moisture: r.soilMoisture,
            lat: r.latitude ?? lat,
            lon: r.longitude ?? lon,
          }))
        )
      )
      .catch(() => undefined);
  }, [token]);

  const updateFarmLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest<FarmerProfile>("/api/auth/me", {
      method: "PUT",
      body: JSON.stringify({ latitude: lat, longitude: lon, farmAreaAcres: acres, primaryCrop: crop }),
    });
    await refreshProfile();
    setNotice("Farm GPS coordinates & crop profile saved.");
  };

  const logDronePass = async () => {
    await apiRequest("/api/analytics/events", {
      method: "POST",
      body: JSON.stringify({
        eventType: "drone",
        crop,
        severity: ndvi >= 0.7 ? "healthy" : "low",
        metricValue: ndvi,
        latitude: lat,
        longitude: lon,
        summary: `Drone survey (${acres} ac): NDVI ${ndvi}`,
        details: "Logged from GPS & Drone Hub",
      }),
    });
    setNotice(`Drone survey (NDVI ${ndvi}) logged to Farm Analytics.`);
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <MapPin className="mx-auto h-10 w-10 text-teal-700" />
        <h1 className="text-lg font-bold">GPS, Maps, IoT & Drone Hub</h1>
        <p className="text-sm text-slate-600">Sign in to manage GPS farm boundaries, IoT sensor pins, and drone telemetry.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pickL10n({ en: "GPS Map, IoT & Drone Integration", hi: "जीपीएस नक्शा, आईओटी व ड्रोन", mr: "जीपीएस नकाशा, आयओटी व ड्रोन" }, lang)}
        </h1>
        <p className="text-sm text-slate-600">Live farm plot map, field sensor pins, and drone survey telemetry</p>
      </div>

      {notice && <div className="rounded-2xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900">{notice}</div>}

      <div className="card">
        <FarmMap latitude={lat} longitude={lon} acres={acres} sensors={sensors} online={online} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={updateFarmLocation} className="card space-y-3">
          <h2 className="font-bold text-slate-900">Farm GPS & Plot Details</h2>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" step="0.0001" className="input" value={lat} onChange={(e) => setLat(Number(e.target.value))} />
            <input type="number" step="0.0001" className="input" value={lon} onChange={(e) => setLon(Number(e.target.value))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="number" step="0.5" className="input" value={acres} onChange={(e) => setAcres(Number(e.target.value))} />
            <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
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
              Detect GPS
            </button>
            <button type="submit" className="btn-primary flex-1">Save Plot</button>
          </div>
        </form>

        <div className="card space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Plane className="h-4 w-4 text-amber-600" />
            Log Drone Field Survey Telemetry
          </div>
          <p className="text-xs text-slate-600">
            Record a drone NDVI vigor observation directly into Farm Analytics, or upload aerial RGB imagery in Disease AI.
          </p>
          <div className="flex items-center gap-3">
            <input
              type="number"
              step="0.01"
              min="0.1"
              max="0.95"
              className="input"
              value={ndvi}
              onChange={(e) => setNdvi(Number(e.target.value))}
            />
            <button onClick={logDronePass} className="btn-primary whitespace-nowrap">Log Drone NDVI</button>
          </div>
          <Link href="/disease" className="btn-secondary w-full text-xs">
            Open Drone RGB Image Analyzer
          </Link>
        </div>
      </div>
    </div>
  );
}
