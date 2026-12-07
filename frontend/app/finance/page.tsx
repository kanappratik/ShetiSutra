"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { IndianRupee, Receipt, Trash2, FileText } from "lucide-react";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";
import { openPrintableFarmReport } from "@/lib/report";

interface LedgerEntry {
  id?: number;
  kind: "income" | "expense";
  category: string;
  amount: number;
  crop: string;
  note?: string;
  occurredOn?: string;
}

interface FinanceSummary {
  hasData: boolean;
  income: number;
  expense: number;
  profit: number;
  costPerAcre: number;
  byCategory: Record<string, number>;
  byCrop?: Record<string, { income: number; expense: number; profit: number }>;
}

export default function FinancePage() {
  const { farmer, token, lang, refreshPending } = useAuth();
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState("General");
  const [amount, setAmount] = useState(1500);
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [note, setNote] = useState("");
  const [occurredOn, setOccurredOn] = useState(new Date().toISOString().slice(0, 10));
  const [notice, setNotice] = useState("");
  const [ocrNotice, setOcrNotice] = useState("");

  const acres = farmer?.farmAreaAcres ?? 2;

  const loadFinance = async () => {
    const [sum, list] = await Promise.all([
      apiRequest<FinanceSummary>(`/api/finance/summary?acres=${acres}`, { cacheKey: "finance_summary" }),
      apiRequest<LedgerEntry[]>("/api/finance/transactions", { cacheKey: "finance_transactions" }),
    ]);
    setSummary(sum);
    setEntries(list);
  };

  useEffect(() => {
    if (token) loadFinance().catch(() => undefined);
  }, [token]);

  const handleReceiptOcr = async (file: File | null) => {
    if (!file) return;
    setOcrNotice("Reading bill photo...");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiRequest<{
        vendor: string;
        itemName: string;
        quantity: string;
        amount?: number | null;
        purchaseDate: string;
        suggestedCategory: string;
      }>("/api/disease/ocr-receipt", { method: "POST", body: form });

      setKind("expense");
      setCategory(res.suggestedCategory || "General");
      if (res.amount != null) setAmount(res.amount);
      if (res.purchaseDate) setOccurredOn(res.purchaseDate);
      setNote([res.vendor, res.itemName, res.quantity].filter(Boolean).join(" • "));
      setOcrNotice("Bill read! Please check the amount below and tap Save.");
    } catch (err) {
      setOcrNotice(err instanceof Error ? err.message : "Could not read bill");
    }
  };

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mutateWithOfflineQueue<LedgerEntry>(
      "/api/finance/transactions",
      "POST",
      { kind, category, amount, crop, note, occurredOn },
      `${kind}: ${category} ₹${amount}`
    );
    refreshPending();
    if (res.queued) {
      setNotice("Saved offline — will sync automatically.");
    } else {
      setNotice("Saved!");
      setNote("");
      setOcrNotice("");
      loadFinance().catch(() => undefined);
    }
  };

  const deleteEntry = async (id?: number) => {
    if (!id) return;
    await apiRequest(`/api/finance/transactions/${id}`, { method: "DELETE" });
    loadFinance().catch(() => undefined);
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md text-center space-y-3">
        <IndianRupee className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-lg font-bold">Farm Money & Bills</h1>
        <p className="text-sm text-slate-600">Sign in to scan bills and track crop profit/loss.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  const maxCatVal = summary?.byCategory ? Math.max(1, ...Object.values(summary.byCategory)) : 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickL10n({ en: "Farm Money & Bills", hi: "खेती आय-व्यय खाता", mr: "शेती हिशोब व बिले" }, lang)}
          </h1>
          <p className="text-sm text-slate-600">Scan a bill photo or enter income/expense in seconds</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => openPrintableFarmReport({ farmer, lang, finance: summary })} className="btn-secondary text-xs">
            <FileText className="h-4 w-4" />
            PDF Report
          </button>
        </div>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="card-soft p-4">
            <div className="text-xs text-emerald-800">Income</div>
            <div className="mt-1 text-xl font-bold text-emerald-950">₹{summary.income.toLocaleString()}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-rose-700">Expenses</div>
            <div className="mt-1 text-xl font-bold text-rose-800">₹{summary.expense.toLocaleString()}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-slate-500">Net Profit</div>
            <div className={`mt-1 text-xl font-bold ${summary.profit >= 0 ? "text-emerald-800" : "text-rose-700"}`}>
              ₹{summary.profit.toLocaleString()}
            </div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-slate-500">Cost / Acre</div>
            <div className="mt-1 text-xl font-bold text-slate-900">₹{summary.costPerAcre.toLocaleString()}</div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={addEntry} className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Add Entry</h2>
            <label className="btn-secondary cursor-pointer px-3 py-1.5 text-xs">
              <Receipt className="h-4 w-4" />
              Scan Bill Photo
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleReceiptOcr(e.target.files?.[0] || null)} />
            </label>
          </div>

          {ocrNotice && <div className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-950">{ocrNotice}</div>}
          {notice && <div className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-900">{notice}</div>}

          <div className="grid grid-cols-2 gap-3">
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as "expense" | "income")}>
              <option value="expense">Expense (Spent)</option>
              <option value="income">Income (Earned)</option>
            </select>
            <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="General">Auto-detect category</option>
              <option value="Seeds">Seeds</option>
              <option value="Fertilizer">Fertilizer</option>
              <option value="Pesticides">Pesticides</option>
              <option value="Labour">Labour</option>
              <option value="Irrigation">Irrigation</option>
              <option value="Equipment">Equipment</option>
              <option value="Crop sale">Crop sale</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <input type="number" className="input" value={amount} onChange={(e) => setAmount(Number(e.target.value))} placeholder="Amount ₹" />
            <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
            </select>
            <input type="date" className="input" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} />
          </div>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g., 2 bags urea)" />
          <button type="submit" className="btn-primary w-full">Save Entry</button>
        </form>

        <div className="card space-y-4">
          <h2 className="font-bold text-slate-900">Where Money Went</h2>
          {summary && Object.keys(summary.byCategory || {}).length > 0 ? (
            <div className="space-y-2 text-xs">
              {Object.entries(summary.byCategory).map(([cat, val]) => (
                <div key={cat} className="space-y-1">
                  <div className="flex justify-between font-semibold">
                    <span>{cat}</span>
                    <span>₹{val.toLocaleString()}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-emerald-100">
                    <div className="h-full rounded-full bg-emerald-700" style={{ width: `${(val / maxCatVal) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Add your first bill or crop sale to see a breakdown.</p>
          )}
        </div>
      </div>

      <div className="card space-y-3">
        <h2 className="font-bold text-slate-900">Recent Entries</h2>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {entries.length === 0 ? (
            <p className="text-xs text-slate-500">No entries yet.</p>
          ) : (
            entries.map((entry, idx) => (
              <div key={entry.id ?? idx} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">{entry.category} {entry.crop ? `(${entry.crop})` : ""}</div>
                  <div className="text-slate-500">{entry.occurredOn} {entry.note ? `• ${entry.note}` : ""}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-bold ${entry.kind === "income" ? "text-emerald-700" : "text-rose-700"}`}>
                    {entry.kind === "income" ? "+" : "-"}₹{entry.amount.toLocaleString()}
                  </span>
                  {entry.id && (
                    <button onClick={() => deleteEntry(entry.id)} className="text-slate-400 hover:text-rose-700" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
