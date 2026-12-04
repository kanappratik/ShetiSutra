"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { IndianRupee } from "lucide-react";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";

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
  income: number;
  expense: number;
  profit: number;
  byCategory: Record<string, number>;
}

export default function FinancePage() {
  const { farmer, token, lang, refreshPending } = useAuth();
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [entries, setEntries] = useState<LedgerEntry[]>([]);
  const [kind, setKind] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState("Fertilizer");
  const [amount, setAmount] = useState(1500);
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");

  const loadFinance = async () => {
    const [sum, list] = await Promise.all([
      apiRequest<FinanceSummary>("/api/finance/summary", { cacheKey: "finance_summary" }),
      apiRequest<LedgerEntry[]>("/api/finance/transactions", { cacheKey: "finance_transactions" }),
    ]);
    setSummary(sum);
    setEntries(list);
  };

  useEffect(() => {
    if (token) loadFinance().catch(() => undefined);
  }, [token]);

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mutateWithOfflineQueue<LedgerEntry>(
      "/api/finance/transactions",
      "POST",
      {
        kind,
        category,
        amount,
        crop,
        note,
        occurredOn: new Date().toISOString().slice(0, 10),
      },
      `${kind}: ${category} ₹${amount}`
    );
    refreshPending();
    if (res.queued) {
      setNotice("Offline: Transaction queued and will sync when back online.");
    } else {
      setNotice("Ledger updated.");
      setNote("");
      loadFinance().catch(() => undefined);
    }
  };

  const loadSample = async () => {
    await apiRequest("/api/finance/sample", { method: "POST" });
    await loadFinance();
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <IndianRupee className="mx-auto h-10 w-10 text-emerald-700" />
        <h1 className="text-lg font-bold">Financial Management</h1>
        <p className="text-sm text-slate-600">Sign in to track farm income, expenses, and profit/loss.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickL10n({ en: "Farm Financial Management", hi: "खेती वित्त प्रबंधन", mr: "शेती आर्थिक हिशोब" }, lang)}
          </h1>
          <p className="text-sm text-slate-600">Expenses, crop income, and net profit/loss ledger</p>
        </div>
        <button onClick={loadSample} className="btn-secondary text-xs">Load Sample Ledger</button>
      </div>

      {summary && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="card bg-emerald-50/70">
            <div className="text-xs font-semibold text-emerald-800">Total Income</div>
            <div className="mt-1 text-2xl font-bold text-emerald-950">₹{summary.income.toLocaleString()}</div>
          </div>
          <div className="card bg-rose-50/70">
            <div className="text-xs font-semibold text-rose-800">Total Expense</div>
            <div className="mt-1 text-2xl font-bold text-rose-950">₹{summary.expense.toLocaleString()}</div>
          </div>
          <div className="card bg-amber-50/70">
            <div className="text-xs font-semibold text-amber-900">Net Profit / Loss</div>
            <div className={`mt-1 text-2xl font-bold ${summary.profit >= 0 ? "text-emerald-800" : "text-rose-700"}`}>
              ₹{summary.profit.toLocaleString()}
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={addEntry} className="card space-y-3">
          <h2 className="font-bold text-slate-900">Record Entry</h2>
          {notice && <div className="rounded-xl bg-emerald-50 p-2.5 text-xs text-emerald-900">{notice}</div>}
          <div className="grid grid-cols-2 gap-3">
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value as "expense" | "income")}>
              <option value="expense">Expense</option>
              <option value="income">Income</option>
            </select>
            <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              className="input"
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              placeholder="Amount (₹)"
            />
            <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>
              ))}
            </select>
          </div>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g. 2 bags urea)" />
          <button type="submit" className="btn-primary w-full">Save Transaction</button>
        </form>

        <div className="card space-y-3">
          <h2 className="font-bold text-slate-900">Recent Transactions</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {entries.length === 0 ? (
              <p className="text-xs text-slate-500">No entries yet.</p>
            ) : (
              entries.map((entry, idx) => (
                <div key={entry.id ?? idx} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-900">
                      {entry.category} {entry.crop ? `(${entry.crop})` : ""}
                    </div>
                    <div className="text-slate-500">{entry.occurredOn} {entry.note ? `• ${entry.note}` : ""}</div>
                  </div>
                  <div className={`font-bold ${entry.kind === "income" ? "text-emerald-700" : "text-rose-700"}`}>
                    {entry.kind === "income" ? "+" : "-"}₹{entry.amount.toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
