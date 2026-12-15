import { db } from "@/lib/db";
import type { RowDataPacket } from "mysql2/promise";

let schemaPromise: Promise<void> | undefined;

export function ensureCustomerContactSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      const [columns] = await db.query<RowDataPacket[]>(
        `SELECT COLUMN_NAME FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders'
           AND COLUMN_NAME IN ('customer_email', 'customer_facebook')`
      );
      const existing = new Set(columns.map((column) => String(column.COLUMN_NAME)));
      for (const column of ["customer_email", "customer_facebook"] as const) {
        if (existing.has(column)) continue;
        try {
          await db.query(`ALTER TABLE orders ADD COLUMN ${column} VARCHAR(255) NULL`);
        } catch (error) {
          if (!(error && typeof error === "object" && "code" in error && error.code === "ER_DUP_FIELDNAME")) {
            throw error;
          }
        }
      }
    })().catch((error: unknown) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  return schemaPromise;
}
