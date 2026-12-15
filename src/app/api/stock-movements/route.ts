import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db"; // Palitan kung iba ang path ng iyong mysql2 pool/connection

export type MovementType = "Deduction" | "Reversal" | "Restock" | "Adjustment";

export interface StockMovementRowDto {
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

interface StockAdjustmentRow extends RowDataPacket {
  id: string;
  material_id: string;
  code_identifier: string;
  material_name: string;
  quantity_delta: number | string;
  resulting_quantity: number | string;
  unit_of_measurement: string;
  reason_for_adjustment: string;
  created_at: Date | string;
}

function normalizeMovementType(
  delta: number,
  reason: string
): MovementType {
  const r = reason.toLowerCase();
  if (r === "restock" || r.startsWith("restock:")) {
    return "Restock";
  }
  if (r === "stock adjustment" || r.startsWith("stock adjustment:")) {
    return "Adjustment";
  }
  if (r.includes("cancel") || r.includes("revers")) {
    return "Reversal";
  }
  if (r.includes("order created") || r.includes("deduct") || delta < 0) {
    return "Deduction";
  }
  if (r.includes("restock") || r.includes("receive")) {
    return "Restock";
  }
  return "Adjustment";
}

function extractOrderNo(codeId: string, reason: string): string | null {
  const match = `${codeId} ${reason}`.match(/\bORD-[A-Z0-9-]+\b/i);
  return match ? match[0].toUpperCase() : null;
}

function toIsoString(val: Date | string | null | undefined): string {
  if (!val) return new Date().toISOString();
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? String(val) : d.toISOString();
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const typeFilter = (searchParams.get("type") || "ALL").trim().toUpperCase();

    const [rows] = await db.query<StockAdjustmentRow[]>(
      `SELECT
         id,
         material_id,
         code_identifier,
         material_name,
         quantity_delta,
         resulting_quantity,
         unit_of_measurement,
         reason_for_adjustment,
         created_at
       FROM stock_adjustments
       ORDER BY created_at DESC
       LIMIT 500`
    );

    const mapped: StockMovementRowDto[] = rows.map((r) => {
      const movementQty = Number(r.quantity_delta) || 0;
      const afterQty =
        r.resulting_quantity !== null && r.resulting_quantity !== undefined
          ? Number(r.resulting_quantity)
          : null;
      const beforeQty =
        afterQty !== null
          ? Number((afterQty - movementQty).toFixed(4))
          : null;
      const reasonText = (r.reason_for_adjustment || "").trim() || "Stock adjustment";
      const unitText = (r.unit_of_measurement || "").trim();
      const materialLabel = unitText
        ? `${r.material_name} (${unitText})`
        : r.material_name;

      return {
        id: String(r.id),
        occurredAt: toIsoString(r.created_at),
        materialLabel,
        sizeLabel: null,
        beforeQty,
        movementQty,
        afterQty,
        type: normalizeMovementType(movementQty, reasonText),
        orderNo: extractOrderNo(r.code_identifier || "", reasonText),
        userName: "admin",
        reason: reasonText,
      };
    });

    const filtered = mapped.filter((item) => {
      if (typeFilter !== "ALL" && item.type.toUpperCase() !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.materialLabel.toLowerCase().includes(q) ||
        (item.orderNo || "").toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q) ||
        item.userName.toLowerCase().includes(q)
      );
    });

    return NextResponse.json({ movements: filtered });
  } catch (err) {
    console.error("GET /api/stock-movements error:", err);
    return NextResponse.json(
      { error: "Failed to load stock movements from stock_adjustments." },
      { status: 500 }
    );
  }
}