import { NextRequest, NextResponse } from "next/server";
import { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import crypto from "crypto";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: materialId } = await context.params;
    const body = await req.json();
    const linkId = String(body?.linkId ?? "").trim();
    const unitPrice =
      body?.unitPrice === "" || body?.unitPrice == null
        ? Number.NaN
        : Number(body.unitPrice);
    const uom = String(body?.uom ?? "").trim();
    const notes = String(body?.notes ?? "").trim();
    if (!linkId || !uom || !Number.isFinite(unitPrice) || unitPrice < 0) {
      return NextResponse.json(
        { error: "A material link, unit, and valid non-negative price are required." },
        { status: 400 }
      );
    }
    const [result] = await db.query<ResultSetHeader>(
      `UPDATE material_suppliers SET unit_price = ?, uom = ?, notes = ?
       WHERE id = ? AND material_id = ?`,
      [unitPrice, uom, notes || null, linkId, materialId]
    );
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Material supplier link not found." }, { status: 404 });
    }
    const user = await getSessionUser();
    await logAuditTrail({
      user: user?.displayName || "admin",
      action: "Updated Material Supplier",
      module: "Inventory / Materials",
      orderOrRecord: `${materialId} -> ${linkId}`,
      details: `Unit Price: ₱${unitPrice.toFixed(2)}, UOM: ${uom}${notes ? `, Notes: ${notes}` : ""}`,
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to update supplier pricing." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: materialId } = await context.params;
    const linkId = String(new URL(req.url).searchParams.get("linkId") ?? "").trim();
    if (!linkId) {
      return NextResponse.json({ error: "A material link is required." }, { status: 400 });
    }
    const [result] = await db.query<ResultSetHeader>(
      "DELETE FROM material_suppliers WHERE id = ? AND material_id = ?",
      [linkId, materialId]
    );
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Material supplier link not found." }, { status: 404 });
    }
    const user = await getSessionUser();
    await logAuditTrail({
      user: user?.displayName || "admin",
      action: "Removed Material Supplier",
      module: "Inventory / Materials",
      orderOrRecord: `${materialId} -> ${linkId}`,
      details: "Supplier material link removed.",
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to remove supplier material." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: materialId } = await context.params;
    const body = await req.json();

    const supplierId = String(body?.supplierId ?? "").trim();
    const unitPrice = Number(body?.unitPrice ?? 0);
    const uom = String(body?.uom ?? "Pieces").trim() || "Pieces";
    const notes = String(body?.notes ?? "").trim();

    if (!materialId || !supplierId) {
      return NextResponse.json(
        { error: "Select a supplier." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      return NextResponse.json(
        { error: "Invalid Unit Price." },
        { status: 400 }
      );
    }

    const [contactRows] = await db.query<RowDataPacket[]>(
      "SELECT id, supplier_name, contact_info FROM supplier_contacts WHERE id = ? LIMIT 1",
      [supplierId]
    );

    if (contactRows.length > 0) {
      const contact = contactRows[0];
      const [existingSupplier] = await db.query<RowDataPacket[]>(
        "SELECT id FROM suppliers WHERE id = ? LIMIT 1",
        [supplierId]
      );

      if (existingSupplier.length === 0) {
        await db.query(
          `INSERT IGNORE INTO suppliers (id, supplier_name, contact)
           VALUES (?, ?, ?)`,
          [
            String(contact.id),
            String(contact.supplier_name),
            contact.contact_info ? String(contact.contact_info) : null,
          ]
        );
      }
    }

    await db.query(
      `INSERT INTO material_suppliers (id, material_id, supplier_id, unit_price, uom, notes)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         unit_price = VALUES(unit_price),
         uom = VALUES(uom),
         notes = VALUES(notes)`,
      [
        crypto.randomUUID(),
        materialId,
        supplierId,
        unitPrice,
        uom,
        notes || null,
      ]
    );

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.user ?? "admin");

    await logAuditTrail({
      user: actor,
      action: "Linked Material Supplier",
      module: "Inventory / Materials",
      orderOrRecord: `${materialId} -> ${supplierId}`,
      details: `Unit Price: ₱${unitPrice.toFixed(2)}, UOM: ${uom}${notes ? `, Notes: ${notes}` : ""}`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to link supplier." },
      { status: 500 }
    );
  }
}