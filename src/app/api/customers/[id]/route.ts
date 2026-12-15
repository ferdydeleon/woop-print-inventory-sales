import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { ensureCustomerContactSchema } from "@/lib/customer-contact-schema";

interface CustomerRow extends RowDataPacket {
  id: string;
  customer_name: string;
  customer_type: string | null;
  contact_info: string | null;
  customer_email: string | null;
  customer_facebook: string | null;
  customer_address: string | null;
}

interface CustomerOrderRow extends RowDataPacket {
  id: string;
  order_no: string;
  order_kind: "combined" | "per_piece" | "prints";
  order_date: string;
  production_status: string;
  grand_total: string | number;
  total_paid: string | number;
  balance: string | number;
  order_status: "Active" | "Cancelled" | "Archived";
}

interface CustomerOrderItemRow extends RowDataPacket {
  id: string;
  order_id: string;
  design_batch: string;
  product_name: string;
  service_type: string | null;
  details: string | null;
  qty: string | number;
  rate: string | number;
  line_total: string | number;
}

interface CustomerPaymentRow extends RowDataPacket {
  id: string;
  order_id: string;
  order_no: string;
  payment_date: string;
  payment_method: string;
  amount: string | number;
}

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureCustomerContactSchema();
    const { id } = await context.params;
    const [customerRows] = await db.query<CustomerRow[]>(
      `SELECT id, customer_name, customer_type, contact_info, customer_email, customer_facebook, customer_address
       FROM orders
       WHERE id = ?
       LIMIT 1`,
      [id]
    );
    const customer = customerRows[0];
    if (!customer) {
      return NextResponse.json(
        { error: "Hindi mahanap ang customer profile." },
        { status: 404 }
      );
    }

    const [orderRows] = await db.query<CustomerOrderRow[]>(
      `SELECT id, order_no, order_kind,
              DATE_FORMAT(order_date, '%Y-%m-%d') AS order_date,
              production_status, grand_total, total_paid, balance, order_status
       FROM orders
       WHERE LOWER(TRIM(customer_name)) = LOWER(TRIM(?))
       ORDER BY order_date DESC, created_at DESC`,
      [customer.customer_name]
    );

    const orderIds = orderRows.map((order) => order.id);
    const [itemRows] =
      orderIds.length > 0
        ? await db.query<CustomerOrderItemRow[]>(
            `SELECT id, order_id, design_batch, product_name, service_type,
                    details, qty, rate, line_total
             FROM order_items
             WHERE order_id IN (?)
             ORDER BY sort_order ASC`,
            [orderIds]
          )
        : [[] as CustomerOrderItemRow[]];

    const [paymentRows] = await db.query<CustomerPaymentRow[]>(
      `SELECT p.id, p.order_id, o.order_no,
              DATE_FORMAT(p.payment_date, '%Y-%m-%d') AS payment_date,
              p.payment_method, p.amount
       FROM order_payments p
       INNER JOIN orders o ON o.id = p.order_id
       WHERE LOWER(TRIM(o.customer_name)) = LOWER(TRIM(?))
       ORDER BY p.payment_date DESC, p.created_at DESC`,
      [customer.customer_name]
    );

    const itemsByOrder = new Map<string, CustomerOrderItemRow[]>();
    for (const item of itemRows) {
      const items = itemsByOrder.get(item.order_id) ?? [];
      items.push(item);
      itemsByOrder.set(item.order_id, items);
    }

    const orders = orderRows.map((order) => ({
      id: String(order.id),
      orderNo: String(order.order_no),
      orderKind: order.order_kind,
      orderDate: String(order.order_date),
      productionStatus: String(order.production_status || "Pending"),
      grandTotal: Number(order.grand_total) || 0,
      totalPaid: Number(order.total_paid) || 0,
      balance: Number(order.balance) || 0,
      orderStatus: order.order_status,
      items: (itemsByOrder.get(order.id) ?? []).map((item) => ({
        id: String(item.id),
        designBatch: String(item.design_batch),
        productName: String(item.product_name),
        serviceType: item.service_type ? String(item.service_type) : "",
        details: item.details ? String(item.details) : "",
        qty: Number(item.qty) || 0,
        rate: Number(item.rate) || 0,
        lineTotal: Number(item.line_total) || 0,
      })),
    }));

    const activeOrders = orders.filter(
      (order) => order.orderStatus !== "Cancelled"
    );
    const payments = paymentRows.map((payment) => ({
      id: String(payment.id),
      orderId: String(payment.order_id),
      orderNo: String(payment.order_no),
      paymentDate: String(payment.payment_date),
      paymentMethod: String(payment.payment_method),
      amount: Number(payment.amount) || 0,
    }));

    return NextResponse.json({
      customer: {
        id: String(customer.id),
        clientName: String(customer.customer_name),
        customerType: String(customer.customer_type || "Individual"),
        contactInfo: String(customer.contact_info || ""),
        email: String(customer.customer_email || ""),
        facebook: String(customer.customer_facebook || ""),
        address: String(customer.customer_address || ""),
      },
      summary: {
        orders: activeOrders.length,
        purchases: activeOrders.reduce(
          (total, order) => total + order.grandTotal,
          0
        ),
        payments: payments.reduce(
          (total, payment) => total + payment.amount,
          0
        ),
        outstanding: activeOrders.reduce(
          (total, order) => total + Math.max(0, order.balance),
          0
        ),
      },
      orders,
      payments,
    });
  } catch (error: unknown) {
    const details =
      error instanceof Error ? error.message : "Unknown customer profile error.";
    console.error("GET /api/customers/[id] failed:", details);
    return NextResponse.json(
      { error: "Hindi ma-load ang customer profile." },
      { status: 500 }
    );
  }
}
