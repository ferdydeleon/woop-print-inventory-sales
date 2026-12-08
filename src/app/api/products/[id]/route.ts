import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";

interface ProductLookupRow extends RowDataPacket {
  code: string;
  name: string;
  status: string;
}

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

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const categoryId = String(body?.categoryId ?? "").trim();
    const name = String(body?.name ?? "").trim();
    const code = String(body?.code ?? "").trim().toUpperCase();
    const priceBasis = String(body?.priceBasis ?? "piece").trim() || "piece";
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

    const [result] = await db.query<ResultSetHeader>(
      `UPDATE catalog_products
       SET category_id = ?,
           name = ?,
           code = ?,
           price_basis = ?,
           bom_basis = ?,
           default_length_ft = ?,
           default_width_ft = ?,
           default_height_ft = ?,
           base_rate = ?,
           status = ?
       WHERE id = ?`,
      [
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
        id,
      ]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    // Replace price tiers cleanly and collect saved rows
    await db.query(`DELETE FROM product_price_tiers WHERE product_id = ?`, [id]);

    const savedTiers: Array<{
      id: string;
      minQty: number;
      maxQty: number | null;
      tierPrice: number;
      sortOrder: number;
    }> = [];

    for (let i = 0; i < priceTiers.length; i++) {
      const t = priceTiers[i];
      const tierId = `tier-${crypto.randomUUID().slice(0, 8)}-${i}`;
      const minQty = Math.max(1, Number(t.minQty) || 1);
      const maxQty =
        t.maxQty === null || t.maxQty === undefined || String(t.maxQty) === ""
          ? null
          : Number(t.maxQty);
      const tierPrice = Math.max(0, Number(t.tierPrice) || 0);
      const sortOrder = Number(t.sortOrder ?? i);

      await db.query(
        `INSERT INTO product_price_tiers (
          id, product_id, min_qty, max_qty, tier_price, sort_order
        ) VALUES (?, ?, ?, ?, ?, ?)`,
        [tierId, id, minQty, maxQty, tierPrice, sortOrder]
      );

      savedTiers.push({
        id: tierId,
        minQty,
        maxQty,
        tierPrice,
        sortOrder,
      });
    }

    // Replace BOM items cleanly, verify foreign key, and save size_variant
    await db.query(`DELETE FROM product_bom_items WHERE product_id = ?`, [id]);

    const savedBomItems: Array<{
      id: string;
      materialId: string | null;
      materialName: string;
      sizeVariant: string;
      qtyPerUnit: number;
      unit: string;
    }> = [];

    for (let i = 0; i < bomItems.length; i++) {
      const b = bomItems[i];
      let validMaterialId: string | null = null;
      let dbMaterialName: string | null = null;

      if (b.materialId) {
        const [matRows] = await db.query<RowDataPacket[]>(
          `SELECT id, name FROM inventory_materials WHERE id = ? LIMIT 1`,
          [String(b.materialId).trim()]
        );
        if (matRows.length > 0) {
          validMaterialId = String(matRows[0].id);
          dbMaterialName = String(matRows[0].name ?? "").trim();
        }
      }

      const matName = String(b.materialName ?? "").trim() || dbMaterialName || "";
      if (!matName) continue;

      const sizeVariant =
        typeof b.sizeVariant === "string" && b.sizeVariant.trim() !== ""
          ? b.sizeVariant.trim()
          : null;
      const qtyPerUnit = Math.max(0, Number(b.qtyPerUnit) || 0);
      const unit = String(b.unit ?? "Pieces").trim() || "Pieces";
      const bomId = `bom-${crypto.randomUUID().slice(0, 8)}-${i}`;

      await db.query(
        `INSERT INTO product_bom_items (
          id, product_id, material_id, material_name, size_variant, qty_per_unit, unit
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [bomId, id, validMaterialId, matName, sizeVariant, qtyPerUnit, unit]
      );

      savedBomItems.push({
        id: bomId,
        materialId: validMaterialId,
        materialName: matName,
        sizeVariant: sizeVariant ?? "",
        qtyPerUnit,
        unit,
      });
    }

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.user ?? "admin");

    await logAuditTrail({
      user: actor,
      action: "Updated Product",
      module: "Catalog & Services",
      orderOrRecord: `${code} - ${name}`,
      details: `Category: ${categoryId}, Basis: ${priceBasis}, Base Rate: ₱${baseRate.toFixed(2)}, Status: ${status}, Tiers: ${savedTiers.length}, BOM Items: ${savedBomItems.length}`,
    });

    return NextResponse.json({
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
      priceTiers: savedTiers,
      bomItems: savedBomItems,
    });
  } catch (err: unknown) {
    const e = err as { code?: string; sqlMessage?: string; message?: string };
    if (e?.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "Product code already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to update product." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const status = body?.status === "Unavailable" ? "Unavailable" : "Available";

    const [existing] = await db.query<ProductLookupRow[]>(
      `SELECT code, name, status FROM catalog_products WHERE id = ? LIMIT 1`,
      [id]
    );

    const [result] = await db.query<ResultSetHeader>(
      `UPDATE catalog_products SET status = ? WHERE id = ?`,
      [status, id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.user ?? "admin");
    const label = existing[0] ? `${existing[0].code} - ${existing[0].name}` : id;
    const prevStatus = existing[0]?.status ?? "unknown";

    await logAuditTrail({
      user: actor,
      action: "Updated Product Status",
      module: "Catalog & Services",
      orderOrRecord: label,
      details: `Status changed from ${prevStatus} to ${status}`,
    });

    return NextResponse.json({ id, status });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to update status." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;

    const [existing] = await db.query<ProductLookupRow[]>(
      `SELECT code, name FROM catalog_products WHERE id = ? LIMIT 1`,
      [id]
    );

    const [result] = await db.query<ResultSetHeader>(
      `DELETE FROM catalog_products WHERE id = ?`,
      [id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || "admin";
    const label = existing[0] ? `${existing[0].code} - ${existing[0].name}` : id;

    await logAuditTrail({
      user: actor,
      action: "Deleted Product",
      module: "Catalog & Services",
      orderOrRecord: label,
      details: `Deleted product ID: ${id}`,
    });

    return NextResponse.json({ deleted: true, id });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to delete product." },
      { status: 500 }
    );
  }
}