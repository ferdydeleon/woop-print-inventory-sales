import { NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db"; // Palitan kung iba ang path ng iyong mysql2 pool/connection

interface ArchiveLogDetail extends RowDataPacket {
  id: string;
  record_key: string;
  source_table: string;
  source_id: string | null;
  restored_at: Date | string | null;
  payload_json: string | Record<string, unknown> | null;
}

interface OrderIdRow extends RowDataPacket {
  id: string;
  order_no: string;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id).trim();

  if (!decodedId) {
    return NextResponse.json(
      { error: "Archive ID is required." },
      { status: 400 }
    );
  }

  let restoredBy = "admin";
  try {
    const body = await request.json().catch(() => null);
    if (body && typeof body.restoredBy === "string" && body.restoredBy.trim()) {
      restoredBy = body.restoredBy.trim();
    }
  } catch {
    // Ignore empty body
  }

  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    if (decodedId.startsWith("order:")) {
      const orderId = decodedId.slice("order:".length);
      const [orders] = await conn.query<OrderIdRow[]>(
        `SELECT id, order_no FROM orders WHERE id = ? FOR UPDATE`,
        [orderId]
      );

      if (orders.length === 0) {
        await conn.rollback();
        return NextResponse.json(
          { error: "Archived order not found." },
          { status: 404 }
        );
      }

      await conn.query<ResultSetHeader>(
        `UPDATE orders
         SET order_status = 'Active', archived_at = NULL
         WHERE id = ?`,
        [orderId]
      );

      await conn.query<ResultSetHeader>(
        `UPDATE archive_logs
         SET restored_at = NOW(3), restored_by = ?
         WHERE source_table = 'orders' AND source_id = ? AND restored_at IS NULL`,
        [restoredBy, orderId]
      );

      await conn.commit();
      return NextResponse.json({
        ok: true,
        id: decodedId,
        recordKey: orders[0].order_no,
      });
    }

    const [logs] = await conn.query<ArchiveLogDetail[]>(
      `SELECT id, record_key, source_table, source_id, restored_at, payload_json
       FROM archive_logs
       WHERE id = ? FOR UPDATE`,
      [decodedId]
    );

    if (logs.length === 0) {
      await conn.rollback();
      return NextResponse.json(
        { error: "Archive record not found." },
        { status: 404 }
      );
    }

    const log = logs[0];
    if (log.restored_at) {
      await conn.rollback();
      return NextResponse.json(
        { error: "Record has already been restored." },
        { status: 409 }
      );
    }

    if (log.source_table === "orders" && log.source_id) {
      let payload: Record<string, unknown> = {};
      if (typeof log.payload_json === "string") {
        payload = JSON.parse(log.payload_json);
      } else if (log.payload_json) {
        payload = log.payload_json;
      }
      const restoredStatus =
        payload.previousOrderStatus === "Cancelled" ? "Cancelled" : "Active";
      const [result] = await conn.query<ResultSetHeader>(
        `UPDATE orders
         SET order_status = ?, archived_at = NULL
         WHERE id = ? AND order_status = 'Archived'`,
        [restoredStatus, log.source_id]
      );
      if (result.affectedRows !== 1) {
        await conn.rollback();
        return NextResponse.json(
          { error: "The archived order no longer exists or has already been restored." },
          { status: 409 }
        );
      }
    } else if (log.source_table === "orders" || /^ORD-/i.test(log.record_key)) {
      await conn.query<ResultSetHeader>(
        `UPDATE orders
         SET order_status = 'Active', archived_at = NULL
         WHERE order_no = ?`,
        [log.record_key]
      );
    }

    await conn.query<ResultSetHeader>(
      `UPDATE archive_logs
       SET restored_at = NOW(3), restored_by = ?
       WHERE id = ?`,
      [restoredBy, decodedId]
    );

    await conn.commit();
    return NextResponse.json({
      ok: true,
      id: decodedId,
      recordKey: log.record_key,
    });
  } catch (err) {
    await conn.rollback();
    console.error(`POST /api/archive/${decodedId} error:`, err);
    return NextResponse.json(
      { error: "Failed to restore archived record." },
      { status: 500 }
    );
  } finally {
    conn.release();
  }
}