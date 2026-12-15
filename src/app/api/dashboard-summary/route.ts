import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { ensureOrderJobCardsTable } from "@/lib/order-job-cards-schema";

interface SalesSummaryRow extends RowDataPacket {
  today_sales: string | number;
  month_sales: string | number;
  today: string;
}

interface NumberSummaryRow extends RowDataPacket {
  total: string | number;
}

interface DailySalesRow extends RowDataPacket {
  sale_date: string;
  amount: string | number;
}

interface RecentOrderRow extends RowDataPacket {
  order_no: string;
  customer_name: string;
  order_date: string;
  grand_total: string | number;
  balance: string | number;
  production_status: string;
}

interface LowStockRow extends RowDataPacket {
  id: string;
  material_name: string;
  stock_quantity: string | number;
  unit_of_measurement: string;
}

const LOW_STOCK_THRESHOLD = 5;

export async function GET() {
  try {
    await ensureOrderJobCardsTable();
    const [
      [salesRows],
      [balanceRows],
      [activeJobRows],
      [lowStockRows],
      [lowStockCountRows],
      [recentOrderRows],
      [dailySalesRows],
    ] = await Promise.all([
      db.query<SalesSummaryRow[]>(
        `SELECT
           DATE_FORMAT(CURRENT_DATE, '%Y-%m-%d') AS today,
           COALESCE(SUM(CASE
             WHEN order_date >= CURRENT_DATE
              AND order_date < DATE_ADD(CURRENT_DATE, INTERVAL 1 DAY)
             THEN grand_total ELSE 0 END), 0) AS today_sales,
           COALESCE(SUM(CASE
             WHEN YEAR(order_date) = YEAR(CURRENT_DATE)
              AND MONTH(order_date) = MONTH(CURRENT_DATE)
             THEN grand_total ELSE 0 END), 0) AS month_sales
         FROM orders
         WHERE order_status NOT IN ('Cancelled', 'Archived')`
      ),
      db.query<NumberSummaryRow[]>(
        `SELECT COALESCE(SUM(balance), 0) AS total
         FROM orders
         WHERE order_status = 'Active' AND balance > 0`
      ),
      db.query<NumberSummaryRow[]>(
        `SELECT COUNT(*) AS total
         FROM order_job_cards jc
         INNER JOIN orders o ON o.id = jc.order_id
         WHERE o.order_status = 'Active'
           AND jc.production_status NOT IN ('Released', 'Completed', 'Cancelled', 'Archived', 'Done')`
      ),
      db.query<LowStockRow[]>(
        `SELECT id, material_name, stock_quantity, unit_of_measurement
         FROM materials
         WHERE stock_quantity <= ?
         ORDER BY stock_quantity ASC, material_name ASC
         LIMIT 5`,
        [LOW_STOCK_THRESHOLD]
      ),
      db.query<NumberSummaryRow[]>(
        `SELECT COUNT(*) AS total
         FROM materials
         WHERE stock_quantity <= ?`,
        [LOW_STOCK_THRESHOLD]
      ),
      db.query<RecentOrderRow[]>(
        `SELECT
           order_no,
           customer_name,
           DATE_FORMAT(order_date, '%Y-%m-%d') AS order_date,
           grand_total,
           balance,
           production_status
         FROM orders
         WHERE order_status NOT IN ('Cancelled', 'Archived')
         ORDER BY created_at DESC
         LIMIT 5`
      ),
      db.query<DailySalesRow[]>(
        `SELECT
           DATE_FORMAT(order_date, '%Y-%m-%d') AS sale_date,
           COALESCE(SUM(grand_total), 0) AS amount
         FROM orders
         WHERE order_status NOT IN ('Cancelled', 'Archived')
           AND order_date >= DATE_SUB(CURRENT_DATE, INTERVAL 6 DAY)
           AND order_date < DATE_ADD(CURRENT_DATE, INTERVAL 1 DAY)
         GROUP BY DATE_FORMAT(order_date, '%Y-%m-%d')
         ORDER BY sale_date ASC`
      ),
    ]);

    return NextResponse.json({
      today: String(salesRows[0]?.today || ""),
      todaySales: Number(salesRows[0]?.today_sales || 0),
      monthlyRevenue: Number(salesRows[0]?.month_sales || 0),
      pendingBalances: Number(balanceRows[0]?.total || 0),
      activeProductionJobs: Number(activeJobRows[0]?.total || 0),
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      lowStockCount: Number(lowStockCountRows[0]?.total || 0),
      lowStockItems: lowStockRows.map((row) => ({
        id: String(row.id),
        name: String(row.material_name),
        quantity: Number(row.stock_quantity || 0),
        unit: String(row.unit_of_measurement || ""),
      })),
      recentOrders: recentOrderRows.map((row) => ({
        orderNo: String(row.order_no),
        customerName: String(row.customer_name),
        orderDate: String(row.order_date),
        total: Number(row.grand_total || 0),
        balance: Number(row.balance || 0),
        productionStatus: String(row.production_status || "Pending"),
      })),
      dailySales: dailySalesRows.map((row) => ({
        date: String(row.sale_date),
        amount: Number(row.amount || 0),
      })),
    });
  } catch (error: unknown) {
    const details =
      error instanceof Error ? error.message : "Unknown dashboard summary error.";
    console.error("GET /api/dashboard-summary failed:", details);
    return NextResponse.json(
      { error: "Could not load dashboard summary." },
      { status: 500 }
    );
  }
}
