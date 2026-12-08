import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";

interface CategoryRow extends RowDataPacket {
  id: string;
  name: string;
  department: "Sublimation" | "Tarp/Stickers";
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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

    const [existing] = await db.query<CategoryRow[]>(
      `SELECT id, name, department FROM catalog_categories WHERE id = ? LIMIT 1`,
      [id]
    );

    if (existing.length === 0) {
      return NextResponse.json(
        { error: "Category not found." },
        { status: 404 }
      );
    }

    const [result] = await db.query<ResultSetHeader>(
      `UPDATE catalog_categories
       SET name = ?, department = ?
       WHERE id = ?`,
      [name, department, id]
    );

    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Failed to update category." },
        { status: 500 }
      );
    }

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.user ?? "admin");

    await logAuditTrail({
      user: actor,
      action: "Updated Category",
      module: "Catalog & Services",
      orderOrRecord: `${name} (${department})`,
      details: `Updated from "${existing[0].name}" (${existing[0].department}) to "${name}" (${department})`,
    });

    return NextResponse.json({
      category: {
        id,
        name,
        department,
      },
    });
  } catch (err: unknown) {
    const e = err as { code?: string; sqlMessage?: string; message?: string };
    if (e?.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "Category name already exists." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to update category." },
      { status: 500 }
    );
  }
}