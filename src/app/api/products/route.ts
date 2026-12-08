import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";

interface PriceTierInput {
  minQty?: number;
  maxQty?: number | null;
  tierPrice?: number;
  sortOrder?: number;
}

interface BomItemInput {
  materialId?: string | null;
  materialName?: string;
  qtyPerUnit?: number;
  unit?: string;
}

export async function POST(req: NextRequest) {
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

    const id = `prod-${Date.now()}`;

    await db.query(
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
      const tierId = `tier-${Date.now()}-${i}`;
      await db.query(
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

    for (let i = 0; i < bomItems.length; i++) {
      const b = bomItems[i];
      const matName = String(b.materialName ?? "").trim();
      if (!matName) continue;
      const bomId = `bom-${crypto.randomUUID().slice(0, 8)}-${i}`;
      await db.query(
        `INSERT INTO product_bom_items (
          id, product_id, material_id, material_name, qty_per_unit, unit
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [
          bomId,
          id,
          b.materialId || null,
          matName,
          Math.max(0, Number(b.qtyPerUnit) || 0),
          String(b.unit ?? "pcs").trim() || "pcs",
        ]
      );
    }

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.user ?? "admin");

    await logAuditTrail({
      user: actor,
      action: "Added Product",
      module: "Catalog & Services",
      orderOrRecord: `${code} - ${name}`,
      details: `Category: ${categoryId}, Basis: ${priceBasis}, BOM Basis: ${bomBasis}, Base Rate: ₱${baseRate.toFixed(2)}, Status: ${status}, Tiers: ${priceTiers.length}, BOM Items: ${bomItems.length}`,
    });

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
      },
      { status: 201 }
    );
  } catch (err: unknown) {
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
  }
}