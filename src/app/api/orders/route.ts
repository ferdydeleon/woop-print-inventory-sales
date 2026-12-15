import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { consumesStock, consumeProductionStock, PRODUCTION_STATUSES } from "@/lib/production-stock";
import { InvalidDimensionsError, readOrderDimensions } from "@/lib/order-dimensions";
import { getSessionUser, logAuditTrail } from "@/lib/audit";
import { ensureOrderJobCardsTable } from "@/lib/order-job-cards-schema";
import { ensureCustomerContactSchema } from "@/lib/customer-contact-schema";
import {
  hydratePlayerLayoutFromCustomJerseyEntries,
  normalizeCustomJerseyEntries,
} from "@/lib/custom-jersey";
import { normalizePlayerLayout } from "@/lib/player-layout";

interface OrderRow extends RowDataPacket {
  id: string;
  order_no: string;
  order_kind: "combined" | "per_piece" | "prints";
  order_date: string;
  target_deadline: string;
  is_rush: number;
  customer_name: string;
  customer_type: string;
  contact_info: string | null;
  customer_email: string | null;
  customer_facebook: string | null;
  customer_address: string | null;
  delivery_method: string;
  delivery_address: string | null;
  production_status: string;
  payment_status: string;
  grand_total: string | number;
  balance: string | number;
  order_status: "Active" | "Cancelled" | "Archived";
}

interface OrderItemRow extends RowDataPacket {
  id: string;
  order_id: string;
  product_id: string | null;
  design_batch: string;
  product_name: string;
  service_type: string | null;
  details: string | null;
  specs_json: string | null;
  size_breakdown_json: string | null;
  qty: string | number;
  rate: string | number;
  line_total: string | number;
}

interface ProductOptionRow extends RowDataPacket {
  id: string;
  name: string;
  code: string;
  base_rate: string | number;
  department: string | null;
}

interface NormalizedOrderItem {
  id: string;
  productId: string | null;
  designBatch: string;
  productName: string;
  serviceType: string | null;
  details: string | null;
  specsJson: string;
  sizeBreakdownJson: string;
  playerListJson: string;
  artworkFilesJson: string | null;
  artworkImage: string;
  qty: number;
  rate: number;
  lineTotal: number;
  sortOrder: number;
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatSizesDisplay(sizeBreakdownRaw: string | null | undefined): string {
  const parsed = parseJsonSafe<Record<string, unknown>>(sizeBreakdownRaw, {});
  if (!parsed || typeof parsed !== "object") return "";

  if (typeof parsed.summary === "string" && parsed.summary.trim()) {
    return parsed.summary.trim();
  }

  return Object.entries(parsed)
    .filter(([k, v]) => k !== "summary" && Number(v) > 0)
    .map(([k, v]) => `${k.toUpperCase()}: ${Number(v)}`)
    .join(", ");
}

export async function GET(req: NextRequest) {
  try {
    await ensureCustomerContactSchema();
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get("search") ?? "").trim().toLowerCase();
    const category = (searchParams.get("category") ?? "All Orders").trim();
    const fromDate = (searchParams.get("from") ?? "").trim();
    const toDate = (searchParams.get("to") ?? "").trim();

    const [orderRows] = await db.query<OrderRow[]>(
      `SELECT
         id, order_no, order_kind,
         DATE_FORMAT(order_date, '%Y-%m-%d') AS order_date,
         DATE_FORMAT(target_deadline, '%Y-%m-%d') AS target_deadline,
         is_rush, customer_name, customer_type, contact_info, customer_email, customer_facebook, customer_address,
         delivery_method, delivery_address, production_status, payment_status,
         grand_total, balance, order_status
       FROM orders
       ORDER BY order_date DESC, created_at DESC`
    );

    const [itemRows] = await db.query<OrderItemRow[]>(
      `SELECT id, order_id, product_id, design_batch, product_name, service_type, details,
              specs_json, size_breakdown_json, qty, rate, line_total
       FROM order_items
       ORDER BY sort_order ASC`
    );

    const [productRows] = await db.query<ProductOptionRow[]>(
      `SELECT p.id, p.name, p.code, p.base_rate, c.department
       FROM catalog_products p
       LEFT JOIN catalog_categories c ON c.id = p.category_id
       WHERE p.status = 'Available'
       ORDER BY p.name ASC`
    );

    const itemsByOrder = new Map<string, OrderItemRow[]>();
    for (const item of itemRows) {
      const list = itemsByOrder.get(item.order_id) ?? [];
      list.push(item);
      itemsByOrder.set(item.order_id, list);
    }

    const filtered = orderRows.filter((ord) => {
      const ordItems = itemsByOrder.get(ord.id) ?? [];
      const itemSummary = ordItems
        .map((i) => `${i.design_batch} ${i.product_name}`)
        .join(" ")
        .toLowerCase();

      if (search) {
        const hay =
          `${ord.order_no} ${ord.customer_name} ${itemSummary}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }

      if (category === "Sublimation / Per-Piece" && ord.order_kind !== "per_piece") {
        return false;
      }
      if (category === "Tarp & Stickers / Prints" && ord.order_kind !== "prints") {
        return false;
      }
      if (category === "Combined" && ord.order_kind !== "combined") {
        return false;
      }

      if (fromDate && ord.order_date < fromDate) return false;
      if (toDate && ord.order_date > toDate) return false;

      return true;
    });

    const orders = filtered.map((ord) => ({
      id: String(ord.id),
      orderNo: String(ord.order_no),
      orderKind: ord.order_kind,
      orderDate: String(ord.order_date),
      targetDeadline: String(ord.target_deadline),
      isRush: Boolean(ord.is_rush),
      customerName: String(ord.customer_name),
      customerType: String(ord.customer_type),
      contactInfo: ord.contact_info ? String(ord.contact_info) : "",
      customerEmail: ord.customer_email ? String(ord.customer_email) : "",
      customerFacebook: ord.customer_facebook ? String(ord.customer_facebook) : "",
      customerAddress: ord.customer_address ? String(ord.customer_address) : "",
      deliveryMethod: String(ord.delivery_method),
      deliveryAddress: ord.delivery_address ? String(ord.delivery_address) : "",
      productionStatus: String(ord.production_status),
      paymentStatus: String(ord.payment_status),
      grandTotal: Number(ord.grand_total),
      balance: Number(ord.balance),
      orderStatus: ord.order_status,
      items: (itemsByOrder.get(ord.id) ?? []).map((i) => {
        const specs = parseJsonSafe<Record<string, unknown>>(i.specs_json, {});
        return {
          id: String(i.id),
          productId: i.product_id ? String(i.product_id) : null,
          designBatch: String(i.design_batch),
          productName: String(i.product_name),
          serviceType: i.service_type ? String(i.service_type) : "",
          details: i.details ? String(i.details) : "",
          sizes: formatSizesDisplay(i.size_breakdown_json),
          jerseyType: typeof specs.jerseyType === "string" ? specs.jerseyType : "",
          fabric: typeof specs.fabric === "string" ? specs.fabric : "",
          setType: typeof specs.setType === "string" ? specs.setType : "",
          gender: typeof specs.gender === "string" ? specs.gender : "",
          designType: typeof specs.designType === "string" ? specs.designType : "",
          customization:
            typeof specs.customization === "string" ? specs.customization : "",
          qty: Number(i.qty),
          rate: Number(i.rate),
          lineTotal: Number(i.line_total),
        };
      }),
    }));

    return NextResponse.json({
      orders,
      catalogProducts: productRows.map((p) => ({
        id: String(p.id),
        name: String(p.name),
        code: String(p.code),
        baseRate: Number(p.base_rate),
        department: p.department ? String(p.department) : "",
      })),
    });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to load orders." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureOrderJobCardsTable();
    await ensureCustomerContactSchema();
    const body = await req.json();

    const orderNo = String(body?.orderNo ?? "").trim().toUpperCase();
    const orderKind =
      body?.orderKind === "per_piece" || body?.orderKind === "prints"
        ? body.orderKind
        : "combined";
    const orderDate = String(body?.orderDate ?? "").trim();
    const targetDeadline = String(body?.targetDeadline ?? "").trim();
    const isRush = Boolean(body?.isRush);

    const customerName = String(body?.customerName ?? "").trim();
    const customerType =
      String(body?.customerType ?? "Individual").trim() || "Individual";
    const contactInfo = String(body?.contactInfo ?? "").trim();
    const customerEmail = String(body?.customerEmail ?? "").trim();
    const customerFacebook = String(body?.customerFacebook ?? "").trim();
    const customerAddress = String(body?.customerAddress ?? "").trim();
    const deliveryMethod =
      String(body?.deliveryMethod ?? "Store Pickup").trim() || "Store Pickup";
    const deliveryAddress = String(body?.deliveryAddress ?? "").trim();
    if (contactInfo.length > 160 || customerEmail.length > 255 || customerFacebook.length > 255) {
      return NextResponse.json({ error: "Contact information is too long." }, { status: 400 });
    }

    if (!orderNo || !customerName) {
      return NextResponse.json(
        { error: "Order number and customer name are required." },
        { status: 400 }
      );
    }

    const designLink = String(body?.designLink ?? "").trim();
    const artworkStatus = String(body?.artworkStatus ?? "No Artwork Yet").trim();
    const approvalStatus =
      String(body?.approvalStatus ?? "Pending Approval").trim();
    const approvalDate = body?.approvalDate
      ? String(body.approvalDate).trim()
      : null;
    const approvedBy = String(body?.approvedBy ?? "").trim();
    const proofVersion = String(body?.proofVersion ?? "V1").trim() || "V1";
    const customerNotes = String(body?.customerNotes ?? "").trim();
    const internalNotes = String(body?.internalNotes ?? "").trim();

    const extrasAmount = Math.max(0, Number(body?.extrasAmount) || 0);
    const rushFee = Math.max(0, Number(body?.rushFee) || 0);
    const discountAmount = Math.max(0, Number(body?.discountAmount) || 0);
    const deliveryFee = Math.max(0, Number(body?.deliveryFee) || 0);
    const alreadyPaid = Math.max(0, Number(body?.alreadyPaid) || 0);
    const amountPaidNow = Math.max(0, Number(body?.amountPaidNow) || 0);
    const paymentMethod = String(body?.paymentMethod ?? "Cash").trim() || "Cash";

    const salesChannel =
      String(body?.salesChannel ?? "In-store").trim() || "In-store";
    const createdBy = String(body?.createdBy ?? "Staff A").trim() || "Staff A";
    const productionStatus =
      String(body?.productionStatus ?? "Pending").trim() || "Pending";
    if (!PRODUCTION_STATUSES.some((status) => status === productionStatus) || consumesStock(productionStatus)) {
      return NextResponse.json(
        { error: "Create the order before starting production. Start each job from its production page." },
        { status: 400 }
      );
    }
    const deliveryStatus =
      String(body?.deliveryStatus ?? "For Pickup").trim() || "For Pickup";

    const rawItems = Array.isArray(body?.items) ? body.items : [];
    const hasInvalidCustomJerseyEntries = rawItems.some((rawItem: unknown) => {
      if (
        typeof rawItem !== "object" ||
        rawItem === null ||
        Array.isArray(rawItem)
      ) {
        return false;
      }
      const item = rawItem as Record<string, unknown>;
      if (item.customJersey !== true) return false;
      const entries = normalizeCustomJerseyEntries(item.customJerseyEntries);
      return (
        entries.length === 0 ||
        entries.some(
          (entry) =>
            !entry.jerseyName.trim() ||
            !entry.jerseyNumber.trim() ||
            !entry.size.trim()
        )
      );
    });
    if (hasInvalidCustomJerseyEntries) {
      return NextResponse.json(
        {
          error:
            "Enter the jersey name, jersey number, and size for each custom jersey entry.",
        },
        { status: 400 }
      );
    }

    const normalizedItems: NormalizedOrderItem[] = rawItems.map(
      (it: Record<string, unknown>, idx: number): NormalizedOrderItem => {
        const qty = Math.max(0.001, Number(it?.qty) || 1);
        const rate = Math.max(0, Number(it?.rate) || 0);
        const lineTotal = Number((qty * rate).toFixed(2));
        const sizesStr = typeof it?.sizes === "string" ? it.sizes.trim() : "";

        const sizeBreakdownObj: Record<string, unknown> = {
          summary: sizesStr,
        };
        if (sizesStr) {
          for (const part of sizesStr.split(",")) {
            const [rawKey, rawVal] = part.split(":");
            const key = (rawKey ?? "").trim().toUpperCase();
            const num = Number((rawVal ?? "").trim());
            if (key && Number.isFinite(num) && num > 0) {
              sizeBreakdownObj[key] = num;
            }
          }
        }

        const specsObj = {
          jerseyType: typeof it?.jerseyType === "string" ? it.jerseyType : "",
          fabric: typeof it?.fabric === "string" ? it.fabric.slice(0, 120) : "",
          setType: typeof it?.setType === "string" ? it.setType.slice(0, 120) : "",
          gender: typeof it?.gender === "string" ? it.gender.slice(0, 120) : "",
          designType: typeof it?.designType === "string" ? it.designType.slice(0, 120) : "",
          customization:
            typeof it?.customization === "string" ? it.customization : "",
          ...readOrderDimensions(it),
        };

        const customJerseyEnabled = it?.customJersey === true;
        const customJerseyEntries = customJerseyEnabled
          ? normalizeCustomJerseyEntries(it?.customJerseyEntries)
          : [];
        const playerListObj = {
          summary: typeof it?.playerList === "string" ? it.playerList : "",
          customJersey: customJerseyEnabled,
          customJerseyEntries,
          ...(customJerseyEnabled
            ? {
                masterlist: hydratePlayerLayoutFromCustomJerseyEntries(
                  null,
                  customJerseyEntries
                ),
              }
            : {}),
        };

        const artworkImageStr =
          typeof it?.artworkImage === "string" ? it.artworkImage.trim() : "";
        const artworkFilesObj = artworkImageStr
          ? { imageDataUrl: artworkImageStr }
          : null;

        return {
          id: `itm-${crypto.randomUUID().slice(0, 10)}`,
          productId: it?.productId ? String(it.productId) : null,
          designBatch:
            String(it?.designBatch ?? "").trim() ||
            `Design ${String.fromCharCode(65 + (idx % 26))}`,
          productName: String(it?.productName ?? "").trim() || "Custom Item",
          serviceType: String(it?.serviceType ?? "").trim() || null,
          details: String(it?.details ?? "").trim() || null,
          specsJson: JSON.stringify(specsObj),
          sizeBreakdownJson: JSON.stringify(sizeBreakdownObj),
          playerListJson: JSON.stringify(playerListObj),
          artworkFilesJson: artworkFilesObj
            ? JSON.stringify(artworkFilesObj)
            : null,
          artworkImage: artworkImageStr,
          qty,
          rate,
          lineTotal,
          sortOrder: idx,
        };
      }
    );

    const subtotal = Number(
      normalizedItems
        .reduce((acc: number, i: { lineTotal: number }) => acc + i.lineTotal, 0)
        .toFixed(2)
    );
    const grandTotal = Number(
      Math.max(0, subtotal + extrasAmount + rushFee + deliveryFee - discountAmount).toFixed(2)
    );
    const totalPaid = Number((alreadyPaid + amountPaidNow).toFixed(2));
    const balance = Number(Math.max(0, grandTotal - totalPaid).toFixed(2));

    let paymentStatus = "Unpaid";
    if (grandTotal > 0 && balance <= 0) {
      paymentStatus = "Paid";
    } else if (totalPaid > 0) {
      paymentStatus = "Partial";
    }

    const orderId = `ord-${crypto.randomUUID().slice(0, 10)}`;
    const safeOrderDate = orderDate || new Date().toISOString().slice(0, 10);
    const safeDeadline = targetDeadline || safeOrderDate;

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      await conn.query(
        `INSERT INTO orders (
           id, order_no, order_kind, order_date, target_deadline, is_rush,
         customer_name, customer_type, contact_info, customer_email, customer_facebook, customer_address,
         delivery_method, delivery_address, design_link, artwork_status,
         approval_status, approval_date, approved_by, proof_version,
         customer_notes, internal_notes, subtotal, extras_amount, rush_fee,
         discount_amount, delivery_fee, grand_total, already_paid,
         amount_paid_now, total_paid, balance, payment_method, payment_status,
         sales_channel, created_by, assigned_staff, production_status,
         delivery_status, order_status
       ) VALUES (
         ?, ?, ?, ?, ?, ?,
         ?, ?, ?, ?, ?, ?,
         ?, ?, ?, ?,
         ?, ?, ?, ?,
         ?, ?, ?, ?, ?,
         ?, ?, ?, ?,
         ?, ?, ?, ?, ?,
         ?, ?, ?, ?,
         ?, 'Active'
       )`,
      [
        orderId,
        orderNo,
        orderKind,
        safeOrderDate,
        safeDeadline,
        isRush ? 1 : 0,
        customerName,
        customerType,
        contactInfo || null,
        customerEmail || null,
        customerFacebook || null,
        customerAddress || null,
        deliveryMethod,
        deliveryAddress || null,
        designLink || null,
        artworkStatus,
        approvalStatus,
        approvalDate,
        approvedBy || null,
        proofVersion,
        customerNotes || null,
        internalNotes || null,
        subtotal.toFixed(2),
        extrasAmount.toFixed(2),
        rushFee.toFixed(2),
        discountAmount.toFixed(2),
        deliveryFee.toFixed(2),
        grandTotal.toFixed(2),
        alreadyPaid.toFixed(2),
        amountPaidNow.toFixed(2),
        totalPaid.toFixed(2),
        balance.toFixed(2),
        paymentMethod,
        paymentStatus,
        salesChannel,
        createdBy,
        createdBy,
        productionStatus,
        deliveryStatus,
      ]
    );

    for (const item of normalizedItems) {
      await conn.query(
        `INSERT INTO order_items (
           id, order_id, product_id, design_batch, product_name, service_type,
           details, specs_json, size_breakdown_json, player_list_json, artwork_files_json,
           qty, rate, line_total, sort_order
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          item.id,
          orderId,
          item.productId,
          item.designBatch,
          item.productName,
          item.serviceType,
          item.details,
          item.specsJson,
          item.sizeBreakdownJson,
          item.playerListJson,
          item.artworkFilesJson,
          item.qty,
          item.rate.toFixed(2),
          item.lineTotal.toFixed(2),
          item.sortOrder,
        ]
      );

      await conn.query(
        `INSERT INTO order_job_cards (
           id, order_id, order_item_id, design_batch, product_name, qty, production_status,
           qc_layout_ok, qc_color_ok, qc_print_ok, qc_finish_ok
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
        [
          `job-${crypto.randomUUID().slice(0, 10)}`,
          orderId,
          item.id,
          item.designBatch,
          item.productName,
          item.qty,
          productionStatus,
        ]
      );

      // Deduct material inventory at order creation so stock is reserved
      // when the order is saved, not only when production starts.
      if (item.productId) {
        await consumeProductionStock(conn, orderId, item.id, orderNo);
      }
    }

    if (amountPaidNow > 0) {
      await conn.query(
        `INSERT INTO order_payments (
           id, order_id, payment_date, payment_method, amount, notes, created_by
         ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          `pay-${crypto.randomUUID().slice(0, 10)}`,
          orderId,
          safeOrderDate,
          paymentMethod,
          amountPaidNow.toFixed(2),
          "Initial payment upon order creation",
          createdBy,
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

    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || createdBy;

    await logAuditTrail({
      user: actor,
      action: "Created Order",
      module: "Orders & Production",
      orderOrRecord: `${orderNo} - ${customerName}`,
      details: `Kind: ${orderKind}, Total: ₱${grandTotal.toFixed(2)}, Items: ${normalizedItems.length}`,
    });

    const createdOrder = {
      id: orderId,
      orderNo,
      orderKind,
      orderDate: safeOrderDate,
      targetDeadline: safeDeadline,
      isRush,
      customerName,
      customerType,
      contactInfo,
      customerEmail,
      customerFacebook,
      customerAddress,
      deliveryMethod,
      deliveryAddress,
      designLink,
      artworkStatus,
      approvalStatus,
      approvalDate: approvalDate || "",
      approvedBy,
      proofVersion,
      customerNotes,
      internalNotes,
      subtotal,
      extrasAmount,
      rushFee,
      discountAmount,
      deliveryFee,
      grandTotal,
      alreadyPaid,
      amountPaidNow,
      totalPaid,
      balance,
      paymentMethod,
      paymentStatus,
      salesChannel,
      createdBy,
      productionStatus,
      deliveryStatus,
      orderStatus: "Active" as const,
      items: normalizedItems.map((i) => ({
        id: i.id,
        productId: i.productId,
        designBatch: i.designBatch,
        productName: i.productName,
        serviceType: i.serviceType || "",
        details: i.details || "",
        sizes: formatSizesDisplay(i.sizeBreakdownJson),
        jerseyType: parseJsonSafe<{ jerseyType?: string }>(i.specsJson, {}).jerseyType || "",
        fabric: parseJsonSafe<{ fabric?: string }>(i.specsJson, {}).fabric || "",
        setType: parseJsonSafe<{ setType?: string }>(i.specsJson, {}).setType || "",
        gender: parseJsonSafe<{ gender?: string }>(i.specsJson, {}).gender || "",
        designType: parseJsonSafe<{ designType?: string }>(i.specsJson, {}).designType || "",
        customization:
          parseJsonSafe<{ customization?: string }>(i.specsJson, {}).customization || "",
        playerList:
          parseJsonSafe<{ summary?: string }>(i.playerListJson, {}).summary || "",
        customJersey:
          parseJsonSafe<{ customJersey?: boolean }>(
            i.playerListJson,
            {}
          ).customJersey === true,
        customJerseyEntries: normalizeCustomJerseyEntries(
          parseJsonSafe<{ customJerseyEntries?: unknown }>(
            i.playerListJson,
            {}
          ).customJerseyEntries
        ),
        playerLayout:
          normalizePlayerLayout(
            parseJsonSafe<{ masterlist?: unknown }>(
              i.playerListJson,
              {}
            ).masterlist
          ) || undefined,
        artworkImage: i.artworkImage || "",
        qty: i.qty,
        rate: i.rate,
        lineTotal: i.lineTotal,
      })),
    };

    return NextResponse.json(
      {
        message: `Order ${orderNo} was saved for ${customerName}.`,
        order: createdOrder,
      },
      { status: 201 }
    );
  } catch (err: unknown) {
    if (err instanceof InvalidDimensionsError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to save order." },
      { status: 500 }
    );
  }
}