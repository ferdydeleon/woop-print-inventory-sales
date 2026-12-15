import { db } from "@/lib/db";

let schemaSetup: Promise<void> | null = null;

export function ensureOrderJobCardsTable(): Promise<void> {
  if (!schemaSetup) {
    schemaSetup = (async () => {
      await db.query(
        `CREATE TABLE IF NOT EXISTS order_job_cards (
           id VARCHAR(64) NOT NULL,
           order_id VARCHAR(64) NOT NULL,
           order_item_id VARCHAR(64) NULL,
           design_batch VARCHAR(100) NOT NULL,
           product_name VARCHAR(255) NOT NULL,
           qty DECIMAL(12, 3) NOT NULL DEFAULT 0,
           production_status VARCHAR(50) NOT NULL DEFAULT 'Pending',
           qc_layout_ok TINYINT(1) NOT NULL DEFAULT 0,
           qc_color_ok TINYINT(1) NOT NULL DEFAULT 0,
           qc_print_ok TINYINT(1) NOT NULL DEFAULT 0,
           qc_finish_ok TINYINT(1) NOT NULL DEFAULT 0,
           created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
           updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
             ON UPDATE CURRENT_TIMESTAMP,
           PRIMARY KEY (id),
           KEY idx_order_job_cards_order_id (order_id),
           KEY idx_order_job_cards_order_item_id (order_item_id)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
      );

      await db.query(
        `INSERT IGNORE INTO order_job_cards (
           id, order_id, order_item_id, design_batch, product_name, qty,
           production_status, qc_layout_ok, qc_color_ok, qc_print_ok, qc_finish_ok
         )
         SELECT
           CONCAT('job-', LEFT(SHA2(oi.id, 256), 24)),
           oi.order_id,
           oi.id,
           oi.design_batch,
           oi.product_name,
           oi.qty,
           COALESCE(o.production_status, 'Pending'),
           0, 0, 0, 0
         FROM order_items oi
         INNER JOIN orders o ON o.id = oi.order_id
         WHERE NOT EXISTS (
           SELECT 1
           FROM order_job_cards jc
           WHERE jc.order_item_id = oi.id
         )`
      );
    })().catch((error: unknown) => {
      schemaSetup = null;
      throw error;
    });
  }

  return schemaSetup;
}
