import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";

interface OrderAggregateRow extends RowDataPacket {
  id: string;
  order_no: string;
  order_kind: "combined" | "per_piece" | "prints";
  customer_name: string;
  customer_type: string | null;
  contact_info: string | null;
  customer_address: string | null;
  grand_total: string | number;
  balance: string | number;
  payment_status: string | null;
  order_status: "Active" | "Cancelled" | "Archived";
}

interface OrderItemDeptRow extends RowDataPacket {
  order_id: string;
  service_type: string | null;
  product_name: string;
}

export async function GET() {
  try {
    const [orderRows] = await db.query<OrderAggregateRow[]>(
      `SELECT
         id,
         order_no,
         order_kind,
         customer_name,
         customer_type,
         contact_info,
         customer_address,
         grand_total,
         balance,
         payment_status,
         order_status
       FROM orders
       ORDER BY order_date DESC, created_at DESC`
    );

    const [itemRows] = await db.query<OrderItemDeptRow[]>(
      `SELECT order_id, service_type, product_name
       FROM order_items`
    );

    const itemsByOrder = new Map<string, OrderItemDeptRow[]>();
    for (const item of itemRows) {
      const list = itemsByOrder.get(item.order_id) ?? [];
      list.push(item);
      itemsByOrder.set(item.order_id, list);
    }

    const customerMap = new Map<
      string,
      {
        id: string;
        clientName: string;
        customerType: string;
        contactInfo: string;
        address: string;
        orders: number;
        totalSpent: number;
        totalBalance: number;
        paymentStatus: "Paid" | "Partial" | "Unpaid";
        departments: Set<"SUBLIMATION" | "TARP_STICKERS">;
      }
    >();

    for (const ord of orderRows) {
      const rawName = String(ord.customer_name ?? "").trim();
      if (!rawName) continue;

      const key = rawName.toLowerCase();
      let entry = customerMap.get(key);

      if (!entry) {
        entry = {
          id: String(ord.id),
          clientName: rawName,
          customerType:
            String(ord.customer_type || "Individual").trim() || "Individual",
          contactInfo: String(ord.contact_info || "").trim() || "—",
          address: String(ord.customer_address || "").trim() || "—",
          orders: 0,
          totalSpent: 0,
          totalBalance: 0,
          paymentStatus: "Paid",
          departments: new Set(),
        };
        customerMap.set(key, entry);
      } else {
        if (entry.contactInfo === "—" && ord.contact_info?.trim()) {
          entry.contactInfo = ord.contact_info.trim();
        }
        if (entry.address === "—" && ord.customer_address?.trim()) {
          entry.address = ord.customer_address.trim();
        }
      }

      if (ord.order_status !== "Cancelled") {
        entry.orders += 1;
        entry.totalSpent += Number(ord.grand_total) || 0;
        entry.totalBalance += Math.max(0, Number(ord.balance) || 0);
      }

      if (ord.order_kind === "per_piece") {
        entry.departments.add("SUBLIMATION");
      } else if (ord.order_kind === "prints") {
        entry.departments.add("TARP_STICKERS");
      } else {
        const ordItems = itemsByOrder.get(ord.id) ?? [];
        for (const it of ordItems) {
          const text =
            `${it.service_type ?? ""} ${it.product_name ?? ""}`.toLowerCase();
          if (
            text.includes("tarp") ||
            text.includes("sticker") ||
            text.includes("print")
          ) {
            entry.departments.add("TARP_STICKERS");
          }
          if (
            text.includes("sublimation") ||
            text.includes("jersey") ||
            text.includes("shirt") ||
            text.includes("dtf")
          ) {
            entry.departments.add("SUBLIMATION");
          }
        }
        if (entry.departments.size === 0) {
          entry.departments.add("SUBLIMATION");
          entry.departments.add("TARP_STICKERS");
        }
      }
    }

    const customers = Array.from(customerMap.values())
      .map((c) => {
        const spent = Number(c.totalSpent.toFixed(2));
        const bal = Number(c.totalBalance.toFixed(2));
        let status: "Paid" | "Partial" | "Unpaid" = "Paid";
        if (c.orders === 0 || (spent === 0 && bal === 0)) {
          status = "Paid";
        } else if (bal <= 0.009) {
          status = "Paid";
        } else if (bal < spent) {
          status = "Partial";
        } else {
          status = "Unpaid";
        }

        return {
          id: c.id,
          clientName: c.clientName,
          customerType: c.customerType,
          contactInfo: c.contactInfo,
          address: c.address,
          orders: c.orders,
          totalSpent: spent,
          totalBalance: bal,
          paymentStatus: status,
          departments: Array.from(c.departments),
        };
      })
      .sort((a, b) => b.totalSpent - a.totalSpent || b.orders - a.orders);

    return NextResponse.json({ customers });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to load customers." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const originalName = String(body?.originalName ?? "").trim();
    const clientName = String(body?.clientName ?? "").trim();
    const customerType =
      String(body?.customerType ?? "Individual").trim() || "Individual";
    const contactInfo = String(body?.contactInfo ?? "").trim();
    const address = String(body?.address ?? "").trim();

    if (!originalName || !clientName) {
      return NextResponse.json(
        { error: "Original Name at Client Name ay kailangan." },
        { status: 400 }
      );
    }

    await db.query(
      `UPDATE orders
       SET customer_name = ?,
           customer_type = ?,
           contact_info = ?,
           customer_address = ?
       WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM(?))`,
      [
        clientName,
        customerType,
        contactInfo === "—" || !contactInfo ? null : contactInfo,
        address === "—" || !address ? null : address,
        originalName,
      ]
    );

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to update customer." },
      { status: 500 }
    );
  }
}