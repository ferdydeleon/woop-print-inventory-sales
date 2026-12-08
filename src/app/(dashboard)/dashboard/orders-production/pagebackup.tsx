"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  X,
  Trash2,
  Eye,
  Wrench,
  Pencil,
  CreditCard,
  Ban,
  Archive,
  Printer,
  FileText,
  Receipt,
  CheckSquare,
  Square,
  ClipboardList,
  UserCheck,
  Package,
  Palette,
  Wallet,
  Settings2,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";

type OrderKind = "combined" | "per_piece" | "prints";
type OrderStatus = "Active" | "Cancelled" | "Archived";

const SALES_CHANNEL_OPTIONS = [
  "In-store",
  "Facebook",
  "Messenger",
  "Phone",
  "Referral",
  "Website",
  "Walk-in",
  "Repeat Customer",
  "Other",
  "Online",
  "Social Media",
] as const;

const PRODUCTION_STATUS_OPTIONS = [
  "Pending",
  "Designing",
  "For Approval",
  "Approved",
  "For Production",
  "In Production",
  "QC",
  "Ready",
  "Released",
] as const;

const ORDER_TAKEN_BY_OPTIONS = ["Staff A", "Staff B", "Owner"] as const;

const DELIVERY_METHOD_OPTIONS = [
  "Store Pickup",
  "WOOP Delivery",
  "Lalamove",
  "J&T",
  "JRS",
  "Other Courier",
  "Other",
] as const;

const ARTWORK_STATUS_OPTIONS = [
  "No Artwork Yet",
  "For Layout",
  "Proof Sent",
  "For Revision",
  "Approved",
  "Final Artwork Uploaded",
] as const;

const APPROVAL_STATUS_OPTIONS = [
  "Pending Approval",
  "Approved",
  "Revision Needed",
] as const;

const DELIVERY_STATUS_OPTIONS = [
  "For Pickup",
  "For Delivery",
  "In Transit",
  "Claimed / Delivered",
] as const;

const JERSEY_TYPE_OPTIONS = [
  "Full Sublimation",
  "Semi Sublimation",
  "Cut & Sew",
  "Reversible Jersey",
] as const;

const SIZE_KEYS = ["XS", "S", "M", "L", "XL", "2XL"] as const;
type SizeKey = (typeof SIZE_KEYS)[number];

interface CatalogProductOption {
  id: string;
  name: string;
  code: string;
  baseRate: number;
  department?: string;
}

interface JerseyDetailsDraft {
  enabled: boolean;
  jerseyType: string;
  playerListLink: string;
  playerListFileName: string;
  sizes: Record<SizeKey, string>;
  customName: boolean;
  customNumber: boolean;
  customLogo: boolean;
}

interface OrderLineItemDraft {
  id: string;
  productId: string;
  designBatch: string;
  productName: string;
  serviceType: string;
  details: string;
  qty: string;
  rate: string;
  jerseyDetails: JerseyDetailsDraft;
}

interface OrderLineItemRecord {
  id: string;
  productId?: string | null;
  designBatch: string;
  productName: string;
  serviceType: string;
  details: string;
  qty: number;
  rate: number;
  lineTotal: number;
  sizes?: string;
  jerseyType?: string;
  dimensions?: string;
  customization?: string;
  materialsBom?: string;
  customerInstructions?: string;
  playerList?: string;
}

interface JobCardRecord {
  id: string;
  orderItemId: string | null;
  designBatch: string;
  productName: string;
  qty: number;
  productionStatus: string;
  assignedStaff?: string;
  priority?: string;
  artworkRefUrl?: string;
  internalNotes?: string;
  qcRemarks?: string;
  inspectorName?: string;
  inspectedAt?: string;
  qcLayoutOk: boolean;
  qcColorOk: boolean;
  qcPrintOk: boolean;
  qcFinishOk: boolean;
  qcSpellingOk?: boolean;
  qcQtyOk?: boolean;
  qcSizesOk?: boolean;
  qcCustomOk?: boolean;
  qcFinalOk?: boolean;
}

interface PaymentRecord {
  id: string;
  paymentDate: string;
  paymentMethod: string;
  amount: number;
  notes: string;
  createdBy: string;
}

interface ActivityRecord {
  id: string;
  actionLabel: string;
  description: string;
  actor: string;
  createdAt: string;
}

interface OrderRecord {
  id: string;
  orderNo: string;
  orderKind: OrderKind;
  orderDate: string;
  targetDeadline: string;
  isRush: boolean;
  customerName: string;
  customerType: string;
  contactInfo: string;
  customerAddress: string;
  deliveryMethod: string;
  deliveryAddress: string;
  designLink?: string;
  artworkStatus?: string;
  approvalStatus?: string;
  approvalDate?: string;
  approvedBy?: string;
  proofVersion?: string;
  customerNotes?: string;
  internalNotes?: string;
  subtotal?: number;
  extrasAmount?: number;
  rushFee?: number;
  discountAmount?: number;
  deliveryFee?: number;
  grandTotal: number;
  alreadyPaid?: number;
  amountPaidNow?: number;
  totalPaid?: number;
  balance: number;
  paymentMethod?: string;
  paymentStatus: string;
  salesChannel?: string;
  createdBy?: string;
  productionStatus: string;
  deliveryStatus?: string;
  orderStatus: OrderStatus;
  items: OrderLineItemRecord[];
  jobCards?: JobCardRecord[];
  payments?: PaymentRecord[];
  activities?: ActivityRecord[];
}

function escapeHtml(value: string | undefined | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanBomText(rawBom: string | undefined): string {
  if (!rawBom || !rawBom.trim()) return "—";
  return rawBom.replace(/\d+\.\d{5,}/g, (match) => {
    const num = Number(match);
    return Number.isFinite(num) ? String(Number(num.toFixed(2))) : match;
  });
}

function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatReadableDate(iso: string | undefined): string {
  if (!iso) return "—";
  const parts = iso.split("-");
  if (parts.length !== 3) return iso;
  const [y, m, d] = parts;
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const monthIndex = Number(m) - 1;
  if (monthIndex < 0 || monthIndex > 11) return iso;
  return `${months[monthIndex]} ${Number(d)}, ${y}`;
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatTimeLabel(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function generateOrderNoFromDate(date: Date): string {
  const yy = String(date.getFullYear()).slice(-2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const rand = String(Math.floor(Math.random() * 900) + 100);
  return `ORD-${yy}${mm}${dd}-${rand}`;
}

function getDesignBatchLetter(index: number): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (index < alphabet.length) {
    return `Design ${alphabet[index]}`;
  }
  return `Design ${index + 1}`;
}

function isJerseyProductOrService(
  productName: string,
  serviceType: string,
  department?: string
): boolean {
  const haystack = `${productName} ${serviceType} ${department ?? ""}`.toLowerCase();
  return (
    haystack.includes("jersey") ||
    haystack.includes("shorts") ||
    haystack.includes("sublimation") ||
    haystack.includes("sando")
  );
}

function createEmptyJerseyDetails(enabled = false): JerseyDetailsDraft {
  return {
    enabled,
    jerseyType: "Full Sublimation",
    playerListLink: "",
    playerListFileName: "",
    sizes: {
      XS: "0",
      S: "0",
      M: "0",
      L: "0",
      XL: "0",
      "2XL": "0",
    },
    customName: false,
    customNumber: false,
    customLogo: false,
  };
}

function normalizeJerseyDetails(
  raw: Partial<JerseyDetailsDraft> | undefined | null,
  fallbackEnabled = false
): JerseyDetailsDraft {
  const base = createEmptyJerseyDetails(fallbackEnabled);
  if (!raw) return base;
  return {
    enabled:
      typeof raw.enabled === "boolean" ? raw.enabled : fallbackEnabled,
    jerseyType: raw.jerseyType || base.jerseyType,
    playerListLink: raw.playerListLink ?? "",
    playerListFileName: raw.playerListFileName ?? "",
    sizes: {
      XS: raw.sizes?.XS ?? "0",
      S: raw.sizes?.S ?? "0",
      M: raw.sizes?.M ?? "0",
      L: raw.sizes?.L ?? "0",
      XL: raw.sizes?.XL ?? "0",
      "2XL": raw.sizes?.["2XL"] ?? "0",
    },
    customName: Boolean(raw.customName),
    customNumber: Boolean(raw.customNumber),
    customLogo: Boolean(raw.customLogo),
  };
}

function createEmptyItem(index = 1, seed = "init"): OrderLineItemDraft {
  return {
    id: `item-${seed}-${index}`,
    productId: "",
    designBatch: getDesignBatchLetter(index - 1),
    productName: "",
    serviceType: "",
    details: "",
    qty: "1",
    rate: "0",
    jerseyDetails: createEmptyJerseyDetails(false),
  };
}

function getProductionBadgeClass(status: string): string {
  switch (status) {
    case "Released":
    case "Ready":
      return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
    case "In Production":
    case "For Production":
    case "QC":
      return "bg-blue-50 text-blue-700 ring-1 ring-blue-200";
    case "Approved":
      return "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200";
    case "Designing":
    case "For Approval":
      return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
    default:
      return "bg-slate-100 text-slate-700 ring-1 ring-slate-200";
  }
}

function getPaymentBadgeClass(status: string): string {
  if (status === "Paid") {
    return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
  }
  if (status === "Partial") {
    return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
  }
  return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
}

function getOrderKindLabel(kind: OrderKind): string {
  if (kind === "per_piece") return "Per-Piece";
  if (kind === "prints") return "Prints";
  return "Combined";
}

export default function OrdersProductionPage() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProductOption[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Orders");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Create Order modal kind
  const [activeKind, setActiveKind] = useState<OrderKind | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Action Modals: View | Jobs | Payments | Document ("receipt" | "invoice")
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [activeActionModal, setActiveActionModal] = useState<
    null | "view" | "jobs" | "payments" | "document"
  >(null);
  const [documentType, setDocumentType] = useState<"receipt" | "invoice">(
    "receipt"
  );

  // Jobs modal local state
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [selectedDesignLabel, setSelectedDesignLabel] =
    useState<string>("Design A");
  const [jobStatusDraft, setJobStatusDraft] = useState<string>("Pending");
  const [assignedStaff, setAssignedStaff] = useState<string>("Staff A");
  const [jobPriority, setJobPriority] = useState<string>("Normal");
  const [artworkRefUrl, setArtworkRefUrl] = useState<string>("");
  const [jobInternalNotes, setJobInternalNotes] = useState<string>("");

  // 7-point QC checklist state
  const [qcSpelling, setQcSpelling] = useState(false);
  const [qcQty, setQcQty] = useState(false);
  const [qcSizes, setQcSizes] = useState(false);
  const [qcPrintQuality, setQcPrintQuality] = useState(false);
  const [qcColorAccuracy, setQcColorAccuracy] = useState(false);
  const [qcCustomization, setQcCustomization] = useState(false);
  const [qcFinalInspection, setQcFinalInspection] = useState(false);
  const [qcRemarks, setQcRemarks] = useState<string>("");
  const [previousInspectorLabel, setPreviousInspectorLabel] =
    useState<string>("— · —");

  // Payments modal local state
  const [payDate, setPayDate] = useState("");
  const [payAmount, setPayAmount] = useState("0");
  const [payMethod, setPayMethod] = useState("Cash");
  const [payNotes, setPayNotes] = useState("");

  // Section A — Order
  const [orderNo, setOrderNo] = useState("");
  const [orderDate, setOrderDate] = useState("");
  const [targetDeadline, setTargetDeadline] = useState("");
  const [isRush, setIsRush] = useState(false);

  // Section B — Customer
  const [customerName, setCustomerName] = useState("");
  const [customerType, setCustomerType] = useState("Individual");
  const [contactInfo, setContactInfo] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<string>("Store Pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");

  // Section C — Products & Services
  const [items, setItems] = useState<OrderLineItemDraft[]>([
    createEmptyItem(1, "init"),
  ]);

  // Section D — Artwork & Notes
  const [designLink, setDesignLink] = useState("");
  const [artworkStatus, setArtworkStatus] = useState<string>("No Artwork Yet");
  const [approvalStatus, setApprovalStatus] =
    useState<string>("Pending Approval");
  const [approvalDate, setApprovalDate] = useState("");
  const [approvedBy, setApprovedBy] = useState("");
  const [proofVersion, setProofVersion] = useState("V1");
  const [customerNotes, setCustomerNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");

  // Section E — Payment
  const [extrasAmount, setExtrasAmount] = useState("0");
  const [rushFee, setRushFee] = useState("0");
  const [discountAmount, setDiscountAmount] = useState("0");
  const [deliveryFee, setDeliveryFee] = useState("0");
  const [alreadyPaid, setAlreadyPaid] = useState("0");
  const [amountPaidNow, setAmountPaidNow] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("Cash");

  // Section F — System
  const [salesChannel, setSalesChannel] = useState<string>("In-store");
  const [createdBy, setCreatedBy] = useState<string>("Staff A");
  const [productionStatus, setProductionStatus] = useState<string>("Pending");
  const [deliveryStatus, setDeliveryStatus] = useState<string>("For Pickup");
  const [createdDateLabel, setCreatedDateLabel] = useState("");
  const [createdTimeLabel, setCreatedTimeLabel] = useState("");

  useEffect(() => {
    const now = new Date();
    const today = toIsoDate(now);
    setOrderNo((prev) => prev || generateOrderNoFromDate(now));
    setOrderDate((prev) => prev || today);
    setTargetDeadline((prev) => prev || today);
    setPayDate((prev) => prev || today);
    setCreatedDateLabel(today);
    setCreatedTimeLabel(formatTimeLabel(now));
  }, []);

  const fetchOrders = useCallback(
    async (opts?: {
      search?: string;
      category?: string;
      from?: string;
      to?: string;
    }) => {
      try {
        setLoading(true);
        setErrorMsg(null);

        const params = new URLSearchParams();
        const s = opts?.search ?? searchQuery;
        const c = opts?.category ?? categoryFilter;
        const f = opts?.from ?? fromDate;
        const t = opts?.to ?? toDate;

        if (s.trim()) params.set("search", s.trim());
        if (c && c !== "All Orders") params.set("category", c);
        if (f) params.set("from", f);
        if (t) params.set("to", t);

        const qs = params.toString();
        const res = await fetch(`/api/orders${qs ? `?${qs}` : ""}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load orders.");
        }

        setOrders(Array.isArray(data.orders) ? data.orders : []);
        if (Array.isArray(data.catalogProducts)) {
          setCatalogProducts(data.catalogProducts);
        }
      } catch (err: unknown) {
        setErrorMsg(
          err instanceof Error ? err.message : "Error loading orders."
        );
      } finally {
        setLoading(false);
      }
    },
    [searchQuery, categoryFilter, fromDate, toDate]
  );

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  const syncOrderIntoList = (updated: OrderRecord) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setSelectedOrder(updated);
  };

  const applyJobCardToForm = useCallback(
    (job: JobCardRecord, fallbackOrder?: OrderRecord) => {
      setSelectedJobId(job.id);
      setSelectedDesignLabel(job.designBatch || "Design A");
      setJobStatusDraft(
        job.productionStatus || fallbackOrder?.productionStatus || "Pending"
      );
      setAssignedStaff(
        job.assignedStaff || fallbackOrder?.createdBy || "Staff A"
      );
      setJobPriority(
        job.priority || (fallbackOrder?.isRush ? "Rush" : "Normal")
      );
      setArtworkRefUrl(job.artworkRefUrl || fallbackOrder?.designLink || "");
      setJobInternalNotes(
        job.internalNotes ?? fallbackOrder?.internalNotes ?? ""
      );

      setQcSpelling(Boolean(job.qcSpellingOk ?? job.qcLayoutOk));
      setQcQty(Boolean(job.qcQtyOk ?? job.qcPrintOk));
      setQcSizes(Boolean(job.qcSizesOk ?? job.qcLayoutOk));
      setQcPrintQuality(Boolean(job.qcPrintOk));
      setQcColorAccuracy(Boolean(job.qcColorOk));
      setQcCustomization(Boolean(job.qcCustomOk ?? job.qcFinishOk));
      setQcFinalInspection(Boolean(job.qcFinalOk ?? job.qcFinishOk));
      setQcRemarks(job.qcRemarks ?? "");

      if (job.inspectorName || job.inspectedAt) {
        setPreviousInspectorLabel(
          `${job.inspectorName || "Inspector"} · ${job.inspectedAt || "—"}`
        );
      } else {
        setPreviousInspectorLabel("— · —");
      }
    },
    []
  );

  const buildJobCardsFromOrder = (order: OrderRecord): JobCardRecord[] => {
    if (order.jobCards && order.jobCards.length > 0) {
      return order.jobCards;
    }
    return order.items.map((it) => ({
      id: it.id,
      orderItemId: it.id,
      designBatch: it.designBatch,
      productName: it.productName,
      qty: Number(it.qty),
      productionStatus: order.productionStatus,
      assignedStaff: order.createdBy || "Staff A",
      priority: order.isRush ? "Rush" : "Normal",
      artworkRefUrl: order.designLink || "",
      internalNotes: order.internalNotes || "",
      qcLayoutOk: false,
      qcColorOk: false,
      qcPrintOk: false,
      qcFinishOk: false,
      qcSpellingOk: false,
      qcQtyOk: false,
      qcSizesOk: false,
      qcCustomOk: false,
      qcFinalOk: false,
    }));
  };

  const loadOrderDetail = async (
    order: OrderRecord,
    modalMode: "view" | "jobs" | "payments"
  ) => {
    setSelectedOrder(order);
    setActiveActionModal(modalMode);

    if (modalMode === "payments") {
      setPayDate(toIsoDate(new Date()));
      setPayAmount(String(Math.max(0, Number(order.balance) || 0)));
      setPayMethod(order.paymentMethod || "Cash");
      setPayNotes("");
    }

    if (modalMode === "jobs") {
      const initialJobs = buildJobCardsFromOrder(order);
      if (initialJobs[0]) {
        applyJobCardToForm(initialJobs[0], order);
      }
    }

    try {
      const res = await fetch(`/api/orders/${order.id}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.order) {
        const fullOrder: OrderRecord = data.order;
        syncOrderIntoList(fullOrder);

        if (modalMode === "jobs") {
          const freshJobs = buildJobCardsFromOrder(fullOrder);
          const matched =
            freshJobs.find((j) => j.id === selectedJobId) || freshJobs[0];
          if (matched) {
            applyJobCardToForm(matched, fullOrder);
          }
        }
      }
    } catch {
      // Keep optimistic order if detail fetch fails
    }
  };

  const handleSelectJobCard = (job: JobCardRecord) => {
    applyJobCardToForm(job, selectedOrder || undefined);
  };

  const handleCancelJobChanges = () => {
    if (!selectedOrder) return;
    const jobs = buildJobCardsFromOrder(selectedOrder);
    const current = jobs.find((j) => j.id === selectedJobId) || jobs[0];
    if (current) {
      applyJobCardToForm(current, selectedOrder);
    }
  };

  const handleSaveJobChanges = async () => {
    if (!selectedOrder) return;

    const allQcChecked =
      qcSpelling &&
      qcQty &&
      qcSizes &&
      qcPrintQuality &&
      qcColorAccuracy &&
      qcCustomization &&
      qcFinalInspection;

    if (jobStatusDraft === "Ready" && !allQcChecked) {
      alert(
        "Pakicheck muna ang lahat ng QC items bago i-set sa Ready ang production status."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_job",
          jobId: selectedJobId,
          designBatch: selectedDesignLabel,
          productionStatus: jobStatusDraft,
          assignedStaff,
          priority: jobPriority,
          artworkRefUrl: artworkRefUrl.trim(),
          internalNotes: jobInternalNotes.trim(),
          qcRemarks: qcRemarks.trim(),
          inspectorName: assignedStaff,
          inspectedAt: `${toIsoDate(new Date())} ${formatTimeLabel(new Date())}`,
          qcLayoutOk: qcSpelling && qcSizes,
          qcColorOk: qcColorAccuracy,
          qcPrintOk: qcPrintQuality && qcQty,
          qcFinishOk: qcCustomization && qcFinalInspection,
          qcSpellingOk: qcSpelling,
          qcQtyOk: qcQty,
          qcSizesOk: qcSizes,
          qcCustomOk: qcCustomization,
          qcFinalOk: qcFinalInspection,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to save production details.");
        return;
      }
      if (data.order) {
        const updatedOrder: OrderRecord = data.order;
        syncOrderIntoList(updatedOrder);
        const updatedJobs = buildJobCardsFromOrder(updatedOrder);
        const targetJob =
          updatedJobs.find((j) => j.id === selectedJobId) || updatedJobs[0];
        if (targetJob) {
          applyJobCardToForm(targetJob, updatedOrder);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openJobCardInNewTab = async (ord: OrderRecord) => {
    let targetOrder = ord;
    try {
      const res = await fetch(`/api/orders/${ord.id}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.order) {
        targetOrder = data.order;
        syncOrderIntoList(targetOrder);
      }
    } catch {
      // Fallback to current order record
    }

    const jobs = buildJobCardsFromOrder(targetOrder);
    const activeJob = jobs.find((j) => j.id === selectedJobId) || jobs[0];
    const primaryItem =
      targetOrder.items.find(
        (it) =>
          it.designBatch === (activeJob?.designBatch || selectedDesignLabel)
      ) || targetOrder.items[0];

    const designBatch =
      activeJob?.designBatch ||
      primaryItem?.designBatch ||
      selectedDesignLabel ||
      "Design A";
    const productService = primaryItem
      ? `${primaryItem.productName}${
          primaryItem.serviceType ? ` - ${primaryItem.serviceType}` : ""
        }`
      : activeJob?.productName || "—";
    const qtyLabel = String(Number(activeJob?.qty ?? primaryItem?.qty ?? 1));
    const statusLabel =
      activeJob?.productionStatus || targetOrder.productionStatus || "Pending";
    const staffLabel = activeJob?.assignedStaff || targetOrder.createdBy || "—";
    const priorityLabel =
      activeJob?.priority || (targetOrder.isRush ? "Rush" : "Normal");

    const sizesLabel = primaryItem?.sizes || "Not applicable";
    const jerseyTypeLabel =
      primaryItem?.jerseyType || primaryItem?.serviceType || "—";
    const dimensionsLabel = primaryItem?.dimensions || "Not applicable ft";
    const customizationLabel = primaryItem?.customization || "—";
    const materialsBomLabel = cleanBomText(primaryItem?.materialsBom);
    const productDetailsLabel = primaryItem?.details || "—";
    const customerInstructionsLabel =
      primaryItem?.customerInstructions || targetOrder.customerNotes || "—";
    const internalNotesLabel =
      activeJob?.internalNotes || targetOrder.internalNotes || "—";
    const artworkLabel = `${targetOrder.artworkStatus || "No Artwork Yet"} / ${
      targetOrder.approvalStatus || "Pending Approval"
    }`;
    const playerListLabel = primaryItem?.playerList || "Not supplied";

    const qcChecks = [
      {
        label: "Correct design / spelling",
        ok: Boolean(activeJob?.qcSpellingOk ?? qcSpelling),
      },
      {
        label: "Correct quantity",
        ok: Boolean(activeJob?.qcQtyOk ?? qcQty),
      },
      {
        label: "Correct sizes",
        ok: Boolean(activeJob?.qcSizesOk ?? qcSizes),
      },
      {
        label: "Print quality",
        ok: Boolean(activeJob?.qcPrintOk ?? qcPrintQuality),
      },
      {
        label: "Color accuracy",
        ok: Boolean(activeJob?.qcColorOk ?? qcColorAccuracy),
      },
      {
        label: "Correct customization",
        ok: Boolean(activeJob?.qcCustomOk ?? qcCustomization),
      },
      {
        label: "Final inspection",
        ok: Boolean(activeJob?.qcFinalOk ?? qcFinalInspection),
      },
    ];

    const allQcPassed = qcChecks.every((c) => c.ok);
    const qcStatusSummary = allQcPassed ? "Passed" : "Pending";
    const inspectorSummary = activeJob?.inspectorName || "—";
    const inspectedDateSummary = activeJob?.inspectedAt || "—";
    const remarksSummary = activeJob?.qcRemarks || qcRemarks || "—";

    const qcRowsHtml = qcChecks
      .map(
        (c) => `
          <div class="qc-row">
            <span class="qc-label">${escapeHtml(c.label)}</span>
            <span class="qc-box">${c.ok ? "☑" : "□"}</span>
          </div>
        `
      )
      .join("");

    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      alert("I-allow ang pop-ups/new tab para mabuksan ang Job Card.");
      return;
    }

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Job Card · ${escapeHtml(targetOrder.orderNo)} · ${escapeHtml(designBatch)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #f1f5f9;
      margin: 0;
      padding: 24px;
      font-size: 12.5px;
    }
    .toolbar {
      max-width: 780px;
      margin: 0 auto 12px auto;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .btn {
      border: 1px solid #cbd5e1;
      background: #ffffff;
      color: #0f172a;
      padding: 7px 13px;
      border-radius: 7px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary {
      background: #1d4ed8;
      border-color: #1d4ed8;
      color: #ffffff;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      padding: 24px 28px;
    }
    .top-title {
      font-size: 16px;
      font-weight: 800;
      letter-spacing: 0.02em;
      text-transform: uppercase;
    }
    .top-sub {
      font-size: 12px;
      font-weight: 600;
      color: #334155;
      margin-top: 3px;
      padding-bottom: 14px;
      border-bottom: 2px solid #0f172a;
    }
    .block-title {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 16px;
      margin-bottom: 6px;
    }
    .line-list {
      border-top: 1px solid #94a3b8;
    }
    .info-row {
      display: grid;
      grid-template-columns: 150px 1fr 110px 1fr;
      align-items: baseline;
      border-bottom: 1px solid #cbd5e1;
      padding: 7px 4px;
      gap: 8px;
    }
    .spec-row {
      display: grid;
      grid-template-columns: 165px 1fr;
      align-items: baseline;
      border-bottom: 1px solid #cbd5e1;
      padding: 7px 4px;
      gap: 12px;
    }
    .qc-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #cbd5e1;
      padding: 6px 4px;
    }
    .k {
      font-weight: 600;
      color: #475569;
    }
    .v {
      color: #0f172a;
      font-weight: 500;
    }
    .qc-box {
      font-size: 14px;
      line-height: 1;
      padding-right: 4px;
    }
    .qc-meta {
      padding: 8px 4px;
      border-bottom: 1px solid #cbd5e1;
      font-size: 12px;
      color: #1e293b;
    }
    .remarks-line {
      padding: 8px 4px;
      border-bottom: 1.5px solid #0f172a;
      font-size: 12.5px;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none; }
      .sheet { border: none; padding: 8px 12px; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-primary" onclick="window.print()">Print Job Card</button>
    <button class="btn" onclick="window.close()">Close Tab</button>
  </div>

  <div class="sheet">
    <div class="top-title">PRODUCTION JOB CARD</div>
    <div class="top-sub">${escapeHtml(targetOrder.orderNo)} · ${escapeHtml(designBatch)} · ${escapeHtml(targetOrder.orderDate)}</div>

    <div class="block-title">Order &amp; Production</div>
    <div class="line-list">
      <div class="info-row">
        <span class="k">Customer</span>
        <span class="v">${escapeHtml(targetOrder.customerName)}</span>
        <span class="k">Deadline</span>
        <span class="v">${escapeHtml(targetOrder.targetDeadline)}</span>
      </div>
      <div class="info-row">
        <span class="k">Product/Service</span>
        <span class="v">${escapeHtml(productService)}</span>
        <span class="k">Quantity</span>
        <span class="v">${escapeHtml(qtyLabel)}</span>
      </div>
      <div class="info-row">
        <span class="k">Design/Batch</span>
        <span class="v">${escapeHtml(designBatch)}</span>
        <span class="k">Status</span>
        <span class="v">${escapeHtml(statusLabel)}</span>
      </div>
      <div class="info-row">
        <span class="k">Assigned Staff</span>
        <span class="v">${escapeHtml(staffLabel)}</span>
        <span class="k">Priority</span>
        <span class="v">${escapeHtml(priorityLabel)}</span>
      </div>
    </div>

    <div class="block-title">Specifications &amp; Instructions</div>
    <div class="line-list">
      <div class="spec-row"><span class="k">Sizes</span><span class="v">${escapeHtml(sizesLabel)}</span></div>
      <div class="spec-row"><span class="k">Jersey Type</span><span class="v">${escapeHtml(jerseyTypeLabel)}</span></div>
      <div class="spec-row"><span class="k">Dimensions</span><span class="v">${escapeHtml(dimensionsLabel)}</span></div>
      <div class="spec-row"><span class="k">Customization</span><span class="v">${escapeHtml(customizationLabel)}</span></div>
      <div class="spec-row"><span class="k">Materials (BOM)</span><span class="v">${escapeHtml(materialsBomLabel)}</span></div>
      <div class="spec-row"><span class="k">Product Details</span><span class="v">${escapeHtml(productDetailsLabel)}</span></div>
      <div class="spec-row"><span class="k">Customer Instructions</span><span class="v">${escapeHtml(customerInstructionsLabel)}</span></div>
      <div class="spec-row"><span class="k">Internal Notes</span><span class="v">${escapeHtml(internalNotesLabel)}</span></div>
      <div class="spec-row"><span class="k">Artwork</span><span class="v">${escapeHtml(artworkLabel)}</span></div>
      <div class="spec-row"><span class="k">Player List</span><span class="v">${escapeHtml(playerListLabel)}</span></div>
    </div>

    <div class="block-title">Quality Control</div>
    <div class="line-list">
      ${qcRowsHtml}
      <div class="qc-meta">
        QC Status: <strong>${escapeHtml(qcStatusSummary)}</strong> · Inspector: ${escapeHtml(inspectorSummary)} · Date: ${escapeHtml(inspectedDateSummary)}
      </div>
      <div class="remarks-line">
        <span class="k">Remarks:</span> <span class="v">${escapeHtml(remarksSummary)}</span>
      </div>
    </div>
  </div>
</body>
</html>`;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleSavePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    const numericAmount = Number(payAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      alert("Ilagay ang valid na payment amount.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_payment",
          paymentDate: payDate || toIsoDate(new Date()),
          amount: numericAmount,
          paymentMethod: payMethod,
          notes: payNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to save payment.");
        return;
      }
      if (data.order) {
        syncOrderIntoList(data.order);
        setPayAmount(String(Math.max(0, Number(data.order.balance) || 0)));
        setPayNotes("");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (ord: OrderRecord) => {
    if (ord.orderStatus === "Cancelled") return;
    const confirmed = window.confirm(
      `I-cancel ang order ${ord.orderNo} (${ord.customerName})? Ma-lock ang order na ito.`
    );
    if (!confirmed) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${ord.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to cancel order.");
        return;
      }
      if (data.order) {
        syncOrderIntoList(data.order);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveOrder = async (ord: OrderRecord) => {
    const confirmed = window.confirm(
      `I-archive ang order ${ord.orderNo} (${ord.customerName})?`
    );
    if (!confirmed) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${ord.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to archive order.");
        return;
      }
      if (data.order) {
        syncOrderIntoList(data.order);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const openPrintableDocument = async (
    ord: OrderRecord,
    docType: "receipt" | "invoice"
  ) => {
    setSelectedOrder(ord);
    setDocumentType(docType);
    setActiveActionModal("document");

    try {
      const res = await fetch(`/api/orders/${ord.id}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.order) {
        syncOrderIntoList(data.order);
      }
    } catch {
      // Keep current order
    }
  };

  const handleDeliveryMethodChange = (nextMethod: string) => {
    setDeliveryMethod(nextMethod);
    if (nextMethod === "Store Pickup") {
      setDeliveryStatus("For Pickup");
    } else {
      setDeliveryStatus("For Delivery");
      if (!deliveryAddress.trim() && customerAddress.trim()) {
        setDeliveryAddress(customerAddress.trim());
      }
    }
  };

  const handleArtworkStatusChange = (nextArtStatus: string) => {
    setArtworkStatus(nextArtStatus);
    if (
      nextArtStatus === "Approved" ||
      nextArtStatus === "Final Artwork Uploaded"
    ) {
      setApprovalStatus("Approved");
      if (!approvalDate) {
        setApprovalDate(toIsoDate(new Date()));
      }
      if (
        productionStatus === "Pending" ||
        productionStatus === "For Approval"
      ) {
        setProductionStatus("Approved");
      }
    } else if (nextArtStatus === "For Revision") {
      setApprovalStatus("Revision Needed");
    } else if (nextArtStatus === "Proof Sent") {
      setApprovalStatus("Pending Approval");
      if (
        productionStatus === "Pending" ||
        productionStatus === "Designing"
      ) {
        setProductionStatus("For Approval");
      }
    } else if (nextArtStatus === "For Layout") {
      setApprovalStatus("Pending Approval");
      if (productionStatus === "Pending") {
        setProductionStatus("Designing");
      }
    } else {
      setApprovalStatus("Pending Approval");
    }
  };

  const resetOrderForm = () => {
    const now = new Date();
    const today = toIsoDate(now);
    const seed = String(now.getTime());

    setOrderNo(generateOrderNoFromDate(now));
    setOrderDate(today);
    setTargetDeadline(today);
    setIsRush(false);

    setCustomerName("");
    setCustomerType("Individual");
    setContactInfo("");
    setCustomerAddress("");
    setDeliveryMethod("Store Pickup");
    setDeliveryAddress("");

    setItems([createEmptyItem(1, seed)]);

    setDesignLink("");
    setArtworkStatus("No Artwork Yet");
    setApprovalStatus("Pending Approval");
    setApprovalDate("");
    setApprovedBy("");
    setProofVersion("V1");
    setCustomerNotes("");
    setInternalNotes("");

    setExtrasAmount("0");
    setRushFee("0");
    setDiscountAmount("0");
    setDeliveryFee("0");
    setAlreadyPaid("0");
    setAmountPaidNow("0");
    setPaymentMethod("Cash");

    setSalesChannel("In-store");
    setCreatedBy("Staff A");
    setProductionStatus("Pending");
    setDeliveryStatus("For Pickup");
    setCreatedDateLabel(today);
    setCreatedTimeLabel(formatTimeLabel(now));
  };

  const openOrderModal = (kind: OrderKind) => {
    resetOrderForm();
    setActiveKind(kind);
  };

  const handleSelectCatalogProduct = (itemId: string, productId: string) => {
    const prod = catalogProducts.find((p) => p.id === productId);
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails);
        const nextProductName = prod ? prod.name : "";
        const showJersey = isJerseyProductOrService(
          nextProductName,
          row.serviceType,
          prod?.department
        );
        const nextServiceType =
          row.serviceType ||
          (showJersey ? currentJersey.jerseyType || "Full Sublimation" : "");

        return {
          ...row,
          productId,
          productName: nextProductName,
          serviceType: nextServiceType,
          rate: prod ? String(prod.baseRate) : row.rate,
          jerseyDetails: {
            ...currentJersey,
            enabled: showJersey,
            jerseyType:
              currentJersey.jerseyType || nextServiceType || "Full Sublimation",
          },
        };
      })
    );
  };

  const handleUpdateItem = (
    itemId: string,
    field: keyof OrderLineItemDraft,
    value: string
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails);
        const updated: OrderLineItemDraft = {
          ...row,
          [field]: value,
          jerseyDetails: currentJersey,
        };
        if (field === "productName" || field === "serviceType") {
          updated.jerseyDetails = {
            ...currentJersey,
            enabled: isJerseyProductOrService(
              updated.productName,
              updated.serviceType
            ),
          };
        }
        return updated;
      })
    );
  };

  const handleUpdateJerseyField = (
    itemId: string,
    field: "jerseyType" | "playerListLink" | "playerListFileName",
    value: string
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails, true);
        return {
          ...row,
          serviceType:
            field === "jerseyType" && !row.serviceType ? value : row.serviceType,
          jerseyDetails: {
            ...currentJersey,
            enabled: true,
            [field]: value,
          },
        };
      })
    );
  };

  const handleUpdateJerseySize = (
    itemId: string,
    sizeKey: SizeKey,
    value: string
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails, true);
        const nextSizes = {
          ...currentJersey.sizes,
          [sizeKey]: value,
        };
        const sumSizes = SIZE_KEYS.reduce(
          (acc, k) => acc + Math.max(0, Number(nextSizes[k]) || 0),
          0
        );
        return {
          ...row,
          qty: sumSizes > 0 ? String(sumSizes) : row.qty,
          jerseyDetails: {
            ...currentJersey,
            enabled: true,
            sizes: nextSizes,
          },
        };
      })
    );
  };

  const handleToggleJerseyCustomization = (
    itemId: string,
    key: "customName" | "customNumber" | "customLogo"
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails, true);
        return {
          ...row,
          jerseyDetails: {
            ...currentJersey,
            enabled: true,
            [key]: !currentJersey[key],
          },
        };
      })
    );
  };

  const handlePlayerListFileChange = (
    itemId: string,
    file: File | undefined
  ) => {
    if (!file) {
      handleUpdateJerseyField(itemId, "playerListFileName", "");
      return;
    }
    const maxBytes = 5 * 1024 * 1024;
    if (file.size > maxBytes) {
      alert("Ang file ay lagpas sa 5MB limit. Pumili ng mas maliit na file.");
      return;
    }
    handleUpdateJerseyField(itemId, "playerListFileName", file.name);
  };

  const handleAddItem = () => {
    const seed = String(Date.now());
    setItems((prev) => [...prev, createEmptyItem(prev.length + 1, seed)]);
  };

  const handleRemoveItem = (itemId: string) => {
    setItems((prev) =>
      prev.length <= 1 ? prev : prev.filter((row) => row.id !== itemId)
    );
  };

  const summaryStats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.orderStatus === "Active");
    const inProductionCount = activeOrders.filter((o) =>
      ["For Production", "In Production", "QC"].includes(o.productionStatus)
    ).length;
    const totalReceivables = activeOrders.reduce(
      (sum, o) => sum + Math.max(0, Number(o.balance) || 0),
      0
    );
    const totalRevenue = activeOrders.reduce(
      (sum, o) => sum + Math.max(0, Number(o.grandTotal) || 0),
      0
    );

    return {
      activeCount: activeOrders.length,
      inProductionCount,
      totalReceivables,
      totalRevenue,
    };
  }, [orders]);

  const computedTotals = useMemo(() => {
    const subtotal = items.reduce((sum, row) => {
      const q = Math.max(0, Number(row.qty) || 0);
      const r = Math.max(0, Number(row.rate) || 0);
      return sum + q * r;
    }, 0);

    const extras = Math.max(0, Number(extrasAmount) || 0);
    const rush = Math.max(0, Number(rushFee) || 0);
    const discount = Math.max(0, Number(discountAmount) || 0);
    const delivery = Math.max(0, Number(deliveryFee) || 0);
    const paidPrev = Math.max(0, Number(alreadyPaid) || 0);
    const paidNow = Math.max(0, Number(amountPaidNow) || 0);

    const grandTotal = Math.max(
      0,
      subtotal + extras + rush + delivery - discount
    );
    const totalPaid = paidPrev + paidNow;
    const balance = Math.max(0, grandTotal - totalPaid);

    let paymentStatus = "Unpaid";
    if (grandTotal > 0 && balance <= 0) {
      paymentStatus = "Paid";
    } else if (totalPaid > 0) {
      paymentStatus = "Partial";
    }

    return {
      subtotal,
      grandTotal,
      balance,
      paymentStatus,
    };
  }, [
    items,
    extrasAmount,
    rushFee,
    discountAmount,
    deliveryFee,
    alreadyPaid,
    amountPaidNow,
  ]);

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKind || !customerName.trim()) {
      alert("Pakilagay ang Customer Name.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNo: orderNo.trim().toUpperCase(),
          orderKind: activeKind,
          orderDate,
          targetDeadline,
          isRush,
          customerName: customerName.trim(),
          customerType,
          contactInfo: contactInfo.trim(),
          customerAddress: customerAddress.trim(),
          deliveryMethod,
          deliveryAddress: deliveryAddress.trim(),
          designLink: designLink.trim(),
          artworkStatus,
          approvalStatus,
          approvalDate: approvalDate || null,
          approvedBy: approvedBy.trim(),
          proofVersion,
          customerNotes: customerNotes.trim(),
          internalNotes: internalNotes.trim(),
          extrasAmount: Math.max(0, Number(extrasAmount) || 0),
          rushFee: Math.max(0, Number(rushFee) || 0),
          discountAmount: Math.max(0, Number(discountAmount) || 0),
          deliveryFee: Math.max(0, Number(deliveryFee) || 0),
          alreadyPaid: Math.max(0, Number(alreadyPaid) || 0),
          amountPaidNow: Math.max(0, Number(amountPaidNow) || 0),
          paymentMethod,
          salesChannel,
          createdBy,
          productionStatus,
          deliveryStatus,
          items: items.map((row) => {
            const jd = normalizeJerseyDetails(row.jerseyDetails);
            const activeCustoms = [
              jd.customName ? "Name" : "",
              jd.customNumber ? "Number" : "",
              jd.customLogo ? "Logo" : "",
            ].filter(Boolean);

            const sizesSummary = jd.enabled
              ? SIZE_KEYS.map(
                  (k) => `${k}: ${Math.max(0, Number(jd.sizes[k]) || 0)}`
                ).join(", ")
              : "";

            const playerListSummary = [
              jd.playerListFileName,
              jd.playerListLink.trim(),
            ]
              .filter(Boolean)
              .join(" · ");

            return {
              productId: row.productId || null,
              designBatch: row.designBatch.trim() || "Design A",
              productName: row.productName.trim(),
              serviceType:
                row.serviceType.trim() || (jd.enabled ? jd.jerseyType : ""),
              details: row.details.trim(),
              qty: Math.max(0.001, Number(row.qty) || 1),
              rate: Math.max(0, Number(row.rate) || 0),
              jerseyType: jd.enabled ? jd.jerseyType : undefined,
              sizes: sizesSummary || undefined,
              customization:
                activeCustoms.length > 0 ? activeCustoms.join(", ") : undefined,
              playerList: playerListSummary || undefined,
            };
          }),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Hindi na-save ang order.");
        return;
      }

      if (data.order) {
        setOrders((prev) => [data.order, ...prev]);
      }
      setActiveKind(null);
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle =
    activeKind === "per_piece"
      ? "Record Per-Piece / Sublimation Order"
      : activeKind === "prints"
        ? "Record Tarp & Sticker / Prints Order"
        : "Record Combined System 1 + System 2 Order";

  const modalBanner =
    activeKind === "per_piece"
      ? "System 1 — Per-Piece / Custom · Shared Customer & Payment Ledger"
      : activeKind === "prints"
        ? "System 2 — Prints / Measurement-Based · Shared Customer & Payment Ledger"
        : "Combined Order — System 1 + System 2 · Shared Customer & Payment Ledger";

  const qcItemsList = [
    {
      label: "Correct design and spelling",
      checked: qcSpelling,
      toggle: () => setQcSpelling((v) => !v),
    },
    {
      label: "Correct quantity",
      checked: qcQty,
      toggle: () => setQcQty((v) => !v),
    },
    {
      label: "Correct sizes",
      checked: qcSizes,
      toggle: () => setQcSizes((v) => !v),
    },
    {
      label: "Print quality",
      checked: qcPrintQuality,
      toggle: () => setQcPrintQuality((v) => !v),
    },
    {
      label: "Color accuracy",
      checked: qcColorAccuracy,
      toggle: () => setQcColorAccuracy((v) => !v),
    },
    {
      label: "Correct customization",
      checked: qcCustomization,
      toggle: () => setQcCustomization((v) => !v),
    },
    {
      label: "Final inspection",
      checked: qcFinalInspection,
      toggle: () => setQcFinalInspection((v) => !v),
    },
  ];

  const inputCls =
    "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 shadow-2xs transition focus:border-blue-500 focus:outline-none";
  const readonlyBoxCls =
    "flex h-9 w-full items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-bold text-slate-900";
  const fieldLabelCls =
    "mb-1 block text-[11px] font-semibold leading-4 text-slate-700";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Executive Header & Primary Actions */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                WOOP PRINTING SHOP
              </span>
              <span className="text-xs font-medium text-slate-500">
                Master Order &amp; Production Ledger
              </span>
            </div>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              Orders &amp; Production
            </h2>
            <p className="mt-1 text-xs font-medium text-slate-500">
              {orders.length} unique master orders · cancelled orders are locked
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => openOrderModal("combined")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Combined Order</span>
            </button>

            <button
              type="button"
              onClick={() => openOrderModal("per_piece")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5 text-indigo-600" />
              <span>Per-Piece</span>
            </button>

            <button
              type="button"
              onClick={() => openOrderModal("prints")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-slate-300 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5 text-cyan-600" />
              <span>Prints</span>
            </button>
          </div>
        </div>

        {/* KPI Overview Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>Active Orders</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {summaryStats.activeCount}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>In Production</span>
              <Clock className="h-3.5 w-3.5 text-blue-600" />
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {summaryStats.inProductionCount}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>Total Order Value</span>
              <Sparkles className="h-3.5 w-3.5 text-indigo-600" />
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {formatPeso(summaryStats.totalRevenue)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>Open Receivables</span>
              <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
            </div>
            <div className="mt-1 text-lg font-bold text-slate-900">
              {formatPeso(summaryStats.totalReceivables)}
            </div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchOrders();
        }}
        className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:grid-cols-2 lg:grid-cols-12 lg:items-end"
      >
        <div className="lg:col-span-4">
          <label className={fieldLabelCls}>Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Order no., customer, product or design..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="lg:col-span-2">
          <label className={fieldLabelCls}>Category</label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="All Orders">All Orders</option>
            <option value="Combined">Combined</option>
            <option value="Sublimation / Per-Piece">
              Sublimation / Per-Piece
            </option>
            <option value="Tarp & Stickers / Prints">
              Tarp &amp; Stickers / Prints
            </option>
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className={fieldLabelCls}>From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
          <label className={fieldLabelCls}>To</label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="lg:col-span-2">
          <button
            type="submit"
            className="h-9 w-full rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800"
          >
            Apply Filters
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Orders Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="px-4 py-3.5">Date / Deadline</th>
                <th className="px-4 py-3.5">Order / Customer</th>
                <th className="px-4 py-3.5">Products / Designs</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-4 py-3.5 text-right">Balance</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>

            {loading ? (
              <tbody>
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Loading orders...
                  </td>
                </tr>
              </tbody>
            ) : orders.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No orders found. Click Combined Order, Per-Piece, or Prints to
                    create one.
                  </td>
                </tr>
              </tbody>
            ) : (
              <tbody className="divide-y divide-slate-100">
                {orders.map((ord) => {
                  const locked = ord.orderStatus === "Cancelled";
                  const summary =
                    ord.items.length > 0
                      ? ord.items
                          .map(
                            (i) =>
                              `${i.designBatch} — ${i.productName} × ${Number(i.qty)}`
                          )
                          .join(", ")
                      : "—";

                  return (
                    <tr
                      key={ord.id}
                      className={`transition ${
                        locked
                          ? "bg-slate-50/60 opacity-75"
                          : "hover:bg-slate-50/80"
                      }`}
                    >
                      <td className="px-4 py-3.5 align-top whitespace-nowrap">
                        <div className="font-semibold text-slate-900">
                          {ord.orderDate}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Due {ord.targetDeadline}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-[11px] font-bold text-blue-700">
                            {ord.orderNo}
                          </span>
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                            {getOrderKindLabel(ord.orderKind)}
                          </span>
                          {ord.isRush && (
                            <span className="rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              RUSH
                            </span>
                          )}
                        </div>
                        <div className="mt-1 font-semibold text-slate-900">
                          {ord.customerName}
                        </div>
                      </td>

                      <td className="max-w-xs px-4 py-3.5 align-top text-slate-700">
                        <div className="line-clamp-2 leading-relaxed">
                          {summary}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-[11px] font-bold text-slate-800">
                            {ord.orderStatus}
                          </span>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${getProductionBadgeClass(
                              ord.productionStatus
                            )}`}
                          >
                            Production: {ord.productionStatus}
                          </span>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${getPaymentBadgeClass(
                              ord.paymentStatus
                            )}`}
                          >
                            Payment: {ord.paymentStatus}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-bold whitespace-nowrap text-slate-900">
                        {formatPeso(ord.grandTotal)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-semibold whitespace-nowrap text-slate-800">
                        {formatPeso(ord.balance)}
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="inline-flex max-w-[230px] flex-wrap justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => loadOrderDetail(ord, "view")}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100"
                          >
                            <Eye className="h-3 w-3" />
                            <span>View</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => loadOrderDetail(ord, "jobs")}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                          >
                            <Wrench className="h-3 w-3" />
                            <span>Jobs</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => loadOrderDetail(ord, "view")}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => loadOrderDetail(ord, "payments")}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100 disabled:opacity-40"
                          >
                            <CreditCard className="h-3 w-3" />
                            <span>Payments</span>
                          </button>
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => handleCancelOrder(ord)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[11px] font-medium text-rose-700 transition hover:bg-rose-100 disabled:opacity-40"
                          >
                            <Ban className="h-3 w-3" />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            disabled={ord.orderStatus === "Archived"}
                            onClick={() => handleArchiveOrder(ord)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100 disabled:opacity-40"
                          >
                            <Archive className="h-3 w-3" />
                            <span>Archive</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {/* ORDER VIEWER MODAL */}
      {activeActionModal === "view" && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Order Viewer
                </h3>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getProductionBadgeClass(
                      selectedOrder.productionStatus
                    )}`}
                  >
                    Production: {selectedOrder.productionStatus}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${getPaymentBadgeClass(
                      selectedOrder.paymentStatus
                    )}`}
                  >
                    Payment: {selectedOrder.paymentStatus}
                  </span>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 ring-1 ring-indigo-200">
                    Artwork: {selectedOrder.artworkStatus || "Pending"}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                    Delivery: {selectedOrder.deliveryStatus || "For Pickup"}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/50 px-6 py-5 text-xs">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                  Order
                </div>
                <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                  {selectedOrder.orderNo}
                </div>
                <div className="mt-0.5 text-slate-600">
                  {formatReadableDate(selectedOrder.orderDate)} → Deadline:{" "}
                  {formatReadableDate(selectedOrder.targetDeadline)}
                </div>

                <div className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-slate-700">
                  <div>
                    <span className="font-semibold text-slate-900">
                      Customer:
                    </span>{" "}
                    {selectedOrder.customerName} ({selectedOrder.customerType})
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">
                      Contact:
                    </span>{" "}
                    {selectedOrder.contactInfo || "—"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">
                      Customer Address:
                    </span>{" "}
                    {selectedOrder.customerAddress || "—"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">
                      Delivery:
                    </span>{" "}
                    {selectedOrder.deliveryMethod} —{" "}
                    {selectedOrder.deliveryAddress || "—"}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2">
                  <div>
                    <span className="font-semibold text-slate-900">
                      Sales Channel:
                    </span>{" "}
                    {selectedOrder.salesChannel || "In-store"}
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900">
                      Order Taken By:
                    </span>{" "}
                    {selectedOrder.createdBy || "Staff A"}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-2 text-xs font-bold text-slate-900">
                  Artwork &amp; Approval
                </div>
                <div className="grid grid-cols-2 gap-2 text-slate-700 sm:grid-cols-3">
                  <div>
                    <span className="font-semibold">Artwork:</span>{" "}
                    {selectedOrder.artworkStatus || "No Artwork Yet"}
                  </div>
                  <div>
                    <span className="font-semibold">Approval:</span>{" "}
                    {selectedOrder.approvalStatus || "Pending Approval"}
                  </div>
                  <div>
                    <span className="font-semibold">Proof:</span>{" "}
                    {selectedOrder.proofVersion || "V1"}
                  </div>
                  <div>
                    <span className="font-semibold">Approval Date:</span>{" "}
                    {formatReadableDate(selectedOrder.approvalDate)}
                  </div>
                  <div className="col-span-2">
                    <span className="font-semibold">Approved By:</span>{" "}
                    {selectedOrder.approvedBy || "—"}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-2 text-xs font-bold text-slate-900">
                  Products / Designs
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                        <th className="py-2 pr-3">Design</th>
                        <th className="px-3 py-2">Product</th>
                        <th className="px-3 py-2">Service / Details</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Unit</th>
                        <th className="py-2 pl-3 text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedOrder.items.map((it) => (
                        <tr key={it.id}>
                          <td className="py-2.5 pr-3 font-medium text-slate-800">
                            {it.designBatch}
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            {it.productName}
                          </td>
                          <td className="px-3 py-2.5 text-slate-600">
                            <div>{it.serviceType || "—"}</div>
                            {it.details && (
                              <div className="text-[11px] text-slate-500">
                                {it.details}
                              </div>
                            )}
                          </td>
                          <td className="px-3 py-2.5 text-right font-medium">
                            {Number(it.qty)}
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            {formatPeso(it.rate)}
                          </td>
                          <td className="py-2.5 pl-3 text-right font-bold text-slate-900">
                            {formatPeso(it.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="mb-2 text-xs font-bold text-slate-900">
                  Financials
                </div>
                <div className="space-y-1.5 text-slate-700">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>
                      {formatPeso(
                        selectedOrder.subtotal ?? selectedOrder.grandTotal
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Extras</span>
                    <span>{formatPeso(selectedOrder.extrasAmount ?? 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Rush Fee</span>
                    <span>{formatPeso(selectedOrder.rushFee ?? 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Delivery Fee</span>
                    <span>{formatPeso(selectedOrder.deliveryFee ?? 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Discount</span>
                    <span>-{formatPeso(selectedOrder.discountAmount ?? 0)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-100 pt-2 text-sm font-bold text-slate-900">
                    <span>Grand Total</span>
                    <span>{formatPeso(selectedOrder.grandTotal)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Paid</span>
                    <span>
                      {formatPeso(
                        selectedOrder.totalPaid ??
                          selectedOrder.grandTotal - selectedOrder.balance
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Balance</span>
                    <span>{formatPeso(selectedOrder.balance)}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-2 text-xs font-bold text-slate-900">
                    Production / Follow-up
                  </div>
                  {selectedOrder.items.map((it) => (
                    <div key={it.id} className="font-medium text-slate-800">
                      {it.designBatch} — {selectedOrder.productionStatus} ·{" "}
                      {Number(it.qty)} pcs
                    </div>
                  ))}
                  <div className="mt-1 text-[11px] text-slate-500">
                    No active follow-up required.
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-2 text-xs font-bold text-slate-900">
                    Order Activity Log
                  </div>
                  {selectedOrder.activities &&
                  selectedOrder.activities.length > 0 ? (
                    <ul className="space-y-1.5 text-[11px] text-slate-600">
                      {selectedOrder.activities.map((act) => (
                        <li
                          key={act.id}
                          className="border-b border-slate-50 pb-1"
                        >
                          <span className="font-semibold text-slate-800">
                            {act.actionLabel}:
                          </span>{" "}
                          {act.description}{" "}
                          <span className="text-slate-400">
                            ({act.createdAt})
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-[11px] text-slate-400">
                      No recorded activities yet.
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPrintableDocument(selectedOrder, "receipt")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Receipt className="h-3.5 w-3.5 text-blue-600" />
                  <span>Delivery Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPrintableDocument(selectedOrder, "invoice")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <FileText className="h-3.5 w-3.5 text-cyan-300" />
                  <span>Invoice</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTION JOBS MODAL */}
      {activeActionModal === "jobs" && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Production Jobs · {selectedOrder.orderNo}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedOrder.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
              {buildJobCardsFromOrder(selectedOrder).map((job) => {
                const isSelected = job.id === selectedJobId;
                return (
                  <div
                    key={job.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectJobCard(job)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectJobCard(job);
                      }
                    }}
                    className={`cursor-pointer rounded-2xl border p-4 transition ${
                      isSelected
                        ? "border-blue-500 bg-blue-50/40 ring-1 ring-blue-200"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {job.designBatch} — {job.productName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-600">
                          Qty {Number(job.qty)} · Status:{" "}
                          <span className="font-semibold">
                            {job.productionStatus}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectJobCard(job);
                          openJobCardInNewTab(selectedOrder);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Printer className="h-3 w-3" />
                        <span>View / Print Job Card</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* Production Details Form */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-900">
                    Production Details · {selectedDesignLabel}
                  </div>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {selectedOrder.orderNo}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Assigned Staff</label>
                    <select
                      value={assignedStaff}
                      onChange={(e) => setAssignedStaff(e.target.value)}
                      className={inputCls}
                    >
                      {ORDER_TAKEN_BY_OPTIONS.map((staff) => (
                        <option key={staff} value={staff}>
                          {staff}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={fieldLabelCls}>Priority</label>
                    <select
                      value={jobPriority}
                      onChange={(e) => setJobPriority(e.target.value)}
                      className={inputCls}
                    >
                      <option value="Normal">Normal</option>
                      <option value="Rush">Rush</option>
                      <option value="High">High</option>
                    </select>
                  </div>

                  <div>
                    <label className={fieldLabelCls}>Production Status</label>
                    <select
                      value={jobStatusDraft}
                      onChange={(e) => setJobStatusDraft(e.target.value)}
                      className={inputCls}
                    >
                      {PRODUCTION_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className={fieldLabelCls}>
                    Artwork / Design Reference (HTTPS URL)
                  </label>
                  <input
                    type="url"
                    value={artworkRefUrl}
                    onChange={(e) => setArtworkRefUrl(e.target.value)}
                    placeholder="https://..."
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className={fieldLabelCls}>
                    Internal Production Notes
                  </label>
                  <textarea
                    rows={2}
                    value={jobInternalNotes}
                    onChange={(e) => setJobInternalNotes(e.target.value)}
                    placeholder="Internal instructions for production..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCancelJobChanges}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSaveJobChanges}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>

              {/* QC Checklist */}
              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
                <div>
                  <div className="text-xs font-bold text-slate-900">
                    QC Checklist · {selectedDesignLabel}
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    QC for {selectedOrder.orderNo} · {selectedDesignLabel}. All
                    applicable boxes must be checked before Ready.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {qcItemsList.map((qc) => (
                    <button
                      key={qc.label}
                      type="button"
                      onClick={qc.toggle}
                      className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 text-left font-medium text-slate-800 hover:bg-slate-100"
                    >
                      {qc.checked ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-slate-400" />
                      )}
                      <span>{qc.label}</span>
                    </button>
                  ))}
                </div>

                <div>
                  <label className={fieldLabelCls}>Final QC Remarks</label>
                  <textarea
                    rows={2}
                    value={qcRemarks}
                    onChange={(e) => setQcRemarks(e.target.value)}
                    placeholder="Enter final QC inspection notes..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                  <span>Previous inspector: {previousInspectorLabel}</span>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSaveJobChanges}
                    className="rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENTS MODAL */}
      {activeActionModal === "payments" && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Payments · {selectedOrder.orderNo}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedOrder.customerName} · Balance:{" "}
                  <span className="font-bold text-slate-900">
                    {formatPeso(selectedOrder.balance)}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
              <form
                onSubmit={handleSavePayment}
                className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Payment Date</label>
                    <input
                      type="date"
                      required
                      value={payDate}
                      onChange={(e) => setPayDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Amount ₱</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className={`${inputCls} font-semibold`}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Payment Method</label>
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className={inputCls}
                    >
                      <option value="Cash">Cash</option>
                      <option value="GCash">GCash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : "Save Payment"}
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500">
                      <th className="py-2 pr-3">Date</th>
                      <th className="px-3 py-2">Method</th>
                      <th className="py-2 pl-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  {selectedOrder.payments && selectedOrder.payments.length > 0 ? (
                    <tbody className="divide-y divide-slate-100">
                      {selectedOrder.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="py-2 pr-3 text-slate-800">
                            {p.paymentDate}
                          </td>
                          <td className="px-3 py-2 font-medium text-slate-700">
                            {p.paymentMethod}
                          </td>
                          <td className="py-2 pl-3 text-right font-bold text-emerald-700">
                            {formatPeso(p.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  ) : (
                    <tbody>
                      <tr>
                        <td
                          colSpan={3}
                          className="py-4 text-center text-slate-400"
                        >
                          No payments yet.
                        </td>
                      </tr>
                    </tbody>
                  )}
                </table>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE DELIVERY RECEIPT / INVOICE MODAL */}
      {activeActionModal === "document" && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-3.5 text-white print:hidden">
              <span className="text-xs font-bold tracking-wider uppercase">
                {documentType === "invoice"
                  ? "Official Sales Invoice"
                  : "Delivery & Claim Receipt"}{" "}
                · {selectedOrder.orderNo}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveActionModal("view")}
                  className="rounded-lg bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-8 text-xs text-slate-800">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <div className="text-lg font-black tracking-tight text-slate-900">
                    WOOP PRINTING SHOP
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Sublimation · Jersey · Tarpaulin · Stickers &amp; Prints
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold tracking-wider text-slate-900 uppercase">
                    {documentType === "invoice"
                      ? "INVOICE"
                      : "DELIVERY RECEIPT"}
                  </div>
                  <div className="font-mono text-xs font-bold text-blue-700">
                    {selectedOrder.orderNo}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Date: {selectedOrder.orderDate}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-3.5">
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Customer
                  </div>
                  <div className="font-bold text-slate-900">
                    {selectedOrder.customerName}
                  </div>
                  <div className="text-slate-600">
                    {selectedOrder.contactInfo || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold text-slate-400 uppercase">
                    Delivery &amp; Deadline
                  </div>
                  <div className="font-semibold text-slate-900">
                    {selectedOrder.deliveryMethod}
                  </div>
                  <div className="text-slate-600">
                    Deadline: {selectedOrder.targetDeadline}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-300 text-[11px] font-bold text-slate-600 uppercase">
                    <th className="py-2 pr-2">Design / Item</th>
                    <th className="px-2 py-2">Details</th>
                    <th className="px-2 py-2 text-right">Qty</th>
                    <th className="px-2 py-2 text-right">Rate</th>
                    <th className="py-2 pl-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedOrder.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 pr-2 font-semibold text-slate-900">
                        {it.designBatch} — {it.productName}
                      </td>
                      <td className="px-2 py-2.5 text-slate-600">
                        {it.details || it.serviceType || "—"}
                      </td>
                      <td className="px-2 py-2.5 text-right font-semibold">
                        {Number(it.qty)}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        {formatPeso(it.rate)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-bold text-slate-900">
                        {formatPeso(it.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto w-full max-w-xs space-y-1.5 border-t border-slate-200 pt-3">
                <div className="flex justify-between">
                  <span className="text-slate-600">Grand Total</span>
                  <span className="font-bold text-slate-900">
                    {formatPeso(selectedOrder.grandTotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Paid</span>
                  <span className="font-semibold text-emerald-700">
                    {formatPeso(
                      selectedOrder.totalPaid ??
                        selectedOrder.grandTotal - selectedOrder.balance
                    )}
                  </span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-black text-slate-900">
                  <span>Balance Due</span>
                  <span>{formatPeso(selectedOrder.balance)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8 border-t border-slate-200 pt-6 text-center text-[11px] text-slate-500">
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400" />
                  <div>Prepared / Released By</div>
                </div>
                <div>
                  <div className="mx-auto mb-1 w-40 border-b border-slate-400" />
                  <div>Customer Signature / Received By</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE ORDER MODAL (Sections A - F) */}
      {activeKind && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[93vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-cyan-400/15 px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-cyan-300 uppercase">
                    WOOP ORDER LEDGER
                  </span>
                  <span className="font-mono text-xs text-slate-300">
                    {orderNo}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-bold sm:text-lg">
                  {modalTitle}
                </h3>
                <p className="text-xs text-slate-300">{modalBanner}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveKind(null)}
                className="rounded-xl bg-white/10 p-2 text-slate-200 transition hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              id="create-order-form"
              onSubmit={handleSaveOrder}
              className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 px-6 py-5 text-xs"
            >
              {/* Section A — Order */}
              <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                      <ClipboardList className="h-3.5 w-3.5" />
                    </span>
                    <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                      Section A — Order
                    </h4>
                  </div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                    Auto Order No. {orderNo}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className={fieldLabelCls}>Order No.</label>
                    <input
                      type="text"
                      required
                      value={orderNo}
                      onChange={(e) => setOrderNo(e.target.value)}
                      className={`${inputCls} bg-slate-50 font-mono font-semibold`}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Order Date</label>
                    <input
                      type="date"
                      required
                      value={orderDate}
                      onChange={(e) => setOrderDate(e.target.value)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Target Deadline</label>
                    <input
                      type="date"
                      required
                      value={targetDeadline}
                      onChange={(e) => setTargetDeadline(e.target.value)}
                      className={`${inputCls} bg-slate-50`}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Rush Order</label>
                    <select
                      value={isRush ? "Rush" : "Normal"}
                      onChange={(e) => setIsRush(e.target.value === "Rush")}
                      className={`${inputCls} bg-slate-50`}
                    >
                      <option value="Normal">Normal</option>
                      <option value="Rush">Rush</option>
                    </select>
                  </div>
                </div>
              </section>

              {/* Section B — Customer */}
              <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                      <UserCheck className="h-3.5 w-3.5" />
                    </span>
                    <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                      Section B — Customer
                    </h4>
                  </div>
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                    Profile auto-fill enabled
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Customer</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Customer name"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Customer Type</label>
                    <select
                      value={customerType}
                      onChange={(e) => setCustomerType(e.target.value)}
                      className={inputCls}
                    >
                      <option value="Individual">Individual</option>
                      <option value="Business / Reseller">
                        Business / Reseller
                      </option>
                      <option value="Organization / School">
                        Organization / School
                      </option>
                    </select>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Contact No.</label>
                    <input
                      type="text"
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      placeholder="09xx / email"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Customer Address</label>
                    <input
                      type="text"
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="Customer address"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="f_deliveryMethod" className={fieldLabelCls}>
                      Delivery Method
                    </label>
                    <select
                      id="f_deliveryMethod"
                      value={deliveryMethod}
                      onChange={(e) =>
                        handleDeliveryMethodChange(e.target.value)
                      }
                      className={inputCls}
                    >
                      {DELIVERY_METHOD_OPTIONS.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Delivery Address</label>
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Different delivery address"
                      className={inputCls}
                    />
                  </div>
                </div>
              </section>

              {/* Section C — Products & Services */}
              <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
    <div className="flex items-center gap-2">
      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700">
        <Package className="h-3.5 w-3.5" />
      </span>
      <div>
        <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
          Section C — Products &amp; Services
        </h4>
        <p className="text-[11px] text-slate-500">
          Multiple products / designs supported
        </p>
      </div>
    </div>
  </div>

  <div className="space-y-3">
    {items.map((row) => {
      const jd = normalizeJerseyDetails(row.jerseyDetails);
      const lineTotal =
        Math.max(0, Number(row.qty) || 0) *
        Math.max(0, Number(row.rate) || 0);
      const showJerseyPanel =
        jd.enabled ||
        isJerseyProductOrService(row.productName, row.serviceType);

      return (
        <div
          key={row.id}
          className="space-y-3.5 rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5"
        >
          {/* Row 1: Design / Batch, Product, Service Type */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-3">
              <label className={fieldLabelCls}>Design / Batch</label>
              <input
                type="text"
                value={row.designBatch}
                onChange={(e) =>
                  handleUpdateItem(row.id, "designBatch", e.target.value)
                }
                placeholder="Design A"
                className={`${inputCls} h-9 w-full`}
              />
            </div>

            <div className="sm:col-span-5">
              <label className={fieldLabelCls}>Product</label>
              <select
                value={row.productId}
                onChange={(e) =>
                  handleSelectCatalogProduct(row.id, e.target.value)
                }
                className={`${inputCls} h-9 w-full`}
              >
                <option value="">-- Select Product --</option>
                {catalogProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-4">
              <label className={fieldLabelCls}>Service Type</label>
              <input
                type="text"
                value={row.serviceType}
                onChange={(e) =>
                  handleUpdateItem(row.id, "serviceType", e.target.value)
                }
                placeholder="e.g. Full Sublimation"
                className={`${inputCls} h-9 w-full`}
              />
            </div>
          </div>

          {/* Row 2: Details, Qty, Rate / Pricing Unit, Total */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-5">
              <label className={fieldLabelCls}>Details</label>
              <input
                type="text"
                value={row.details}
                onChange={(e) =>
                  handleUpdateItem(row.id, "details", e.target.value)
                }
                placeholder="Color / material / instructions"
                className={`${inputCls} h-9 w-full`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={fieldLabelCls}>Qty</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={row.qty}
                onChange={(e) =>
                  handleUpdateItem(row.id, "qty", e.target.value)
                }
                className={`${inputCls} h-9 w-full text-right font-mono tabular-nums`}
              />
            </div>

            <div className="sm:col-span-3">
              <label className={fieldLabelCls}>Rate / Pricing Unit</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={row.rate}
                onChange={(e) =>
                  handleUpdateItem(row.id, "rate", e.target.value)
                }
                className={`${inputCls} h-9 w-full text-right font-mono tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2">
              <label className={fieldLabelCls}>Total</label>
              <div
                className={`${readonlyBoxCls} flex h-9 w-full items-center justify-end rounded-lg border border-slate-200 bg-slate-100 px-3 font-mono text-xs font-semibold text-slate-900 tabular-nums`}
              >
                {lineTotal.toFixed(2)}
              </div>
            </div>
          </div>

          {/* JERSEY DETAILS PANEL */}
          {showJerseyPanel && (
            <div className="space-y-3.5 rounded-xl border border-indigo-200/80 bg-white p-3.5">
              <div className="text-[11px] font-bold tracking-wider text-indigo-900 uppercase">
                JERSEY DETAILS — {row.designBatch || "Design A"}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                <div>
                  <label className={fieldLabelCls}>Jersey Type</label>
                  <select
                    value={jd.jerseyType}
                    onChange={(e) =>
                      handleUpdateJerseyField(
                        row.id,
                        "jerseyType",
                        e.target.value
                      )
                    }
                    className={`${inputCls} h-9 w-full bg-slate-50`}
                  >
                    {JERSEY_TYPE_OPTIONS.map((jt) => (
                      <option key={jt} value={jt}>
                        {jt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={fieldLabelCls}>Player List Link</label>
                  <input
                    type="text"
                    value={jd.playerListLink}
                    onChange={(e) =>
                      handleUpdateJerseyField(
                        row.id,
                        "playerListLink",
                        e.target.value
                      )
                    }
                    placeholder="Optional Drive link"
                    className={`${inputCls} h-9 w-full bg-slate-50`}
                  />
                </div>

                <div>
                  <label className={fieldLabelCls}>
                    Attach Player List (max 5MB)
                  </label>
                  <label className="flex h-9 w-full cursor-pointer items-center gap-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-[11px] transition hover:bg-slate-100">
                    <span className="shrink-0 rounded bg-indigo-50 px-2 py-1 font-semibold text-indigo-700">
                      Choose File
                    </span>
                    <span className="truncate text-slate-600">
                      {jd.playerListFileName || "No file chosen"}
                    </span>
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls,.pdf,.doc,.docx,.png,.jpg,.jpeg"
                      onChange={(e) =>
                        handlePlayerListFileChange(
                          row.id,
                          e.target.files?.[0]
                        )
                      }
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* SIZE BREAKDOWN */}
              <div>
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  SIZE BREAKDOWN
                </div>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {SIZE_KEYS.map((sz) => (
                    <div
                      key={sz}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2 text-center"
                    >
                      <label className="mb-1 block text-[11px] font-bold text-slate-700">
                        {sz}
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={jd.sizes[sz]}
                        onChange={(e) =>
                          handleUpdateJerseySize(row.id, sz, e.target.value)
                        }
                        className="h-8 w-full rounded border border-slate-200 bg-white px-1.5 text-center text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* CUSTOMIZATION */}
              <div>
                <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                  CUSTOMIZATION
                </div>
                <div className="grid grid-cols-3 gap-2 sm:max-w-md">
                  <button
                    type="button"
                    onClick={() =>
                      handleToggleJerseyCustomization(row.id, "customName")
                    }
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    {jd.customName ? (
                      <CheckSquare className="h-4 w-4 text-blue-600" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400" />
                    )}
                    <span>Name</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleJerseyCustomization(row.id, "customNumber")
                    }
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    {jd.customNumber ? (
                      <CheckSquare className="h-4 w-4 text-blue-600" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400" />
                    )}
                    <span>Number</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleToggleJerseyCustomization(row.id, "customLogo")
                    }
                    className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    {jd.customLogo ? (
                      <CheckSquare className="h-4 w-4 text-blue-600" />
                    ) : (
                      <Square className="h-4 w-4 text-slate-400" />
                    )}
                    <span>Logo</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {items.length > 1 && (
            <div className="flex justify-end border-t border-slate-200/80 pt-2">
              <button
                type="button"
                onClick={() => handleRemoveItem(row.id)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3 w-3" />
                <span>Remove Item</span>
              </button>
            </div>
          )}
        </div>
      );
    })}
  </div>

  {/* Bottom + Add Item / Design Button */}
  <div className="pt-1">
    <button
      type="button"
      onClick={handleAddItem}
      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-50"
    >
      <Plus className="h-3.5 w-3.5 text-blue-600" />
      <span>+ Add Item / Design</span>
    </button>
  </div>
</section>

              {/* Section D — Artwork & Notes */}
              <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                      <Palette className="h-3.5 w-3.5" />
                    </span>
                    <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                      Section D — Artwork &amp; Notes
                    </h4>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    Approval controls production readiness
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Design Link</label>
                    <input
                      type="text"
                      value={designLink}
                      onChange={(e) => setDesignLink(e.target.value)}
                      placeholder="Google Drive / Dropbox link"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="f_artStatus" className={fieldLabelCls}>
                      Artwork Status
                    </label>
                    <select
                      id="f_artStatus"
                      value={artworkStatus}
                      onChange={(e) =>
                        handleArtworkStatusChange(e.target.value)
                      }
                      className={inputCls}
                    >
                      {ARTWORK_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Approval Status</label>
                    <select
                      value={approvalStatus}
                      onChange={(e) => setApprovalStatus(e.target.value)}
                      className={inputCls}
                    >
                      {APPROVAL_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Approval Date</label>
                    <input
                      type="date"
                      value={approvalDate}
                      onChange={(e) => setApprovalDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Approved By</label>
                    <input
                      type="text"
                      value={approvedBy}
                      onChange={(e) => setApprovedBy(e.target.value)}
                      placeholder="Customer / contact name"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Proof Version</label>
                    <input
                      type="text"
                      value={proofVersion}
                      onChange={(e) => setProofVersion(e.target.value)}
                      placeholder="V1"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={fieldLabelCls}>Customer Notes</label>
                    <textarea
                      rows={2}
                      value={customerNotes}
                      onChange={(e) => setCustomerNotes(e.target.value)}
                      placeholder="Notes customer may see..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>
                      Internal Production Notes
                    </label>
                    <textarea
                      rows={2}
                      value={internalNotes}
                      onChange={(e) => setInternalNotes(e.target.value)}
                      placeholder="Internal instructions only..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* Section E — Payment */}
              <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                      <Wallet className="h-3.5 w-3.5" />
                    </span>
                    <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                      Section E — Payment
                    </h4>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    Payment and production are separate
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div>
                    <label className={fieldLabelCls}>Subtotal</label>
                    <div className={readonlyBoxCls}>
                      {computedTotals.subtotal.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Extras ₱</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={extrasAmount}
                      onChange={(e) => setExtrasAmount(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Rush Fee</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={rushFee}
                      onChange={(e) => setRushFee(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Discount ₱</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={discountAmount}
                      onChange={(e) => setDiscountAmount(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Delivery Fee ₱</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={deliveryFee}
                      onChange={(e) => setDeliveryFee(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-6">
                  <div>
                    <label className={fieldLabelCls}>Grand Total</label>
                    <div className="flex h-9 w-full items-center rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 text-xs font-bold text-blue-900">
                      {computedTotals.grandTotal.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Already Paid</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={alreadyPaid}
                      onChange={(e) => setAlreadyPaid(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Amount Paid Now ₱</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={amountPaidNow}
                      onChange={(e) => setAmountPaidNow(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Payment Method</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className={inputCls}
                    >
                      <option value="Cash">Cash</option>
                      <option value="GCash">GCash</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Balance</label>
                    <div className={readonlyBoxCls}>
                      {computedTotals.balance.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>
                      Payment Status (Auto)
                    </label>
                    <div className="flex h-9 w-full items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-bold text-slate-800">
                      {computedTotals.paymentStatus}
                    </div>
                  </div>
                </div>
              </section>

              {/* Section F — System */}
              <section className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                      <Settings2 className="h-3.5 w-3.5" />
                    </span>
                    <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                      Section F — System
                    </h4>
                  </div>
                  <span className="text-[11px] font-medium text-slate-500">
                    Automatic activity log
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label htmlFor="f_channel" className={fieldLabelCls}>
                      Sales Channel
                    </label>
                    <select
                      id="f_channel"
                      value={salesChannel}
                      onChange={(e) => setSalesChannel(e.target.value)}
                      className={inputCls}
                    >
                      {SALES_CHANNEL_OPTIONS.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f_createdBy" className={fieldLabelCls}>
                      Order Taken By / Created By
                    </label>
                    <select
                      id="f_createdBy"
                      value={createdBy}
                      onChange={(e) => setCreatedBy(e.target.value)}
                      className={inputCls}
                    >
                      {ORDER_TAKEN_BY_OPTIONS.map((staff) => (
                        <option key={staff} value={staff}>
                          {staff}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="f_prodStatus" className={fieldLabelCls}>
                      Production Status
                    </label>
                    <select
                      id="f_prodStatus"
                      value={productionStatus}
                      onChange={(e) => setProductionStatus(e.target.value)}
                      className={inputCls}
                    >
                      {PRODUCTION_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Delivery Status</label>
                    <select
                      value={deliveryStatus}
                      onChange={(e) => setDeliveryStatus(e.target.value)}
                      className={inputCls}
                    >
                      {DELIVERY_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Created Date</label>
                    <div className="flex h-9 w-full items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-medium text-slate-700">
                      {createdDateLabel || "—"}
                    </div>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Created Time</label>
                    <div className="flex h-9 w-full items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-medium text-slate-700">
                      {createdTimeLabel || "—"}
                    </div>
                  </div>
                </div>
              </section>
            </form>

            <div className="flex items-center justify-between border-t border-slate-200 bg-white px-6 py-4">
              <div className="text-xs text-slate-500">
                Grand Total:{" "}
                <span className="font-bold text-slate-900">
                  {formatPeso(computedTotals.grandTotal)}
                </span>{" "}
                · Balance:{" "}
                <span className="font-bold text-slate-900">
                  {formatPeso(computedTotals.balance)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveKind(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="create-order-form"
                  disabled={submitting}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? "Saving Order..." : "Save Order"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}