import { db } from "@/lib/db";

let schemaPromise: Promise<void> | undefined;

export function ensureProductionStockSchema(): Promise<void> {
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await db.query(`CREATE TABLE IF NOT EXISTS product_bom_inventory_links (
        bom_item_id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        material_id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        PRIMARY KEY (bom_item_id),
        CONSTRAINT fk_bom_inventory_item FOREIGN KEY (bom_item_id) REFERENCES product_bom_items(id) ON DELETE CASCADE,
        CONSTRAINT fk_bom_inventory_material FOREIGN KEY (material_id) REFERENCES materials(id)
      ) ENGINE=InnoDB`);
      await db.query(`CREATE TABLE IF NOT EXISTS production_stock_consumptions (
        order_item_id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        order_id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        consumed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (order_item_id),
        KEY idx_production_consumptions_order (order_id)
      ) ENGINE=InnoDB`);
      await db.query(`CREATE TABLE IF NOT EXISTS production_stock_reconciliations (
        order_item_id VARCHAR(64) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
        reconciled_by VARCHAR(120) NOT NULL,
        notes TEXT NOT NULL,
        reconciled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (order_item_id)
      ) ENGINE=InnoDB`);
    })().catch((error) => {
      schemaPromise = undefined;
      throw error;
    });
  }
  return schemaPromise;
}
