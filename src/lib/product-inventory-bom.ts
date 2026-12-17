import crypto from "crypto";
import type { PoolConnection, RowDataPacket } from "mysql2/promise";

export interface InventoryBomInput {
  materialId?: string | null;
  sizeVariant?: string | null;
  qtyPerUnit?: number;
}

export class InvalidInventoryBomError extends Error {}

export async function saveInventoryBom(
  conn: PoolConnection,
  productId: string,
  items: InventoryBomInput[]
) {
  const saved = [];
  for (const item of items) {
    const materialId = String(item.materialId ?? "").trim();
    const qty = Number(item.qtyPerUnit);
    const size = String(item.sizeVariant ?? "").trim().toUpperCase();
    if (!materialId) {
      throw new InvalidInventoryBomError("Select an inventory material for every recipe item.");
    }
    if (!Number.isFinite(qty) || qty <= 0 || qty > 999999999.999 ||
        Math.abs(qty * 1000 - Math.round(qty * 1000)) > 1e-7) {
      throw new InvalidInventoryBomError("Recipe quantities must be positive and have at most three decimal places.");
    }
    if (size && !["XS", "S", "M", "L", "XL", "2XL", "3XL"].includes(size)) {
      throw new InvalidInventoryBomError("Invalid recipe size.");
    }
    const [materials] = await conn.query<RowDataPacket[]>(
      `SELECT id, material_name, unit_of_measurement FROM materials WHERE id = ? FOR UPDATE`,
      [materialId]
    );
    if (!materials.length) {
      throw new InvalidInventoryBomError("A recipe material no longer exists. Select another material.");
    }
    const name = String(materials[0].material_name);
    const unit = String(materials[0].unit_of_measurement);
    if (name.length > 160 || unit.length > 32) {
      throw new InvalidInventoryBomError("The material name or unit is too long for a recipe.");
    }
    const id = `bom-${crypto.randomUUID()}`;
    await conn.query(
      `INSERT INTO product_bom_items
       (id, product_id, material_id, material_name, size_variant, qty_per_unit, unit)
       VALUES (?, ?, NULL, ?, ?, ?, ?)`,
      [id, productId, name, size || null, qty, unit]
    );
    await conn.query(
      `INSERT INTO product_bom_inventory_links (bom_item_id, material_id) VALUES (?, ?)`,
      [id, materialId]
    );
    saved.push({
      id, materialId, materialName: name, sizeVariant: size, qtyPerUnit: qty, unit,
    });
  }
  return saved;
}
