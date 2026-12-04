"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { LocateFixed, Sprout } from "lucide-react";
import { apiRequest, FarmerProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, Lang, pickL10n } from "@/lib/i18n";

export default function LoginPage() {
  const { setSession, lang } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [language, setLanguage] = useState<Lang>(lang);
  const [state, setState] = useState("Maharashtra");
  const [district, setDistrict] = useState("Pune");
  const [village, setVillage] = useState("Baramati");
  const [latitude, setLatitude] = useState(18.1517);
  const [longitude, setLongitude] = useState(74.5773);
  const [farmAreaAcres, setFarmAreaAcres] = useState(3.5);
  const [primaryCrop, setPrimaryCrop] = useState("onion");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const detectGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLatitude(Number(pos.coords.latitude.toFixed(4)));
      setLongitude(Number(pos.coords.longitude.toFixed(4)));
    });
  };

  const fillDemo = () => {
    setMode("login");
    setPhone("9876543210");
    setPassword("farmer123");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const body =
        mode === "login"
          ? { phone, password }
          : {
              name,
              phone,
              password,
              language,
              state,
              district,
              village,
              latitude,
              longitude,
              farmAreaAcres,
              primaryCrop,
            };
      const res = await apiRequest<{ token: string; farmer: FarmerProfile }>(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });
      setSession(res.token, res.farmer);
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-4">
      <div className="card space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-700 text-white">
              <Sprout className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {mode === "login"
                  ? pickL10n({ en: "Farmer Sign In", hi: "किसान लॉगिन", mr: "शेतकरी लॉगिन" }, lang)
                  : pickL10n({ en: "Create Farmer Account", hi: "नया किसान खाता", mr: "नवीन शेतकरी खाते" }, lang)}
              </h1>
              <p className="text-xs text-slate-500">JWT secured gateway access</p>
            </div>
          </div>

          <button type="button" onClick={fillDemo} className="btn-secondary px-3 py-1.5 text-xs">
            Demo User
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-xl bg-emerald-50 p-1">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`rounded-lg py-2 text-xs font-semibold ${
              mode === "login" ? "bg-white text-emerald-900 shadow-sm" : "text-slate-600"
            }`}
          >
            {pickL10n({ en: "Sign In", hi: "लॉगिन", mr: "लॉगिन" }, lang)}
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`rounded-lg py-2 text-xs font-semibold ${
              mode === "register" ? "bg-white text-emerald-900 shadow-sm" : "text-slate-600"
            }`}
          >
            {pickL10n({ en: "Register", hi: "रजिस्टर", mr: "नोंदणी" }, lang)}
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                className="input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Patil"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">10-Digit Mobile</label>
            <input
              className="input"
              required
              pattern="\d{10}"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9876543210"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Password</label>
            <input
              type="password"
              className="input"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
            />
          </div>

          {mode === "register" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Language</label>
                  <select
                    className="input"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as Lang)}
                  >
                    <option value="mr">मराठी</option>
                    <option value="hi">हिन्दी</option>
                    <option value="en">English</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">Primary Crop</label>
                  <select
                    className="input"
                    value={primaryCrop}
                    onChange={(e) => setPrimaryCrop(e.target.value)}
                  >
                    {CROPS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {pickL10n(c.label, lang)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <input className="input" value={state} onChange={(e) => setState(e.target.value)} placeholder="State" />
                <input className="input" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" />
                <input className="input" value={village} onChange={(e) => setVillage(e.target.value)} placeholder="Village" />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  step="0.1"
                  className="input"
                  value={farmAreaAcres}
                  onChange={(e) => setFarmAreaAcres(Number(e.target.value))}
                  placeholder="Acres"
                />
                <input
                  type="number"
                  step="0.0001"
                  className="input"
                  value={latitude}
                  onChange={(e) => setLatitude(Number(e.target.value))}
                />
                <input
                  type="number"
                  step="0.0001"
                  className="input"
                  value={longitude}
                  onChange={(e) => setLongitude(Number(e.target.value))}
                />
              </div>

              <button type="button" onClick={detectGps} className="btn-secondary w-full text-xs">
                <LocateFixed className="h-4 w-4" />
                Use Current GPS Location
              </button>
            </>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? "Please wait..." : mode === "login" ? "Sign In" : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
