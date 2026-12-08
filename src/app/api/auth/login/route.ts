import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import type { RowDataPacket } from "mysql2";
import { db } from "@/lib/db";
import { logAuditTrail } from "@/lib/audit";

interface UserRow extends RowDataPacket {
  id: number;
  email: string;
  password_hash: string;
  full_name: string;
  role: string;
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { message: "Pakilagay ang email/username at password." },
        { status: 400 }
      );
    }

    const [rows] = await db.query<UserRow[]>(
      "SELECT id, email, password_hash, full_name, role FROM users WHERE email = ? LIMIT 1",
      [email]
    );

    const user = rows[0];
    if (!user) {
      return NextResponse.json(
        { message: "Invalid email/username o password." },
        { status: 401 }
      );
    }

    // Kung naka-bcrypt hash ang password_hash sa DB:
    const isValid = await bcrypt.compare(password, user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { message: "Invalid email/username o password." },
        { status: 401 }
      );
    }

    const actorName = String(user.full_name || user.email || "admin").trim();

    // I-save ang login activity sa audit_trails
    await logAuditTrail({
      user: actorName,
      action: "Login",
      module: "Users",
      orderOrRecord: String(user.id),
      details: `Signed in (${user.email})`,
    });

    const response = NextResponse.json({
      message: "Login successful",
      user: {
        id: user.id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
      },
    });

    response.cookies.set("woop_session", String(user.id), {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24, // 1 day
    });

    return response;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json(
      { message: "May error sa server o database connection." },
      { status: 500 }
    );
  }
}