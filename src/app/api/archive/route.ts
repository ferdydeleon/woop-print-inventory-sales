import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db"; // Palitan kung iba ang path ng iyong mysql2 pool/connection

export interface ArchiveEntryDto {
  id: string;
  archivedAt: string;
  recordKey: string;
  modules: string[];
  archivedBy: string;
  rowsCount: number;
  source: "archive_log" | "orders_table";
}

interface ArchiveLogRow extends RowDataPacket {
  id: string;
  record_key: string;
  source_table: string;
  source_id: string | null;
  modules_json: string | string[] | null;
  rows_count: number;
  archived_by: string;
  archived_at: Date | string;
}

interface ArchivedOrderRow extends RowDataPacket {
  id: string;
  order_no: string;
  archived_at: Date | string | null;
  updated_at: Date | string;
}

function parseModules(raw: string | string[] | null): string[] {
  if (!raw) return ["Orders"];
  if (Array.isArray(raw)) return raw.map(String);
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [String(parsed)];
  } catch {
    return String(raw)
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
}

function toIsoString(val: Date | string | null | undefined): string {
  if (!val) return new Date().toISOString();
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toISOString();
}

export async function GET() {
  try {
    const [logRows] = await db.query<ArchiveLogRow[]>(
      `SELECT id, record_key, source_table, source_id, modules_json, rows_count, archived_by, archived_at
       FROM archive_logs
       WHERE restored_at IS NULL
       ORDER BY archived_at DESC`
    );

    const trackedOrderIds = new Set(
      logRows
        .filter((r) => r.source_table === "orders" && r.source_id)
        .map((r) => String(r.source_id))
    );

    const [archivedOrders] = await db.query<ArchivedOrderRow[]>(
      `SELECT id, order_no, archived_at, updated_at
       FROM orders
       WHERE order_status = 'Archived'
       ORDER BY COALESCE(archived_at, updated_at) DESC`
    );

    const entries: ArchiveEntryDto[] = logRows.map((row) => ({
      id: row.id,
      archivedAt: toIsoString(row.archived_at),
      recordKey: row.record_key,
      modules: parseModules(row.modules_json),
      archivedBy: row.archived_by || "admin",
      rowsCount: Number(row.rows_count ?? 1),
      source: "archive_log",
    }));

    for (const ord of archivedOrders) {
      if (trackedOrderIds.has(ord.id)) continue;
      entries.push({
        id: `order:${ord.id}`,
        archivedAt: toIsoString(ord.archived_at ?? ord.updated_at),
        recordKey: ord.order_no,
        modules: ["Orders"],
        archivedBy: "admin",
        rowsCount: 1,
        source: "orders_table",
      });
    }

    entries.sort(
      (a, b) =>
        new Date(b.archivedAt).getTime() - new Date(a.archivedAt).getTime()
    );

    return NextResponse.json({ records: entries });
  } catch (err) {
    console.error("GET /api/archive error:", err);
    return NextResponse.json(
      { error: "Failed to fetch archived records." },
      { status: 500 }
    );
  }
}