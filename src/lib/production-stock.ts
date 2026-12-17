import crypto from "crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";

export const PRODUCTION_STATUSES = [
  "Pending", "Designing", "For Approval", "Approved", "For Production",
  "In Production", "QC", "Ready", "Released",
] as const;

export function consumesStock(status: string) {
  return ["In Production", "QC", "Ready", "Released"].includes(status);
}

export class ProductionStockError extends Error {}
export class LegacyProductionStockError extends ProductionStockError {}

function parseObject(raw: unknown): Record<string, unknown> {
  if (raw === null || raw === undefined || raw === "") return {};
  let parsed: unknown;
  try {
    parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    throw new ProductionStockError("Order item details are invalid.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new ProductionStockError("Order item details are invalid.");
  }
  return parsed as Record<string, unknown>;
}

export async function consumeProductionStock(
  conn: PoolConnection,
  orderId: string,
  itemId: string,
  orderNo: string
) {
  const [items] = await conn.query<RowDataPacket[]>(
    `SELECT product_id, product_name, qty, specs_json, size_breakdown_json, player_list_json
     FROM order_items WHERE id = ? AND order_id = ? FOR UPDATE`,
    [itemId, orderId]
  );
  const item = items[0];
  if (!item || !item.product_id) {
    throw new ProductionStockError("Select a catalog product for this order item before starting production.");
  }

  const [products] = await conn.query<RowDataPacket[]>(
    `SELECT bom_basis FROM catalog_products WHERE id = ? FOR UPDATE`,
    [item.product_id]
  );
  if (!products.length) {
    throw new ProductionStockError("The order item's catalog product no longer exists.");
  }
  const [recipe] = await conn.query<RowDataPacket[]>(
    `SELECT b.material_name, b.size_variant, b.qty_per_unit, b.unit, l.material_id
     FROM product_bom_items b
     LEFT JOIN product_bom_inventory_links l ON l.bom_item_id = b.id
     WHERE b.product_id = ?`,
    [item.product_id]
  );
  if (!recipe.length || recipe.some((row) => !row.material_id)) {
    throw new ProductionStockError(`Configure and link every material in the recipe for ${item.product_name} before starting production.`);
  }

  const qty = Number(item.qty);
  if (!Number.isFinite(qty) || qty <= 0) {
    throw new ProductionStockError("Order quantity must be greater than zero.");
  }
  let area = 1;
  if (products[0].bom_basis === "Total area (square feet)") {
    const specs = parseObject(item.specs_json);
    const length = Number(specs.length);
    const width = Number(specs.width);
    const unit = String(specs.dimensionUnit || "");
    const factors: Record<string, number> = { ft: 1, inch: 1 / 12, cm: 1 / 30.48, m: 1 / 0.3048 };
    const factor = factors[unit];
    if (!Number.isFinite(length) || !Number.isFinite(width) || length <= 0 || width <= 0 || !factor) {
      throw new ProductionStockError("Enter a valid length, width, and unit for this area-based order item.");
    }
    area = length * width * factor * factor;
  }

  const sizes: Record<string, number> = {};
  const variants = new Set(recipe.map((r) => String(r.size_variant || "").trim().toUpperCase()).filter(Boolean));
  if (variants.size) {
    const playerData = parseObject(item.player_list_json);
    let breakdown = parseObject(item.size_breakdown_json);
    if (playerData.customJersey === true && Array.isArray(playerData.customJerseyEntries)) {
      breakdown = {};
      for (const entry of playerData.customJerseyEntries) {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
          throw new ProductionStockError("The custom jersey size breakdown is invalid.");
        }
        const size = String((entry as Record<string, unknown>).size || "").trim().toUpperCase();
        if (!size) throw new ProductionStockError("Enter a size for every custom jersey.");
        breakdown[size] = Number(breakdown[size] || 0) + 1;
      }
    }
    for (const [key, value] of Object.entries(breakdown)) {
      if (key === "summary") continue;
      const count = Number(value);
      if (!Number.isFinite(count) || count < 0 || !Number.isInteger(count)) {
        throw new ProductionStockError("The order's size breakdown is invalid.");
      }
      if (count > 0) sizes[key.toUpperCase()] = count;
    }
    const total = Object.values(sizes).reduce((sum, count) => sum + count, 0);
    if (total !== qty || Object.keys(sizes).some((size) => !variants.has(size))) {
      throw new ProductionStockError("Enter a complete size breakdown and configure a recipe for every ordered size.");
    }
  }

  const requirements = new Map<string, { quantity: number; unit: string }>();
  for (const row of recipe) {
    const materialId = String(row.material_id);
    const rate = Number(row.qty_per_unit);
    if (!Number.isFinite(rate) || rate <= 0) {
      throw new ProductionStockError("Every recipe quantity must be greater than zero.");
    }
    const size = String(row.size_variant || "").trim().toUpperCase();
    const amount = rate * area * (size ? (sizes[size] || 0) : qty);
    const existing = requirements.get(materialId);
    if (existing && existing.unit !== String(row.unit)) {
      throw new ProductionStockError("Recipe units do not match for the same material.");
    }
    requirements.set(materialId, { quantity: (existing?.quantity || 0) + amount, unit: String(row.unit) });
  }

  for (const [materialId, requirement] of [...requirements.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    if (requirement.quantity === 0) continue;
    const requiredMillis = Math.ceil(requirement.quantity * 1000 - 1e-9);
    if (!Number.isSafeInteger(requiredMillis) || requiredMillis <= 0) {
      throw new ProductionStockError("The calculated material quantity is invalid.");
    }
    const [materials] = await conn.query<RowDataPacket[]>(
      `SELECT id, material_name, code_identifier, stock_quantity, unit_of_measurement
       FROM materials WHERE id = ? FOR UPDATE`,
      [materialId]
    );
    const material = materials[0];
    if (!material || String(material.unit_of_measurement) !== requirement.unit) {
      throw new ProductionStockError("A recipe material is missing or its unit has changed. Update the recipe.");
    }
    const availableMillis = Math.round(Number(material.stock_quantity) * 1000);
    if (availableMillis < requiredMillis) {
      throw new ProductionStockError(`Insufficient stock for ${material.material_name}: need ${requiredMillis / 1000} ${material.unit_of_measurement}, available ${availableMillis / 1000}.`);
    }
    const remaining = (availableMillis - requiredMillis) / 1000;
    await conn.query(`UPDATE materials SET stock_quantity = ? WHERE id = ?`, [remaining, materialId]);
    await conn.query(
      `INSERT INTO stock_adjustments
       (id, material_id, code_identifier, material_name, quantity_delta, resulting_quantity, unit_of_measurement, reason_for_adjustment)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), materialId, material.code_identifier, material.material_name,
        -requiredMillis / 1000, remaining, material.unit_of_measurement, `Production deduction: ${orderNo}`]
    );
  }
  await conn.query(
    `INSERT INTO production_stock_consumptions (order_item_id, order_id) VALUES (?, ?)`,
    [itemId, orderId]
  );
}
