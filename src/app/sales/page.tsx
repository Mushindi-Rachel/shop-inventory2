"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import StatCard from "@/components/StatCard";
import { money } from "@/lib/format";

type Sale = {
  id: number;
  saleDate: string;
  quantity: number;
  unitPrice: number;
  total: number;
  productId: number;
  code: string;
  name: string | null;
  origin: string | null;
  imagePath: string | null;
  costPrice: number;
  categoryName: string | null;
  profit: number;
};

function ymd(d: Date) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export default function SalesPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [q, setQ] = useState("");
  const [categories, setCategories] = useState<any[]>([]);
  const [rows, setRows] = useState<Sale[]>([]);
  const [totals, setTotals] = useState({ revenue: 0, units: 0, profit: 0, count: 0 });
  const [loading, setLoading] = useState(true);

  const query = useMemo(() => {
    const p = new URLSearchParams();
    if (from) p.set("from", from);
    if (to) p.set("to", to);
    if (categoryId) p.set("categoryId", categoryId);
    if (q.trim()) p.set("q", q.trim());
    return p.toString();
  }, [from, to, categoryId, q]);

  useEffect(() => {
    fetch("/api/categories")
      .then((r) => r.json())
      .then(setCategories)
      .catch(console.error);
  }, []);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => {
      fetch(`/api/sales${query ? `?${query}` : ""}`)
        .then((r) => r.json())
        .then((d) => {
          setRows(d.rows || []);
          setTotals(d.totals || { revenue: 0, units: 0, profit: 0, count: 0 });
          setLoading(false);
        })
        .catch((e) => {
          console.error(e);
          setLoading(false);
        });
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  function setRange(kind: "today" | "week" | "month" | "all") {
    const now = new Date();
    if (kind === "all") {
      setFrom("");
      setTo("");
    } else if (kind === "today") {
      setFrom(ymd(now));
      setTo(ymd(now));
    } else if (kind === "week") {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setFrom(ymd(start));
      setTo(ymd(now));
    } else {
      setFrom(ymd(new Date(now.getFullYear(), now.getMonth(), 1)));
      setTo(ymd(now));
    }
  }

  const inputCls = "border border-ink-200 rounded px-3 py-2 text-sm bg-white tap-target";

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink-900">Sales</h1>
          <p className="text-ink-500 text-sm mt-1">Every item sold, newest first.</p>
        </div>
        <a
          href={`/api/sales/export${query ? `?${query}` : ""}`}
          className="inline-flex items-center gap-2 bg-leaf hover:opacity-90 text-white font-semibold rounded px-4 py-2.5 tap-target text-sm shrink-0"
        >
          ⬇ Download Excel
        </a>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard label="Revenue" value={money(totals.revenue)} sub={`${totals.count} sales`} accent="tag" />
        <StatCard label="Items sold" value={String(totals.units)} />
        <StatCard label="Profit" value={money(totals.profit)} accent="leaf" />
        <StatCard
          label="Average sale"
          value={money(totals.count ? totals.revenue / totals.count : 0)}
        />
      </div>

      <div className="bg-white rounded-lg border border-ink-200 p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {[
            ["today", "Today"],
            ["week", "Last 7 days"],
            ["month", "This month"],
            ["all", "All time"],
          ].map(([k, label]) => (
            <button
              key={k}
              onClick={() => setRange(k as any)}
              className="px-3 py-1.5 rounded border border-ink-200 text-sm hover:bg-ink-50"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <label className="text-xs text-ink-500">
            From
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`${inputCls} w-full mt-1`} />
          </label>
          <label className="text-xs text-ink-500">
            To
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`${inputCls} w-full mt-1`} />
          </label>
          <label className="text-xs text-ink-500">
            Category
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={`${inputCls} w-full mt-1`}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-ink-500">
            Search
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, code or category"
              className={`${inputCls} w-full mt-1`}
            />
          </label>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-ink-200 overflow-hidden">
        {loading ? (
          <div className="p-6 text-ink-500 text-sm">Loading sales…</div>
        ) : rows.length === 0 ? (
          <div className="p-6 text-ink-500 text-sm">No sales found for these filters.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead className="bg-ink-50 text-ink-500 text-xs uppercase tracking-wide">
                <tr>
                  <th className="text-left px-3 py-2.5 font-medium">Date</th>
                  <th className="text-left px-3 py-2.5 font-medium">Photo</th>
                  <th className="text-left px-3 py-2.5 font-medium">Product</th>
                  <th className="text-left px-3 py-2.5 font-medium">Category</th>
                  <th className="text-right px-3 py-2.5 font-medium">Qty</th>
                  <th className="text-right px-3 py-2.5 font-medium">Price</th>
                  <th className="text-right px-3 py-2.5 font-medium">Total</th>
                  <th className="text-right px-3 py-2.5 font-medium">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {rows.map((r) => {
                  const when = new Date(r.saleDate);
                  return (
                    <tr key={r.id} className="hover:bg-ink-50">
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="text-ink-900">
                          {when.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                        </div>
                        <div className="text-xs text-ink-400">
                          {when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="w-12 h-12 rounded bg-ink-100 overflow-hidden">
                          {r.imagePath && (
                            <img src={r.imagePath} alt="" className="w-full h-full object-cover" />
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <Link href={`/products/${r.productId}`} className="text-ink-900 font-medium hover:underline">
                          {r.name || "Unnamed item"}
                        </Link>
                        <div className="font-mono text-xs text-ink-500">
                          {r.code}
                          {r.origin ? ` · ${r.origin}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-ink-700">{r.categoryName || "—"}</td>
                      <td className="px-3 py-2 text-right">{r.quantity}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">{money(r.unitPrice)}</td>
                      <td className="px-3 py-2 text-right whitespace-nowrap font-semibold">{money(r.total)}</td>
                      <td
                        className={`px-3 py-2 text-right whitespace-nowrap ${
                          r.profit < 0 ? "text-rust" : "text-leaf"
                        }`}
                      >
                        {money(r.profit)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
