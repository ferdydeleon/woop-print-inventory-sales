import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";
import { getSessionUser, logAuditTrail } from "@/lib/audit";
import {
  hydratePlayerLayoutFromCustomJerseyEntries,
  normalizeCustomJerseyEntries,
  customJerseyEntriesFromPlayerLayout,
} from "@/lib/custom-jersey";
import { normalizePlayerLayout } from "@/lib/player-layout";

const MAX_ARTWORK_IMAGE_BYTES = 500 * 1024;
const MAX_ARTWORK_REQUEST_BYTES = 700 * 1024;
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
  const [ordRows] = await db.query<OrderDetailRow[]>(
    `SELECT
       id, order_no, order_kind,
       DATE_FORMAT(order_date, '%Y-%m-%d') AS order_date,
       DATE_FORMAT(target_deadline, '%Y-%m-%d') AS target_deadline,
       is_rush, customer_name, customer_type, contact_info, customer_address,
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
         (id, order_id, order_item_id, design_batch, product_name, qty, production_status)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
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
        sizes: formatSizesDisplay(i.size_breakdown_json),
        jerseyType: typeof specs.jerseyType === "string" ? specs.jerseyType : "",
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
    const { id } = await context.params;
    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > MAX_ARTWORK_REQUEST_BYTES) {
      return NextResponse.json(
        { error: "Masyadong malaki ang request. Hanggang 500 KB lang ang image." },
        { status: 413 }
      );
    }

    const body = await req.json();
    const action = String(body?.action ?? "").trim();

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

    if (action === "save_artwork") {
      const orderItemId = String(body?.orderItemId ?? "").trim();
      const artworkImage = String(body?.artworkImage ?? "").trim();

      if (!orderItemId) {
        return NextResponse.json(
          { error: "Hindi makita ang order item para sa image." },
          { status: 400 }
        );
      }

      if (artworkImage && !isValidArtworkImageDataUrl(artworkImage)) {
        return NextResponse.json(
          {
            error:
              "Pumili ng valid na PNG, JPG, o WEBP image na hindi lalagpas sa 500 KB.",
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
          { error: "Hindi makita ang order item para sa image." },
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
        ? `Na-upload at na-save na ang design image para sa ${current.order_no}.`
        : `Na-remove na ang design image para sa ${current.order_no}.`;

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

      if (artworkImage && !isValidArtworkImageDataUrl(artworkImage)) {
        return NextResponse.json(
          {
            error:
              "Pumili ng valid na PNG, JPG, o WEBP image na hindi lalagpas sa 500 KB.",
          },
          { status: 400 }
        );
      }

      if (hasPlayerLayout && !playerLayout) {
        return NextResponse.json(
          { error: "Hindi valid ang Player Layout Masterlist data." },
          { status: 400 }
        );
      }

      if (hasPlayerLayout && !orderItemId) {
        return NextResponse.json(
          { error: "Hindi makita ang order item para sa Player Layout Masterlist." },
          { status: 400 }
        );
      }

      if (playerLayout) {
        const [itemRows] = await db.query<RowDataPacket[]>(
          `SELECT player_list_json
           FROM order_items
           WHERE id = ? AND order_id = ?
           LIMIT 1`,
          [orderItemId, id]
        );
        if (itemRows.length === 0) {
          return NextResponse.json(
            { error: "Hindi makita ang order item para sa Player Layout Masterlist." },
            { status: 404 }
          );
        }

        const previousPlayerData = parseJsonSafe<Record<string, unknown>>(
          itemRows[0].player_list_json,
          {}
        );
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
        await db.query(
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

      if (jobId) {
        await db.query(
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
        await db.query(
          `UPDATE order_items
           SET artwork_files_json = ?
           WHERE id = ? AND order_id = ?`,
          [JSON.stringify({ imageDataUrl: artworkImage }), orderItemId, id]
        );
      } else if (artworkImage) {
        await db.query(
          `UPDATE order_items
           SET artwork_files_json = ?
           WHERE order_id = ?`,
          [JSON.stringify({ imageDataUrl: artworkImage }), id]
        );
      }

      const [allJobs] = await db.query<RowDataPacket[]>(
        `SELECT production_status FROM order_job_cards WHERE order_id = ?`,
        [id]
      );
      const orderProdStatus =
        allJobs.length > 0 &&
        allJobs.every((j) => String(j.production_status) === nextStatus)
          ? nextStatus
          : nextStatus;

      await db.query(
        `UPDATE orders
         SET production_status = ?,
             assigned_staff = COALESCE(NULLIF(?, ''), assigned_staff),
             is_rush = CASE WHEN ? = 'Rush' THEN 1 WHEN ? = 'Normal' THEN 0 ELSE is_rush END,
             design_link = COALESCE(NULLIF(?, ''), design_link),
             internal_notes = ?
         WHERE id = ?`,
        [
          orderProdStatus,
          assignedStaff,
          priority,
          priority,
          artworkRefUrl,
          internalNotes || null,
          id,
        ]
      );

      await appendOrderActivity(
        id,
        "Production Job Updated",
        `Job ${jobId || "item"} set to ${nextStatus}`,
        actor
      );

      await logAuditTrail({
        user: actor,
        action: "Updated Production Job",
        module: "Orders & Production",
        orderOrRecord: `${current.order_no} - ${current.customer_name}`,
        details: `Job: ${jobId}, Status: ${nextStatus}`,
      });

      responseMessage = hasPlayerLayout
        ? `Na-save na ang Job Card at Player Layout Masterlist (${nextStatus}) para sa ${current.order_no}.`
        : `Na-save na ang Job Card (${nextStatus}) para sa ${current.order_no}.`;
    } else if (action === "add_payment") {
      const amount = Number(body?.amount ?? 0);
      const paymentDate = String(body?.paymentDate ?? "").trim();
      const paymentMethod = String(body?.paymentMethod ?? "Cash").trim() || "Cash";
      const notes = String(body?.notes ?? "").trim();

      if (!Number.isFinite(amount) || amount <= 0) {
        return NextResponse.json(
          { error: "Ilagay ang tamang Amount (> 0)." },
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

      responseMessage = `Na-record na ang bayad na ₱${amount.toFixed(2)} (${nextPaymentStatus}) para sa ${current.order_no}.`;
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

      responseMessage = `Na-cancel at na-lock na ang order ${current.order_no}.`;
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

      responseMessage = `Na-archive na ang order ${current.order_no}.`;
    } else {
      return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
    }

    const updatedOrder = await buildOrderPayload(id);
    return NextResponse.json({
      message: responseMessage,
      order: updatedOrder,
    });
  } catch (err: unknown) {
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
    const { id } = await context.params;
    const [result] = await db.query<ResultSetHeader>(
      `DELETE FROM orders WHERE id = ?`,
      [id]
    );
    if (result.affectedRows === 0) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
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