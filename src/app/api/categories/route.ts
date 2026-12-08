import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";

interface CategoryRow extends RowDataPacket {
  id: string;
  name: string;
  department: "Sublimation" | "Tarp/Stickers";
}

export async function GET() {
  try {
    const [rows] = await db.query<CategoryRow[]>(
      `SELECT id, name, department
       FROM catalog_categories
       ORDER BY created_at ASC, name ASC`
    );

    return NextResponse.json({ categories: rows });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to load categories." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const name = String(body?.name ?? "").trim();
    const department =
      body?.department === "Tarp/Stickers" ? "Tarp/Stickers" : "Sublimation";

    if (!name) {
      return NextResponse.json(
        { error: "Category name is required." },
        { status: 400 }
      );
    }

    const id = `cat-${Date.now()}`;

    await db.query(
      `INSERT INTO catalog_categories (id, name, department)
       VALUES (?, ?, ?)`,
      [id, name, department]
    );

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.user ?? "admin");

    await logAuditTrail({
      user: actor,
      action: "Added Category",
      module: "Catalog & Services",
      orderOrRecord: name,
      details: `Department: ${department} (ID: ${id})`,
    });

    return NextResponse.json(
      { category: { id, name, department } },
      { status: 201 }
    );
  } catch (err: unknown) {
    const e = err as { code?: string; sqlMessage?: string; message?: string };
    if (e?.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "Category name already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to add category." },
      { status: 500 }
    );
  }
}