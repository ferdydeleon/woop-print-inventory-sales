import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";
import { ensureOrderJobCardsTable } from "@/lib/order-job-cards-schema";
import { ensureCustomerContactSchema } from "@/lib/customer-contact-schema";
import { ensureProductionStockSchema } from "@/lib/production-stock-schema";
import { consumesStock, consumeProductionStock, LegacyProductionStockError, ProductionStockError, PRODUCTION_STATUSES } from "@/lib/production-stock";
import { InvalidDimensionsError, readOrderDimensions } from "@/lib/order-dimensions";
import {
  hydratePlayerLayoutFromCustomJerseyEntries,
  normalizeCustomJerseyEntries,
  customJerseyEntriesFromPlayerLayout,
  PlayerLayoutConflictError,
  syncPlayerLayoutFromCustomJerseyEntries,
} from "@/lib/custom-jersey";
import { normalizePlayerLayout } from "@/lib/player-layout";

const MAX_ARTWORK_IMAGE_BYTES = 500 * 1024;
const MAX_ARTWORK_REQUEST_BYTES = 700 * 1024;
const MAX_ORDER_UPDATE_REQUEST_BYTES = 12 * 1024 * 1024;
const MAX_ARTWORK_BASE64_LENGTH =
  4 * Math.ceil(MAX_ARTWORK_IMAGE_BYTES / 3);
const ARTWORK_DATA_URL_REGEX =
  /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

interface OrderDetailRow extends RowDataPacket {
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
  design_link: string | null;
  artwork_status: string;
  approval_status: string;
  approval_date: string | null;
  approved_by: string | null;
  proof_version: string;
  customer_notes: string | null;
  internal_notes: string | null;
  subtotal: string | number;
  extras_amount: string | number;
  rush_fee: string | number;
  discount_amount: string | number;
  delivery_fee: string | number;
  grand_total: string | number;
  already_paid: string | number;
  amount_paid_now: string | number;
  total_paid: string | number;
  balance: string | number;
  payment_method: string;
  payment_status: string;
  sales_channel: string;
  created_by: string;
  assigned_staff: string | null;
  production_status: string;
  delivery_status: string;
  order_status: "Active" | "Cancelled" | "Archived";
}

interface ItemRow extends RowDataPacket {
  id: string;
  product_id: string | null;
  design_batch: string;
  product_name: string;
  service_type: string | null;
  details: string | null;
  specs_json: string | null;
  size_breakdown_json: string | null;
  player_list_json: string | null;
  artwork_files_json: string | null;
  qty: string | number;
  rate: string | number;
  line_total: string | number;
}

interface ExistingEditItemRow extends RowDataPacket {
  id: string;
  player_list_json: string | null;
}

interface OrderUpdateItem {
  id: string;
  existing: boolean;
  productId: string | null;
  designBatch: string;
  productName: string;
  serviceType: string | null;
  details: string | null;
  specsJson: string;
  sizeBreakdownJson: string;
  playerListJson: string;
  artworkFilesJson: string | null;
  qty: number;
  rate: number;
  lineTotal: number;
  sortOrder: number;
}

interface JobCardRow extends RowDataPacket {
  id: string;
  order_item_id: string | null;
  design_batch: string;
  product_name: string;
  qty: string | number;
  production_status: string;
  qc_layout_ok: number;
  qc_color_ok: number;
  qc_print_ok: number;
  qc_finish_ok: number;
}

interface PaymentRow extends RowDataPacket {
  id: string;
  payment_date: string;
  payment_method: string;
  amount: string | number;
  notes: string | null;
  created_by: string | null;
}

interface ActivityRow extends RowDataPacket {
  id: string;
  action_label: string;
  description: string | null;
  actor: string | null;
  created_at: string;
}

function parseJsonSafe<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function isValidArtworkImageDataUrl(value: string): boolean {
  if (value.length > MAX_ARTWORK_BASE64_LENGTH + 24) return false;
  const match = ARTWORK_DATA_URL_REGEX.exec(value);
  if (!match) return false;

  const decodedImage = Buffer.from(match[2], "base64");
  const hasValidSignature =
    (match[1] === "png" &&
      decodedImage
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
    (match[1] === "jpeg" &&
      decodedImage.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) ||
    (match[1] === "webp" &&
      decodedImage.toString("ascii", 0, 4) === "RIFF" &&
      decodedImage.toString("ascii", 8, 12) === "WEBP");

  return (
    decodedImage.length <= MAX_ARTWORK_IMAGE_BYTES &&
    decodedImage.toString("base64") === match[2] &&
    hasValidSignature
  );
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

function extractImageUrl(
  artworkFilesRaw: string | null | undefined,
  fallbackLink?: string | null
): string {
  const parsed = parseJsonSafe<Record<string, unknown>>(artworkFilesRaw, {});
  if (parsed && typeof parsed.imageDataUrl === "string" && parsed.imageDataUrl.trim()) {
    return parsed.imageDataUrl.trim();
  }
  if (parsed && typeof parsed.imageUrl === "string" && parsed.imageUrl.trim()) {
    return parsed.imageUrl.trim();
  }
  if (fallbackLink && /^https?:\/\//i.test(fallbackLink.trim())) {
    return fallbackLink.trim();
  }
  return "";
}

async function appendOrderActivity(
  orderId: string,
  actionLabel: string,
  description: string,
  actor: string
) {
  await db.query(
    `INSERT INTO order_activity_logs (id, order_id, action_label, description, actor)
     VALUES (?, ?, ?, ?, ?)`,
    [`act-${crypto.randomUUID().slice(0, 10)}`, orderId, actionLabel, description, actor]
  );
}

async function buildOrderPayload(orderId: string) {
  await ensureOrderJobCardsTable();
  await ensureCustomerContactSchema();
  const [ordRows] = await db.query<OrderDetailRow[]>(
    `SELECT
       id, order_no, order_kind,
       DATE_FORMAT(order_date, '%Y-%m-%d') AS order_date,
       DATE_FORMAT(target_deadline, '%Y-%m-%d') AS target_deadline,
       is_rush, customer_name, customer_type, contact_info, customer_email, customer_facebook, customer_address,
       delivery_method, delivery_address, design_link, artwork_status,
       approval_status, DATE_FORMAT(approval_date, '%Y-%m-%d') AS approval_date,
       approved_by, proof_version, customer_notes, internal_notes,
       subtotal, extras_amount, rush_fee, discount_amount, delivery_fee,
       grand_total, already_paid, amount_paid_now, total_paid, balance,
       payment_method, payment_status, sales_channel, created_by,
       assigned_staff, production_status, delivery_status, order_status
     FROM orders
     WHERE id = ? LIMIT 1`,
    [orderId]
  );

  if (ordRows.length === 0) return null;
  const o = ordRows[0];

  const [items] = await db.query<ItemRow[]>(
    `SELECT id, product_id, design_batch, product_name, service_type, details,
            specs_json, size_breakdown_json, player_list_json, artwork_files_json,
            qty, rate, line_total
     FROM order_items
     WHERE order_id = ?
     ORDER BY sort_order ASC`,
    [orderId]
  );

  let [jobCards] = await db.query<JobCardRow[]>(
    `SELECT id, order_item_id, design_batch, product_name, qty, production_status,
            qc_layout_ok, qc_color_ok, qc_print_ok, qc_finish_ok
     FROM order_job_cards
     WHERE order_id = ?
     ORDER BY id ASC`,
    [orderId]
  );

  if (jobCards.length === 0 && items.length > 0) {
    for (const it of items) {
      const jobId = `job-${crypto.randomUUID().slice(0, 10)}`;
      await db.query(
        `INSERT INTO order_job_cards
         (id, order_id, order_item_id, design_batch, product_name, qty, production_status,
          qc_layout_ok, qc_color_ok, qc_print_ok, qc_finish_ok)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
        [
          jobId,
          orderId,
          it.id,
          it.design_batch,
          it.product_name,
          it.qty,
          o.production_status || "Pending",
        ]
      );
    }
    const [seeded] = await db.query<JobCardRow[]>(
      `SELECT id, order_item_id, design_batch, product_name, qty, production_status,
              qc_layout_ok, qc_color_ok, qc_print_ok, qc_finish_ok
       FROM order_job_cards
       WHERE order_id = ?
       ORDER BY id ASC`,
      [orderId]
    );
    jobCards = seeded;
  }

  const [payments] = await db.query<PaymentRow[]>(
    `SELECT id, DATE_FORMAT(payment_date, '%Y-%m-%d') AS payment_date,
            payment_method, amount, notes, created_by
     FROM order_payments
     WHERE order_id = ?
     ORDER BY payment_date DESC, created_at DESC`,
    [orderId]
  );

  const [activities] = await db.query<ActivityRow[]>(
    `SELECT id, action_label, description, actor,
            DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS created_at
     FROM order_activity_logs
     WHERE order_id = ?
     ORDER BY created_at DESC`,
    [orderId]
  );

  return {
    id: String(o.id),
    orderNo: String(o.order_no),
    orderKind: o.order_kind,
    orderDate: String(o.order_date),
    targetDeadline: String(o.target_deadline),
    isRush: Boolean(o.is_rush),
    customerName: String(o.customer_name),
    customerType: String(o.customer_type),
    contactInfo: o.contact_info ? String(o.contact_info) : "",
    customerEmail: o.customer_email ? String(o.customer_email) : "",
    customerFacebook: o.customer_facebook ? String(o.customer_facebook) : "",
    customerAddress: o.customer_address ? String(o.customer_address) : "",
    deliveryMethod: String(o.delivery_method),
    deliveryAddress: o.delivery_address ? String(o.delivery_address) : "",
    designLink: o.design_link ? String(o.design_link) : "",
    artworkStatus: String(o.artwork_status),
    approvalStatus: String(o.approval_status),
    approvalDate: o.approval_date ? String(o.approval_date) : "",
    approvedBy: o.approved_by ? String(o.approved_by) : "",
    proofVersion: String(o.proof_version),
    customerNotes: o.customer_notes ? String(o.customer_notes) : "",
    internalNotes: o.internal_notes ? String(o.internal_notes) : "",
    subtotal: Number(o.subtotal),
    extrasAmount: Number(o.extras_amount),
    rushFee: Number(o.rush_fee),
    discountAmount: Number(o.discount_amount),
    deliveryFee: Number(o.delivery_fee),
    grandTotal: Number(o.grand_total),
    alreadyPaid: Number(o.already_paid),
    amountPaidNow: Number(o.amount_paid_now),
    totalPaid: Number(o.total_paid),
    balance: Number(o.balance),
    paymentMethod: String(o.payment_method),
    paymentStatus: String(o.payment_status),
    salesChannel: String(o.sales_channel),
    createdBy: String(o.created_by),
    assignedStaff: o.assigned_staff ? String(o.assigned_staff) : String(o.created_by),
    productionStatus: String(o.production_status),
    deliveryStatus: String(o.delivery_status),
    orderStatus: o.order_status,
    items: items.map((i) => {
      const specs = parseJsonSafe<Record<string, unknown>>(i.specs_json, {});
      const player = parseJsonSafe<Record<string, unknown>>(i.player_list_json, {});
      const customJerseyEntries = normalizeCustomJerseyEntries(
        player.customJerseyEntries
      );
      const storedPlayerLayout = normalizePlayerLayout(player.masterlist);
      const playerLayout =
        storedPlayerLayout || customJerseyEntries.length > 0
          ? hydratePlayerLayoutFromCustomJerseyEntries(
              storedPlayerLayout,
              customJerseyEntries
            )
          : undefined;
      const artworkImage = extractImageUrl(i.artwork_files_json, o.design_link);
      return {
        id: String(i.id),
        productId: i.product_id ? String(i.product_id) : null,
        designBatch: String(i.design_batch),
        productName: String(i.product_name),
        serviceType: i.service_type ? String(i.service_type) : "",
        details: i.details ? String(i.details) : "",
        length: typeof specs.length === "number" ? specs.length : null,
        width: typeof specs.width === "number" ? specs.width : null,
        dimensionUnit: typeof specs.dimensionUnit === "string" ? specs.dimensionUnit : "ft",
        sizes: formatSizesDisplay(i.size_breakdown_json),
        jerseyType: typeof specs.jerseyType === "string" ? specs.jerseyType : "",
        fabric: typeof specs.fabric === "string" ? specs.fabric : "",
        setType: typeof specs.setType === "string" ? specs.setType : "",
        gender: typeof specs.gender === "string" ? specs.gender : "",
        designType: typeof specs.designType === "string" ? specs.designType : "",
        customization:
          typeof specs.customization === "string" ? specs.customization : "",
        playerList:
          typeof player.summary === "string" ? player.summary : "",
        customJersey: player.customJersey === true,
        customJerseyEntries,
        playerLayout,
        artworkImage,
        qty: Number(i.qty),
        rate: Number(i.rate),
        lineTotal: Number(i.line_total),
      };
    }),
    jobCards: jobCards.map((j) => ({
      id: String(j.id),
      orderItemId: j.order_item_id ? String(j.order_item_id) : null,
      designBatch: String(j.design_batch),
      productName: String(j.product_name),
      qty: Number(j.qty),
      productionStatus: String(j.production_status),
      assignedStaff: o.assigned_staff ? String(o.assigned_staff) : String(o.created_by),
      priority: o.is_rush ? "Rush" : "Normal",
      artworkRefUrl: o.design_link ? String(o.design_link) : "",
      internalNotes: o.internal_notes ? String(o.internal_notes) : "",
      qcLayoutOk: Boolean(j.qc_layout_ok),
      qcColorOk: Boolean(j.qc_color_ok),
      qcPrintOk: Boolean(j.qc_print_ok),
      qcFinishOk: Boolean(j.qc_finish_ok),
      qcSpellingOk: Boolean(j.qc_layout_ok),
      qcQtyOk: Boolean(j.qc_print_ok),
      qcSizesOk: Boolean(j.qc_layout_ok),
      qcCustomOk: Boolean(j.qc_finish_ok),
      qcFinalOk: Boolean(j.qc_finish_ok),
    })),
    payments: payments.map((p) => ({
      id: String(p.id),
      paymentDate: String(p.payment_date),
      paymentMethod: String(p.payment_method),
      amount: Number(p.amount),
      notes: p.notes ? String(p.notes) : "",
      createdBy: p.created_by ? String(p.created_by) : "Staff A",
    })),
    activities: activities.map((a) => ({
      id: String(a.id),
      actionLabel: String(a.action_label),
      description: a.description ? String(a.description) : "",
      actor: a.actor ? String(a.actor) : "Staff A",
      createdAt: String(a.created_at),
    })),
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const order = await buildOrderPayload(id);
    if (!order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }
    return NextResponse.json({ order });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to load order details." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureOrderJobCardsTable();
    await ensureProductionStockSchema();
    await ensureCustomerContactSchema();
    const { id } = await context.params;
    const contentLength = Number(req.headers.get("content-length") || 0);
    const body = await req.json();
    const action = String(body?.action ?? "").trim();
    const requestSizeLimit =
      action === "update_order"
        ? MAX_ORDER_UPDATE_REQUEST_BYTES
        : MAX_ARTWORK_REQUEST_BYTES;
    if (contentLength > requestSizeLimit) {
      return NextResponse.json(
        {
          error:
            action === "update_order"
              ? "The order update request is too large."
              : "The request is too large. Images must not exceed 500 KB.",
        },
        { status: 413 }
      );
    }

    const [rows] = await db.query<OrderDetailRow[]>(
      `SELECT id, order_no, customer_name, grand_total, already_paid, amount_paid_now,
              total_paid, balance, production_status, order_status
       FROM orders WHERE id = ? LIMIT 1`,
      [id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const current = rows[0];
    const sessionUser = await getSessionUser();
    const actor = sessionUser?.displayName || String(body?.actor ?? "Staff A");

    if (current.order_status === "Cancelled" && action !== "archive") {
      return NextResponse.json(
        { error: "Cancelled order is locked." },
        { status: 400 }
      );
    }

    let responseMessage = "Order updated successfully.";

    if (action === "update_order") {
      if (String(body?.contactInfo ?? "").trim().length > 160 ||
          String(body?.customerEmail ?? "").trim().length > 255 ||
          String(body?.customerFacebook ?? "").trim().length > 255) {
        return NextResponse.json({ error: "Contact information is too long." }, { status: 400 });
      }
      const orderNo = String(body?.orderNo ?? "").trim().toUpperCase();
      const customerName = String(body?.customerName ?? "").trim();
      const orderKind =
        body?.orderKind === "per_piece" || body?.orderKind === "prints"
          ? body.orderKind
          : "combined";
      const rawItems = Array.isArray(body?.items) ? body.items : [];
      if (!orderNo || !customerName || rawItems.length === 0) {
        return NextResponse.json(
          { error: "Order number, customer name, and at least one order item are required." },
          { status: 400 }
        );
      }

      const hasInvalidCustomJerseyEntries = rawItems.some(
        (rawItem: unknown) => {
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
        }
      );
      if (hasInvalidCustomJerseyEntries) {
        return NextResponse.json(
          {
            error:
              "Enter the jersey name, jersey number, and size for each custom jersey entry.",
          },
          { status: 400 }
        );
      }

      const invalidArtworkIndex = rawItems.findIndex((rawItem: unknown) => {
        if (
          typeof rawItem !== "object" ||
          rawItem === null ||
          Array.isArray(rawItem)
        ) {
          return false;
        }
        const artworkImage = String(
          (rawItem as Record<string, unknown>).artworkImage ?? ""
        ).trim();
        return Boolean(
          artworkImage &&
            !isValidArtworkImageDataUrl(artworkImage) &&
            !/^https?:\/\//i.test(artworkImage)
        );
      });
      if (invalidArtworkIndex >= 0) {
        return NextResponse.json(
          {
            error: `The artwork image for item ${invalidArtworkIndex + 1} is invalid or too large.`,
          },
          { status: 400 }
        );
      }

      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        const [lockedOrders] = await conn.query<OrderDetailRow[]>(
          `SELECT id, order_no, customer_name, grand_total, total_paid,
                  production_status, order_status
           FROM orders WHERE id = ? FOR UPDATE`,
          [id]
        );
        if (lockedOrders.length === 0) {
          await conn.rollback();
          return NextResponse.json({ error: "Order not found." }, { status: 404 });
        }
        const lockedOrder = lockedOrders[0];
        if (lockedOrder.order_status === "Cancelled") {
          await conn.rollback();
          return NextResponse.json(
            { error: "Cancelled order is locked." },
            { status: 400 }
          );
        }
        const [consumedItems] = await conn.query<RowDataPacket[]>(
          `SELECT order_item_id FROM production_stock_consumptions WHERE order_id = ? LIMIT 1`,
          [id]
        );
        const [existingJobs] = await conn.query<RowDataPacket[]>(
          `SELECT production_status FROM order_job_cards WHERE order_id = ? FOR UPDATE`,
          [id]
        );
        if (consumedItems.length || consumesStock(String(lockedOrder.production_status)) ||
            existingJobs.some((job) => consumesStock(String(job.production_status)))) {
          await conn.rollback();
          return NextResponse.json(
            { error: "Orders cannot be edited after production starts. Make a manual stock adjustment and create a new order if needed." },
            { status: 409 }
          );
        }

        const [duplicateOrders] = await conn.query<RowDataPacket[]>(
          `SELECT id FROM orders WHERE order_no = ? AND id <> ? LIMIT 1`,
          [orderNo, id]
        );
        if (duplicateOrders.length > 0) {
          await conn.rollback();
          return NextResponse.json(
            { error: "Another order is already using this order number." },
            { status: 409 }
          );
        }

        const [existingItems] = await conn.query<ExistingEditItemRow[]>(
          `SELECT id, player_list_json
           FROM order_items
           WHERE order_id = ?
           FOR UPDATE`,
          [id]
        );
        const existingById = new Map(
          existingItems.map((item) => [String(item.id), item])
        );

        const normalizedItems: OrderUpdateItem[] = rawItems.map(
          (rawItem: unknown, index: number): OrderUpdateItem => {
            const item =
              typeof rawItem === "object" &&
              rawItem !== null &&
              !Array.isArray(rawItem)
                ? (rawItem as Record<string, unknown>)
                : {};
            const requestedId = String(item.id ?? "");
            const existing = existingById.get(requestedId);
            const itemId = existing
              ? requestedId
              : `itm-${crypto.randomUUID().slice(0, 10)}`;
            const qty = Math.max(0.001, Number(item.qty) || 1);
            const rate = Math.max(0, Number(item.rate) || 0);
            const lineTotal = Number((qty * rate).toFixed(2));
            const sizes =
              typeof item.sizes === "string" ? item.sizes.trim() : "";
            const sizeBreakdown: Record<string, unknown> = {
              summary: sizes,
            };
            for (const part of sizes.split(",")) {
              const [rawSize, rawQuantity] = part.split(":");
              const size = (rawSize || "").trim().toUpperCase();
              const quantity = Number((rawQuantity || "").trim());
              if (size && Number.isFinite(quantity) && quantity > 0) {
                sizeBreakdown[size] = quantity;
              }
            }

            const customJersey = item.customJersey === true;
            const customJerseyEntries = customJersey
              ? normalizeCustomJerseyEntries(item.customJerseyEntries)
              : [];
            const summary =
              typeof item.playerList === "string" ? item.playerList : "";
            const previousPlayerData = parseJsonSafe<Record<string, unknown>>(
              existing?.player_list_json,
              {}
            );
            const playerListData: Record<string, unknown> = {
              ...previousPlayerData,
              summary,
              customJersey,
              customJerseyEntries,
            };
            if (customJersey) {
              playerListData.masterlist =
                syncPlayerLayoutFromCustomJerseyEntries(
                  normalizePlayerLayout(previousPlayerData.masterlist),
                  normalizeCustomJerseyEntries(previousPlayerData.customJerseyEntries),
                  customJerseyEntries
                );
            }

            const artworkImage =
              typeof item.artworkImage === "string"
                ? item.artworkImage.trim()
                : "";
            const artworkFilesData = artworkImage
              ? isValidArtworkImageDataUrl(artworkImage)
                ? { imageDataUrl: artworkImage }
                : { imageUrl: artworkImage }
              : null;

            return {
              id: itemId,
              existing: Boolean(existing),
              productId: item.productId ? String(item.productId) : null,
              designBatch:
                String(item.designBatch ?? "").trim() ||
                `Design ${String.fromCharCode(65 + (index % 26))}`,
              productName:
                String(item.productName ?? "").trim() || "Custom Item",
              serviceType:
                typeof item.serviceType === "string"
                  ? item.serviceType.trim() || null
                  : null,
              details:
                typeof item.details === "string"
                  ? item.details.trim() || null
                  : null,
              specsJson: JSON.stringify({
                jerseyType:
                  typeof item.jerseyType === "string" ? item.jerseyType : "",
                fabric: typeof item.fabric === "string" ? item.fabric.slice(0, 120) : "",
                setType: typeof item.setType === "string" ? item.setType.slice(0, 120) : "",
                gender: typeof item.gender === "string" ? item.gender.slice(0, 120) : "",
                designType: typeof item.designType === "string" ? item.designType.slice(0, 120) : "",
                customization:
                  typeof item.customization === "string"
                    ? item.customization
                    : "",
                ...readOrderDimensions(item),
              }),
              sizeBreakdownJson: JSON.stringify(sizeBreakdown),
              playerListJson: JSON.stringify(playerListData),
              artworkFilesJson: artworkFilesData
                ? JSON.stringify(artworkFilesData)
                : null,
              qty,
              rate,
              lineTotal,
              sortOrder: index,
            };
          }
        );

        const duplicateItemIds = new Set<string>();
        for (const item of normalizedItems) {
          if (item.existing && duplicateItemIds.has(item.id)) {
            await conn.rollback();
            return NextResponse.json(
              { error: "The request contains a duplicate order item." },
              { status: 400 }
            );
          }
          if (item.existing) duplicateItemIds.add(item.id);
        }

        const subtotal = Number(
          normalizedItems
            .reduce((sum, item) => sum + item.lineTotal, 0)
            .toFixed(2)
        );
        const extrasAmount = Math.max(0, Number(body?.extrasAmount) || 0);
        const rushFee = Math.max(0, Number(body?.rushFee) || 0);
        const discountAmount = Math.max(
          0,
          Number(body?.discountAmount) || 0
        );
        const deliveryFee = Math.max(0, Number(body?.deliveryFee) || 0);
        const grandTotal = Number(
          Math.max(
            0,
            subtotal + extrasAmount + rushFee + deliveryFee - discountAmount
          ).toFixed(2)
        );
        const totalPaid = Math.max(0, Number(lockedOrder.total_paid) || 0);
        const balance = Number(Math.max(0, grandTotal - totalPaid).toFixed(2));
        const paymentStatus =
          grandTotal > 0 && balance <= 0
            ? "Paid"
            : totalPaid > 0
              ? "Partial"
              : "Unpaid";
        const safeOrderDate =
          String(body?.orderDate ?? "").trim() ||
          new Date().toISOString().slice(0, 10);
        const safeDeadline =
          String(body?.targetDeadline ?? "").trim() || safeOrderDate;

        await conn.query<ResultSetHeader>(
          `UPDATE orders
           SET order_no = ?, order_kind = ?, order_date = ?, target_deadline = ?,
               is_rush = ?, customer_name = ?, customer_type = ?, contact_info = ?,
               customer_email = CASE WHEN ? THEN ? ELSE customer_email END,
               customer_facebook = CASE WHEN ? THEN ? ELSE customer_facebook END,
               customer_address = ?, delivery_method = ?, delivery_address = ?,
               design_link = ?, artwork_status = ?, approval_status = ?,
               approval_date = ?, approved_by = ?, proof_version = ?,
               customer_notes = ?, internal_notes = ?, subtotal = ?,
               extras_amount = ?, rush_fee = ?, discount_amount = ?,
               delivery_fee = ?, grand_total = ?, balance = ?, payment_status = ?,
               sales_channel = ?, delivery_status = ?
           WHERE id = ?`,
          [
            orderNo,
            orderKind,
            safeOrderDate,
            safeDeadline,
            body?.isRush ? 1 : 0,
            customerName,
            String(body?.customerType ?? "Individual").trim() || "Individual",
            String(body?.contactInfo ?? "").trim() || null,
            body?.customerEmail !== undefined, String(body?.customerEmail ?? "").trim() || null,
            body?.customerFacebook !== undefined, String(body?.customerFacebook ?? "").trim() || null,
            String(body?.customerAddress ?? "").trim() || null,
            String(body?.deliveryMethod ?? "Store Pickup").trim() || "Store Pickup",
            String(body?.deliveryAddress ?? "").trim() || null,
            String(body?.designLink ?? "").trim() || null,
            String(body?.artworkStatus ?? "No Artwork Yet").trim(),
            String(body?.approvalStatus ?? "Pending Approval").trim(),
            body?.approvalDate
              ? String(body.approvalDate).trim().slice(0, 10)
              : null,
            String(body?.approvedBy ?? "").trim() || null,
            String(body?.proofVersion ?? "V1").trim() || "V1",
            String(body?.customerNotes ?? "").trim() || null,
            String(body?.internalNotes ?? "").trim() || null,
            subtotal.toFixed(2),
            extrasAmount.toFixed(2),
            rushFee.toFixed(2),
            discountAmount.toFixed(2),
            deliveryFee.toFixed(2),
            grandTotal.toFixed(2),
            balance.toFixed(2),
            paymentStatus,
            String(body?.salesChannel ?? "In-store").trim() || "In-store",
            String(body?.deliveryStatus ?? "For Pickup").trim() || "For Pickup",
            id,
          ]
        );

        for (const item of normalizedItems) {
          if (item.existing) {
            await conn.query<ResultSetHeader>(
              `UPDATE order_items
               SET product_id = ?, design_batch = ?, product_name = ?,
                   service_type = ?, details = ?, specs_json = ?,
                   size_breakdown_json = ?, player_list_json = ?,
                   artwork_files_json = ?, qty = ?, rate = ?, line_total = ?,
                   sort_order = ?
               WHERE id = ? AND order_id = ?`,
              [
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
                item.id,
                id,
              ]
            );
            const [jobs] = await conn.query<RowDataPacket[]>(
              `SELECT id FROM order_job_cards
               WHERE order_id = ? AND order_item_id = ? LIMIT 1`,
              [id, item.id]
            );
            if (jobs.length > 0) {
              await conn.query<ResultSetHeader>(
                `UPDATE order_job_cards
                 SET design_batch = ?, product_name = ?, qty = ?
                 WHERE order_id = ? AND order_item_id = ?`,
                [item.designBatch, item.productName, item.qty, id, item.id]
              );
            } else {
              await conn.query<ResultSetHeader>(
                `INSERT INTO order_job_cards (
                   id, order_id, order_item_id, design_batch, product_name, qty,
                   production_status, qc_layout_ok, qc_color_ok, qc_print_ok,
                   qc_finish_ok
                 ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
                [
                  `job-${crypto.randomUUID().slice(0, 10)}`,
                  id,
                  item.id,
                  item.designBatch,
                  item.productName,
                  item.qty,
                  lockedOrder.production_status || "Pending",
                ]
              );
            }
          } else {
            await conn.query<ResultSetHeader>(
              `INSERT INTO order_items (
                 id, order_id, product_id, design_batch, product_name,
                 service_type, details, specs_json, size_breakdown_json,
                 player_list_json, artwork_files_json, qty, rate, line_total,
                 sort_order
               ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                item.id,
                id,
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
            await conn.query<ResultSetHeader>(
              `INSERT INTO order_job_cards (
                 id, order_id, order_item_id, design_batch, product_name, qty,
                 production_status, qc_layout_ok, qc_color_ok, qc_print_ok,
                 qc_finish_ok
               ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0)`,
              [
                `job-${crypto.randomUUID().slice(0, 10)}`,
                id,
                item.id,
                item.designBatch,
                item.productName,
                item.qty,
                lockedOrder.production_status || "Pending",
              ]
            );
          }
        }

        const retainedItemIds = normalizedItems
          .filter((item) => item.existing)
          .map((item) => item.id);
        for (const existing of existingItems) {
          if (!retainedItemIds.includes(String(existing.id))) {
            await conn.query<ResultSetHeader>(
              `DELETE FROM order_job_cards
               WHERE order_id = ? AND order_item_id = ?`,
              [id, existing.id]
            );
            await conn.query<ResultSetHeader>(
              `DELETE FROM order_items WHERE id = ? AND order_id = ?`,
              [existing.id, id]
            );
          }
        }

        await conn.commit();
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }

      await appendOrderActivity(
        id,
        "Order Updated",
        "Order details and line items were updated.",
        actor
      );
      await logAuditTrail({
        user: actor,
        action: "Updated Order",
        module: "Orders & Production",
        orderOrRecord: `${orderNo} - ${customerName}`,
        details: `Updated ${rawItems.length} line item(s).`,
      });
      responseMessage = `Order ${orderNo} was updated.`;
    } else if (action === "save_artwork") {
      const orderItemId = String(body?.orderItemId ?? "").trim();
      const artworkImage = String(body?.artworkImage ?? "").trim();

      if (!orderItemId) {
        return NextResponse.json(
          { error: "The order item for this image could not be found." },
          { status: 400 }
        );
      }

      if (artworkImage && !isValidArtworkImageDataUrl(artworkImage)) {
        return NextResponse.json(
          {
            error:
              "Choose a valid PNG, JPG, or WEBP image no larger than 500 KB.",
          },
          { status: 400 }
        );
      }

      const [itemRows] = await db.query<RowDataPacket[]>(
        `SELECT id FROM order_items WHERE id = ? AND order_id = ? LIMIT 1`,
        [orderItemId, id]
      );
      if (itemRows.length === 0) {
        return NextResponse.json(
          { error: "The order item for this image could not be found." },
          { status: 404 }
        );
      }

      await db.query(
        `UPDATE order_items
         SET artwork_files_json = ?
         WHERE id = ? AND order_id = ?`,
        [
          artworkImage ? JSON.stringify({ imageDataUrl: artworkImage }) : null,
          orderItemId,
          id,
        ]
      );

      responseMessage = artworkImage
        ? `The design image for ${current.order_no} was uploaded and saved.`
        : `The design image for ${current.order_no} was removed.`;

      await appendOrderActivity(
        id,
        artworkImage ? "Artwork Image Uploaded" : "Artwork Image Removed",
        artworkImage
          ? `Design image saved for order item ${orderItemId}.`
          : `Design image removed for order item ${orderItemId}.`,
        actor
      );

      await logAuditTrail({
        user: actor,
        action: artworkImage ? "Uploaded Artwork Image" : "Removed Artwork Image",
        module: "Orders & Production",
        orderOrRecord: `${current.order_no} - ${current.customer_name}`,
        details: `Order item: ${orderItemId}`,
      });
    } else if (action === "reconcile_production_stock") {
      const jobId = String(body?.jobId ?? "").trim();
      const itemId = String(body?.orderItemId ?? "").trim();
      const notes = String(body?.notes ?? "").trim();
      if (!jobId || !itemId || !notes || notes.length > 1000) {
        return NextResponse.json({ error: "Job, item, and reconciliation notes are required." }, { status: 400 });
      }
      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        const [lockedOrders] = await conn.query<RowDataPacket[]>(
          `SELECT order_status FROM orders WHERE id = ? FOR UPDATE`, [id]
        );
        const [jobs] = await conn.query<RowDataPacket[]>(
          `SELECT order_item_id, production_status FROM order_job_cards WHERE id = ? AND order_id = ? FOR UPDATE`,
          [jobId, id]
        );
        const [consumed] = await conn.query<RowDataPacket[]>(
          `SELECT order_item_id FROM production_stock_consumptions WHERE order_item_id = ?`,
          [itemId]
        );
        if (!lockedOrders.length || lockedOrders[0].order_status !== "Active" ||
            !jobs.length || String(jobs[0].order_item_id) !== itemId ||
            !consumesStock(String(jobs[0].production_status)) || consumed.length) {
          await conn.rollback();
          return NextResponse.json({ error: "This job is not eligible for legacy stock reconciliation." }, { status: 409 });
        }
        await conn.query(
          `INSERT INTO production_stock_consumptions (order_item_id, order_id) VALUES (?, ?)`,
          [itemId, id]
        );
        await conn.query(
          `INSERT INTO production_stock_reconciliations (order_item_id, reconciled_by, notes) VALUES (?, ?, ?)`,
          [itemId, actor, notes]
        );
        await conn.query(
          `INSERT INTO order_activity_logs (id, order_id, action_label, description, actor) VALUES (?, ?, ?, ?, ?)`,
          [`act-${crypto.randomUUID().slice(0, 10)}`, id, "Production Stock Reconciled", notes, actor]
        );
        await conn.commit();
      } catch (error) {
        await conn.rollback();
        throw error;
      } finally {
        conn.release();
      }
      responseMessage = "Previous production stock was marked as reconciled. No stock was deducted.";
    } else if (action === "update_job") {
      const jobId = String(body?.jobId ?? "").trim();
      const orderItemId = String(body?.orderItemId ?? "").trim();
      const nextStatus = String(body?.productionStatus ?? "Pending").trim();
      const assignedStaff = String(body?.assignedStaff ?? "").trim();
      const priority = String(body?.priority ?? "").trim();
      const artworkRefUrl = String(body?.artworkRefUrl ?? "").trim();
      const artworkImage = String(body?.artworkImage ?? "").trim();
      const internalNotes = String(body?.internalNotes ?? "").trim();
      const qcLayoutOk = body?.qcLayoutOk ? 1 : 0;
      const qcColorOk = body?.qcColorOk ? 1 : 0;
      const qcPrintOk = body?.qcPrintOk ? 1 : 0;
      const qcFinishOk = body?.qcFinishOk ? 1 : 0;
      const hasPlayerLayout = body?.playerLayout !== undefined;
      const playerLayout = hasPlayerLayout
        ? normalizePlayerLayout(body.playerLayout)
        : null;

      if (!jobId || !orderItemId || !PRODUCTION_STATUSES.some((status) => status === nextStatus)) {
        return NextResponse.json(
          { error: "A valid production job, item, and status are required." },
          { status: 400 }
        );
      }

      if (artworkImage && !isValidArtworkImageDataUrl(artworkImage)) {
        return NextResponse.json(
          {
            error:
              "Choose a valid PNG, JPG, or WEBP image no larger than 500 KB.",
          },
          { status: 400 }
        );
      }

      if (hasPlayerLayout && !playerLayout) {
        return NextResponse.json(
          { error: "The Player Layout Masterlist data is invalid." },
          { status: 400 }
        );
      }

      if (hasPlayerLayout && !orderItemId) {
        return NextResponse.json(
          { error: "The order item for the Player Layout Masterlist could not be found." },
          { status: 400 }
        );
      }

      const conn = await db.getConnection();
      try {
        await conn.beginTransaction();
        const [lockedOrders] = await conn.query<RowDataPacket[]>(
          `SELECT order_status FROM orders WHERE id = ? FOR UPDATE`,
          [id]
        );
        if (!lockedOrders.length || lockedOrders[0].order_status !== "Active") {
          throw new ProductionStockError("Only active orders can be updated.");
        }
        const [jobs] = await conn.query<RowDataPacket[]>(
          `SELECT order_item_id, production_status FROM order_job_cards WHERE id = ? AND order_id = ? FOR UPDATE`,
          [jobId, id]
        );
        if (!jobs.length || String(jobs[0].order_item_id) !== orderItemId) {
          throw new ProductionStockError("The production job does not match the order item.");
        }
        const [consumed] = await conn.query<RowDataPacket[]>(
          `SELECT order_item_id FROM production_stock_consumptions WHERE order_item_id = ?`,
          [orderItemId]
        );
        if (!consumed.length && consumesStock(String(jobs[0].production_status))) {
          throw new LegacyProductionStockError("This job started before stock tracking was enabled. Reconcile its stock manually before updating it.");
        }
      if (playerLayout) {
        const [itemRows] = await conn.query<RowDataPacket[]>(
          `SELECT player_list_json
           FROM order_items
           WHERE id = ? AND order_id = ?
           LIMIT 1`,
          [orderItemId, id]
        );
        if (itemRows.length === 0) {
          await conn.rollback();
          return NextResponse.json(
            { error: "The order item for the Player Layout Masterlist could not be found." },
            { status: 404 }
          );
        }

        const previousPlayerData = parseJsonSafe<Record<string, unknown>>(
          itemRows[0].player_list_json,
          {}
        );
        if (consumed.length) {
          const previousLayout = hydratePlayerLayoutFromCustomJerseyEntries(
            normalizePlayerLayout(previousPlayerData.masterlist),
            normalizeCustomJerseyEntries(previousPlayerData.customJerseyEntries)
          );
          const sizesOf = (layout: typeof playerLayout) =>
            layout.players.map((player) => player.jerseySize.trim().toUpperCase()).filter(Boolean).sort().join(",");
          if (sizesOf(previousLayout) !== sizesOf(playerLayout)) {
            throw new ProductionStockError("Jersey sizes cannot be changed after stock is consumed. Adjust stock manually and create a new order if needed.");
          }
        }
        const nextPlayerData: Record<string, unknown> = {
          ...previousPlayerData,
          masterlist: playerLayout,
        };
        if (previousPlayerData.customJersey === true) {
          nextPlayerData.customJerseyEntries =
            customJerseyEntriesFromPlayerLayout(
              playerLayout,
              previousPlayerData.customJerseyEntries
            );
        }
        await conn.query(
          `UPDATE order_items
           SET player_list_json = ?
           WHERE id = ? AND order_id = ?`,
          [
            JSON.stringify(nextPlayerData),
            orderItemId,
            id,
          ]
        );
      }

      if (consumesStock(nextStatus) && !consumed.length) {
        await consumeProductionStock(conn, id, orderItemId, current.order_no);
      }

      if (jobId) {
        await conn.query(
          `UPDATE order_job_cards
           SET production_status = ?,
               qc_layout_ok = ?,
               qc_color_ok = ?,
               qc_print_ok = ?,
               qc_finish_ok = ?
           WHERE id = ? AND order_id = ?`,
          [nextStatus, qcLayoutOk, qcColorOk, qcPrintOk, qcFinishOk, jobId, id]
        );
      }

      if (artworkImage && orderItemId) {
        await conn.query(
          `UPDATE order_items
           SET artwork_files_json = ?
           WHERE id = ? AND order_id = ?`,
          [JSON.stringify({ imageDataUrl: artworkImage }), orderItemId, id]
        );
      } else if (artworkImage) {
        await conn.query(
          `UPDATE order_items
           SET artwork_files_json = ?
           WHERE order_id = ?`,
          [JSON.stringify({ imageDataUrl: artworkImage }), id]
        );
      }

      const [allJobs] = await conn.query<RowDataPacket[]>(
        `SELECT production_status FROM order_job_cards WHERE order_id = ?`,
        [id]
      );
      const orderProdStatus = allJobs.reduce((earliest, job) => {
        const index = PRODUCTION_STATUSES.findIndex((status) => status === String(job.production_status));
        return Math.min(earliest, index < 0 ? 0 : index);
      }, PRODUCTION_STATUSES.length - 1);

      await conn.query(
        `UPDATE orders
         SET production_status = ?,
             assigned_staff = COALESCE(NULLIF(?, ''), assigned_staff),
             is_rush = CASE WHEN ? = 'Rush' THEN 1 WHEN ? = 'Normal' THEN 0 ELSE is_rush END,
             design_link = COALESCE(NULLIF(?, ''), design_link),
             internal_notes = ?
         WHERE id = ?`,
        [
          PRODUCTION_STATUSES[orderProdStatus],
          assignedStaff,
          priority,
          priority,
          artworkRefUrl,
          internalNotes || null,
          id,
        ]
      );
        await conn.query(
          `INSERT INTO order_activity_logs (id, order_id, action_label, description, actor) VALUES (?, ?, ?, ?, ?)`,
          [`act-${crypto.randomUUID().slice(0, 10)}`, id, "Production Job Updated", `Job ${jobId} set to ${nextStatus}`, actor]
        );
        await conn.query(
          `INSERT INTO audit_trails (id, user_name, action, module, order_or_record, details) VALUES (?, ?, ?, ?, ?, ?)`,
          [crypto.randomUUID(), actor, "Updated Production Job", "Orders & Production", `${current.order_no} - ${current.customer_name}`, `Job: ${jobId}, Status: ${nextStatus}`]
        );
        await conn.commit();
      } catch (error) {
        await conn.rollback();
        if (error instanceof ProductionStockError) {
          return NextResponse.json(
            { error: error.message, code: error instanceof LegacyProductionStockError ? "LEGACY_RECONCILIATION_REQUIRED" : "STOCK_ERROR" },
            { status: 409 }
          );
        }
        throw error;
      } finally {
        conn.release();
      }

      responseMessage = hasPlayerLayout
        ? `The Job Card and Player Layout Masterlist for ${current.order_no} were saved (${nextStatus}).`
        : `The Job Card for ${current.order_no} was saved (${nextStatus}).`;
    } else if (action === "add_payment") {
      const amount = Number(body?.amount ?? 0);
      const paymentDate = String(body?.paymentDate ?? "").trim();
      const paymentMethod = String(body?.paymentMethod ?? "Cash").trim() || "Cash";
      const notes = String(body?.notes ?? "").trim();

      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Enter a valid amount greater than zero." },
          { status: 400 }
        );
      }

      const paymentId = `pay-${crypto.randomUUID().slice(0, 10)}`;
      await db.query(
        `INSERT INTO order_payments
         (id, order_id, payment_date, payment_method, amount, notes, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          paymentId,
          id,
          paymentDate || new Date().toISOString().slice(0, 10),
          paymentMethod,
          amount.toFixed(2),
          notes || null,
          actor,
        ]
      );

      const [sumRows] = await db.query<RowDataPacket[]>(
        `SELECT COALESCE(SUM(amount), 0) AS sum_payments
         FROM order_payments WHERE order_id = ?`,
        [id]
      );
      const paymentsSum = Number(sumRows[0]?.sum_payments ?? 0);
      const grandTotal = Number(current.grand_total);
      const newBalance = Number(Math.max(0, grandTotal - paymentsSum).toFixed(2));

      let nextPaymentStatus = "Unpaid";
      if (grandTotal > 0 && newBalance <= 0) {
        nextPaymentStatus = "Paid";
      } else if (paymentsSum > 0) {
        nextPaymentStatus = "Partial";
      }

      await db.query(
        `UPDATE orders
         SET amount_paid_now = ?,
             total_paid = ?,
             balance = ?,
             payment_method = ?,
             payment_status = ?
         WHERE id = ?`,
        [
          amount.toFixed(2),
          paymentsSum.toFixed(2),
          newBalance.toFixed(2),
          paymentMethod,
          nextPaymentStatus,
          id,
        ]
      );

      await appendOrderActivity(
        id,
        "Payment Recorded",
        `₱${amount.toFixed(2)} via ${paymentMethod} (${nextPaymentStatus})`,
        actor
      );

      await logAuditTrail({
        user: actor,
        action: "Recorded Order Payment",
        module: "Orders & Production",
        orderOrRecord: `${current.order_no} - ${current.customer_name}`,
        details: `Paid: ₱${amount.toFixed(2)} via ${paymentMethod}, Balance: ₱${newBalance.toFixed(2)}`,
      });

      responseMessage = `Payment of ₱${amount.toFixed(2)} was recorded for ${current.order_no} (${nextPaymentStatus}).`;
    } else if (action === "cancel") {
      await db.query(
        `UPDATE orders SET order_status = 'Cancelled' WHERE id = ?`,
        [id]
      );

      await appendOrderActivity(
        id,
        "Order Cancelled",
        "Order marked as Cancelled and locked.",
        actor
      );

      await logAuditTrail({
        user: actor,
        action: "Cancelled Order",
        module: "Orders & Production",
        orderOrRecord: `${current.order_no} - ${current.customer_name}`,
        details: "Order cancelled and locked",
      });

      responseMessage = `Order ${current.order_no} was cancelled and locked.`;
    } else if (action === "archive") {
      await db.query(
        `UPDATE orders SET order_status = 'Archived', archived_at = NOW() WHERE id = ?`,
        [id]
      );

      await appendOrderActivity(
        id,
        "Order Archived",
        "Order moved to Archive.",
        actor
      );

      await logAuditTrail({
        user: actor,
        action: "Archived Order",
        module: "Orders & Production",
        orderOrRecord: `${current.order_no} - ${current.customer_name}`,
        details: "Order archived",
      });

      responseMessage = `Order ${current.order_no} was archived.`;
    } else {
      return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    }

    const updatedOrder = await buildOrderPayload(id);
    return NextResponse.json({
      message: responseMessage,
      order: updatedOrder,
    });
  } catch (err: unknown) {
    if (err instanceof PlayerLayoutConflictError) {
      return NextResponse.json({ error: err.message }, { status: 409 });
    }
    if (err instanceof InvalidDimensionsError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to update order." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureProductionStockSchema();
    const { id } = await context.params;
    const [result] = await db.query<ResultSetHeader>(
      `DELETE FROM orders WHERE id = ?
       AND NOT EXISTS (SELECT 1 FROM production_stock_consumptions WHERE order_id = ?)`,
      [id, id]
    );
    if (result.affectedRows === 0) {
      return NextResponse.json(
        { error: "Order not found or production stock has already been consumed. Archive the order instead." },
        { status: 409 }
      );
    }
    return NextResponse.json({
      deleted: true,
      id,
      message: "Order deleted successfully.",
    });
  } catch (err: unknown) {
    const e = err as { sqlMessage?: string; message?: string };
    return NextResponse.json(
      { error: e?.sqlMessage || e?.message || "Failed to delete order." },
      { status: 500 }
    );
  }
}