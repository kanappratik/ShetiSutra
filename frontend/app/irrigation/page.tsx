"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Droplets, Radio } from "lucide-react";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, L10n, pickL10n } from "@/lib/i18n";

interface IrrigationPlan {
  crop: string;
  soil: string;
  method: string;
  areaAcres: number;
  millimetresPerDay: number;
  litersPerIrrigation: number;
  schedule: { date: string; action: string; liters: number }[];
  note: L10n;
}

interface SensorReading {
  id?: number;
  sensorId: string;
  soilMoisture: number;
  temperature?: number;
  recordedAt?: string;
}

export default function IrrigationPage() {
  const { farmer, token, lang, refreshPending } = useAuth();
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [soil, setSoil] = useState("loam");
  const [acres, setAcres] = useState(farmer?.farmAreaAcres ?? 2);
  const [method, setMethod] = useState("drip");
  const [rainMm, setRainMm] = useState(0);
  const [plan, setPlan] = useState<IrrigationPlan | null>(null);
  const [readings, setReadings] = useState<SensorReading[]>([]);
  const [sensorId, setSensorId] = useState("field-1");
  const [moisture, setMoisture] = useState(42);
  const [temp, setTemp] = useState(29);
  const [notice, setNotice] = useState("");

  const fetchPlan = async () => {
    const res = await apiRequest<IrrigationPlan>(
      `/api/irrigation/plan?crop=${crop}&soil=${soil}&acres=${acres}&method=${method}&rainMm=${rainMm}`,
      { cacheKey: "irrigation_plan" }
    );
    setPlan(res);
  };

  const fetchReadings = async () => {
    const res = await apiRequest<SensorReading[]>("/api/irrigation/readings", {
      cacheKey: "irrigation_readings",
    });
    setReadings(res);
  };

  useEffect(() => {
    if (!token) return;
    fetchPlan().catch(() => undefined);
    fetchReadings().catch(() => undefined);
  }, [token]);

  const recordSensor = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mutateWithOfflineQueue<SensorReading>(
      "/api/irrigation/readings",
      "POST",
      {
        sensorId,
        soilMoisture: moisture,
        temperature: temp,
        latitude: farmer?.latitude ?? 18.1517,
        longitude: farmer?.longitude ?? 74.5773,
      },
      `Sensor ${sensorId}: ${moisture}% moisture`
    );
    refreshPending();
    if (res.queued) {
      setNotice("Offline: Sensor reading queued and will sync when back online.");
    } else if (res.data) {
      setNotice("Sensor reading recorded.");
      setReadings((prev) => [res.data!, ...prev]);
      fetchPlan().catch(() => undefined);
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <Droplets className="mx-auto h-10 w-10 text-cyan-700" />
        <h1 className="text-lg font-bold">Smart Irrigation</h1>
        <p className="text-sm text-slate-600">Sign in to calculate water plans and log IoT soil sensors.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pickL10n({ en: "Smart Irrigation & IoT Sensors", hi: "स्मार्ट सिंचाई व सेंसर", mr: "स्मार्ट सिंचन व आयओटी सेंसर" }, lang)}
        </h1>
        <p className="text-sm text-slate-600">7-day crop water calculator & soil moisture telemetry</p>
      </div>

      <div className="card grid gap-3 sm:grid-cols-6">
        <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
          {CROPS.map((c) => (
            <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>
          ))}
        </select>
        <select className="input" value={soil} onChange={(e) => setSoil(e.target.value)}>
          <option value="loam">Loam soil</option>
          <option value="clay">Clay soil</option>
          <option value="sandy">Sandy soil</option>
        </select>
        <select className="input" value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="drip">Drip</option>
          <option value="sprinkler">Sprinkler</option>
          <option value="flood">Flood</option>
        </select>
        <input
          type="number"
          step="0.5"
          className="input"
          value={acres}
          onChange={(e) => setAcres(Number(e.target.value))}
          placeholder="Acres"
        />
        <input
          type="number"
          className="input"
          value={rainMm}
          onChange={(e) => setRainMm(Number(e.target.value))}
          placeholder="Rain mm"
        />
        <button onClick={fetchPlan} className="btn-primary">Calculate</button>
      </div>

      {plan && (
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold uppercase text-cyan-800">Daily Water Requirement</div>
              <div className="text-2xl font-bold text-slate-900">
                {plan.litersPerIrrigation.toLocaleString()} L / day ({plan.millimetresPerDay} mm/day)
              </div>
            </div>
            <p className="max-w-lg text-sm text-slate-700">{pickL10n(plan.note, lang)}</p>
          </div>

          <div className="grid gap-2 sm:grid-cols-7">
            {plan.schedule.map((d) => (
              <div
                key={d.date}
                className={`rounded-xl border p-3 text-center ${
                  d.action === "skip" ? "border-amber-200 bg-amber-50" : "border-cyan-200 bg-cyan-50/70"
                }`}
              >
                <div className="text-[11px] font-semibold text-slate-500">{d.date}</div>
                <div className="mt-1 text-xs font-bold uppercase text-slate-900">{d.action}</div>
                <div className="text-xs text-slate-700">{d.liters.toLocaleString()} L</div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={recordSensor} className="card space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Radio className="h-4 w-4 text-emerald-700" />
            Log IoT Soil Sensor Reading
          </div>
          {notice && <div className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-900">{notice}</div>}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs text-slate-500">Sensor ID</label>
              <input className="input" value={sensorId} onChange={(e) => setSensorId(e.target.value)} />
            </div>
            <div>
              <label className="text-xs text-slate-500">Moisture %</label>
              <input
                type="number"
                className="input"
                value={moisture}
                onChange={(e) => setMoisture(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="text-xs text-slate-500">Temp °C</label>
              <input
                type="number"
                className="input"
                value={temp}
                onChange={(e) => setTemp(Number(e.target.value))}
              />
            </div>
          </div>
          <button type="submit" className="btn-primary w-full">Save Sensor Reading</button>
        </form>

        <div className="card space-y-3">
          <div className="font-bold text-slate-900">Recent Sensor Readings</div>
          <div className="space-y-2 max-h-56 overflow-y-auto">
            {readings.length === 0 ? (
              <p className="text-xs text-slate-500">No readings recorded yet.</p>
            ) : (
              readings.map((r, i) => (
                <div key={r.id ?? i} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-semibold">{r.sensorId}</span>
                  <span className="font-bold text-cyan-800">{r.soilMoisture}% moisture</span>
                  <span className="text-slate-500">{r.temperature ?? "--"} °C</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
