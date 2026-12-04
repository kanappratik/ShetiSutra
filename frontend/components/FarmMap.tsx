"use client";

import React from "react";
import { MapPin, Radio, Plane } from "lucide-react";

export interface SensorPin {
  id: string;
  label: string;
  moisture: number;
  lat: number;
  lon: number;
}

export function FarmMap({
  latitude,
  longitude,
  acres,
  sensors,
  online,
}: {
  latitude: number;
  longitude: number;
  acres: number;
  sensors: SensorPin[];
  online: boolean;
}) {
  const bbox = `${(longitude - 0.015).toFixed(4)},${(latitude - 0.012).toFixed(4)},${(
    longitude + 0.015
  ).toFixed(4)},${(latitude + 0.012).toFixed(4)}`;

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border border-emerald-900/15 bg-emerald-950/5">
        {online ? (
          <iframe
            title="ShetiSutra Farm GPS Map"
            className="h-72 w-full border-0"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude},${longitude}`}
          />
        ) : (
          <div className="flex h-72 flex-col items-center justify-center bg-gradient-to-br from-emerald-900/10 to-amber-900/10 p-6 text-center">
            <MapPin className="h-8 w-8 text-emerald-700" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              Offline GPS Plot Grid ({latitude.toFixed(4)}, {longitude.toFixed(4)})
            </p>
            <p className="text-xs text-slate-600">
              Farm boundary: {acres} acres • Map tiles resume when online
            </p>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-900/10 bg-emerald-50/60 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
            <MapPin className="h-4 w-4" />
            GPS Coordinates
          </div>
          <p className="mt-1 font-mono text-sm text-slate-800">
            {latitude.toFixed(4)}° N, {longitude.toFixed(4)}° E
          </p>
          <p className="text-xs text-slate-500">Plot size: {acres} acres</p>
        </div>

        <div className="rounded-xl border border-emerald-900/10 bg-sky-50/60 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-sky-900">
            <Radio className="h-4 w-4" />
            IoT Soil Nodes ({sensors.length})
          </div>
          <p className="mt-1 text-sm font-medium text-slate-800">
            {sensors[0] ? `${sensors[0].label}: ${sensors[0].moisture}% moisture` : "No readings yet"}
          </p>
          <p className="text-xs text-slate-500">Telemetry synced via Gateway</p>
        </div>

        <div className="rounded-xl border border-emerald-900/10 bg-amber-50/60 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <Plane className="h-4 w-4" />
            Drone Flight Grid
          </div>
          <p className="mt-1 text-sm font-medium text-slate-800">4-quadrant RGB/VARI scan</p>
          <p className="text-xs text-slate-500">Altitude 35m • Auto-waypoint ready</p>
        </div>
      </div>
    </div>
  );
}
