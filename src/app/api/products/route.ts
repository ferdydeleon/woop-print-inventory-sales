import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/audit";
import type { PoolConnection } from "mysql2/promise";
import { ensureProductionStockSchema } from "@/lib/production-stock-schema";
import { InvalidInventoryBomError, saveInventoryBom } from "@/lib/product-inventory-bom";

interface PriceTierInput {
  minQty?: number;
  maxQty?: number | null;
  tierPrice?: number;
  sortOrder?: number;
}

interface BomItemInput {
  materialId?: string | null;
  materialName?: string;
  sizeVariant?: string | null;
  qtyPerUnit?: number;
  unit?: string;
}

export async function POST(req: NextRequest) {
  let conn: PoolConnection | undefined;
  try {
    const body = await req.json();
    const categoryId = String(body?.categoryId ?? "").trim();
    const name = String(body?.name ?? "").trim();
    const code = String(body?.code ?? "").trim().toUpperCase();
    const priceBasis =
      body?.priceBasis === "Per Square Foot"
        ? "Per Square Foot"
        : "Per Piece / Per Job";
    const bomBasis =
      body?.bomBasis === "Total area (square feet)"
        ? "Total area (square feet)"
        : "Order quantity (per piece / per job)";
    const defaultLengthFt = Math.max(0, Number(body?.defaultLengthFt) || 0);
    const defaultWidthFt = Math.max(0, Number(body?.defaultWidthFt) || 0);
    const defaultHeightFt = Math.max(0, Number(body?.defaultHeightFt) || 0);
    const baseRate = Math.max(0, Number(body?.baseRate) || 0);
    const status = body?.status === "Unavailable" ? "Unavailable" : "Available";

    const priceTiers: PriceTierInput[] = Array.isArray(body?.priceTiers)
      ? body.priceTiers
      : [];
    const bomItems: BomItemInput[] = Array.isArray(body?.bomItems)
      ? body.bomItems
      : [];

    if (!categoryId || !name || !code) {
      return NextResponse.json(
        { error: "Category, product name, and code are required." },
        { status: 400 }
      );
    }

    const id = `prod-${crypto.randomUUID()}`;

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.user ?? "admin");
    await ensureProductionStockSchema();
    conn = await db.getConnection();
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO catalog_products (
        id, category_id, name, code, price_basis, bom_basis,
        default_length_ft, default_width_ft, default_height_ft, base_rate, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        categoryId,
        name,
        code,
        priceBasis,
        bomBasis,
        defaultLengthFt,
        defaultWidthFt,
        defaultHeightFt,
        baseRate,
        status,
      ]
    );

    for (let i = 0; i < priceTiers.length; i++) {
      const t = priceTiers[i];
      const tierId = `tier-${crypto.randomUUID()}-${i}`;
      await conn.query(
        `INSERT INTO product_price_tiers (
          id, product_id, min_qty, max_qty, tier_price, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          tierId,
          id,
          Math.max(1, Number(t.minQty) || 1),
          t.maxQty === null || t.maxQty === undefined ? null : Number(t.maxQty),
          Math.max(0, Number(t.tierPrice) || 0),
          Number(t.sortOrder ?? i),
        ]
      );
    }

    const savedBomItems = await saveInventoryBom(conn, id, bomItems);
    await conn.query(
      `INSERT INTO audit_trails (id, user_name, action, module, order_or_record, details) VALUES (?, ?, ?, ?, ?, ?)`,
      [crypto.randomUUID(), actor, "Added Product", "Catalog & Services", `${code} - ${name}`,
        `Category: ${categoryId}, Basis: ${priceBasis}, BOM Basis: ${bomBasis}, Base Rate: ₱${baseRate.toFixed(2)}, Status: ${status}, Tiers: ${priceTiers.length}, BOM Items: ${bomItems.length}`]
    );
    await conn.commit();

    return NextResponse.json(
      {
        product: {
          id,
          categoryId,
          name,
          code,
          priceBasis,
          bomBasis,
          defaultLengthFt,
          defaultWidthFt,
          defaultHeightFt,
          baseRate,
          status,
        },
        bomItems: savedBomItems,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (conn) await conn.rollback();
    if (err instanceof InvalidInventoryBomError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const e = err as { code?: string; sqlMessage?: string; message?: string };
    if (e?.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "Product code already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to add product." },
      { status: 500 }
    );
  } finally {
    conn?.release();
  }
}