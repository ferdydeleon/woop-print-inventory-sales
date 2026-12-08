"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshCw, Search, ShieldCheck } from "lucide-react";

interface AuditTrailEntry {
  id: string;
  dateTime: string;
  user: string;
  action: string;
  module: string;
  orderOrRecord: string;
  details: string;
}

export default function AuditTrailPage() {
  const [logs, setLogs] = useState<AuditTrailEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedModule, setSelectedModule] = useState("ALL");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = useCallback(async (showSpin = false) => {
    if (showSpin) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const res = await fetch("/api/audit-trail", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error || `Failed to load audit logs (HTTP ${res.status})`);
        return;
      }
      setLogs(Array.isArray(data?.logs) ? data.logs : []);
    } catch {
      setError("Network error habang kumukuha ng audit logs.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs(false);
  }, [fetchLogs]);

  const moduleOptions = useMemo(() => {
    const unique = Array.from(new Set(logs.map((l) => l.module)));
    return ["ALL", ...unique];
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return logs.filter((entry) => {
      const matchesModule =
        selectedModule === "ALL" || entry.module === selectedModule;

      const matchesSearch =
        !q ||
        entry.user.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.module.toLowerCase().includes(q) ||
        entry.orderOrRecord.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q) ||
        entry.dateTime.toLowerCase().includes(q);

      return matchesModule && matchesSearch;
    });
  }, [logs, searchQuery, selectedModule]);

  const handleRefresh = async () => {
    await fetchLogs(true);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & Refresh Action */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              System Security &amp; Activity Log
            </span>
          </div>

          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            📋 Activity / Audit Trail
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Server-recorded user activity. Latest 500 entries.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={isRefreshing || isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 text-blue-600 ${
              isRefreshing ? "animate-spin" : ""
            }`}
          />
          <span>{isRefreshing ? "Refreshing..." : "Refresh"}</span>
        </button>
      </div>

      {/* Audit Trail Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        {/* Search & Module Filter */}
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 md:flex-row md:items-center">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Recorded Activity Logs
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredLogs.length} of {logs.length} entries (max 500)
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
              aria-label="Filter by module"
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              {moduleOptions.map((mod) => (
                <option key={mod} value={mod}>
                  {mod === "ALL" ? "All Modules" : mod}
                </option>
              ))}
            </select>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search user, action, order ID..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => fetchLogs(true)}
              className="rounded-lg bg-red-700 px-2.5 py-1 text-white hover:bg-red-800"
            >
              Retry
            </button>
          </div>
        )}

        {/* Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[920px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-4">Date &amp; Time</th>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Module</th>
                <th className="px-4 py-3">Order / Record</th>
                <th className="py-3 pl-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    Loading audit logs...
                  </td>
                </tr>
              ) : filteredLogs.length > 0 ? (
                filteredLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 font-mono text-xs whitespace-nowrap text-slate-700">
                      {entry.dateTime}
                    </td>
                    <td className="px-4 py-3 font-semibold whitespace-nowrap text-slate-900">
                      {entry.user}
                    </td>
                    <td className="px-4 py-3 text-slate-800">{entry.action}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                        {entry.module}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-blue-700">
                      {entry.orderOrRecord}
                    </td>
                    <td className="py-3 pl-4 text-slate-700">{entry.details}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    Walang audit log entry na tumugma sa iyong filter o search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}