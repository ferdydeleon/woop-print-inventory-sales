"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArchiveRestore, RefreshCw, Search } from "lucide-react";

export interface ArchiveEntry {
  id: string;
  archivedAt: string;
  recordKey: string;
  modules: string[];
  archivedBy: string;
  rowsCount: number;
  source?: "archive_log" | "orders_table";
}

function formatDateTime(value: string) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString("en-PH", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ArchivePage() {
  const [records, setRecords] = useState<ArchiveEntry[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const fetchArchive = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/archive", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Failed to load archive (${res.status})`);
      }
      const data = await res.json();
      const list: ArchiveEntry[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.records)
          ? data.records
          : [];
      setRecords(list);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Unable to load archived records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchArchive();
  }, [fetchArchive]);

  const handleRestore = async (entry: ArchiveEntry) => {
    const confirmed = window.confirm(
      `Restore "${entry.recordKey}" (${entry.rowsCount} row${entry.rowsCount === 1 ? "" : "s"})?`
    );
    if (!confirmed) return;

    setRestoringId(entry.id);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const res = await fetch(`/api/archive/${encodeURIComponent(entry.id)}`, {
        method: "POST",
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || `Restore failed (${res.status})`);
      }
      setRecords((prev) => prev.filter((item) => item.id !== entry.id));
      setStatusMsg(`Restored ${entry.recordKey}.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to restore record."
      );
    } finally {
      setRestoringId(null);
    }
  };

  const filteredRecords = records.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.recordKey.toLowerCase().includes(q) ||
      item.archivedBy.toLowerCase().includes(q) ||
      item.modules.some((m) => m.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-2xs">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Archive</h2>
          <p className="text-xs text-slate-500">
            Soft-deleted records and linked orders · Restore available to admins
          </p>
        </div>

        <button
          type="button"
          onClick={fetchArchive}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Search */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search order no., module, or staff..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-700">
          {statusMsg}
        </div>
      )}

      {/* Archive Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="px-4 py-3">Archived At</th>
                <th className="px-4 py-3">Order / Record</th>
                <th className="px-4 py-3">Modules</th>
                <th className="px-4 py-3">Archived By</th>
                <th className="px-4 py-3 text-right">Rows</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>

            {loading ? (
              <tbody>
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    Loading archived records...
                  </td>
                </tr>
              </tbody>
            ) : filteredRecords.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-400">
                    No archived records found.
                  </td>
                </tr>
              </tbody>
            ) : (
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((item) => {
                  const isRestoring = restoringId === item.id;
                  return (
                    <tr key={item.id} className="transition hover:bg-slate-50/80">
                      <td className="px-4 py-3.5 align-top whitespace-nowrap text-slate-700">
                        <div className="font-medium text-slate-900">
                          {formatDateTime(item.archivedAt)}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {item.archivedAt}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top font-mono font-bold text-blue-700">
                        {item.recordKey}
                      </td>

                      <td className="px-4 py-3.5 align-top text-slate-700">
                        {item.modules.length > 0 ? item.modules.join(", ") : "—"}
                      </td>

                      <td className="px-4 py-3.5 align-top text-slate-700">
                        {item.archivedBy || "admin"}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-mono font-semibold text-slate-900 tabular-nums">
                        {Number(item.rowsCount || 0)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <button
                          type="button"
                          disabled={isRestoring}
                          onClick={() => handleRestore(item)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                        >
                          <ArchiveRestore className="h-3.5 w-3.5 text-blue-600" />
                          <span>{isRestoring ? "Restoring..." : "Restore"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}