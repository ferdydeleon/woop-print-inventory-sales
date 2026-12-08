"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ClipboardList,
  Filter,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

type MovementType = "Deduction" | "Reversal" | "Restock" | "Adjustment";

export interface StockMovementItem {
  id: string;
  occurredAt: string;
  materialLabel: string;
  sizeLabel?: string | null;
  beforeQty: number | null;
  movementQty: number;
  afterQty: number | null;
  type: MovementType;
  orderNo: string | null;
  userName: string;
  reason: string;
}

const JERSEY_BOM_REFERENCE: {
  size: string;
  fabricMeters: string;
  dtfPowderGrams: string;
  whiteInkMl: string;
  cmykInkMl: string;
}[] = [
  { size: "XS", fabricMeters: "0.80", dtfPowderGrams: "2.80", whiteInkMl: "0.75", cmykInkMl: "0.60" },
  { size: "S", fabricMeters: "0.90", dtfPowderGrams: "3.20", whiteInkMl: "0.85", cmykInkMl: "0.70" },
  { size: "M", fabricMeters: "1.00", dtfPowderGrams: "3.75", whiteInkMl: "1.02", cmykInkMl: "0.84" },
  { size: "L", fabricMeters: "1.10", dtfPowderGrams: "4.20", whiteInkMl: "1.15", cmykInkMl: "0.95" },
  { size: "XL", fabricMeters: "1.20", dtfPowderGrams: "4.65", whiteInkMl: "1.28", cmykInkMl: "1.05" },
  { size: "XXL", fabricMeters: "1.30", dtfPowderGrams: "5.10", whiteInkMl: "1.40", cmykInkMl: "1.15" },
];

function formatDateTime(isoOrDate: string): string {
  if (!isoOrDate) return "—";
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatQty(val: number | null | undefined): string {
  if (val === null || val === undefined || Number.isNaN(Number(val))) {
    return "—";
  }
  const num = Number(val);
  return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(4)));
}

function formatMovementDelta(val: number): string {
  const num = Number(val) || 0;
  const formatted = Number.isInteger(num)
    ? String(Math.abs(num))
    : String(Number(Math.abs(num).toFixed(4)));
  if (num > 0) return `+${formatted}`;
  if (num < 0) return `-${formatted}`;
  return "0";
}

function getTypeBadgeClass(type: MovementType): string {
  switch (type) {
    case "Deduction":
      return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
    case "Reversal":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "Restock":
      return "bg-blue-50 text-blue-700 ring-1 ring-blue-200";
    default:
      return "bg-amber-50 text-amber-800 ring-1 ring-amber-200";
  }
}

export default function StockMovementsPage() {
  const [movements, setMovements] = useState<StockMovementItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | MovementType>("ALL");
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [bomModalOpen, setBomModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchMovements = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (typeFilter !== "ALL") params.set("type", typeFilter);

      const url = `/api/stock-movements${
        params.toString() ? `?${params.toString()}` : ""
      }`;
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          errBody?.error || `Failed to load stock movements (${res.status})`
        );
      }
      const data = await res.json();
      const list: StockMovementItem[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.movements)
          ? data.movements
          : [];
      setMovements(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to load stock movements."
      );
    } finally {
      setLoading(false);
    }
  }, [searchQuery, typeFilter]);

  useEffect(() => {
    fetchMovements();
  }, [fetchMovements]);

  return (
    <div className="mx-auto max-w-7xl space-y-4 text-slate-900">
      {/* Header & Top Actions */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            Stock Movements / Inventory Transaction History
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Latest 500 recorded changes, newest first. Existing historical
            movements may lack before/after values.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setBomModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            <ClipboardList className="h-3.5 w-3.5 text-indigo-600" />
            <span>Inspect Jersey BOM (Read-only)</span>
          </button>

          <button
            type="button"
            onClick={fetchMovements}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-slate-600 ${
                loading ? "animate-spin" : ""
              }`}
            />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="relative rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-lg">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search material, size, order number or reason"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            {typeFilter !== "ALL" && (
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                Type: {typeFilter}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowFilterMenu((prev) => !prev)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Filter className="h-3.5 w-3.5 text-slate-500" />
              <span>Filter</span>
            </button>
          </div>
        </div>

        {showFilterMenu && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
            <span className="mr-1 text-[11px] font-semibold text-slate-500">
              Movement Type:
            </span>
            {(
              ["ALL", "Deduction", "Reversal", "Restock", "Adjustment"] as const
            ).map((t) => {
              const active = typeFilter === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setTypeFilter(t);
                    setShowFilterMenu(false);
                  }}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {t === "ALL" ? "All Types" : t}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Stock Movements Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Material &amp; Size</th>
                <th className="px-4 py-3 text-right">Before</th>
                <th className="px-4 py-3 text-right">Movement</th>
                <th className="px-4 py-3 text-right">After</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Order #</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Reason</th>
              </tr>
            </thead>

            {loading ? (
              <tbody>
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-500">
                    Loading stock movements...
                  </td>
                </tr>
              </tbody>
            ) : movements.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={9} className="py-10 text-center text-slate-400">
                    No stock movements found.
                  </td>
                </tr>
              </tbody>
            ) : (
              <tbody className="divide-y divide-slate-100">
                {movements.map((row) => {
                  const displayMaterial = row.sizeLabel
                    ? `${row.sizeLabel} — ${row.materialLabel}`
                    : row.materialLabel;
                  const isPositive = row.movementQty > 0;
                  const isNegative = row.movementQty < 0;

                  return (
                    <tr
                      key={row.id}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3 align-top whitespace-nowrap text-slate-700">
                        {formatDateTime(row.occurredAt)}
                      </td>

                      <td className="px-4 py-3 align-top font-semibold text-slate-900">
                        {displayMaterial}
                      </td>

                      <td className="px-4 py-3 text-right align-top font-mono text-slate-700 tabular-nums">
                        {formatQty(row.beforeQty)}
                      </td>

                      <td
                        className={`px-4 py-3 text-right align-top font-mono font-bold tabular-nums ${
                          isPositive
                            ? "text-emerald-700"
                            : isNegative
                              ? "text-rose-700"
                              : "text-slate-700"
                        }`}
                      >
                        {formatMovementDelta(row.movementQty)}
                      </td>

                      <td className="px-4 py-3 text-right align-top font-mono font-semibold text-slate-900 tabular-nums">
                        {formatQty(row.afterQty)}
                      </td>

                      <td className="px-4 py-3 align-top whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getTypeBadgeClass(
                            row.type
                          )}`}
                        >
                          {row.type}
                        </span>
                      </td>

                      <td className="px-4 py-3 align-top font-mono font-semibold text-blue-700">
                        {row.orderNo || "—"}
                      </td>

                      <td className="px-4 py-3 align-top text-slate-700">
                        {row.userName || "admin"}
                      </td>

                      <td className="px-4 py-3 align-top text-slate-700">
                        {row.reason}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {/* READ-ONLY JERSEY BOM MODAL */}
      {bomModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Jersey BOM Reference (Read-only)
                </h2>
                <p className="text-xs text-slate-500">
                  Standard per-piece material allocation baseline by jersey size
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBomModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 text-xs">
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                      <th className="px-4 py-2.5">Size</th>
                      <th className="px-4 py-2.5 text-right">Fabric (m)</th>
                      <th className="px-4 py-2.5 text-right">DTF Powder (g)</th>
                      <th className="px-4 py-2.5 text-right">White Ink (ml)</th>
                      <th className="px-4 py-2.5 text-right">CMYK Ink (ml)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {JERSEY_BOM_REFERENCE.map((item) => (
                      <tr key={item.size} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-sans font-bold text-slate-900">
                          {item.size}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {item.fabricMeters}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {item.dtfPowderGrams}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {item.whiteInkMl}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {item.cmykInkMl}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3.5">
              <button
                type="button"
                onClick={() => setBomModalOpen(false)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}