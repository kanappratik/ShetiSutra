"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Boxes,
  CalendarClock,
  CheckCircle2,
  Minus,
  PackagePlus,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";

interface InventoryItem {
  id: number;
  itemName: string;
  category: string;
  unit: string;
  quantityPurchased: number;
  quantityUsed: number;
  remainingQuantity: number;
  lowStockThreshold: number;
  stockStatus: "LOW_STOCK" | "OK";
  expiryDate?: string | null;
  daysToExpiry?: number | null;
  expiryStatus: "EXPIRED" | "EXPIRING_SOON" | "VALID";
  vendor?: string | null;
  batchNo?: string | null;
  cropTag?: string | null;
  updatedAt: string;
}

interface InventoryAlerts {
  lowStockCount: number;
  expiringSoonCount: number;
  expiredCount: number;
  alertItems: InventoryItem[];
}

interface EstimateResponse {
  crop: string;
  acres: number;
  ureaKg: number;
  dapKg: number;
  mopKg: number;
  materials: {
    material: string;
    category: string;
    unit: string;
    required: number;
    inStock: number;
    toBuy: number;
  }[];
}

export default function SmartInventoryPage() {
  const { farmer, token, lang } = useAuth();
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [alerts, setAlerts] = useState<InventoryAlerts>({
    lowStockCount: 0,
    expiringSoonCount: 0,
    expiredCount: 0,
    alertItems: [],
  });
  const [catFilter, setCatFilter] = useState<"All" | "Seeds" | "Fertilizer" | "Pesticides">("All");

  // New Stock Item Form
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<"Seeds" | "Fertilizer" | "Pesticides">("Seeds");
  const [unit, setUnit] = useState("kg");
  const [qty, setQty] = useState("50");
  const [lowThreshold, setLowThreshold] = useState("10");
  const [expiryDate, setExpiryDate] = useState("");
  const [vendor, setVendor] = useState("");
  const [cropTag, setCropTag] = useState(farmer?.primaryCrop || "onion");
  const [totalCost, setTotalCost] = useState("");
  const [ocrStatus, setOcrStatus] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // Upcoming Crop Material Estimator
  const [estCrop, setEstCrop] = useState(farmer?.primaryCrop || "onion");
  const [estAcres, setEstAcres] = useState(farmer?.farmAreaAcres ?? 2);
  const [estimate, setEstimate] = useState<EstimateResponse | null>(null);

  const loadInventory = async () => {
    if (!token) return;
    try {
      const [invRes, estRes] = await Promise.all([
        apiRequest<{ items: InventoryItem[]; alerts: InventoryAlerts }>("/api/finance/inventory"),
        apiRequest<EstimateResponse>(`/api/finance/inventory/estimate?crop=${estCrop}&acres=${estAcres}`),
      ]);
      setItems(invRes.items || []);
      setAlerts(invRes.alerts || { lowStockCount: 0, expiringSoonCount: 0, expiredCount: 0, alertItems: [] });
      setEstimate(estRes);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load inventory.");
    }
  };

  useEffect(() => {
    if (farmer?.primaryCrop) {
      setCropTag(farmer.primaryCrop);
      setEstCrop(farmer.primaryCrop);
    }
    if (farmer?.farmAreaAcres) {
      setEstAcres(farmer.farmAreaAcres);
    }
  }, [farmer?.primaryCrop, farmer?.farmAreaAcres]);

  useEffect(() => {
    loadInventory().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, estCrop, estAcres]);

  const handleBillOcr = async (file: File | null) => {
    if (!file) return;
    setOcrStatus("Scanning input bill via OCR...");
    setError("");
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await apiRequest<{
        vendor?: string;
        itemName?: string;
        quantity?: string;
        amount?: number | null;
        suggestedCategory?: string;
      }>("/api/disease/ocr-receipt", { method: "POST", body: form });

      if (res.itemName) setItemName(res.itemName);
      if (res.vendor) setVendor(res.vendor);
      if (res.amount != null) setTotalCost(String(res.amount));
      if (res.suggestedCategory === "Fertilizer" || res.suggestedCategory === "Pesticides" || res.suggestedCategory === "Seeds") {
        setCategory(res.suggestedCategory);
      }
      if (res.quantity) {
        const num = parseFloat(res.quantity.replace(/[^\d.]/g, ""));
        if (!Number.isNaN(num) && num > 0) setQty(String(num));
        if (/bag/i.test(res.quantity)) setUnit("bags");
        else if (/l|ltr|ml/i.test(res.quantity)) setUnit("L");
      }
      setOcrStatus("Bill scanned & prefilled! Review fields below and tap Save to Stock.");
    } catch (e) {
      setOcrStatus(e instanceof Error ? e.message : "Could not read bill automatically.");
    }
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiRequest("/api/finance/inventory", {
        method: "POST",
        body: JSON.stringify({
          itemName: itemName.trim(),
          category,
          unit,
          quantityPurchased: Number(qty),
          lowStockThreshold: Number(lowThreshold) || 5,
          expiryDate: expiryDate || null,
          vendor: vendor.trim() || null,
          cropTag,
          totalCost: totalCost ? Number(totalCost) : null,
        }),
      });
      setItemName("");
      setVendor("");
      setTotalCost("");
      setOcrStatus("");
      setNotice("Stock added & remaining balance calculated automatically.");
      await loadInventory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save inventory item.");
    } finally {
      setSaving(false);
    }
  };

  const consumeStock = async (id: number, amount: number) => {
    try {
      await apiRequest(`/api/finance/inventory/${id}/consume`, {
        method: "POST",
        body: JSON.stringify({ amount }),
      });
      await loadInventory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update stock usage.");
    }
  };

  const restockItem = async (item: InventoryItem, addAmount: number) => {
    try {
      await apiRequest(`/api/finance/inventory/${item.id}`, {
        method: "PUT",
        body: JSON.stringify({
          quantityPurchased: item.quantityPurchased + addAmount,
        }),
      });
      await loadInventory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not restock item.");
    }
  };

  const deleteItem = async (id: number) => {
    try {
      await apiRequest(`/api/finance/inventory/${id}`, { method: "DELETE" });
      await loadInventory();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete item.");
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-md space-y-3 text-center">
        <Boxes className="mx-auto h-10 w-10 text-[#19C765]" />
        <h1 className="text-lg font-extrabold text-[#0D2414] dark:text-white">Smart Inventory Management</h1>
        <p className="text-xs text-[#4b6352] dark:text-[#98B4A0]">
          Sign in to track seeds, fertilizers, pesticides, expiry alerts, and upcoming crop input requirements.
        </p>
        <Link href="/login" className="btn-lime inline-flex justify-center">Sign In</Link>
      </div>
    );
  }

  const visibleItems = items.filter((i) => catFilter === "All" || i.category === catFilter);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#19C765]">
            <Boxes className="h-3.5 w-3.5" />
            Smart Farm Store • Auto-Stock &amp; Expiry Guard
          </span>
          <h1 className="text-2xl font-extrabold text-[#0D2414] dark:text-white">
            Smart Inventory Management
          </h1>
          <p className="text-xs text-[#4F6B57] dark:text-[#98B4A0]">
            Track seeds, fertilizers, and pesticides with auto-calculated remaining stock, low-stock &amp; expiry alerts, and crop shortfall estimates.
          </p>
        </div>

        <label className="btn-lime cursor-pointer text-xs">
          <Receipt className="h-4 w-4" />
          Scan Input Bill (OCR Auto-Fill)
          <input type="file" accept="image/*" className="hidden" onChange={(e) => handleBillOcr(e.target.files?.[0] || null)} />
        </label>
      </div>

      {/* KPI Alert Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
        <div className="card p-3.5">
          <div className="text-[11px] font-bold uppercase text-[#789582]">Total Tracked Inputs</div>
          <div className="mt-1 text-xl font-black text-[#0D2414] dark:text-white">{items.length}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-bold uppercase text-amber-500">Low Stock Alerts</div>
          <div className="mt-1 text-xl font-black text-amber-500">{alerts.lowStockCount}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-bold uppercase text-amber-400">Expiring Within 30d</div>
          <div className="mt-1 text-xl font-black text-amber-400">{alerts.expiringSoonCount}</div>
        </div>
        <div className="card p-3.5">
          <div className="text-[11px] font-bold uppercase text-rose-500">Expired Items</div>
          <div className="mt-1 text-xl font-black text-rose-500">{alerts.expiredCount}</div>
        </div>
      </div>

      {alerts.alertItems.length > 0 && (
        <div className="rounded-md border border-amber-500/40 bg-amber-950/25 p-3.5 text-xs space-y-1.5">
          <div className="flex items-center gap-1.5 font-extrabold text-amber-400">
            <AlertTriangle className="h-4 w-4" />
            Active Stock &amp; Expiry Notifications ({alerts.alertItems.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {alerts.alertItems.map((a) => (
              <span key={a.id} className="rounded-sm border border-amber-500/40 bg-black/50 px-2.5 py-1 text-[11px] text-amber-200">
                <strong>{a.itemName}</strong>: {a.remainingQuantity} {a.unit} left
                {a.stockStatus === "LOW_STOCK" ? " • Low Stock" : ""}
                {a.expiryStatus === "EXPIRED" ? " • EXPIRED" : a.expiryStatus === "EXPIRING_SOON" ? ` • Expires in ${a.daysToExpiry}d` : ""}
              </span>
            ))}
          </div>
        </div>
      )}

      {ocrStatus && (
        <div className="rounded-md border border-[#19C765]/40 bg-[#eef6f0] p-3 text-xs font-semibold text-[#15803d] dark:bg-[#07180d] dark:text-[#A5F02F]">
          {ocrStatus}
        </div>
      )}
      {notice && (
        <div className="rounded-md border border-[#19C765]/40 bg-[#eef6f0] p-3 text-xs font-semibold text-[#15803d] dark:bg-[#07180d] dark:text-[#A5F02F]">
          {notice}
        </div>
      )}
      {error && (
        <div className="rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-semibold text-rose-500">
          {error}
        </div>
      )}

      {/* Main Split Grid: Add Stock + Upcoming Crop Material Estimator */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Add Stock Form */}
        <form onSubmit={handleAddItem} className="card space-y-3 lg:col-span-5">
          <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-[#0D2414] dark:text-white">
            <PackagePlus className="h-4 w-4 text-[#19C765]" />
            Add Seed / Fertilizer / Pesticide Stock
          </h2>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Item Name *</label>
              <input className="input" required value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Urea 46% / Bhima Shakti Seed / Neem Oil" />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Category</label>
              <select className="input" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                <option value="Seeds">Seeds</option>
                <option value="Fertilizer">Fertilizer</option>
                <option value="Pesticides">Pesticides</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">For Crop (optional)</label>
              <select className="input" value={cropTag} onChange={(e) => setCropTag(e.target.value)}>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Purchased Qty *</label>
              <input type="number" step="0.5" min="0.5" required className="input" value={qty} onChange={(e) => setQty(e.target.value)} />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Unit</label>
              <select className="input" value={unit} onChange={(e) => setUnit(e.target.value)}>
                <option value="kg">kg</option>
                <option value="bags">bags (50kg)</option>
                <option value="L">Liters (L)</option>
                <option value="packets">packets</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Low-Stock Alert Threshold</label>
              <input type="number" step="0.5" min="0.5" className="input" value={lowThreshold} onChange={(e) => setLowThreshold(e.target.value)} />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Expiry Date</label>
              <input type="date" className="input" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Vendor / Shop</label>
              <input className="input" value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="Krishi Seva Kendra" />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold text-[#36503e] dark:text-[#A7B9AC]">Purchase Cost ₹ (Auto-logs Expense)</label>
              <input type="number" min="0" className="input" value={totalCost} onChange={(e) => setTotalCost(e.target.value)} placeholder="Optional e.g. 2400" />
            </div>
          </div>

          <button type="submit" disabled={saving} className="btn-lime w-full">
            <Plus className="h-4 w-4" />
            {saving ? "Saving..." : "Save to Smart Inventory"}
          </button>
        </form>

        {/* Upcoming Crop Material Requirement Estimator */}
        <section className="card space-y-3 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[#19C765]">
                <Sparkles className="h-3 w-3" />
                Automated Pre-Season Gap Check
              </span>
              <h2 className="text-sm font-extrabold text-[#0D2414] dark:text-white">
                Upcoming Crop Required Materials vs. On-Hand Stock
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <select className="input h-8 min-h-0 w-32 text-xs" value={estCrop} onChange={(e) => setEstCrop(e.target.value)}>
                {CROPS.map((c) => <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>)}
              </select>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={estAcres}
                onChange={(e) => setEstAcres(Math.max(0.5, Number(e.target.value) || 1))}
                className="input h-8 min-h-0 w-20 text-xs"
              />
              <span className="text-xs font-bold text-[#789582]">ac</span>
            </div>
          </div>

          {estimate && (
            <div className="space-y-2.5">
              {estimate.materials.map((m) => (
                <div key={m.material} className="rounded-md border border-[#c8ded0] bg-[#f4f9f5] p-3 text-xs dark:border-[#163621] dark:bg-[#050805]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-extrabold text-[#0D2414] dark:text-white">{m.material}</span>
                    {m.toBuy === 0 ? (
                      <span className="inline-flex items-center gap-1 rounded-sm bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                        <CheckCircle2 className="h-3 w-3" /> Stock Sufficient
                      </span>
                    ) : (
                      <span className="rounded-sm bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                        Shortfall: Buy {m.toBuy} {m.unit}
                      </span>
                    )}
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    <div>Need: <strong>{m.required} {m.unit}</strong></div>
                    <div>In Stock: <strong className="text-[#19C765]">{m.inStock} {m.unit}</strong></div>
                    <div>Buy Needed: <strong className={m.toBuy > 0 ? "text-amber-400" : "text-[#19C765]"}>{m.toBuy} {m.unit}</strong></div>
                  </div>
                </div>
              ))}
              <div className="text-[11px] text-[#789582]">
                NPK Breakdown for {estimate.acres} acres of {estimate.crop.toUpperCase()}: Urea {estimate.ureaKg} kg • DAP {estimate.dapKg} kg • MOP {estimate.mopKg} kg
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Inventory Stock List */}
      <section className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-extrabold text-[#0D2414] dark:text-white">
            Current Farm Stock ({visibleItems.length})
          </h2>
          <div className="flex gap-1.5">
            {(["All", "Seeds", "Fertilizer", "Pesticides"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCatFilter(c)}
                className={`rounded-sm px-3 py-1 text-xs font-bold ${
                  catFilter === c
                    ? "bg-[#A5F02F] text-black"
                    : "border border-[#c8ded0] bg-[#f4f9f5] text-[#36503e] dark:border-[#163621] dark:bg-[#050805] dark:text-[#C4D6CA]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {visibleItems.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#789582]">
            No items in this category yet. Add inputs above or scan a Krishi Seva Kendra bill photo.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visibleItems.map((item) => {
              const pct = item.quantityPurchased > 0
                ? Math.round((item.remainingQuantity / item.quantityPurchased) * 100)
                : 0;
              return (
                <div key={item.id} className="rounded-md border border-[#c8ded0] bg-[#f4f9f5] p-3.5 text-xs space-y-2.5 dark:border-[#163621] dark:bg-[#050805]">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-sm bg-[#143B25] px-2 py-0.5 text-[10px] font-bold text-[#A5F02F]">
                          {item.category}
                        </span>
                        {item.stockStatus === "LOW_STOCK" && (
                          <span className="rounded-sm bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                            Low Stock
                          </span>
                        )}
                        {item.expiryStatus === "EXPIRED" && (
                          <span className="rounded-sm bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-400">
                            Expired
                          </span>
                        )}
                        {item.expiryStatus === "EXPIRING_SOON" && (
                          <span className="rounded-sm bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                            Expiring ({item.daysToExpiry}d)
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 text-sm font-extrabold text-[#0D2414] dark:text-white">{item.itemName}</h3>
                      <div className="text-[11px] text-[#789582]">
                        {item.vendor ? `${item.vendor} • ` : ""}
                        {item.expiryDate ? (
                          <span className="inline-flex items-center gap-1"><CalendarClock className="h-3 w-3" /> Exp: {item.expiryDate}</span>
                        ) : "No expiry"}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-black text-[#15803d] dark:text-[#A5F02F]">
                        {item.remainingQuantity} <span className="text-xs font-bold">{item.unit}</span>
                      </div>
                      <div className="text-[10px] text-[#789582]">
                        of {item.quantityPurchased} {item.unit} ({pct}%)
                      </div>
                    </div>
                  </div>

                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/20 dark:bg-[#132619]">
                    <div
                      className={`h-full ${item.stockStatus === "LOW_STOCK" ? "bg-amber-400" : "bg-[#19C765]"}`}
                      style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => consumeStock(item.id, 1)}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#163621] bg-white px-2.5 py-1 font-bold text-[#0D2414] hover:border-[#A5F02F] dark:bg-black dark:text-white"
                      >
                        <Minus className="h-3 w-3" /> Use 1
                      </button>
                      <button
                        type="button"
                        onClick={() => consumeStock(item.id, 5)}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#163621] bg-white px-2.5 py-1 font-bold text-[#0D2414] hover:border-[#A5F02F] dark:bg-black dark:text-white"
                      >
                        <Minus className="h-3 w-3" /> Use 5
                      </button>
                      <button
                        type="button"
                        onClick={() => restockItem(item, 10)}
                        className="inline-flex items-center gap-1 rounded-sm border border-[#19C765]/40 bg-[#143B25]/60 px-2.5 py-1 font-bold text-[#A5F02F] hover:border-[#A5F02F]"
                      >
                        <Plus className="h-3 w-3" /> +10
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteItem(item.id)}
                      className="rounded-sm border border-rose-500/30 p-1 text-rose-500 hover:bg-rose-500/10"
                      title="Delete item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
