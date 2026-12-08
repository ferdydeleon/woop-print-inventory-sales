import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db"; // Palitan kung iba ang path ng iyong mysql2 pool/connection

export type DepartmentKey = "ALL" | "SUBLIMATION" | "TARP_STICKERS";

export interface CategorySaleRow {
  category: string;
  sales: number;
  department: Exclude<DepartmentKey, "ALL">;
}

export interface SalesReportResponse {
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

interface OrderSummaryRow extends RowDataPacket {
  id: string;
  order_no: string;
  order_kind: string;
  grand_total: number | string;
  total_paid: number | string;
  balance: number | string;
  production_status: string;
}

interface LineItemRow extends RowDataPacket {
  order_id: string;
  category_name: string | null;
  line_total: number | string;
}

interface ExpenseRow extends RowDataPacket {
  total_expenses: number | string;
}

function normalizeDept(raw: string | null): DepartmentKey {
  const val = (raw || "ALL").trim().toUpperCase();
  if (val === "SUBLIMATION") return "SUBLIMATION";
  if (val === "TARP_STICKERS" || val === "TARP/STICKERS") return "TARP_STICKERS";
  return "ALL";
}

function mapCategoryToDept(categoryName: string, orderKind: string): Exclude<DepartmentKey, "ALL"> {
  const lower = `${categoryName} ${orderKind}`.toLowerCase();
  if (
    lower.includes("tarp") ||
    lower.includes("sticker") ||
    lower.includes("print")
  ) {
    return "TARP_STICKERS";
  }
  return "SUBLIMATION";
}

function normalizeCategoryLabel(rawName: string | null | undefined, orderKind: string): string {
  const cleaned = (rawName || "").trim();
  if (cleaned) return cleaned;
  const kindLower = (orderKind || "").toLowerCase();
  if (kindLower === "prints") return "Tarpaulin & Sticker";
  if (kindLower === "per_piece") return "Sublimation / Per-Piece";
  return "Uncategorized";
}

function isCompletedStatus(status: string | null | undefined): boolean {
  const s = (status || "").trim().toLowerCase();
  return s === "completed" || s === "released" || s === "done";
}

function isMySqlMissingTableError(err: unknown): boolean {
  const code = (err as { code?: string; errno?: number })?.code;
  return code === "ER_NO_SUCH_TABLE" || code === "ER_BAD_FIELD_ERROR";
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dept = normalizeDept(searchParams.get("dept"));

    const [orders] = await db.query<OrderSummaryRow[]>(
      `SELECT
         id,
         order_no,
         order_kind,
         grand_total,
         total_paid,
         balance,
         production_status
       FROM orders
       WHERE order_status NOT IN ('Cancelled', 'Archived')`
    );

    // Subukang kunin ang line items kung may `order_items` table
    let itemsByOrder = new Map<string, { category: string; lineTotal: number }[]>();
    if (orders.length > 0) {
      try {
        const orderIds = orders.map((o) => o.id);
        const placeholders = orderIds.map(() => "?").join(", ");
        const [itemRows] = await db.query<LineItemRow[]>(
          `SELECT
             order_id,
             COALESCE(NULLIF(TRIM(product_name), ''), NULLIF(TRIM(service_type), ''), 'Uncategorized') AS category_name,
             line_total
           FROM order_items
           WHERE order_id IN (${placeholders})`,
          orderIds
        );

        for (const row of itemRows) {
          const list = itemsByOrder.get(row.order_id) || [];
          list.push({
            category: normalizeCategoryLabel(row.category_name, "combined"),
            lineTotal: Math.max(0, Number(row.line_total) || 0),
          });
          itemsByOrder.set(row.order_id, list);
        }
      } catch (err) {
        if (!isMySqlMissingTableError(err)) throw err;
        itemsByOrder = new Map();
      }
    }

    // I-allocate ang grand_total ng bawat order (kasama ang order-level fees/discounts) sa categories
    const categoryTotals = new Map<string, { sales: number; department: Exclude<DepartmentKey, "ALL"> }>();

    let grossOrderSales = 0;
    let paymentsCollected = 0;
    let outstanding = 0;
    let masterOrders = 0;
    let pendingProduction = 0;
    let completed = 0;

    for (const ord of orders) {
      const ordTotal = Number(ord.grand_total) || 0;
      const ordPaid = Number(ord.total_paid) || 0;
      const ordBalance = Number(ord.balance) || 0;
      const ordItems = itemsByOrder.get(ord.id) || [];

      const rawItemsSum = ordItems.reduce((acc, it) => acc + it.lineTotal, 0);
      const allocations: { category: string; amount: number; department: Exclude<DepartmentKey, "ALL"> }[] = [];

      if (ordItems.length > 0 && rawItemsSum > 0) {
        for (const it of ordItems) {
          const allocatedAmount = (it.lineTotal / rawItemsSum) * ordTotal;
          allocations.push({
            category: it.category,
            amount: allocatedAmount,
            department: mapCategoryToDept(it.category, ord.order_kind),
          });
        }
      } else {
        const fallbackCat = normalizeCategoryLabel(null, ord.order_kind);
        allocations.push({
          category: fallbackCat,
          amount: ordTotal,
          department: mapCategoryToDept(fallbackCat, ord.order_kind),
        });
      }

      const matchingAllocations =
        dept === "ALL"
          ? allocations
          : allocations.filter((a) => a.department === dept);

      if (matchingAllocations.length === 0) continue;

      const deptShareRatio =
        dept === "ALL"
          ? 1
          : allocations.reduce((s, a) => s + a.amount, 0) > 0
            ? matchingAllocations.reduce((s, a) => s + a.amount, 0) /
              allocations.reduce((s, a) => s + a.amount, 0)
            : 0;

      masterOrders += 1;
      if (isCompletedStatus(ord.production_status)) {
        completed += 1;
      } else {
        pendingProduction += 1;
      }

      grossOrderSales += ordTotal * deptShareRatio;
      paymentsCollected += ordPaid * deptShareRatio;
      outstanding += ordBalance * deptShareRatio;

      for (const alloc of matchingAllocations) {
        const prev = categoryTotals.get(alloc.category) || {
          sales: 0,
          department: alloc.department,
        };
        prev.sales += alloc.amount;
        categoryTotals.set(alloc.category, prev);
      }
    }

    // Kunin ang recorded expenses kung may `expenses` table
    let recordedExpenses = 0;
    try {
      const [expRows] = await db.query<ExpenseRow[]>(
        `SELECT COALESCE(SUM(amount), 0) AS total_expenses FROM expenses`
      );
      recordedExpenses = Number(expRows[0]?.total_expenses) || 0;
    } catch (err) {
      if (!isMySqlMissingTableError(err)) throw err;
      recordedExpenses = 0;
    }

    const categorySales: CategorySaleRow[] = Array.from(categoryTotals.entries())
      .map(([category, info]) => ({
        category,
        sales: Number(info.sales.toFixed(2)),
        department: info.department,
      }))
      .sort((a, b) => b.sales - a.sales);

    const payload: SalesReportResponse = {
      department: dept,
      grossOrderSales: Number(grossOrderSales.toFixed(2)),
      paymentsCollected: Number(paymentsCollected.toFixed(2)),
      outstanding: Number(outstanding.toFixed(2)),
      masterOrders,
      pendingProduction,
      completed,
      recordedExpenses: Number(recordedExpenses.toFixed(2)),
      categorySales,
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("GET /api/sales-reports error:", err);
    return NextResponse.json(
      { error: "Failed to load sales report from database." },
      { status: 500 }
    );
  }
}