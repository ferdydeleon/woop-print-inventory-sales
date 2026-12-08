import crypto from "crypto";
import { cookies } from "next/headers";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";

export interface AuditLogInput {
  user?: string;
  action: string;
  module: string;
  orderOrRecord?: string | null;
  details?: string | null;
}

interface SessionUserRow extends RowDataPacket {
  id: number | string;
  email: string;
  full_name: string;
  role: string;
}

/**
 * Nag-i-insert ng bagong record sa audit_trails table.
 */
export async function logAuditTrail(input: AuditLogInput): Promise<void> {
  const user = String(input.user ?? "admin").trim() || "admin";
  const action = String(input.action ?? "").trim();
  const moduleName = String(input.module ?? "").trim();
  const orderOrRecord =
    input.orderOrRecord !== undefined && input.orderOrRecord !== null
      ? String(input.orderOrRecord).trim()
      : null;
  const details =
    input.details !== undefined && input.details !== null
      ? String(input.details).trim()
      : null;

  if (!action || !moduleName) return;

  await db.query(
    `INSERT INTO audit_trails (id, user_name, action, module, order_or_record, details)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      user,
      action,
      moduleName,
      orderOrRecord || null,
      details || null,
    ]
  );
}

/**
 * Kinukuha ang kasalukuyang naka-login na user mula sa `woop_session` cookie.
 * Puwede itong gamitin sa supplier / materials / orders routes.
 */
export async function getSessionUser(): Promise<{
  id: string;
  email: string;
  fullName: string;
  role: string;
  displayName: string;
} | null> {
  try {
    const cookieStore = await cookies();
    const sessionUserId = cookieStore.get("woop_session")?.value?.trim();
    if (!sessionUserId) return null;

    const [rows] = await db.query<SessionUserRow[]>(
      "SELECT id, email, full_name, role FROM users WHERE id = ? LIMIT 1",
      [sessionUserId]
    );

    const row = rows[0];
    if (!row) return null;

    const fullName = String(row.full_name || "").trim();
    const email = String(row.email || "").trim();

    return {
      id: String(row.id),
      email,
      fullName,
      role: String(row.role || "").trim(),
      displayName: fullName || email || "admin",
    };
  } catch {
    return null;
  }
}