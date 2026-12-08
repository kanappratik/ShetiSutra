"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { IndianRupee, Receipt, Trash2, FileText } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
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

export function FinanceSection() {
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
        <IndianRupee className="mx-auto h-10 w-10 text-[#19C765]" />
        <h2 className="text-lg font-bold text-[#0D2414] dark:text-white">Farm Money &amp; Bills</h2>
        <p className="text-xs text-[#4b6352] dark:text-[#98B4A0]">Sign in to scan bills and track crop profit/loss.</p>
        <Link href="/login" className="btn-lime inline-flex justify-center">Sign In</Link>
      </div>
    );
  }

  const maxCatVal = summary?.byCategory ? Math.max(1, ...Object.values(summary.byCategory)) : 1;
  const pieEntries = summary?.byCategory
    ? Object.entries(summary.byCategory)
        .filter(([, v]) => v > 0)
        .map(([name, value]) => ({ name, value: Math.round(value) }))
    : [];
  const FIN_COLORS = ["#A5F02F", "#19C765", "#38BDF8", "#F59E0B", "#FB7185", "#A78BFA"];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#0D2414] dark:text-white">
            {pickL10n({ en: "Farm Money & Bills", hi: "खेती आय-व्यय खाता", mr: "शेती हिशोब व बिले" }, lang)}
          </h2>
          <p className="text-xs text-[#4b6352] dark:text-[#98B4A0]">Scan a bill photo or enter income/expense in seconds</p>
        </div>
        <button onClick={() => openPrintableFarmReport({ farmer, lang, finance: summary })} className="btn-secondary min-h-0 px-3.5 py-2 text-xs">
          <FileText className="h-4 w-4" />
          PDF Report
        </button>
      </div>

      {summary && (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          <div className="card-soft p-4">
            <div className="text-xs text-[#19C765]">Income</div>
            <div className="mt-1 text-xl font-bold text-[#0D2414] dark:text-white">₹{summary.income.toLocaleString()}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-rose-500">Expenses</div>
            <div className="mt-1 text-xl font-bold text-rose-500">₹{summary.expense.toLocaleString()}</div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-[#789582]">Net Profit</div>
            <div className={`mt-1 text-xl font-bold ${summary.profit >= 0 ? "text-[#19C765]" : "text-rose-500"}`}>
              ₹{summary.profit.toLocaleString()}
            </div>
          </div>
          <div className="card p-4">
            <div className="text-xs text-[#789582]">Cost / Acre</div>
            <div className="mt-1 text-xl font-bold text-[#0D2414] dark:text-white">₹{summary.costPerAcre.toLocaleString()}</div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={addEntry} className="card space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-[#0D2414] dark:text-white">Add Entry</h3>
            <label className="btn-secondary cursor-pointer min-h-0 px-3 py-1.5 text-xs">
              <Receipt className="h-4 w-4" />
              Scan Bill Photo
              <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleReceiptOcr(e.target.files?.[0] || null)} />
            </label>
          </div>

          {ocrNotice && <div className="rounded-sm border border-amber-500/40 bg-amber-950/20 p-2.5 text-xs text-amber-300">{ocrNotice}</div>}
          {notice && <div className="rounded-sm border border-[#19C765]/40 bg-[#eef6f0] p-2.5 text-xs text-[#15803d] dark:bg-[#07180d] dark:text-[#A5F02F]">{notice}</div>}

          <div className="grid grid-cols-2 gap-3">
            <select className="input text-xs" value={kind} onChange={(e) => setKind(e.target.value as "expense" | "income")}>
              <option value="expense">Expense (Spent)</option>
              <option value="income">Income (Earned)</option>
            </select>
            <select className="input text-xs" value={category} onChange={(e) => setCategory(e.target.value)}>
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
            <input type="number" className="input text-xs" value={amount} onChange={(e) => setAmount(Number(e.target.value))} placeholder="Amount ₹" />
            <select className="input text-xs" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
            </select>
            <input type="date" className="input text-xs" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} />
          </div>
          <input className="input text-xs" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g., 2 bags urea)" />
          <button type="submit" className="btn-lime w-full text-xs">Save Entry</button>
        </form>

        <div className="card space-y-4">
          <h3 className="font-bold text-[#0D2414] dark:text-white">Where Money Went (Pie Share)</h3>
          {pieEntries.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 items-center">
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip
                      contentStyle={{ backgroundColor: "#070E09", border: "1px solid #19C765", borderRadius: 8, fontSize: 12, color: "#fff" }}
                      formatter={(val: unknown) => `₹${Number(val ?? 0).toLocaleString()}`}
                    />
                    <Pie data={pieEntries} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={38} outerRadius={66} paddingAngle={3} stroke="none">
                      {pieEntries.map((_, idx) => (
                        <Cell key={idx} fill={FIN_COLORS[idx % FIN_COLORS.length]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 text-xs">
                {Object.entries(summary!.byCategory).map(([cat, val], idx) => (
                  <div key={cat} className="space-y-1">
                    <div className="flex justify-between font-semibold">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: FIN_COLORS[idx % FIN_COLORS.length] }} />
                        {cat}
                      </span>
                      <span>₹{val.toLocaleString()}</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#132619]">
                      <div className="h-full rounded-full" style={{ width: `${(val / maxCatVal) * 100}%`, backgroundColor: FIN_COLORS[idx % FIN_COLORS.length] }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#789582]">Add your first bill or crop sale to see a pie chart breakdown.</p>
          )}
        </div>
      </div>

      <div className="card space-y-3">
        <h3 className="font-bold text-[#0D2414] dark:text-white">Recent Entries</h3>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {entries.length === 0 ? (
            <p className="text-xs text-[#789582]">No entries yet.</p>
          ) : (
            entries.map((entry, idx) => (
              <div key={entry.id ?? idx} className="flex items-center justify-between rounded-sm border border-[#163621] bg-[#f4f9f5] px-3 py-2 text-xs dark:bg-[#050805]">
                <div>
                  <div className="font-semibold text-[#0D2414] dark:text-white">{entry.category} {entry.crop ? `(${entry.crop})` : ""}</div>
                  <div className="text-[#789582]">{entry.occurredOn} {entry.note ? `• ${entry.note}` : ""}</div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`font-bold ${entry.kind === "income" ? "text-[#19C765]" : "text-rose-500"}`}>
                    {entry.kind === "income" ? "+" : "-"}₹{entry.amount.toLocaleString()}
                  </span>
                  {entry.id && (
                    <button onClick={() => deleteEntry(entry.id)} className="text-rose-500 hover:bg-rose-500/10 p-1 rounded" title="Delete">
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
