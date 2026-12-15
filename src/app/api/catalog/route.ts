import { NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { ensureProductionStockSchema } from "@/lib/production-stock-schema";

interface CategoryRow extends RowDataPacket {
  id: string;
  name: string;
  department: "Sublimation" | "Tarp/Stickers";
}

interface ProductRow extends RowDataPacket {
  id: string;
  category_id: string;
  name: string;
  code: string;
  price_basis: string;
  bom_basis: "Order quantity (per piece / per job)" | "Total area (square feet)" | null;
  default_length_ft: string | number | null;
  default_width_ft: string | number | null;
  default_height_ft: string | number | null;
  base_rate: string | number;
  status: "Available" | "Unavailable";
}

interface PriceTierRow extends RowDataPacket {
  id: string;
  product_id: string;
  min_qty: number;
  max_qty: number | null;
  tier_price: string | number;
  sort_order: number;
}

interface BomItemRow extends RowDataPacket {
  id: string;
  product_id: string;
  material_id: string | null;
  material_name: string;
  size_variant: string | null;
  qty_per_unit: string | number;
  unit: string;
}

export async function GET() {
  try {
    await ensureProductionStockSchema();
    const [categoryRows] = await db.query<CategoryRow[]>(
      `SELECT id, name, department
       FROM catalog_categories
       ORDER BY created_at ASC, name ASC`
    );

    const [productRows] = await db.query<ProductRow[]>(
      `SELECT
         id,
         category_id,
         name,
         code,
         price_basis,
         bom_basis,
         default_length_ft,
         default_width_ft,
         default_height_ft,
         base_rate,
         status
       FROM catalog_products
       ORDER BY created_at ASC, name ASC`
    );

    const [tierRows] = await db.query<PriceTierRow[]>(
      `SELECT
         id,
         product_id,
         min_qty,
         max_qty,
         tier_price,
         sort_order
       FROM product_price_tiers
       ORDER BY sort_order ASC, min_qty ASC`
    );

    const [bomRows] = await db.query<BomItemRow[]>(
      `SELECT
         b.id,
         b.product_id,
         l.material_id,
         b.material_name,
         b.size_variant,
         b.qty_per_unit,
         b.unit
       FROM product_bom_items b
       LEFT JOIN product_bom_inventory_links l ON l.bom_item_id = b.id`
    );

    const tiersByProduct = new Map<
      string,
      Array<{
        id: string;
        minQty: number;
        maxQty: number | null;
        tierPrice: number;
        sortOrder: number;
      }>
    >();

    for (const t of tierRows) {
      const pid = String(t.product_id);
      if (!tiersByProduct.has(pid)) tiersByProduct.set(pid, []);
      tiersByProduct.get(pid)!.push({
        id: String(t.id),
        minQty: Number(t.min_qty) || 1,
        maxQty:
          t.max_qty === null || t.max_qty === undefined ? null : Number(t.max_qty),
        tierPrice: Number(t.tier_price) || 0,
        sortOrder: Number(t.sort_order) || 0,
      });
    }

    const bomsByProduct = new Map<
      string,
      Array<{
        id: string;
        materialId: string | null;
        materialName: string;
        sizeVariant: string;
        qtyPerUnit: number;
        unit: string;
      }>
    >();

    for (const b of bomRows) {
      const pid = String(b.product_id);
      if (!bomsByProduct.has(pid)) bomsByProduct.set(pid, []);
      bomsByProduct.get(pid)!.push({
        id: String(b.id),
        materialId: b.material_id ? String(b.material_id) : null,
        materialName: String(b.material_name ?? ""),
        sizeVariant: b.size_variant ? String(b.size_variant) : "",
        qtyPerUnit: Number(b.qty_per_unit) || 0,
        unit: String(b.unit ?? "Pieces"),
      });
    }

    const categories = categoryRows.map((c) => ({
      id: c.id,
      name: c.name,
      department: c.department,
    }));

    const products = productRows.map((p) => {
      const pid = String(p.id);
      return {
        id: pid,
        categoryId: String(p.category_id),
        name: p.name,
        code: p.code,
        priceBasis: p.price_basis,
        bomBasis: p.bom_basis || "Order quantity (per piece / per job)",
        defaultLengthFt: Number(p.default_length_ft) || 0,
        defaultWidthFt: Number(p.default_width_ft) || 0,
        defaultHeightFt: Number(p.default_height_ft) || 0,
        baseRate: Number(p.base_rate) || 0,
        status: p.status,
        priceTiers: tiersByProduct.get(pid) ?? [],
        bomItems: bomsByProduct.get(pid) ?? [],
      };
    });

    return NextResponse.json({ categories, products });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to load catalog." },
      { status: 500 }
    );
  }
}