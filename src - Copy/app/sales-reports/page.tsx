"use client";

import React, { useMemo, useState } from "react";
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
} from "lucide-react";

type DepartmentKey = "ALL" | "SUBLIMATION" | "TARP_STICKERS";

interface CategorySaleRow {
  category: string;
  sales: number;
  department: Exclude<DepartmentKey, "ALL">;
}

interface SalesReportSnapshot {
  label: string;
  subtitle: string;
  grossOrderSales: number;
  paymentsCollected: number;
  outstanding: number;
  masterOrders: number;
  pendingProduction: number;
  completed: number;
  recordedExpenses: number;
  categorySales: CategorySaleRow[];
}

const REPORT_DATA: Record<DepartmentKey, SalesReportSnapshot> = {
  ALL: {
    label: "All",
    subtitle: "Unique orders · excludes cancelled orders · payments from active ledger",
    grossOrderSales: 87290.0,
    paymentsCollected: 17890.0,
    outstanding: 69400.0,
    masterOrders: 35,
    pendingProduction: 29,
    completed: 6,
    recordedExpenses: 7000.0,
    categorySales: [
      { category: "Jersey", sales: 50650.0, department: "SUBLIMATION" },
      { category: "Uncategorized", sales: 29600.0, department: "SUBLIMATION" },
      { category: "Direct to Film", sales: 5000.0, department: "SUBLIMATION" },
      { category: "Tarpaulin & Sticker", sales: 2040.0, department: "TARP_STICKERS" },
    ],
  },
  SUBLIMATION: {
    label: "Sublimation",
    subtitle: "Sublimation & DTF orders · excludes cancelled orders · payments from active ledger",
    grossOrderSales: 85250.0,
    paymentsCollected: 16500.0,
    outstanding: 68750.0,
    masterOrders: 28,
    pendingProduction: 24,
    completed: 4,
    recordedExpenses: 5500.0,
    categorySales: [
      { category: "Jersey", sales: 50650.0, department: "SUBLIMATION" },
      { category: "Uncategorized", sales: 29600.0, department: "SUBLIMATION" },
      { category: "Direct to Film", sales: 5000.0, department: "SUBLIMATION" },
    ],
  },
  TARP_STICKERS: {
    label: "Tarp/Stickers",
    subtitle: "Tarpaulin & sticker orders · excludes cancelled orders · payments from active ledger",
    grossOrderSales: 2040.0,
    paymentsCollected: 1390.0,
    outstanding: 650.0,
    masterOrders: 7,
    pendingProduction: 5,
    completed: 2,
    recordedExpenses: 1500.0,
    categorySales: [
      { category: "Tarpaulin & Sticker", sales: 2040.0, department: "TARP_STICKERS" },
    ],
  },
};

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function SalesReportsPage() {
  const [selectedDept, setSelectedDept] = useState<DepartmentKey>("ALL");

  const current = REPORT_DATA[selectedDept];
  const estimatedSurplus = current.grossOrderSales - current.recordedExpenses;

  const reconciledGrossRevenue = useMemo(
    () => current.categorySales.reduce((sum, row) => sum + row.sales, 0),
    [current.categorySales]
  );

  const handlePrintReport = () => {
    window.print();
  };

  const deptTabs: { key: DepartmentKey; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "SUBLIMATION", label: "Sublimation" },
    { key: "TARP_STICKERS", label: "Tarp/Stickers" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Filter & Report Shortcuts Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs xl:flex-row xl:items-center">
        {/* Department Filter */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
          <span className="px-2.5 text-xs font-semibold text-slate-500">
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
            onClick={handlePrintReport}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 sm:text-sm"
          >
            <Printer className="h-4 w-4 text-slate-600" />
            <span>Print Financial Report</span>
          </button>

          <Link
            href="/client-outstanding"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 sm:text-sm"
          >
            <WalletCards className="h-4 w-4 text-amber-600" />
            <span>Client Outstanding</span>
          </Link>

          <Link
            href="/stock-movements"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 sm:text-sm"
          >
            <History className="h-4 w-4 text-cyan-600" />
            <span>Stock History</span>
          </Link>
        </div>
      </div>

      {/* Main Title & + New Order CTA */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTS
            </span>
            <span className="text-xs font-medium text-slate-500">
              Financial &amp; Production Summary ({current.label})
            </span>
          </div>

          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            WOOP PRINTS — Sales &amp; Reports
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {current.subtitle}
          </p>
        </div>

        <Link
          href="/orders-production"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700 print:hidden"
        >
          <Plus className="h-4 w-4" />
          <span>New Order</span>
        </Link>
      </div>

      {/* Primary Financial Row */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Gross Order Sales
            </span>
            <span className="rounded-xl bg-blue-50 p-2 text-blue-600">
              <PhilippinePeso className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            {formatPeso(current.grossOrderSales)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Unique non-cancelled orders
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Payments Collected
            </span>
            <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <Wallet className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-emerald-700 sm:text-3xl">
            {formatPeso(current.paymentsCollected)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Active payment ledger total
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
              Outstanding
            </span>
            <span className="rounded-xl bg-amber-50 p-2 text-amber-600">
              <AlertCircle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-extrabold tracking-tight text-amber-700 sm:text-3xl">
            {formatPeso(current.outstanding)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Uncollected client balances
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
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {current.masterOrders}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Excludes cancelled</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Pending Production</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-600">
            {current.pendingProduction}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Awaiting / in progress</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-700">
            {current.completed}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Released / finished</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Recorded Expenses</span>
            <Receipt className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-rose-600">
            {formatPeso(current.recordedExpenses)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Logged operating costs</p>
        </div>

        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-4 shadow-2xs sm:col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-semibold text-blue-900">
            <span>Estimated Surplus*</span>
            <TrendingUp className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-blue-950">
            {formatPeso(estimatedSurplus)}
          </p>
          <p className="mt-1 text-[11px] text-blue-800/80">
            Gross sales less expenses
          </p>
        </div>
      </div>

      {/* Category Sales · Allocated Order Revenue Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Category Sales · Allocated Order Revenue
              </h3>
              <p className="text-xs text-slate-500">
                Allocated revenue breakdown ({current.label})
              </p>
            </div>
          </div>

          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
            Reconciled Gross Revenue: {formatPeso(reconciledGrossRevenue)}
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pl-4 text-right">Sales</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {current.categorySales.map((row) => (
                <tr key={row.category} className="hover:bg-slate-50/80">
                  <td className="py-3 pr-4 font-medium text-slate-800">
                    {row.category}
                  </td>
                  <td className="py-3 pl-4 text-right font-semibold text-slate-900">
                    {formatPeso(row.sales)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50/70">
                <td className="py-3.5 pr-4 font-bold text-slate-900">
                  Reconciled Gross Revenue
                </td>
                <td className="py-3.5 pl-4 text-right text-base font-extrabold text-slate-900">
                  {formatPeso(reconciledGrossRevenue)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          *Surplus = order sales minus recorded expenses, not net profit. Material costs, taxes and unrecorded costs may be excluded. Order-level fees/discounts are allocated proportionally to product line values.
        </p>
      </div>
    </div>
  );
}