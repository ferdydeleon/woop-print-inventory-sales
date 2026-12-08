import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";

const VALID_ROLES = new Set(["admin", "manager", "cashier", "staff"]);

export async function GET() {
  try {
    const [rows] = await db.query(
      `SELECT
         id,
         email AS username,
         full_name AS displayName,
         role,
         status
       FROM users
       ORDER BY id ASC`
    );

    return NextResponse.json({ users: rows });
  } catch (error) {
    console.error("GET /api/users error:", error);
    return NextResponse.json(
      { error: "Failed to load users from database." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const cleanEmail = String(body.username ?? body.email ?? "")
      .trim()
      .toLowerCase();
    const cleanFullName = String(body.displayName ?? body.fullName ?? "").trim();
    const roleName = String(body.role || "staff").trim().toLowerCase();
    const password = String(body.password || "");

    if (!cleanEmail || !cleanFullName || !password) {
      return NextResponse.json(
        { error: "Username/email, display name, and password are required." },
        { status: 400 }
      );
    }

    const finalRole = VALID_ROLES.has(roleName) ? roleName : "staff";
    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await db.query<any>(
      `INSERT INTO users (email, password_hash, full_name, role, status)
       VALUES (?, ?, ?, ?, 'Active')`,
      [cleanEmail, passwordHash, cleanFullName, finalRole]
    );

    return NextResponse.json(
      {
        user: {
          id: String(result.insertId),
          username: cleanEmail,
          displayName: cleanFullName,
          role: finalRole,
          status: "Active",
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error?.code === "ER_DUP_ENTRY") {
      return NextResponse.json(
        { error: "Username/email already exists in database." },
        { status: 409 }
      );
    }

    console.error("POST /api/users error:", error);
    return NextResponse.json(
      { error: "Failed to create staff account." },
      { status: 500 }
    );
  }
}