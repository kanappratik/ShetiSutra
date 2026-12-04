"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ShoppingBag, Tag } from "lucide-react";
import { apiRequest, mutateWithOfflineQueue } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { CROPS, pickL10n } from "@/lib/i18n";

interface Product {
  id: number;
  name: string;
  category: string;
  price: number;
  unit: string;
  detail: string;
}

interface CropListing {
  id?: number;
  seller: string;
  crop: string;
  quantityQuintal: number;
  pricePerQuintal: number;
  district: string;
  note?: string;
}

export default function MarketplacePage() {
  const { farmer, token, lang, refreshPending } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [listings, setListings] = useState<CropListing[]>([]);
  const [crop, setCrop] = useState(farmer?.primaryCrop || "onion");
  const [qty, setQty] = useState(15);
  const [price, setPrice] = useState(1900);
  const [district, setDistrict] = useState(farmer?.district || "Pune");
  const [note, setNote] = useState("Sorted Grade-A produce");
  const [notice, setNotice] = useState("");

  const loadData = async () => {
    const [p, l] = await Promise.all([
      apiRequest<Product[]>("/api/marketplace/products", { cacheKey: "market_products" }),
      apiRequest<CropListing[]>("/api/marketplace/listings", { cacheKey: "market_listings" }),
    ]);
    setProducts(p);
    setListings(l);
  };

  useEffect(() => {
    if (token) loadData().catch(() => undefined);
  }, [token]);

  const buyProduct = async (product: Product) => {
    setNotice("");
    const order = await apiRequest<{ amount: number }>("/api/marketplace/orders", {
      method: "POST",
      body: JSON.stringify({ productId: product.id, quantity: 1 }),
    });
    setNotice(`Ordered ${product.name} (₹${order.amount}) — automatically logged in Finance.`);
  };

  const postListing = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await mutateWithOfflineQueue<CropListing>(
      "/api/marketplace/listings",
      "POST",
      {
        crop,
        quantityQuintal: qty,
        pricePerQuintal: price,
        district,
        note,
        seller: farmer?.name || "Farmer",
      },
      `Sell ${qty} qtl ${crop}`
    );
    refreshPending();
    if (res.queued) {
      setNotice("Offline: Crop listing queued for sync.");
    } else if (res.data) {
      setNotice("Crop listing posted to Marketplace.");
      setListings((prev) => [res.data!, ...prev]);
    }
  };

  if (!token) {
    return (
      <div className="card mx-auto max-w-lg text-center space-y-3">
        <ShoppingBag className="mx-auto h-10 w-10 text-amber-600" />
        <h1 className="text-lg font-bold">Farmer Marketplace</h1>
        <p className="text-sm text-slate-600">Sign in to buy agricultural inputs or sell harvested crops.</p>
        <Link href="/login" className="btn-primary inline-flex">Sign In</Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {pickL10n({ en: "Farmer Marketplace", hi: "किसान बाज़ार", mr: "शेतकरी बाजारपेठ" }, lang)}
        </h1>
        <p className="text-sm text-slate-600">Buy agricultural inputs and sell your harvest directly</p>
      </div>

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-900">
          {notice}
        </div>
      )}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-slate-900">Agricultural Inputs</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <div key={p.id} className="card flex flex-col justify-between space-y-3">
              <div>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                  {p.category}
                </span>
                <h3 className="mt-2 text-base font-bold text-slate-900">{p.name}</h3>
                <p className="mt-1 text-xs text-slate-600">{p.detail}</p>
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="text-base font-bold text-emerald-800">
                  ₹{p.price} <span className="text-xs font-normal text-slate-500">/ {p.unit}</span>
                </div>
                <button onClick={() => buyProduct(p)} className="btn-primary px-3 py-1.5 text-xs">
                  Order 1
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={postListing} className="card space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Tag className="h-4 w-4 text-emerald-700" />
            Sell Your Crop
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select className="input" value={crop} onChange={(e) => setCrop(e.target.value)}>
              {CROPS.map((c) => (
                <option key={c.id} value={c.id}>{pickL10n(c.label, lang)}</option>
              ))}
            </select>
            <input className="input" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="District" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              className="input"
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
              placeholder="Quantity (quintal)"
            />
            <input
              type="number"
              className="input"
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              placeholder="Price / quintal (₹)"
            />
          </div>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Quality / lot note" />
          <button type="submit" className="btn-primary w-full">Publish Crop Listing</button>
        </form>

        <div className="card space-y-3">
          <h2 className="font-bold text-slate-900">Active Crop Listings</h2>
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {listings.length === 0 ? (
              <p className="text-xs text-slate-500">No crop listings yet.</p>
            ) : (
              listings.map((item, i) => (
                <div key={item.id ?? i} className="rounded-xl bg-slate-50 p-3 text-sm">
                  <div className="flex items-center justify-between font-bold text-slate-900">
                    <span className="capitalize">{item.crop} • {item.quantityQuintal} qtl</span>
                    <span className="text-emerald-800">₹{item.pricePerQuintal}/qtl</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {item.seller} • {item.district} {item.note ? `• ${item.note}` : ""}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
