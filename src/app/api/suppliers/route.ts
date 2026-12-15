import { NextRequest, NextResponse } from "next/server";
import { RowDataPacket } from "mysql2/promise";
import crypto from "crypto";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";

interface LinkedPriceDetail {
  material: string;
  priceLabel: string;
}

function parsePriceBreakdown(
  raw: unknown,
  materialsSupplied: string,
  pricingNotes: string
): LinkedPriceDetail[] {
  if (Array.isArray(raw)) {
    return raw as LinkedPriceDetail[];
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as LinkedPriceDetail[];
      }
    } catch {
      // Fallback if string is not valid JSON
    }
  }

  if (materialsSupplied || pricingNotes) {
    return [
      {
        material: materialsSupplied || "General Printing Supplies",
        priceLabel: pricingNotes || "Reference / Notes",
      },
    ];
  }
  return [];
}

function mapSupplierRow(row: RowDataPacket) {
  const materialsSupplied = row.materials_supplied
    ? String(row.materials_supplied)
    : "";
  const pricingNotes = row.pricing_notes ? String(row.pricing_notes) : "";
  const breakdown = parsePriceBreakdown(
    row.price_breakdown,
    materialsSupplied,
    pricingNotes
  );

  return {
    id: String(row.id),
    supplier: String(row.supplier_name),
    contact: String(row.contact_info),
    department: String(row.department || "Shared / Both Departments"),
    materials: materialsSupplied || "General Printing Supplies",
    pricing: pricingNotes || `${breakdown.length} note(s)`,
    materialsSupplied,
    pricingNotes,
    linkedCount: breakdown.length || 1,
    priceBreakdown: breakdown,
    notes: pricingNotes || undefined,
  };
}

export async function GET() {
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM supplier_contacts ORDER BY supplier_name ASC, created_at DESC"
    );

    return NextResponse.json({
      suppliers: rows.map(mapSupplierRow),
    });
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to load suppliers." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const id = String(body?.id ?? "").trim();
    const supplierName = String(body?.supplierName ?? "").trim();
    const contactInfo = String(body?.contactInfo ?? "").trim();
    const department =
      String(body?.department ?? "Shared / Both Departments").trim() ||
      "Shared / Both Departments";
    const materialsSupplied = String(body?.materialsSupplied ?? "").trim();
    const pricingNotes = String(body?.pricingNotes ?? "").trim();

    if (!id || !supplierName || !contactInfo) {
      return NextResponse.json(
        { error: "Supplier ID, name, and contact information are required." },
        { status: 400 }
      );
    }

    const [existing] = await db.query<RowDataPacket[]>(
      "SELECT materials_supplied, pricing_notes, price_breakdown FROM supplier_contacts WHERE id = ? LIMIT 1",
      [id]
    );
    if (existing.length === 0) {
      return NextResponse.json({ error: "Supplier not found." }, { status: 404 });
    }

    const previousMaterials = String(existing[0].materials_supplied ?? "");
    const previousNotes = String(existing[0].pricing_notes ?? "");
    const previousBreakdown = parsePriceBreakdown(
      existing[0].price_breakdown,
      previousMaterials,
      previousNotes
    );
    const isGeneratedBreakdown =
      (Array.isArray(existing[0].price_breakdown) &&
        existing[0].price_breakdown.length === 0) ||
      existing[0].price_breakdown === "[]" ||
      (previousBreakdown.length === 1 &&
        previousBreakdown[0].material ===
          (previousMaterials || "General Printing Supplies") &&
        previousBreakdown[0].priceLabel ===
          (previousNotes || "Pricing reference added"));
    const priceBreakdown = isGeneratedBreakdown
      ? JSON.stringify(
          materialsSupplied || pricingNotes
            ? [{
                material: materialsSupplied || "General Printing Supplies",
                priceLabel: pricingNotes || "Pricing reference added",
              }]
            : []
        )
      : null;

    await db.query(
      `UPDATE supplier_contacts
       SET supplier_name = ?, contact_info = ?, department = ?,
           materials_supplied = ?, pricing_notes = ?,
           price_breakdown = COALESCE(?, price_breakdown)
       WHERE id = ?`,
      [
        supplierName,
        contactInfo,
        department,
        materialsSupplied || null,
        pricingNotes || null,
        priceBreakdown,
        id,
      ]
    );

    const sessionUser = await getSessionUser();
    await logAuditTrail({
      user: sessionUser?.displayName || "admin",
      action: "Updated supplier contact",
      module: "Supplier Contacts",
      orderOrRecord: supplierName,
      details: `Contact: ${contactInfo} | Department: ${department} | Materials: ${
        materialsSupplied || "N/A"
      } | Pricing: ${pricingNotes || "N/A"}`,
    });

    return GET();
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to update supplier." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const supplierName = String(body?.supplierName ?? "").trim();
    const contactInfo = String(body?.contactInfo ?? "").trim();
    const department =
      String(body?.department ?? "Shared / Both Departments").trim() ||
      "Shared / Both Departments";
    const materialsSupplied = String(body?.materialsSupplied ?? "").trim();
    const pricingNotes = String(body?.pricingNotes ?? "").trim();

    if (!supplierName || !contactInfo) {
      return NextResponse.json(
        {
          error:
            "Supplier name and contact information are required.",
        },
        { status: 400 }
      );
    }

    const breakdown: LinkedPriceDetail[] =
      materialsSupplied || pricingNotes
        ? [
            {
              material: materialsSupplied || "General Printing Supplies",
              priceLabel: pricingNotes || "Pricing reference added",
            },
          ]
        : [];

    const id = crypto.randomUUID();

    await db.query(
      `INSERT INTO supplier_contacts (
         id,
         supplier_name,
         contact_info,
         department,
         materials_supplied,
         pricing_notes,
         price_breakdown
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        supplierName,
        contactInfo,
        department,
        materialsSupplied || null,
        pricingNotes || null,
        JSON.stringify(breakdown),
      ]
    );

    const sessionUser = await getSessionUser();

    await logAuditTrail({
      user: sessionUser?.displayName || "admin",
      action: "Added supplier contact",
      module: "Supplier Contacts",
      orderOrRecord: supplierName,
      details: `Contact: ${contactInfo} | Department: ${department} | Materials: ${
        materialsSupplied || "N/A"
      } | Pricing: ${pricingNotes || "N/A"}`,
    });

    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM supplier_contacts ORDER BY supplier_name ASC, created_at DESC"
    );

    const [createdRows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM supplier_contacts WHERE id = ? LIMIT 1",
      [id]
    );

    return NextResponse.json(
      {
        supplier: createdRows[0] ? mapSupplierRow(createdRows[0]) : null,
        suppliers: rows.map(mapSupplierRow),
      },
      { status: 201 }
    );
  } catch (err) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to save supplier." },
      { status: 500 }
    );
  }
}