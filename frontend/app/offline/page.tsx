"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw, Trash2, Wifi, WifiOff, Database } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { pickL10n } from "@/lib/i18n";
import { getOutbox, listCachedKeys, OutboxAction, removeOutbox } from "@/lib/offline";
import { mutateWithOfflineQueue } from "@/lib/api";

export default function OfflinePage() {
  const { online, pendingCount, syncNow, refreshPending, lang } = useAuth();
  const [outbox, setOutbox] = useState<OutboxAction[]>([]);
  const [cached, setCached] = useState<{ key: string; savedAt: string }[]>([]);
  const [amount, setAmount] = useState(500);
  const [category, setCategory] = useState("Seeds");
  const [status, setStatus] = useState("");

  const refreshLists = () => {
    setOutbox(getOutbox());
    setCached(listCachedKeys());
    refreshPending();
  };

  useEffect(() => {
    refreshLists();
  }, [pendingCount]);

  const handleSync = async () => {
    const res = await syncNow();
    refreshLists();
    setStatus(`Synced ${res.synced} item(s), ${res.failed} remaining.`);
  };

  const quickLogOffline = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mutateWithOfflineQueue(
      "/api/finance/transactions",
      "POST",
      {
        kind: "expense",
        category,
        amount,
        crop: "onion",
        note: "Logged via Offline Desk",
        occurredOn: new Date().toISOString().slice(0, 10),
      },
      `Expense: ${category} ₹${amount}`
    );
    refreshLists();
    setStatus(res.queued ? "Saved to offline queue." : "Sent directly (currently online).");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {pickL10n({ en: "Offline Support & Sync Queue", hi: "ऑफ़लाइन सहायता व सिंक", mr: "ऑफलाइन सहाय्य व सिंक" }, lang)}
          </h1>
          <p className="text-sm text-slate-600">
            Essential farm data cached locally with automatic sync when connectivity returns
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
            online ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"
          }`}
        >
          {online ? <Wifi className="h-4 w-4" /> : <WifiOff className="h-4 w-4" />}
          {online ? "Connected" : "Offline Mode Active"}
        </span>
      </div>

      {status && <div className="rounded-2xl bg-emerald-50 p-3 text-sm font-medium text-emerald-900">{status}</div>}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-slate-900">Pending Outbox ({outbox.length})</h2>
            <button onClick={handleSync} disabled={!online || outbox.length === 0} className="btn-primary text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              Sync Now
            </button>
          </div>

          {outbox.length === 0 ? (
            <p className="text-xs text-slate-500">All offline entries are synced.</p>
          ) : (
            <div className="space-y-2">
              {outbox.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl bg-amber-50 p-3 text-xs">
                  <div>
                    <div className="font-bold text-amber-950">{item.label}</div>
                    <div className="text-amber-800">{new Date(item.createdAt).toLocaleString()}</div>
                  </div>
                  <button
                    onClick={() => {
                      removeOutbox(item.id);
                      refreshLists();
                    }}
                    className="rounded-lg p-1.5 text-amber-900 hover:bg-amber-100"
                    title="Discard queued item"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={quickLogOffline} className="border-t border-slate-100 pt-4 space-y-2.5">
            <div className="text-xs font-bold uppercase text-slate-600">Quick Expense (Works Offline)</div>
            <div className="grid grid-cols-2 gap-2">
              <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
              <input type="number" className="input" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
            </div>
            <button type="submit" className="btn-secondary w-full text-xs">Save Expense</button>
          </form>
        </div>

        <div className="card space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Database className="h-4 w-4 text-emerald-700" />
            Offline Cached Snapshots ({cached.length})
          </div>
          {cached.length === 0 ? (
            <p className="text-xs text-slate-500">
              Visit Weather, Advisory, Schemes, Finance, or Analytics while online to cache them locally.
            </p>
          ) : (
            <div className="space-y-2">
              {cached.map((item) => (
                <div key={item.key} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-mono font-semibold text-slate-800">{item.key}</span>
                  <span className="text-slate-500">{new Date(item.savedAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
