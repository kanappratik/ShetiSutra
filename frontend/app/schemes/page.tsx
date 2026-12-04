"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, ExternalLink, Landmark } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { L10n, pickL10n } from "@/lib/i18n";

interface SchemeItem {
  id: number;
  code: string;
  title: L10n;
  summary: L10n;
  link: string;
  state: string;
  crops: string;
  category: string;
  saved: boolean;
}

export default function SchemesPage() {
  const { farmer, token, lang } = useAuth();
  const [schemes, setSchemes] = useState<SchemeItem[]>([]);
  const [stateFilter, setStateFilter] = useState(farmer?.state || "all");
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [savedOnly, setSavedOnly] = useState(false);

  const loadSchemes = async () => {
    const params = new URLSearchParams();
    if (stateFilter !== "all") params.set("state", stateFilter);
    if (category !== "all") params.set("category", category);
    if (query.trim()) params.set("q", query.trim());
    const data = await apiRequest<SchemeItem[]>(`/api/schemes?${params.toString()}`, {
      cacheKey: "schemes_list",
    });
    setSchemes(data);
  };

  useEffect(() => {
    if (token) loadSchemes().catch(() => undefined);
  }, [token, stateFilter, category]);

  const toggleSave = async (item: SchemeItem) => {
    const res = await apiRequest<{ saved: boolean }>(`/api/schemes/${item.id}/save`, {
      method: item.saved ? "DELETE" : "POST",
    });
    setSchemes((prev) => prev.map((s) => (s.id === item.id ? { ...s, saved: res.saved } : s)));
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <Landmark className="mx-auto h-10 w-10 text-indigo-700" />
        <h1 className="text-lg font-bold">Government Schemes</h1>
        <p className="text-sm text-slate-600">Sign in to browse PM-KISAN, PMFBY, drip subsidies, and bookmark schemes.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  const displayed = savedOnly ? schemes.filter((s) => s.saved) : schemes;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickL10n({ en: "Government Agricultural Schemes", hi: "सरकारी कृषि योजनाएँ", mr: "शासकीय कृषी योजना" }, lang)}
          </h1>
          <p className="text-sm text-slate-600">Subsidies, crop insurance, income support, and drone mechanization</p>
        </div>
        <button
          onClick={() => setSavedOnly((v) => !v)}
          className={savedOnly ? "btn-primary text-xs" : "btn-secondary text-xs"}
        >
          <Bookmark className="h-4 w-4" />
          Saved Only ({schemes.filter((s) => s.saved).length})
        </button>
      </div>

      <div className="card grid gap-3 sm:grid-cols-4">
        <input
          className="input sm:col-span-2"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search PM-KISAN, drip, insurance, drone..."
        />
        <select className="input" value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
          <option value="all">All States</option>
          <option value="Maharashtra">Maharashtra</option>
        </select>
        <div className="flex gap-2">
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="all">All Categories</option>
            <option value="income">Income</option>
            <option value="insurance">Insurance</option>
            <option value="irrigation">Irrigation</option>
            <option value="credit">Credit</option>
            <option value="mechanization">Drone / Mechanization</option>
          </select>
          <button onClick={loadSchemes} className="btn-primary">Search</button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {displayed.map((item) => (
          <div key={item.id} className="card flex flex-col justify-between space-y-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-bold text-indigo-800">
                  {item.code} • {item.state}
                </span>
                <button
                  onClick={() => toggleSave(item)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                    item.saved ? "bg-emerald-700 text-white" : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {item.saved ? "Saved" : "Save"}
                </button>
              </div>
              <h2 className="mt-2 text-base font-bold text-slate-900">{pickL10n(item.title, lang)}</h2>
              <p className="mt-1 text-sm text-slate-600">{pickL10n(item.summary, lang)}</p>
            </div>
            <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
              <span>Crops: {item.crops}</span>
              <a
                href={item.link}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
              >
                Official Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
