"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Plus,
  Printer,
  WalletCards,
  History,
  PhilippinePeso,
  Wallet,
  AlertCircle,
  ClipboardList,
  Clock,
  CheckCircle2,
  Receipt,
  TrendingUp,
  Layers,
  RefreshCw,
} from "lucide-react";

type DepartmentKey = "ALL" | "SUBLIMATION" | "TARP_STICKERS";

interface CategorySaleRow {
  category: string;
  sales: number;
  department: Exclude<DepartmentKey, "ALL">;
}

interface SalesReportSnapshot {
  department: DepartmentKey;
  grossOrderSales: number;
  paymentsCollected: number;
  outstanding: number;
  masterOrders: number;
  pendingProduction: number;
  completed: number;
  recordedExpenses: number;
  categorySales: CategorySaleRow[];
}

const EMPTY_SNAPSHOT: SalesReportSnapshot = {
  department: "ALL",
  grossOrderSales: 0,
  paymentsCollected: 0,
  outstanding: 0,
  masterOrders: 0,
  pendingProduction: 0,
  completed: 0,
  recordedExpenses: 0,
  categorySales: [],
};

const DEPT_SUBTITLES: Record<DepartmentKey, string> = {
  ALL: "Unique orders · excludes cancelled & archived orders · active ledger totals",
  SUBLIMATION:
    "Sublimation & custom apparel orders · excludes cancelled & archived orders",
  TARP_STICKERS:
    "Tarpaulin, stickers & print orders · excludes cancelled & archived orders",
};

const DEPT_LABELS: Record<DepartmentKey, string> = {
  ALL: "All",
  SUBLIMATION: "Sublimation",
  TARP_STICKERS: "Tarp/Stickers",
};

function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SalesReportsPage() {
  const [selectedDept, setSelectedDept] = useState<DepartmentKey>("ALL");
  const [report, setReport] = useState<SalesReportSnapshot>(EMPTY_SNAPSHOT);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchSalesReport = useCallback(async (dept: DepartmentKey) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch(
        `/api/sales-reports?dept=${encodeURIComponent(dept)}`,
        { cache: "no-store" }
      );
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(
          errBody?.error || `Failed to load sales report (${res.status})`
        );
      }
      const data: SalesReportSnapshot = await res.json();
      setReport(data);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to load sales report."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSalesReport(selectedDept);
  }, [selectedDept, fetchSalesReport]);

  const estimatedSurplus = report.grossOrderSales - report.recordedExpenses;

  const reconciledGrossRevenue = useMemo(
    () => report.categorySales.reduce((sum, row) => sum + Number(row.sales || 0), 0),
    [report.categorySales]
  );

  const collectionRate = useMemo(() => {
    if (report.grossOrderSales <= 0) return 0;
    return Math.min(
      100,
      Math.max(0, (report.paymentsCollected / report.grossOrderSales) * 100)
    );
  }, [report.grossOrderSales, report.paymentsCollected]);

  const handlePrintReport = () => {
    window.print();
  };

  const deptTabs: { key: DepartmentKey; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "SUBLIMATION", label: "Sublimation" },
    { key: "TARP_STICKERS", label: "Tarp/Stickers" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-5 text-slate-900">
      {/* Top Filter & Quick Report Actions Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs xl:flex-row xl:items-center">
        {/* Department Filter */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/90 p-1">
          <span className="px-2.5 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            Department
          </span>
          {deptTabs.map((tab) => {
            const active = selectedDept === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setSelectedDept(tab.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-slate-900 text-white shadow-2xs"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Report Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={() => fetchSalesReport(selectedDept)}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5 text-slate-600" />
            <span>Print Financial Report</span>
          </button>

          <Link
            href="/dashboard/customer-database"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            <WalletCards className="h-3.5 w-3.5 text-amber-600" />
            <span>Client Outstanding</span>
          </Link>

          <Link
            href="/dashboard/stock-movements"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5 text-cyan-600" />
            <span>Stock History</span>
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Main Title & + New Order CTA */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTS
            </span>
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
              View: {DEPT_LABELS[selectedDept]}
            </span>
          </div>

          <h1 className="mt-2 text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
            WOOP PRINTS — Sales &amp; Reports
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {DEPT_SUBTITLES[selectedDept]}
          </p>
        </div>

        <Link
          href="/dashboard/orders-production"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700 sm:text-sm print:hidden"
        >
          <Plus className="h-4 w-4" />
          <span>New Order</span>
        </Link>
      </div>

      {/* Primary Financial Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Gross Order Sales
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <PhilippinePeso className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums sm:text-3xl">
            {loading ? "..." : formatPeso(report.grossOrderSales)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Unique orders · excludes cancelled orders
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Payments Collected
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-extrabold tracking-tight text-emerald-700 tabular-nums sm:text-3xl">
            {loading ? "..." : formatPeso(report.paymentsCollected)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Payments from active ledger ({collectionRate.toFixed(1)}% collected)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
              Outstanding
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <AlertCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-mono text-2xl font-extrabold tracking-tight text-amber-700 tabular-nums sm:text-3xl">
            {loading ? "..." : formatPeso(report.outstanding)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Open receivables across active orders
          </p>
        </div>
      </div>

      {/* Orders, Production & Surplus Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Master Orders</span>
            <ClipboardList className="h-4 w-4 text-slate-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-slate-900 tabular-nums">
            {loading ? "—" : report.masterOrders}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Active unique orders</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Production</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-amber-600 tabular-nums">
            {loading ? "—" : report.pendingProduction}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Queued or in production
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-emerald-700 tabular-nums">
            {loading ? "—" : report.completed}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Completed jobs</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Recorded Expenses</span>
            <Receipt className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 font-mono text-xl font-extrabold text-rose-600 tabular-nums">
            {loading ? "..." : formatPeso(report.recordedExpenses)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Logged expenses</p>
        </div>

        <div className="rounded-2xl border border-blue-200/90 bg-gradient-to-br from-blue-50/80 to-cyan-50/40 p-4 shadow-2xs sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold text-blue-950">
            <span>Estimated Surplus*</span>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 font-mono text-xl font-extrabold text-blue-950 tabular-nums">
            {loading ? "..." : formatPeso(estimatedSurplus)}
          </p>
          <p className="mt-1 text-[11px] text-blue-800/80">
            Order sales minus recorded expenses
          </p>
        </div>
      </div>

      {/* Category Sales · Allocated Order Revenue Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">
                Category Sales · Allocated Order Revenue
              </h2>
              <p className="text-xs text-slate-500">
                Proportionally allocated revenue by category ({DEPT_LABELS[selectedDept]})
              </p>
            </div>
          </div>

          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-bold text-slate-800 tabular-nums">
            Reconciled Gross Revenue: {formatPeso(reconciledGrossRevenue)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="px-5 py-3">Category</th>
                <th className="hidden px-5 py-3 sm:table-cell">Revenue Share</th>
                <th className="px-5 py-3 text-right">Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-slate-500">
                    Loading category sales...
                  </td>
                </tr>
              ) : report.categorySales.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-slate-400">
                    No category sales found for {DEPT_LABELS[selectedDept]}.
                  </td>
                </tr>
              ) : (
                report.categorySales.map((row) => {
                  const sharePct =
                    reconciledGrossRevenue > 0
                      ? (row.sales / reconciledGrossRevenue) * 100
                      : 0;
                  return (
                    <tr
                      key={row.category}
                      className="transition hover:bg-slate-50/80"
                    >
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        {row.category}
                      </td>
                      <td className="hidden px-5 py-3.5 sm:table-cell">
                        <div className="flex max-w-xs items-center gap-2.5">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-blue-600"
                              style={{ width: `${Math.min(100, sharePct)}%` }}
                            />
                          </div>
                          <span className="w-12 text-right font-mono text-xs font-medium text-slate-500 tabular-nums">
                            {sharePct.toFixed(1)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {formatPeso(row.sales)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50/90">
                <td
                  colSpan={2}
                  className="px-5 py-3.5 text-xs font-bold tracking-wide text-slate-900 uppercase sm:text-sm"
                >
                  Reconciled Gross Revenue
                </td>
                <td className="px-5 py-3.5 text-right font-mono text-sm font-extrabold text-slate-900 tabular-nums sm:text-base">
                  {formatPeso(reconciledGrossRevenue)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3.5">
          <p className="text-[11px] leading-relaxed text-slate-500 sm:text-xs">
            *Surplus = order sales minus recorded expenses, not net profit.
            Material costs, taxes and unrecorded costs may be excluded.
            Order-level fees/discounts are allocated proportionally to product
            line values.
          </p>
        </div>
      </div>
    </div>
  );
}