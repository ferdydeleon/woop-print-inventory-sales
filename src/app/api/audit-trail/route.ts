import { NextRequest, NextResponse } from "next/server";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import crypto from "crypto";
import { db } from "@/lib/db";

export interface AuditLogInput {
  user?: string;
  action: string;
  module: string;
  orderOrRecord?: string | null;
  details?: string | null;
}

export function formatSqlDateTime(value: unknown): string {
  const date = value instanceof Date ? value : new Date(String(value ?? ""));
  if (Number.isNaN(date.getTime())) {
    return String(value ?? "");
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds()
  )}`;
}

/**
 * Reusable helper para sa ibang API routes (e.g. /api/products, /api/categories).
 * Hindi magpapa-fail ng main operation kung magka-error sa audit logging.
 */
export async function recordAuditTrail(
  input: AuditLogInput,
  executor: Pick<typeof db, "query"> | PoolConnection = db
): Promise<string | null> {
  try {
    const user = String(input.user ?? "admin").trim() || "admin";
    const action = String(input.action ?? "").trim();
    const moduleName = String(input.module ?? "").trim();
    const orderOrRecord = String(input.orderOrRecord ?? "").trim();
    const details = String(input.details ?? "").trim();

    if (!action || !moduleName) {
      return null;
    }

    const id = crypto.randomUUID();

    await executor.query(
      `INSERT INTO audit_trails (id, user_name, action, module, order_or_record, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, user, action, moduleName, orderOrRecord || null, details || null]
    );

    return id;
  } catch (err) {
    console.error("Failed to record audit trail:", err);
    return null;
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const moduleFilter = String(searchParams.get("module") ?? "ALL").trim();
    const q = String(searchParams.get("q") ?? "").trim().toLowerCase();
    const rawLimit = Number(searchParams.get("limit") ?? 500);
    const limit =
      Number.isFinite(rawLimit) && rawLimit > 0
        ? Math.min(Math.floor(rawLimit), 1000)
        : 500;

    const whereClauses: string[] = [];
    const params: (string | number)[] = [];

    if (moduleFilter && moduleFilter.toUpperCase() !== "ALL") {
      whereClauses.push("module = ?");
      params.push(moduleFilter);
    }

    if (q) {
      whereClauses.push(
        "(LOWER(user_name) LIKE ? OR LOWER(action) LIKE ? OR LOWER(module) LIKE ? OR LOWER(COALESCE(order_or_record, '')) LIKE ? OR LOWER(COALESCE(details, '')) LIKE ?)"
      );
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const whereSql =
      whereClauses.length > 0 ? `WHERE ${whereClauses.join(" AND ")}` : "";

    params.push(limit);

    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT
         id,
         user_name,
         action,
         module,
         order_or_record,
         details,
         created_at
       FROM audit_trails
       ${whereSql}
       ORDER BY created_at DESC
       LIMIT ?`,
      params
    );

    const logs = rows.map((row) => ({
      id: String(row.id),
      dateTime: formatSqlDateTime(row.created_at),
      user: String(row.user_name),
      action: String(row.action),
      module: String(row.module),
      orderOrRecord: row.order_or_record ? String(row.order_or_record) : "—",
      details: row.details ? String(row.details) : "",
    }));

    return NextResponse.json({ logs });
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to fetch audit logs." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const user = String(body?.user ?? "admin").trim() || "admin";
    const action = String(body?.action ?? "").trim();
    const moduleName = String(body?.module ?? "").trim();
    const orderOrRecord = String(body?.orderOrRecord ?? "").trim();
    const details = String(body?.details ?? "").trim();

    if (!action || !moduleName) {
      return NextResponse.json(
        { error: "Action at Module ay required." },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();

    await db.query(
      `INSERT INTO audit_trails (id, user_name, action, module, order_or_record, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, user, action, moduleName, orderOrRecord || null, details || null]
    );

    return NextResponse.json(
      {
        ok: true,
        id,
        log: {
          id,
          dateTime: formatSqlDateTime(new Date()),
          user,
          action,
          module: moduleName,
          orderOrRecord: orderOrRecord || "—",
          details,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to record audit log." },
      { status: 500 }
    );
  }
}