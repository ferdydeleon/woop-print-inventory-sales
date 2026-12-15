import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import crypto from "crypto";
import { db } from "@/lib/db";

interface AvailableSupplierPayload {
  id: string;
  name: string;
  contactInfo: string;
  department: string;
  materialsSupplied: string;
  pricingNotes: string;
}

export async function GET() {
  try {
    const [materialRows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM materials ORDER BY created_at ASC, id ASC"
    );

    const [linkedRows] = await db.query<RowDataPacket[]>(
      `SELECT
         ms.id,
         ms.material_id,
         ms.supplier_id,
         COALESCE(sc.supplier_name, s.supplier_name) AS supplier_name,
         ms.unit_price,
         ms.uom,
         ms.notes
       FROM material_suppliers ms
       LEFT JOIN supplier_contacts sc ON sc.id = ms.supplier_id
       LEFT JOIN suppliers s ON s.id = ms.supplier_id
       ORDER BY supplier_name ASC`
    );

    // Kinukuha ang listahan ng suppliers mula sa supplier_contacts table
    const [contactRows] = await db.query<RowDataPacket[]>(
      `SELECT
         id,
         supplier_name,
         contact_info,
         department,
         materials_supplied,
         pricing_notes
       FROM supplier_contacts
       ORDER BY supplier_name ASC`
    );

    const suppliersByMaterial = new Map<string, unknown[]>();
    for (const row of linkedRows) {
      const matId = String(row.material_id);
      const list = suppliersByMaterial.get(matId) ?? [];
      list.push({
        id: String(row.id),
        supplierId: String(row.supplier_id),
        supplierName: String(row.supplier_name ?? "Unknown Supplier"),
        unitPrice: Number(row.unit_price ?? 0),
        uom: String(row.uom ?? "Pieces"),
        notes: row.notes ? String(row.notes) : "",
      });
      suppliersByMaterial.set(matId, list);
    }

    const materials = materialRows.map((row) => {
      const id = String(row.id);
      return {
        id,
        name: String(row.material_name),
        code: String(row.code_identifier),
        category: String(row.category),
        department: String(row.department),
        stockQuantity: Number(row.stock_quantity ?? 0),
        unit: String(row.unit_of_measurement),
        adjustmentReason: row.reason_for_adjustment
          ? String(row.reason_for_adjustment)
          : undefined,
        suppliers: suppliersByMaterial.get(id) ?? [],
      };
    });

    const availableSuppliers: AvailableSupplierPayload[] = contactRows.map(
      (s) => ({
        id: String(s.id),
        name: String(s.supplier_name),
        contactInfo: s.contact_info ? String(s.contact_info) : "",
        department: s.department ? String(s.department) : "",
        materialsSupplied: s.materials_supplied
          ? String(s.materials_supplied)
          : "",
        pricingNotes: s.pricing_notes ? String(s.pricing_notes) : "",
      })
    );

    return NextResponse.json({ materials, availableSuppliers });
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to fetch materials." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const code = String(body?.code ?? "").trim().toUpperCase();
    const category =
      String(body?.category ?? "Blank Shirts").trim() || "Blank Shirts";
    const department =
      String(body?.department ?? "Shared / Both").trim() || "Shared / Both";
    const unit = String(body?.unit ?? "Pieces").trim() || "Pieces";
    const adjustmentReason = String(body?.adjustmentReason ?? "").trim();
    const stockQuantity = Number(body?.stockQuantity ?? 0);
    const stockInMaterialId = String(body?.stockInMaterialId ?? "").trim();

    if (!name || !code) {
      return NextResponse.json(
        { error: "Material Name at Code / Identifier ay required." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(stockQuantity)) {
      return NextResponse.json(
        { error: "Invalid Stock Quantity." },
        { status: 400 }
      );
    }

    if (stockInMaterialId && stockQuantity <= 0) {
      return NextResponse.json(
        { error: "Stock-in quantity must be greater than zero." },
        { status: 400 }
      );
    }

    if (Math.abs(stockQuantity * 1000 - Math.round(stockQuantity * 1000)) > 1e-7) {
      return NextResponse.json(
        { error: "Stock quantity must have at most three decimal places." },
        { status: 400 }
      );
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const [existing] = await conn.query<RowDataPacket[]>(
        stockInMaterialId
          ? "SELECT id, material_name, code_identifier, unit_of_measurement, stock_quantity, reason_for_adjustment FROM materials WHERE id = ? LIMIT 1 FOR UPDATE"
          : "SELECT id, material_name, code_identifier, unit_of_measurement, stock_quantity, reason_for_adjustment FROM materials WHERE code_identifier = ? LIMIT 1 FOR UPDATE",
        [stockInMaterialId || code]
      );
      const current = existing[0];
      if (stockInMaterialId && !current) {
        await conn.rollback();
        return NextResponse.json({ error: "Material not found." }, { status: 404 });
      }
      const materialId = current ? String(current.id) : crypto.randomUUID();
      const nextQty = Number(
        (Number(current?.stock_quantity ?? 0) + stockQuantity).toFixed(3)
      );
      if (nextQty < 0) {
        await conn.rollback();
        return NextResponse.json(
          { error: "Stock quantity cannot be reduced below zero." },
          { status: 400 }
        );
      }

      if (stockInMaterialId) {
        await conn.query(
          `UPDATE materials SET stock_quantity = ?, reason_for_adjustment = ?
           WHERE id = ?`,
          [nextQty, adjustmentReason || current.reason_for_adjustment || null, materialId]
        );
      } else if (current) {
        await conn.query(
          `UPDATE materials
           SET material_name = ?, category = ?, department = ?, stock_quantity = ?,
               unit_of_measurement = ?, reason_for_adjustment = ?
           WHERE id = ?`,
          [
            name, category, department, nextQty, unit,
            adjustmentReason || current.reason_for_adjustment || null,
            materialId,
          ]
        );
      } else {
        await conn.query(
          `INSERT INTO materials (
             id, material_name, code_identifier, category, department,
             stock_quantity, unit_of_measurement, reason_for_adjustment
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            materialId, name, code, category, department, nextQty, unit,
            adjustmentReason || null,
          ]
        );
      }

      if (stockQuantity !== 0) {
        const reason =
          stockQuantity > 0
            ? `Restock${adjustmentReason ? `: ${adjustmentReason}` : ""}`
            : `Stock adjustment${adjustmentReason ? `: ${adjustmentReason}` : ""}`;
        await conn.query(
          `INSERT INTO stock_adjustments (
             id, material_id, code_identifier, material_name, quantity_delta,
             resulting_quantity, unit_of_measurement, reason_for_adjustment
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            crypto.randomUUID(),
            materialId,
            stockInMaterialId ? current.code_identifier : code,
            stockInMaterialId ? current.material_name : name,
            stockQuantity,
            nextQty,
            stockInMaterialId ? current.unit_of_measurement : unit,
            reason,
          ]
        );
      }
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally {
      conn.release();
    }

    return GET();
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to save material." },
      { status: 500 }
    );
  }
}