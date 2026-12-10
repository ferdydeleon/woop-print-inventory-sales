"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  ClipboardList,
  Clock3,
  PackageOpen,
  Plus,
  Printer,
  RefreshCw,
  Users,
  Wallet,
} from "lucide-react";

interface DashboardSummary {
  today: string;
  todaySales: number;
  monthlyRevenue: number;
  pendingBalances: number;
  activeProductionJobs: number;
  lowStockThreshold: number;
  lowStockCount: number;
  lowStockItems: {
    id: string;
    name: string;
    quantity: number;
    unit: string;
  }[];
  recentOrders: {
    orderNo: string;
    customerName: string;
    orderDate: string;
    total: number;
    balance: number;
    productionStatus: string;
  }[];
  dailySales: { date: string; amount: number }[];
}

const dashboardActions = [
  {
    title: "Create Order",
    description: "Start a new order and add customer, products, and jersey details.",
    href: "/dashboard/orders-production?create=combined",
    icon: Plus,
    tone: "border-blue-300 bg-blue-50 text-blue-700",
    iconTone: "bg-blue-600 text-white",
  },
  {
    title: "Customer List Database",
    description: "Search customer records, order history, balances, and contact details.",
    href: "/dashboard/customer-database",
    icon: Users,
    tone: "border-emerald-300 bg-emerald-50 text-emerald-700",
    iconTone: "bg-emerald-600 text-white",
  },
  {
    title: "Sales Reports",
    description: "Review sales totals and reports by department and date.",
    href: "/dashboard/sales-reports",
    icon: BarChart3,
    tone: "border-violet-300 bg-violet-50 text-violet-700",
    iconTone: "bg-violet-600 text-white",
  },
  {
    title: "Order Monitoring",
    description: "Track order status, production jobs, payments, and delivery.",
    href: "/dashboard/orders-production",
    icon: ClipboardList,
    tone: "border-amber-300 bg-amber-50 text-amber-800",
    iconTone: "bg-amber-500 text-white",
  },
  {
    title: "Inventory / Stock Management",
    description: "Add materials and review stock-in, stock-out, and consumables.",
    href: "/dashboard/materials-inventory",
    icon: Boxes,
    tone: "border-cyan-300 bg-cyan-50 text-cyan-800",
    iconTone: "bg-cyan-600 text-white",
  },
];

function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateLabel(date: string): string {
  const [year, month, day] = date.split("-");
  return year && month && day ? `${month}/${day}` : date;
}

export default function DashboardPage() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const loadSummary = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/dashboard-summary", {
        cache: "no-store",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not load dashboard data.");
      }
      setSummary(data as DashboardSummary);
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : "Could not load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  const chartDays = useMemo(() => {
    if (!summary?.today) return [];
    const amountsByDate = new Map(
      summary.dailySales.map((row) => [row.date, row.amount])
    );
    const lastDate = new Date(`${summary.today}T00:00:00Z`);
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(lastDate);
      date.setUTCDate(lastDate.getUTCDate() - (6 - index));
      const key = date.toISOString().slice(0, 10);
      return {
        date: key,
        label: formatDateLabel(key),
        amount: amountsByDate.get(key) || 0,
      };
    });
  }, [summary]);

  const maxDailySales = Math.max(1, ...chartDays.map((day) => day.amount));
  const kpiCards = [
    {
      title: "Today's Sales",
      secondaryTitle: "Monthly Revenue",
      primaryValue: formatPeso(summary?.todaySales || 0),
      secondaryValue: formatPeso(summary?.monthlyRevenue || 0),
      detail: "Based on non-cancelled order dates",
      icon: BarChart3,
      tone: "border-blue-300 bg-blue-50",
      iconTone: "bg-blue-600 text-white",
      href: "/dashboard/sales-reports",
    },
    {
      title: "Pending Balances",
      primaryValue: formatPeso(summary?.pendingBalances || 0),
      detail: "Outstanding balances on active orders",
      icon: Wallet,
      tone: "border-amber-300 bg-amber-50",
      iconTone: "bg-amber-500 text-white",
      href: "/dashboard/customer-database",
    },
    {
      title: "Active Production Jobs",
      primaryValue: loading
        ? "—"
        : String(summary?.activeProductionJobs || 0),
      detail: "Jobs not yet released or completed",
      icon: Clock3,
      tone: "border-indigo-300 bg-indigo-50",
      iconTone: "bg-indigo-600 text-white",
      href: "/dashboard/orders-production",
    },
    {
      title: "Low Stock Alerts",
      primaryValue: loading ? "—" : String(summary?.lowStockCount || 0),
      detail: `Materials at ${summary?.lowStockThreshold ?? 5} units or below`,
      icon: AlertTriangle,
      tone: "border-rose-300 bg-rose-50",
      iconTone: "bg-rose-600 text-white",
      href: "/dashboard/materials-inventory",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <header className="flex flex-col justify-between gap-4 rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-md sm:flex-row sm:items-center sm:p-7">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-cyan-300 shadow-sm">
            <Printer className="h-6 w-6" />
          </span>
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-blue-700 uppercase">
              WOOP PRINTS
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">
              Dashboard
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadSummary()}
          disabled={loading}
          className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-xl border-2 border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 shadow-sm transition hover:bg-slate-100 disabled:cursor-wait disabled:opacity-60 sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh dashboard
        </button>
      </header>

      {errorMessage && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-800"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={() => void loadSummary()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-bold hover:bg-rose-100"
          >
            Try again
          </button>
        </div>
      )}

      <section aria-label="Key performance indicators">
        <div className="mb-4">
          <h2 className="text-lg font-extrabold text-slate-950">KPI Summary</h2>
          <p className="mt-1 text-sm text-slate-600">
            Live sales, collections, production, and inventory snapshot
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.title}
                href={card.href}
                className={`rounded-2xl border-2 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${card.tone}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-700">
                      {card.title}
                    </p>
                    <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950">
                      {loading ? "—" : card.primaryValue}
                    </p>
                    {card.secondaryTitle && (
                      <div className="mt-3 border-t border-blue-200 pt-2">
                        <p className="text-xs font-semibold text-slate-600">
                          {card.secondaryTitle}
                        </p>
                        <p className="mt-0.5 text-lg font-bold text-slate-900">
                          {loading ? "—" : card.secondaryValue}
                        </p>
                      </div>
                    )}
                  </div>
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-sm ${card.iconTone}`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <p className="mt-3 text-xs font-medium text-slate-600">
                  {card.detail}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-label="Dashboard shortcuts">
        <div className="mb-4">
          <h2 className="text-lg font-extrabold text-slate-950">Quick Actions</h2>
          <p className="mt-1 text-sm text-slate-600">
            Open a shop workflow
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {dashboardActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.title}
                href={action.href}
                className={`group flex min-h-40 items-start gap-4 rounded-2xl border-2 p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${action.tone}`}
              >
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm ${action.iconTone}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-base font-extrabold text-slate-950">
                    {action.title}
                  </span>
                  <span className="mt-2 text-sm leading-5 text-slate-700">
                    {action.description}
                  </span>
                  <span className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-bold text-slate-900">
                    Open
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section aria-label="Sales overview and recent activity">
        <div className="mb-4">
          <h2 className="text-lg font-extrabold text-slate-950">
            Sales &amp; Inventory Monitoring
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Seven-day sales overview, latest orders, and materials to restock
          </p>
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-md">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-950">Sales Overview</h3>
                <p className="mt-1 text-xs text-slate-600">
                  Daily order sales for the last 7 days
                </p>
              </div>
              <span className="rounded-lg bg-blue-100 p-2 text-blue-800">
                <BarChart3 className="h-4 w-4" />
              </span>
            </div>
            <div
              role="img"
              aria-label="Bar chart showing daily sales for the last seven days"
              className="mt-5 grid h-44 grid-cols-7 items-end gap-2 border-b border-l border-slate-300 px-2"
            >
              {chartDays.map((day) => (
                <div
                  key={day.date}
                  className="flex h-full flex-col items-center justify-end gap-2"
                  title={`${day.date}: ${formatPeso(day.amount)}`}
                >
                  <span className="max-w-full truncate text-[10px] font-semibold text-slate-600">
                    {loading ? "" : day.amount > 0 ? formatPeso(day.amount) : ""}
                  </span>
                  <div
                    className="w-full min-w-4 rounded-t-md bg-blue-600 transition-all"
                    style={{
                      height: loading
                        ? "0%"
                        : `${Math.max(4, (day.amount / maxDailySales) * 100)}%`,
                    }}
                  />
                  <span className="pb-2 text-[10px] font-bold text-slate-700">
                    {day.label}
                  </span>
                </div>
              ))}
              {loading && chartDays.length === 0 &&
                Array.from({ length: 7 }, (_, index) => (
                  <div
                    key={`loading-${index}`}
                    className="h-full animate-pulse rounded-t-md bg-slate-100"
                  />
                ))}
              {!loading && chartDays.length === 0 && (
                <p className="col-span-7 self-center text-center text-sm text-slate-500">
                  Sales chart will appear when dashboard data loads.
                </p>
              )}
            </div>
            <Link
              href="/dashboard/sales-reports"
              className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-blue-700 hover:underline"
            >
              View sales reports <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="space-y-5">
            <div className="rounded-2xl border-2 border-slate-300 bg-white p-5 shadow-md">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <h3 className="font-extrabold text-slate-950">Recent Orders</h3>
                  <p className="mt-1 text-xs text-slate-600">
                    Latest customer orders
                  </p>
                </div>
                <ClipboardList className="h-5 w-5 text-amber-700" />
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full min-w-[420px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600">
                      <th className="py-2 pr-3 font-bold">Order / Customer</th>
                      <th className="px-2 py-2 font-bold">Status</th>
                      <th className="py-2 pl-2 text-right font-bold">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {loading ? (
                      <tr>
                        <td colSpan={3} className="py-4 text-center text-slate-500">
                          Loading recent orders...
                        </td>
                      </tr>
                    ) : summary?.recentOrders.length ? (
                      summary.recentOrders.map((order) => (
                        <tr key={order.orderNo} className="text-slate-700">
                          <td className="py-2 pr-3">
                            <span className="block font-bold text-slate-900">
                              {order.orderNo}
                            </span>
                            <span className="block max-w-48 truncate text-slate-600">
                              {order.customerName} · {order.orderDate}
                            </span>
                          </td>
                          <td className="px-2 py-2">{order.productionStatus}</td>
                          <td className="py-2 pl-2 text-right font-semibold">
                            {formatPeso(order.balance)}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="py-4 text-center text-slate-500">
                          No recent active orders.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <Link
                href="/dashboard/orders-production"
                className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-blue-700 hover:underline"
              >
                Monitor all orders <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="rounded-2xl border-2 border-rose-300 bg-rose-50/60 p-5 shadow-md">
              <div className="flex items-center justify-between gap-3 border-b border-rose-200 pb-3">
                <div>
                  <h3 className="font-extrabold text-slate-950">
                    Materials to Restock
                  </h3>
                  <p className="mt-1 text-xs text-slate-700">
                    Stock at {summary?.lowStockThreshold ?? 5} units or below
                  </p>
                </div>
                <PackageOpen className="h-5 w-5 text-rose-700" />
              </div>
              <ul className="mt-2 divide-y divide-rose-100">
                {loading ? (
                  <li className="py-3 text-sm text-slate-600">
                    Loading inventory alerts...
                  </li>
                ) : summary?.lowStockItems.length ? (
                  summary.lowStockItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="truncate font-semibold text-slate-800">
                        {item.name}
                      </span>
                      <span className="shrink-0 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-extrabold text-rose-800">
                        {item.quantity} {item.unit}
                      </span>
                    </li>
                  ))
                ) : (
                  <li className="py-3 text-sm font-medium text-emerald-800">
                    No materials at or below the low-stock threshold.
                  </li>
                )}
              </ul>
              <Link
                href="/dashboard/materials-inventory"
                className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-rose-800 hover:underline"
              >
                Open inventory <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
