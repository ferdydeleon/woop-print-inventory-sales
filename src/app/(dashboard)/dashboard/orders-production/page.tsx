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
  ImagePlus,
} from "lucide-react";
import {
  createEmptyPlayerLayout,
  normalizePlayerLayout,
  PLAYER_LAYOUT_ROW_COUNT,
  type PlayerLayoutData,
  type PlayerLayoutRow,
  type PlayerLayoutVerificationKey,
} from "@/lib/player-layout";
import {
  normalizeCustomJerseyEntries,
  type CustomJerseyEntry,
} from "@/lib/custom-jersey";

type OrderKind = "combined" | "per_piece" | "prints";
type OrderStatus = "Active" | "Cancelled" | "Archived";

const MAX_ARTWORK_IMAGE_BYTES = 500 * 1024;
const MAX_ARTWORK_SOURCE_BYTES = 12 * 1024 * 1024;
const PLAYER_SIZE_OPTIONS = [
  "KIDS",
  "XS",
  "SMALL",
  "MEDIUM",
  "LARGE",
  "XL",
  "2XL",
  "3XL",
  "4XL",
  "5XL",
] as const;

const PLAYER_LAYOUT_VERIFICATION_LABELS: {
  key: PlayerLayoutVerificationKey;
  label: string;
}[] = [
  { key: "namesChecked", label: "Names checked against customer list" },
  { key: "jerseyNumbersChecked", label: "Jersey numbers checked" },
  { key: "jerseySizesChecked", label: "Jersey sizes checked" },
  { key: "shortSizesChecked", label: "Short sizes checked" },
  { key: "playerCountMatches", label: "Total player count matches order" },
  { key: "allPlayersIncluded", label: "All players included in layout" },
  {
    key: "frontBackSleevesShortsChecked",
    label: "Front, back, sleeves and shorts checked",
  },
  { key: "finalLayoutApproved", label: "Final layout approved for printing" },
];

function getPlayerLayoutSummary(layout: PlayerLayoutData) {
  const activePlayers = layout.players.filter((player) =>
    player.playerName.trim()
  );
  const knownSizes = new Set<string>(PLAYER_SIZE_OPTIONS);
  const customSizes = Array.from(
    new Set(
      layout.players.flatMap((player) =>
        [player.jerseySize, player.shortSize]
          .map((size) => size.trim().toUpperCase())
          .filter((size) => size && !knownSizes.has(size))
      )
    )
  );
  const sizes = [
    ...PLAYER_SIZE_OPTIONS,
    ...customSizes,
  ];

  return {
    totalPlayers: activePlayers.length,
    layoutDone: activePlayers.filter((player) => player.layoutDone).length,
    sizes: sizes.map((size) => ({
      size,
      jerseyQty: activePlayers.filter(
        (player) => player.jerseySize.trim().toUpperCase() === size
      ).length,
      shortQty: activePlayers.filter(
        (player) => player.shortSize.trim().toUpperCase() === size
      ).length,
    })),
  };
}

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

interface CustomerOption {
  id: string;
  clientName: string;
  customerType: string;
  contactInfo: string;
  address: string;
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
  customJersey: boolean;
  customJerseyEntries: CustomJerseyEntry[];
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
  artworkImage?: string;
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
  playerLayout?: PlayerLayoutData;
  customJersey?: boolean;
  customJerseyEntries?: CustomJerseyEntry[];
  artworkImage?: string;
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
  artworkImage?: string;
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

interface SubmitFeedback {
  type: "success" | "error";
  message: string;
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

async function prepareArtworkImage(file: File): Promise<File> {
  if (file.size <= MAX_ARTWORK_IMAGE_BYTES) return file;
  if (file.size > MAX_ARTWORK_SOURCE_BYTES) {
    throw new Error("Ang original image ay lagpas sa 12 MB. Pumili ng mas maliit.");
  }

  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    let scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));

    for (let attempt = 0; attempt < 10; attempt += 1) {
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        throw new Error("Hindi ma-compress ang image sa browser na ito.");
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const quality = Math.max(0.42, 0.84 - attempt * 0.07);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality)
      );
      if (!blob) {
        throw new Error("Hindi ma-compress ang napiling image.");
      }
      if (blob.size <= MAX_ARTWORK_IMAGE_BYTES) {
        const extension = blob.type === "image/webp" ? "webp" : "png";
        return new File(
          [blob],
          `${file.name.replace(/\.[^.]+$/, "")}.${extension}`,
          { type: blob.type, lastModified: Date.now() }
        );
      }

      scale *= 0.82;
    }

    throw new Error(
      "Hindi mapaliit ang image sa 500 KB. Pumili ng mas maliit na file."
    );
  } finally {
    bitmap.close();
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Hindi mabasa ang napiling image."));
      }
    };
    reader.onerror = () => reject(new Error("Hindi mabasa ang napiling image."));
    reader.readAsDataURL(file);
  });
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

// Normalizes size labels like "SL", "SM", "X", "XXL" -> canonical SIZE_KEYS
function normalizeSizeToken(rawKey: string): SizeKey | null {
  const cleaned = rawKey.trim().toUpperCase();
  if (cleaned === "XS") return "XS";
  if (cleaned === "S" || cleaned === "SM") return "S";
  if (cleaned === "M") return "M";
  if (cleaned === "L" || cleaned === "SL") return "L";
  if (cleaned === "XL" || cleaned === "X") return "XL";
  if (cleaned === "2XL" || cleaned === "XXL") return "2XL";
  return null;
}

function formatJerseySizesSummary(
  sizes: Partial<Record<string, string | number>> | undefined | null
): string {
  if (!sizes) return "";
  const totals: Record<SizeKey, number> = {
    XS: 0,
    S: 0,
    M: 0,
    L: 0,
    XL: 0,
    "2XL": 0,
  };

  for (const [key, val] of Object.entries(sizes)) {
    const mapped = normalizeSizeToken(key);
    const qty = Number(val) || 0;
    if (mapped && qty > 0) {
      totals[mapped] += qty;
    }
  }

  return SIZE_KEYS.filter((k) => totals[k] > 0)
    .map((k) => `${k}: ${totals[k]}`)
    .join(", ");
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
    customJersey: false,
    customJerseyEntries: [],
  };
}

function normalizeJerseyDetails(
  raw: Partial<JerseyDetailsDraft> | undefined | null,
  fallbackEnabled = false
): JerseyDetailsDraft {
  const base = createEmptyJerseyDetails(fallbackEnabled);
  if (!raw) return base;

  const mergedSizes: Record<SizeKey, string> = { ...base.sizes };
  if (raw.sizes && typeof raw.sizes === "object") {
    for (const [k, v] of Object.entries(raw.sizes)) {
      const mapped = normalizeSizeToken(k);
      if (mapped) {
        const currentNum = Number(mergedSizes[mapped]) || 0;
        const incomingNum = Number(v) || 0;
        const nextVal = currentNum + incomingNum;
        mergedSizes[mapped] = String(nextVal > 0 ? nextVal : incomingNum || 0);
      }
    }
  }

  return {
    enabled:
      typeof raw.enabled === "boolean" ? raw.enabled : fallbackEnabled,
    jerseyType: raw.jerseyType || base.jerseyType,
    playerListLink: raw.playerListLink ?? "",
    playerListFileName: raw.playerListFileName ?? "",
    sizes: mergedSizes,
    customName: Boolean(raw.customName),
    customNumber: Boolean(raw.customNumber),
    customLogo: Boolean(raw.customLogo),
    customJersey: Boolean(raw.customJersey),
    customJerseyEntries: normalizeCustomJerseyEntries(
      raw.customJerseyEntries
    ),
  };
}

function createEmptyCustomJerseyEntry(): CustomJerseyEntry {
  return {
    id: `custom-jersey-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    jerseyName: "",
    jerseyNumber: "",
    size: "",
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
    artworkImage: "",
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
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState<CatalogProductOption[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitFeedback, setSubmitFeedback] = useState<SubmitFeedback | null>(
    null
  );

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Orders");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Create Order modal kind
  const [activeKind, setActiveKind] = useState<OrderKind | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Action Modals: View | Jobs | Payments | Document
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [activeActionModal, setActiveActionModal] = useState<
    null | "view" | "jobs" | "payments" | "document"
  >(null);
  const [documentType, setDocumentType] = useState<"receipt" | "invoice">(
    "receipt"
  );

  // Jobs modal local state
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const [selectedOrderItemId, setSelectedOrderItemId] = useState<string>("");
  const [selectedDesignLabel, setSelectedDesignLabel] =
    useState<string>("Design A");
  const [jobStatusDraft, setJobStatusDraft] = useState<string>("Pending");
  const [assignedStaff, setAssignedStaff] = useState<string>("Staff A");
  const [jobPriority, setJobPriority] = useState<string>("Normal");
  const [artworkRefUrl, setArtworkRefUrl] = useState<string>("");
  const [jobArtworkImage, setJobArtworkImage] = useState<string>("");
  const [playerLayout, setPlayerLayout] = useState<PlayerLayoutData>(() =>
    createEmptyPlayerLayout()
  );
  const [jobInternalNotes, setJobInternalNotes] = useState<string>("");

  // QC checklist state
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
  const [customerMode, setCustomerMode] = useState<"existing" | "new">(
    "existing"
  );
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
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

  useEffect(() => {
    let active = true;
    const loadCustomers = async () => {
      setCustomerLoading(true);
      try {
        const res = await fetch("/api/customers", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Hindi ma-load ang customer list.");
        }
        if (active) {
          setCustomers(Array.isArray(data.customers) ? data.customers : []);
        }
      } catch (error: unknown) {
        if (active) {
          setSubmitFeedback({
            type: "error",
            message:
              error instanceof Error
                ? error.message
                : "May error habang kinukuha ang customer list.",
          });
        }
      } finally {
        if (active) setCustomerLoading(false);
      }
    };

    void loadCustomers();
    return () => {
      active = false;
    };
  }, []);

  const syncOrderIntoList = (updated: OrderRecord) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setSelectedOrder(updated);
  };

  const applyJobCardToForm = useCallback(
    (job: JobCardRecord, fallbackOrder?: OrderRecord) => {
      setSelectedJobId(job.id);
      const matchedItem =
        fallbackOrder?.items.find((it) => it.id === job.orderItemId) ||
        fallbackOrder?.items.find((it) => it.designBatch === job.designBatch) ||
        fallbackOrder?.items[0];

      setSelectedOrderItemId(matchedItem?.id || job.orderItemId || "");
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
      setJobArtworkImage(
        matchedItem?.artworkImage || job.artworkImage || ""
      );
      setPlayerLayout(
        normalizePlayerLayout(matchedItem?.playerLayout) ??
          createEmptyPlayerLayout()
      );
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
      artworkImage: it.artworkImage || "",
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
    setSubmitFeedback(null);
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

  const persistJobArtwork = async (file?: File) => {
    if (!selectedOrder || !selectedOrderItemId) {
      setSubmitFeedback({
        type: "error",
        message: "Pumili muna ng design/job item bago mag-upload ng image.",
      });
      return;
    }

    setSubmitting(true);
    setSubmitFeedback(null);
    try {
      let artworkImage = "";
      let preparedFile: File | undefined;
      if (file) {
        preparedFile = await prepareArtworkImage(file);
        artworkImage = await readFileAsDataUrl(preparedFile);
      }

      const res = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_artwork",
          orderItemId: selectedOrderItemId,
          artworkImage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Hindi na-save ang design image.");
      }
      if (!data.order) {
        throw new Error("Walang order response mula sa server pagkatapos mag-save.");
      }

      syncOrderIntoList(data.order);
      setJobArtworkImage(artworkImage);
      setSubmitFeedback({
        type: "success",
        message: `${data.message || "Na-save na ang design image."}${
          preparedFile
            ? ` (${(preparedFile.size / 1024).toFixed(1)} KB${
                file && preparedFile.size < file.size ? ", na-compress" : ""
              })`
            : ""
        }`,
      });
    } catch (err: unknown) {
      setSubmitFeedback({
        type: "error",
        message:
          err instanceof Error
            ? err.message
            : "May error habang sine-save ang design image.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleJobImageUpload = (file: File | undefined) => {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setSubmitFeedback({
        type: "error",
        message: "PNG, JPG, o WEBP image lang ang puwedeng i-upload.",
      });
      return;
    }
    if (file.size > MAX_ARTWORK_SOURCE_BYTES) {
      setSubmitFeedback({
        type: "error",
        message: "Ang original image ay lagpas sa 12 MB. Pumili ng mas maliit.",
      });
      return;
    }

    void persistJobArtwork(file);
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
      setSubmitFeedback({
        type: "error",
        message:
          "Paki-check muna ang lahat ng QC items bago i-set sa Ready ang production status.",
      });
      return;
    }

    setSubmitting(true);
    setSubmitFeedback(null);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update_job",
          jobId: selectedJobId,
          orderItemId: selectedOrderItemId,
          designBatch: selectedDesignLabel,
          productionStatus: jobStatusDraft,
          assignedStaff,
          priority: jobPriority,
          artworkRefUrl: artworkRefUrl.trim(),
          internalNotes: jobInternalNotes.trim(),
          playerLayout,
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
        setSubmitFeedback({
          type: "error",
          message: data.error || "Failed to save production details.",
        });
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
      setSubmitFeedback({
        type: "success",
        message:
          data.message ||
          `Na-save na ang Job Card (${selectedDesignLabel}) para sa ${selectedOrder.orderNo}.`,
      });
    } catch {
      setSubmitFeedback({
        type: "error",
        message: "May error habang sine-save ang production details.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openJobCardInNewTab = async (
    ord: OrderRecord,
    requestedJob?: JobCardRecord
  ) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setSubmitFeedback({
        type: "error",
        message: "I-allow ang pop-ups / new tab para mabuksan ang Job Card.",
      });
      return;
    }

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
    const activeJob =
      jobs.find((j) => j.id === (requestedJob?.id || selectedJobId)) ||
      jobs[0];
    const primaryItem =
      targetOrder.items.find(
        (it) =>
          it.id ===
          (activeJob?.orderItemId || selectedOrderItemId)
      ) ||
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
    const customJerseyEntries = normalizeCustomJerseyEntries(
      primaryItem?.customJerseyEntries
    );
    const customJerseyRowsHtml = customJerseyEntries.length
      ? customJerseyEntries
          .map(
            (entry) => `
              <tr>
                <td style="border:1px solid #cbd5e1;padding:6px 8px">${escapeHtml(entry.jerseyName)}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px">${escapeHtml(entry.jerseyNumber)}</td>
                <td style="border:1px solid #cbd5e1;padding:6px 8px">${escapeHtml(entry.size)}</td>
              </tr>
            `
          )
          .join("")
      : `<tr><td colspan="3" style="border:1px solid #cbd5e1;padding:6px 8px">No custom jersey entries.</td></tr>`;
    const previewImageSrc =
      primaryItem?.artworkImage ||
      jobArtworkImage ||
      (targetOrder.designLink && /^https?:\/\//i.test(targetOrder.designLink)
        ? targetOrder.designLink
        : "");

    const allOrdersListHtml =
      targetOrder.items && targetOrder.items.length > 0
        ? targetOrder.items
            .map((it, idx) => {
              const sizeInfo = it.sizes ? ` · Sizes: ${it.sizes}` : "";
              const svcInfo = it.serviceType ? ` (${it.serviceType})` : "";
              return `<div class="order-item-row">
                <span class="k">#${idx + 1} · ${escapeHtml(it.designBatch || "Item")}</span>
                <span class="v">${escapeHtml(it.productName)}${escapeHtml(svcInfo)} — <strong>Qty: ${escapeHtml(String(it.qty))}</strong>${escapeHtml(sizeInfo)}</span>
              </div>`;
            })
            .join("")
        : `<div class="order-item-row"><span class="v">—</span></div>`;

    const artworkPreviewHtml = previewImageSrc
      ? `<div class="artwork-box">
           <img src="${escapeHtml(previewImageSrc)}" alt="Design / Artwork Preview" />
         </div>`
      : `<div class="qc-meta">No uploaded design image attached.</div>`;
    const printPlayerLayout =
      primaryItem?.playerLayout || createEmptyPlayerLayout();
    const printPlayerSummary = getPlayerLayoutSummary(printPlayerLayout);
    const printPlayerRowsHtml = printPlayerLayout.players
      .map(
        (player, index) => `
          <tr>
            <td class="player-number">${index + 1}</td>
            <td>${escapeHtml(player.playerName)}</td>
            <td>${escapeHtml(player.jerseyNo)}</td>
            <td>${escapeHtml(player.jerseySize)}</td>
            <td>${escapeHtml(player.shortSize)}</td>
            <td class="player-done">${player.layoutDone ? "Done" : ""}</td>
            <td>${escapeHtml(player.remarks)}</td>
            <td>${escapeHtml(player.specialInstructions)}</td>
          </tr>
        `
      )
      .join("");
    const printSizeSummaryHtml = printPlayerSummary.sizes
      .map(
        (row) => `
          <tr>
            <td>${escapeHtml(row.size)}</td>
            <td>${row.jerseyQty}</td>
            <td>${row.shortQty}</td>
          </tr>
        `
      )
      .join("");
    const printVerificationHtml = PLAYER_LAYOUT_VERIFICATION_LABELS.map(
      ({ key, label }) => `
        <div class="master-check">
          <span>${printPlayerLayout.finalVerification[key] ? "☑" : "□"}</span>
          <span>${escapeHtml(label)}</span>
        </div>
      `
    ).join("");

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
    .spec-row, .order-item-row {
      display: grid;
      grid-template-columns: 165px 1fr;
      align-items: baseline;
      border-bottom: 1px solid #cbd5e1;
      padding: 7px 4px;
      gap: 12px;
    }
    .artwork-box {
      border: 1px solid #cbd5e1;
      padding: 10px;
      background: #f8fafc;
      text-align: center;
    }
    .artwork-box img {
      max-width: 100%;
      max-height: 280px;
      object-fit: contain;
      border-radius: 6px;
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
    .masterlist-page {
      page-break-before: always;
      break-before: page;
      color: #0f172a;
      font-size: 9px;
    }
    .master-header {
      background: #1e293b;
      color: #ffffff;
      text-align: center;
      padding: 6px;
      font-weight: 800;
      font-size: 14px;
    }
    .master-header small {
      display: block;
      font-size: 10px;
    }
    .master-subtitle {
      margin: 3px 0 7px;
      text-align: center;
      font-size: 8px;
      font-style: italic;
    }
    .master-meta {
      display: grid;
      grid-template-columns: 1fr 1fr 0.7fr 1fr;
      gap: 8px;
      background: #fef3c7;
      padding: 6px;
      margin-bottom: 7px;
    }
    .master-meta div {
      border-bottom: 1px solid #d6b65b;
      padding: 2px;
    }
    .master-layout {
      display: grid;
      grid-template-columns: minmax(0, 1.7fr) minmax(220px, 1fr);
      align-items: start;
      gap: 8px;
    }
    .master-player-table,
    .master-summary-table {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
    }
    .master-player-table th {
      background: #3f741f;
      color: #ffffff;
      text-align: center;
      font-size: 7px;
      text-transform: uppercase;
    }
    .master-player-table th,
    .master-player-table td,
    .master-summary-table th,
    .master-summary-table td {
      border: 1px solid #a3a3a3;
      padding: 2px 3px;
      overflow-wrap: anywhere;
    }
    .master-player-table td {
      height: 15px;
    }
    .master-player-table tbody tr:nth-child(odd) {
      background: #f3f4f6;
    }
    .master-player-table .player-number,
    .master-player-table .player-done {
      text-align: center;
    }
    .master-panel-title,
    .master-verification-title {
      background: #1e293b;
      color: #ffffff;
      padding: 4px 6px;
      font-size: 8px;
      font-weight: 800;
    }
    .master-summary-table {
      font-size: 7px;
      text-align: center;
    }
    .master-summary-table th {
      background: #e2e8f0;
    }
    .master-artwork {
      margin-top: 7px;
      border: 1px solid #94a3b8;
      padding: 4px;
      min-height: 100px;
      text-align: center;
    }
    .master-artwork img {
      max-width: 100%;
      max-height: 230px;
      object-fit: contain;
    }
    .master-verification {
      margin-top: 8px;
    }
    .master-check-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 4px;
      padding: 5px 0;
    }
    .master-check {
      display: flex;
      gap: 4px;
      border-bottom: 1px dotted #cbd5e1;
      padding: 2px;
    }
    .master-signoffs {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-top: 9px;
      font-weight: 700;
    }
    .master-important {
      margin-top: 8px;
      color: #b91c1c;
      text-align: center;
      font-weight: 800;
      font-size: 8px;
    }
    @page {
      size: landscape;
      margin: 10mm;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none; }
      .sheet { max-width: none; border: none; padding: 8px 12px; }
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

    <div class="block-title">Orders / Line Items List</div>
    <div class="line-list">
      ${allOrdersListHtml}
    </div>

    <div class="block-title">Design / Artwork Reference Image</div>
    ${artworkPreviewHtml}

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

    <div class="block-title">Custom Jersey Details</div>
    <table style="width:100%;border-collapse:collapse;font-size:11px;margin-bottom:12px">
      <thead>
        <tr style="background:#eff6ff">
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Jersey Name</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Jersey Number</th>
          <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left">Size</th>
        </tr>
      </thead>
      <tbody>${customJerseyRowsHtml}</tbody>
    </table>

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

    <div class="masterlist-page">
      <div class="master-header">
        WOOP PRINTS
        <small>FULL SUBLIMATION — PLAYER LAYOUT MASTERLIST</small>
      </div>
      <div class="master-subtitle">Complete and verify every player before layout, printing, and cutting.</div>
      <div class="master-meta">
        <div><strong>ORDER:</strong> ${escapeHtml(targetOrder.orderNo)}</div>
        <div><strong>CUSTOMER:</strong> ${escapeHtml(targetOrder.customerName)}</div>
        <div><strong>DATE:</strong> ${escapeHtml(targetOrder.orderDate)}</div>
        <div><strong>PRODUCT:</strong> ${escapeHtml(productService)}</div>
      </div>
      <div class="master-layout">
        <div>
          <table class="master-player-table">
            <thead>
              <tr>
                <th style="width: 4%">No.</th>
                <th style="width: 22%">Player Name (Exact Spelling)</th>
                <th style="width: 9%">Jersey No.</th>
                <th style="width: 10%">Jersey Size</th>
                <th style="width: 10%">Short Size</th>
                <th style="width: 9%">Layout Done</th>
                <th style="width: 15%">Remarks</th>
                <th style="width: 21%">Special Instructions</th>
              </tr>
            </thead>
            <tbody>${printPlayerRowsHtml}</tbody>
          </table>
        </div>
        <div>
          <div class="master-panel-title">SIZE SUMMARY</div>
          <table class="master-summary-table">
            <thead>
              <tr><th>Size</th><th>Jersey Qty</th><th>Short Qty</th></tr>
            </thead>
            <tbody>
              ${printSizeSummaryHtml}
              <tr><th>TOTAL PLAYERS</th><td colspan="2">${printPlayerSummary.totalPlayers}</td></tr>
              <tr><th>LAYOUT DONE</th><td colspan="2">${printPlayerSummary.layoutDone}</td></tr>
            </tbody>
          </table>
          <div class="master-artwork">
            ${
              previewImageSrc
                ? `<img src="${escapeHtml(previewImageSrc)}" alt="Design artwork" />`
                : "No artwork image uploaded"
            }
          </div>
        </div>
      </div>
      <div class="master-verification">
        <div class="master-verification-title">FINAL VERIFICATION</div>
        <div class="master-check-grid">${printVerificationHtml}</div>
      </div>
      <div class="master-signoffs">
        <div>LAYOUT ARTIST: ${escapeHtml(printPlayerLayout.layoutArtist || "________________")}</div>
        <div>CHECKED BY: ${escapeHtml(printPlayerLayout.checkedBy || "________________")}</div>
        <div>APPROVED FOR PRINTING: ${escapeHtml(printPlayerLayout.approvedForPrinting || "________________")}</div>
      </div>
      <div class="master-important">
        IMPORTANT: Do not print if any player name, number, jersey size, short size, or player count is missing or unverified.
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
      setSubmitFeedback({
        type: "error",
        message: "Ilagay ang valid na payment amount.",
      });
      return;
    }

    setSubmitting(true);
    setSubmitFeedback(null);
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
        setSubmitFeedback({
          type: "error",
          message: data.error || "Failed to save payment.",
        });
        return;
      }
      if (data.order) {
        syncOrderIntoList(data.order);
        setPayAmount(String(Math.max(0, Number(data.order.balance) || 0)));
        setPayNotes("");
      }
      setSubmitFeedback({
        type: "success",
        message:
          data.message ||
          `Na-save na ang payment na ${formatPeso(numericAmount)} para sa ${selectedOrder.orderNo}.`,
      });
    } catch {
      setSubmitFeedback({
        type: "error",
        message: "May error habang sine-save ang payment.",
      });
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
    setSubmitFeedback(null);
    try {
      const res = await fetch(`/api/orders/${ord.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitFeedback({
          type: "error",
          message: data.error || "Failed to cancel order.",
        });
        return;
      }
      if (data.order) {
        syncOrderIntoList(data.order);
      }
      setSubmitFeedback({
        type: "success",
        message:
          data.message || `Na-cancel at na-lock na ang order ${ord.orderNo}.`,
      });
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
    setSubmitFeedback(null);
    try {
      const res = await fetch(`/api/orders/${ord.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "archive" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitFeedback({
          type: "error",
          message: data.error || "Failed to archive order.",
        });
        return;
      }
      if (data.order) {
        syncOrderIntoList(data.order);
      }
      setSubmitFeedback({
        type: "success",
        message: data.message || `Na-archive na ang order ${ord.orderNo}.`,
      });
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
    } else if (nextArtStatus === "ForLayout") {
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
    setCustomerMode("existing");
    setSelectedCustomerId("");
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
    setSubmitFeedback(null);
    setActiveKind(kind);
  };

  const handleCustomerModeChange = (mode: "existing" | "new") => {
    setCustomerMode(mode);
    setSelectedCustomerId("");
    setCustomerName("");
    setCustomerType("Individual");
    setContactInfo("");
    setCustomerAddress("");
    setDeliveryAddress("");
  };

  const handleSelectExistingCustomer = (customerId: string) => {
    setSelectedCustomerId(customerId);
    const customer = customers.find((entry) => entry.id === customerId);
    if (!customer) {
      setCustomerName("");
      setCustomerType("Individual");
      setContactInfo("");
      setCustomerAddress("");
      return;
    }

    const contactInfo =
      customer.contactInfo === "—" ? "" : customer.contactInfo;
    const address = customer.address === "—" ? "" : customer.address;
    setCustomerName(customer.clientName);
    setCustomerType(customer.customerType || "Individual");
    setContactInfo(contactInfo);
    setCustomerAddress(address);
    setDeliveryAddress(address);
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedKind = params.get("create");
    if (
      requestedKind !== "combined" &&
      requestedKind !== "per_piece" &&
      requestedKind !== "prints"
    ) {
      return;
    }

    resetOrderForm();
    setSubmitFeedback(null);
    setActiveKind(requestedKind);
    window.history.replaceState(
      window.history.state,
      "",
      "/dashboard/orders-production"
    );
  }, []);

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

  const handleToggleCustomJersey = (itemId: string, checked: boolean) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails, true);
        return {
          ...row,
          jerseyDetails: {
            ...currentJersey,
            enabled: true,
            customJersey: checked,
            customJerseyEntries:
              checked && currentJersey.customJerseyEntries.length === 0
                ? [createEmptyCustomJerseyEntry()]
                : currentJersey.customJerseyEntries,
          },
        };
      })
    );
  };

  const handleAddCustomJerseyEntry = (itemId: string) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails, true);
        return {
          ...row,
          jerseyDetails: {
            ...currentJersey,
            customJerseyEntries: [
              ...currentJersey.customJerseyEntries,
              createEmptyCustomJerseyEntry(),
            ],
          },
        };
      })
    );
  };

  const handleUpdateCustomJerseyEntry = (
    itemId: string,
    entryId: string,
    field: "jerseyName" | "jerseyNumber" | "size",
    value: string
  ) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails, true);
        return {
          ...row,
          jerseyDetails: {
            ...currentJersey,
            customJerseyEntries: currentJersey.customJerseyEntries.map(
              (entry) =>
                entry.id === entryId ? { ...entry, [field]: value } : entry
            ),
          },
        };
      })
    );
  };

  const handleRemoveCustomJerseyEntry = (itemId: string, entryId: string) => {
    setItems((prev) =>
      prev.map((row) => {
        if (row.id !== itemId) return row;
        const currentJersey = normalizeJerseyDetails(row.jerseyDetails, true);
        return {
          ...row,
          jerseyDetails: {
            ...currentJersey,
            customJerseyEntries: currentJersey.customJerseyEntries.filter(
              (entry) => entry.id !== entryId
            ),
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
      setSubmitFeedback({
        type: "error",
        message: "Ang file ay lagpas sa 5MB limit. Pumili ng mas maliit na file.",
      });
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
    if (
      !activeKind ||
      !customerName.trim() ||
      (customerMode === "existing" && !selectedCustomerId)
    ) {
      setSubmitFeedback({
        type: "error",
        message:
          customerMode === "existing"
            ? "Pumili muna ng existing customer, o piliin ang New Customer."
            : "Paki-lagay ang Customer Name bago i-save ang order.",
      });
      return;
    }

    const hasIncompleteCustomJerseyEntry = items.some((row) => {
      const jersey = normalizeJerseyDetails(row.jerseyDetails);
      if (!jersey.customJersey) return false;
      const entries = normalizeCustomJerseyEntries(
        jersey.customJerseyEntries
      ).filter(
        (entry) =>
          Boolean(
            entry.jerseyName.trim() ||
              entry.jerseyNumber.trim() ||
              entry.size.trim()
          )
      );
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
    if (hasIncompleteCustomJerseyEntry) {
      setSubmitFeedback({
        type: "error",
        message:
          "Punan ang Jersey Name, Jersey Number, at Size sa bawat Custom Jersey entry bago i-save.",
      });
      return;
    }

    setSubmitting(true);
    setSubmitFeedback(null);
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
              jd.customJersey ? "Custom Jersey" : "",
            ].filter(Boolean);

            const sizesSummary = jd.enabled
              ? formatJerseySizesSummary(jd.sizes)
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
              customJersey: jd.customJersey,
              customJerseyEntries: jd.customJersey
                ? normalizeCustomJerseyEntries(
                    jd.customJerseyEntries
                  ).filter(
                    (entry) =>
                      Boolean(
                        entry.jerseyName.trim() &&
                          entry.jerseyNumber.trim() &&
                          entry.size.trim()
                      )
                  )
                : [],
              artworkImage: row.artworkImage || undefined,
            };
          }),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setSubmitFeedback({
          type: "error",
          message: data.error || "Hindi na-save ang order.",
        });
        return;
      }

      if (data.order) {
        setOrders((prev) => [data.order, ...prev]);
        const savedCustomer: CustomerOption = {
          id: String(data.order.id),
          clientName: String(data.order.customerName || customerName.trim()),
          customerType: String(data.order.customerType || customerType),
          contactInfo: String(data.order.contactInfo || contactInfo.trim()),
          address: String(data.order.customerAddress || customerAddress),
        };
        setCustomers((prev) => [
          savedCustomer,
          ...prev.filter(
            (customer) =>
              customer.clientName.toLowerCase() !==
              savedCustomer.clientName.toLowerCase()
          ),
        ]);
      }
      setActiveKind(null);
      setSubmitFeedback({
        type: "success",
        message:
          data.message ||
          `Na-save na ang order ${data.order?.orderNo || orderNo} para kay ${customerName.trim()}!`,
      });
    } catch {
      setSubmitFeedback({
        type: "error",
        message: "May error habang sine-save ang order.",
      });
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

  const updatePlayerLayoutRow = <K extends keyof PlayerLayoutRow,>(
    index: number,
    field: K,
    value: PlayerLayoutRow[K]
  ) => {
    setPlayerLayout((current) => ({
      ...current,
      players: current.players.map((player, rowIndex) =>
        rowIndex === index ? { ...player, [field]: value } : player
      ),
    }));
  };

  const updatePlayerLayoutVerification = (
    key: PlayerLayoutVerificationKey,
    value: boolean
  ) => {
    setPlayerLayout((current) => ({
      ...current,
      finalVerification: {
        ...current.finalVerification,
        [key]: value,
      },
    }));
  };

  const updatePlayerLayoutSignoff = (
    key: "layoutArtist" | "checkedBy" | "approvedForPrinting",
    value: string
  ) => {
    setPlayerLayout((current) => ({
      ...current,
      [key]: value,
    }));
  };

  const playerLayoutSummary = getPlayerLayoutSummary(playerLayout);

  const inputCls =
    "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 shadow-2xs transition focus:border-blue-500 focus:outline-none";
  const readonlyBoxCls =
    "flex h-9 w-full items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-bold text-slate-900";
  const fieldLabelCls =
    "mb-1 block text-[11px] font-semibold leading-4 text-slate-700";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Submit Response Banner */}
      {submitFeedback && !activeActionModal && !activeKind && (
        <div
          role="alert"
          className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-2xs ${
            submitFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-800"
          }`}
        >
          <div className="flex items-center gap-2">
            {submitFeedback.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            )}
            <span>{submitFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setSubmitFeedback(null)}
            className="rounded-lg p-1 text-current/70 transition hover:bg-black/5 hover:text-current"
            aria-label="Close message"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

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
                              `${i.designBatch} — ${i.productName} × ${Number(i.qty)}${
                                i.sizes ? ` [${i.sizes}]` : ""
                              }`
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

      {/* FRIENDLY ORDER VIEWER & JOB CARD MODAL */}
      {activeActionModal === "view" && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Order Viewer &amp; Job Card Summary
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

            <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 px-6 py-5 text-xs">
              {submitFeedback && (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    submitFeedback.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <span>{submitFeedback.message}</span>
                  <button
                    type="button"
                    onClick={() => setSubmitFeedback(null)}
                    className="p-1 text-current/70 hover:text-current"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Order & Customer Card */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
                      Order Details
                    </div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                      {selectedOrder.orderNo}
                    </div>
                  </div>
                  <div className="text-right text-slate-600">
                    <div>Order Date: {formatReadableDate(selectedOrder.orderDate)}</div>
                    <div className="font-semibold text-slate-800">
                      Deadline: {formatReadableDate(selectedOrder.targetDeadline)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-slate-700 sm:grid-cols-2">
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

              {/* All Orders / Line Items List */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="mb-3 flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-900">
                    Orders &amp; Designs List ({selectedOrder.items.length})
                  </div>
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                    {getOrderKindLabel(selectedOrder.orderKind)}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {selectedOrder.items.length > 0 ? (
                    selectedOrder.items.map((it, idx) => (
                      <div
                        key={it.id}
                        className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3"
                      >
                        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                          <div className="space-y-1">
                            <div className="text-xs font-bold text-slate-900">
                              Order #{idx + 1} · {it.designBatch} —{" "}
                              {it.productName}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              Service:{" "}
                              <span className="font-medium text-slate-800">
                                {it.serviceType || it.jerseyType || "—"}
                              </span>
                              {it.customization ? (
                                <span className="ml-2 text-slate-600">
                                  · Custom: {it.customization}
                                </span>
                              ) : null}
                            </div>
                            {it.sizes && (
                              <div className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700">
                                Sizes: {it.sizes}
                              </div>
                            )}
                            {it.details && (
                              <div className="text-[11px] text-slate-500">
                                Notes: {it.details}
                              </div>
                            )}
                            {it.playerLayout &&
                              it.playerLayout.players.some((player) =>
                                player.playerName.trim()
                              ) && (
                                <div className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-white">
                                  <div className="border-b border-slate-200 bg-slate-900 px-2.5 py-1.5 text-[10px] font-bold text-white">
                                    PLAYER LAYOUT MASTERLIST ·{" "}
                                    {
                                      getPlayerLayoutSummary(it.playerLayout)
                                        .totalPlayers
                                    }{" "}
                                    PLAYERS
                                  </div>
                                  <table className="w-full min-w-[900px] border-collapse text-[10px]">
                                    <thead className="bg-green-800 text-left text-white">
                                      <tr>
                                        <th className="border border-slate-300 px-2 py-1">
                                          Player Name
                                        </th>
                                        <th className="border border-slate-300 px-2 py-1">
                                          Jersey No.
                                        </th>
                                        <th className="border border-slate-300 px-2 py-1">
                                          Jersey Size
                                        </th>
                                        <th className="border border-slate-300 px-2 py-1">
                                          Short Size
                                        </th>
                                        <th className="border border-slate-300 px-2 py-1">
                                          Layout
                                        </th>
                                        <th className="border border-slate-300 px-2 py-1">
                                          Remarks
                                        </th>
                                        <th className="border border-slate-300 px-2 py-1">
                                          Special Instructions
                                        </th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {it.playerLayout.players
                                        .filter((player) =>
                                          player.playerName.trim()
                                        )
                                        .map((player, playerIndex) => (
                                          <tr key={playerIndex}>
                                            <td className="border border-slate-200 px-2 py-1">
                                              {player.playerName}
                                            </td>
                                            <td className="border border-slate-200 px-2 py-1">
                                              {player.jerseyNo || "—"}
                                            </td>
                                            <td className="border border-slate-200 px-2 py-1">
                                              {player.jerseySize || "—"}
                                            </td>
                                            <td className="border border-slate-200 px-2 py-1">
                                              {player.shortSize || "—"}
                                            </td>
                                            <td className="border border-slate-200 px-2 py-1">
                                              {player.layoutDone ? "Done" : "Pending"}
                                            </td>
                                            <td className="border border-slate-200 px-2 py-1">
                                              {player.remarks || "—"}
                                            </td>
                                            <td className="border border-slate-200 px-2 py-1">
                                              {player.specialInstructions || "—"}
                                            </td>
                                          </tr>
                                        ))}
                                    </tbody>
                                  </table>
                                  <div className="border-t border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10px] text-slate-600">
                                    Final verification:{" "}
                                    {
                                      PLAYER_LAYOUT_VERIFICATION_LABELS.filter(
                                        ({ key }) =>
                                          it.playerLayout?.finalVerification[key]
                                      ).length
                                    }
                                    /{PLAYER_LAYOUT_VERIFICATION_LABELS.length}{" "}
                                    · Layout artist:{" "}
                                    {it.playerLayout.layoutArtist || "—"} ·
                                    Checked by: {it.playerLayout.checkedBy || "—"}
                                  </div>
                                </div>
                              )}
                          </div>

                          <div className="text-left sm:text-right">
                            <div className="font-semibold text-slate-900">
                              Qty: {Number(it.qty)} × {formatPeso(it.rate)}
                            </div>
                            <div className="text-xs font-bold text-blue-700">
                              {formatPeso(it.lineTotal)}
                            </div>
                          </div>
                        </div>

                        {it.artworkImage && (
                          <div className="mt-2.5 border-t border-slate-200/70 pt-2.5">
                            <div className="mb-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                              Uploaded Design Image
                            </div>
                            <img
                              src={it.artworkImage}
                              alt={`${it.designBatch} artwork`}
                              className="max-h-48 rounded-lg border border-slate-200 bg-white object-contain"
                            />
                          </div>
                        )}
                      </div>
                    ))
                  ) : (
                    <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 text-slate-400">
                      No line items recorded.
                    </div>
                  )}
                </div>
              </div>

              {/* Artwork & Approval */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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

              {/* Financials */}
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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
                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                  <div className="mb-2 text-xs font-bold text-slate-900">
                    Production / Follow-up
                  </div>
                  {selectedOrder.items.map((it) => (
                    <div key={it.id} className="font-medium text-slate-800">
                      {it.designBatch} — {selectedOrder.productionStatus} ·{" "}
                      {Number(it.qty)} pcs
                      {it.sizes ? ` (${it.sizes})` : ""}
                    </div>
                  ))}
                  <div className="mt-1 text-[11px] text-slate-500">
                    No active follow-up required.
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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
                  onClick={() => openJobCardInNewTab(selectedOrder)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print Job Card</span>
                </button>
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

      {/* PRODUCTION JOBS MODAL (with Image Upload for Job Card) */}
      {activeActionModal === "jobs" && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[94vh] w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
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
              {submitFeedback && (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    submitFeedback.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <span>{submitFeedback.message}</span>
                  <button
                    type="button"
                    onClick={() => setSubmitFeedback(null)}
                    className="p-1 text-current/70 hover:text-current"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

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
                          void openJobCardInNewTab(selectedOrder, job);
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

              {/* Production Details Form + Image Upload */}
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

                <section className="overflow-hidden rounded-xl border border-slate-300 bg-white">
                  <header className="bg-slate-900 px-4 py-2 text-center text-white">
                    <div className="text-sm font-extrabold tracking-wide">
                      WOOP PRINTS
                    </div>
                    <div className="text-[11px] font-bold tracking-wide">
                      FULL SUBLIMATION — PLAYER LAYOUT MASTERLIST
                    </div>
                    <p className="mt-0.5 text-[10px] italic text-slate-300">
                      Complete and verify every player before layout, printing,
                      and cutting. {PLAYER_LAYOUT_ROW_COUNT} player slots.
                    </p>
                  </header>

                  <div className="grid gap-2 bg-amber-50 p-3 text-[11px] sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="font-bold text-slate-600">ORDER</span>
                      <div className="border-b border-amber-300 font-semibold text-slate-900">
                        {selectedOrder.orderNo}
                      </div>
                    </div>
                    <div>
                      <span className="font-bold text-slate-600">CUSTOMER</span>
                      <div className="border-b border-amber-300 font-semibold text-slate-900">
                        {selectedOrder.customerName}
                      </div>
                    </div>
                    <div>
                      <span className="font-bold text-slate-600">DATE</span>
                      <div className="border-b border-amber-300 font-semibold text-slate-900">
                        {formatReadableDate(selectedOrder.orderDate)}
                      </div>
                    </div>
                    <div>
                      <span className="font-bold text-slate-600">PRODUCT</span>
                      <div className="border-b border-amber-300 font-semibold text-slate-900">
                        {selectedOrder.items.find(
                          (item) => item.id === selectedOrderItemId
                        )?.productName || selectedDesignLabel}
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-3 p-3 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[980px] border-collapse text-[10px]">
                        <thead>
                          <tr className="bg-green-800 text-left font-bold text-white">
                            <th className="border border-slate-400 px-1.5 py-2 text-center">
                              No.
                            </th>
                            <th className="border border-slate-400 px-1.5 py-2">
                              Player Name (Exact Spelling)
                            </th>
                            <th className="border border-slate-400 px-1.5 py-2">
                              Jersey No.
                            </th>
                            <th className="border border-slate-400 px-1.5 py-2">
                              Jersey Size
                            </th>
                            <th className="border border-slate-400 px-1.5 py-2">
                              Short Size
                            </th>
                            <th className="border border-slate-400 px-1.5 py-2 text-center">
                              Layout Done
                            </th>
                            <th className="border border-slate-400 px-1.5 py-2">
                              Remarks
                            </th>
                            <th className="border border-slate-400 px-1.5 py-2">
                              Special Instructions
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {playerLayout.players.map((player, index) => (
                            <tr
                              key={index}
                              className={
                                index % 2 === 0 ? "bg-slate-50" : "bg-white"
                              }
                            >
                              <td className="border border-slate-300 px-1.5 py-1 text-center font-semibold text-slate-700">
                                {index + 1}
                              </td>
                              <td className="border border-slate-300 p-0.5">
                                <input
                                  aria-label={`Player ${index + 1} name`}
                                  value={player.playerName}
                                  onChange={(e) =>
                                    updatePlayerLayoutRow(
                                      index,
                                      "playerName",
                                      e.target.value
                                    )
                                  }
                                  maxLength={120}
                                  className="h-7 w-full min-w-32 bg-transparent px-1.5 text-[11px] text-slate-900 outline-none focus:bg-blue-50"
                                />
                              </td>
                              <td className="border border-slate-300 p-0.5">
                                <input
                                  aria-label={`Player ${index + 1} jersey number`}
                                  value={player.jerseyNo}
                                  onChange={(e) =>
                                    updatePlayerLayoutRow(
                                      index,
                                      "jerseyNo",
                                      e.target.value
                                    )
                                  }
                                  maxLength={20}
                                  className="h-7 w-16 bg-transparent px-1.5 text-[11px] text-slate-900 outline-none focus:bg-blue-50"
                                />
                              </td>
                              {(
                                ["jerseySize", "shortSize"] as const
                              ).map((field) => (
                                <td
                                  key={field}
                                  className="border border-slate-300 p-0.5"
                                >
                                  <select
                                    aria-label={`Player ${index + 1} ${field === "jerseySize" ? "jersey" : "short"} size`}
                                    value={player[field]}
                                    onChange={(e) =>
                                      updatePlayerLayoutRow(
                                        index,
                                        field,
                                        e.target.value
                                      )
                                    }
                                    className="h-7 w-full min-w-20 bg-transparent px-1 text-[10px] text-slate-900 outline-none focus:bg-blue-50"
                                  >
                                    <option value="">—</option>
                                    {PLAYER_SIZE_OPTIONS.map((size) => (
                                      <option key={size} value={size}>
                                        {size}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              ))}
                              <td className="border border-slate-300 px-1.5 py-1 text-center">
                                <input
                                  type="checkbox"
                                  aria-label={`Player ${index + 1} layout done`}
                                  checked={player.layoutDone}
                                  onChange={(e) =>
                                    updatePlayerLayoutRow(
                                      index,
                                      "layoutDone",
                                      e.target.checked
                                    )
                                  }
                                  className="h-3.5 w-3.5 rounded border-slate-400 text-green-700"
                                />
                              </td>
                              {(
                                ["remarks", "specialInstructions"] as const
                              ).map((field) => (
                                <td
                                  key={field}
                                  className="border border-slate-300 p-0.5"
                                >
                                  <input
                                    aria-label={`Player ${index + 1} ${field === "remarks" ? "remarks" : "special instructions"}`}
                                    value={player[field]}
                                    onChange={(e) =>
                                      updatePlayerLayoutRow(
                                        index,
                                        field,
                                        e.target.value
                                      )
                                    }
                                    maxLength={300}
                                    className="h-7 w-full min-w-24 bg-transparent px-1.5 text-[10px] text-slate-900 outline-none focus:bg-blue-50"
                                  />
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <aside className="space-y-3">
                      <div className="overflow-hidden rounded-lg border border-slate-300">
                        <div className="bg-slate-900 px-3 py-2 text-center text-[11px] font-bold text-white">
                          SIZE SUMMARY
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[300px] border-collapse text-[10px]">
                            <thead className="bg-slate-100 text-slate-700">
                              <tr>
                                <th className="border border-slate-300 px-2 py-1.5">
                                  Size
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5">
                                  Jersey Qty
                                </th>
                                <th className="border border-slate-300 px-2 py-1.5">
                                  Short Qty
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {playerLayoutSummary.sizes.map((row) => (
                                <tr key={row.size}>
                                  <td className="border border-slate-300 px-2 py-1 font-semibold">
                                    {row.size}
                                  </td>
                                  <td className="border border-slate-300 px-2 py-1 text-center">
                                    {row.jerseyQty}
                                  </td>
                                  <td className="border border-slate-300 px-2 py-1 text-center">
                                    {row.shortQty}
                                  </td>
                                </tr>
                              ))}
                              <tr className="bg-emerald-50 font-bold">
                                <td className="border border-slate-300 px-2 py-1">
                                  TOTAL PLAYERS
                                </td>
                                <td
                                  colSpan={2}
                                  className="border border-slate-300 px-2 py-1 text-center"
                                >
                                  {playerLayoutSummary.totalPlayers}
                                </td>
                              </tr>
                              <tr className="bg-emerald-50 font-bold">
                                <td className="border border-slate-300 px-2 py-1">
                                  LAYOUT DONE
                                </td>
                                <td
                                  colSpan={2}
                                  className="border border-slate-300 px-2 py-1 text-center"
                                >
                                  {playerLayoutSummary.layoutDone}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="overflow-hidden rounded-lg border border-slate-300 bg-slate-50">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2">
                          <div>
                            <div className="text-[11px] font-bold text-slate-800">
                              Design / Artwork Image
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Max 500 KB · auto-compress up to 12 MB
                            </div>
                          </div>
                          <label
                            className={`inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-[11px] font-semibold text-blue-700 ${
                              submitting
                                ? "cursor-not-allowed opacity-60"
                                : "cursor-pointer hover:bg-blue-100"
                            }`}
                          >
                            <ImagePlus className="h-3.5 w-3.5" />
                            <span>
                              {submitting ? "Uploading..." : "Upload Image"}
                            </span>
                            <input
                              type="file"
                              accept="image/png,image/jpeg,image/webp"
                              disabled={submitting}
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                e.currentTarget.value = "";
                                handleJobImageUpload(file);
                              }}
                              className="hidden"
                            />
                          </label>
                        </div>
                        {jobArtworkImage ? (
                          <div className="p-2">
                            <img
                              src={jobArtworkImage}
                              alt="Job Card artwork preview"
                              className="max-h-64 w-full rounded-md border border-slate-200 bg-white object-contain"
                            />
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() => void persistJobArtwork()}
                              className="mt-2 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                            >
                              Remove Image
                            </button>
                          </div>
                        ) : (
                          <div className="flex min-h-40 items-center justify-center px-4 text-center text-[11px] text-slate-400">
                            No artwork uploaded. Upload the approved design to
                            include it on the printed masterlist.
                          </div>
                        )}
                      </div>
                    </aside>
                  </div>

                  <div className="border-t border-slate-200 p-3">
                    <div className="mb-2 bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white">
                      FINAL VERIFICATION
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                      {PLAYER_LAYOUT_VERIFICATION_LABELS.map(({ key, label }) => (
                        <label
                          key={key}
                          className="flex items-start gap-2 text-[10px] leading-4 text-slate-700"
                        >
                          <input
                            type="checkbox"
                            checked={playerLayout.finalVerification[key]}
                            onChange={(e) =>
                              updatePlayerLayoutVerification(
                                key,
                                e.target.checked
                              )
                            }
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded border-slate-400 text-blue-700"
                          />
                          <span>{label}</span>
                        </label>
                      ))}
                    </div>
                    <div className="mt-3 grid gap-2 border-t border-dashed border-slate-300 pt-2 text-[10px] sm:grid-cols-3">
                      <label className="font-bold text-slate-700">
                        LAYOUT ARTIST
                        <input
                          value={playerLayout.layoutArtist}
                          onChange={(e) =>
                            updatePlayerLayoutSignoff(
                              "layoutArtist",
                              e.target.value
                            )
                          }
                          maxLength={120}
                          className="mt-1 h-8 w-full border-b border-slate-400 bg-transparent px-1 font-normal outline-none focus:border-blue-500"
                        />
                      </label>
                      <label className="font-bold text-slate-700">
                        CHECKED BY
                        <input
                          value={playerLayout.checkedBy}
                          onChange={(e) =>
                            updatePlayerLayoutSignoff(
                              "checkedBy",
                              e.target.value
                            )
                          }
                          maxLength={120}
                          className="mt-1 h-8 w-full border-b border-slate-400 bg-transparent px-1 font-normal outline-none focus:border-blue-500"
                        />
                      </label>
                      <label className="font-bold text-slate-700">
                        APPROVED FOR PRINTING
                        <input
                          value={playerLayout.approvedForPrinting}
                          onChange={(e) =>
                            updatePlayerLayoutSignoff(
                              "approvedForPrinting",
                              e.target.value
                            )
                          }
                          maxLength={120}
                          className="mt-1 h-8 w-full border-b border-slate-400 bg-transparent px-1 font-normal outline-none focus:border-blue-500"
                        />
                      </label>
                    </div>
                    <p className="mt-2 text-center text-[10px] font-bold text-rose-700">
                      IMPORTANT: Do not print if any player name, number, size,
                      or required artwork is missing.
                    </p>
                  </div>
                </section>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={handleCancelJobChanges}
                    className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleSaveJobChanges}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                  >
                    {submitting ? "Saving..." : "Save Job & Masterlist"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE ORDER MODAL */}
      {activeKind && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {modalTitle}
                </h3>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  {modalBanner}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveKind(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              id="create-order-form"
              onSubmit={handleSaveOrder}
              className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 px-6 py-5 text-xs"
            >
              {submitFeedback && (
                <div
                  className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    submitFeedback.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  <span>{submitFeedback.message}</span>
                  <button
                    type="button"
                    onClick={() => setSubmitFeedback(null)}
                    className="p-1 text-current/70 hover:text-current"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Section A — Order */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <ClipboardList className="h-3.5 w-3.5" />
                  </span>
                  <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Section A — Order
                  </h4>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <div>
                    <label className={fieldLabelCls}>Order No.</label>
                    <input
                      type="text"
                      value={orderNo}
                      onChange={(e) => setOrderNo(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Order Date</label>
                    <input
                      type="date"
                      value={orderDate}
                      onChange={(e) => setOrderDate(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Target Deadline</label>
                    <input
                      type="date"
                      value={targetDeadline}
                      onChange={(e) => setTargetDeadline(e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="flex items-end pb-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={isRush}
                        onChange={(e) => setIsRush(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      <span>Rush Order</span>
                    </label>
                  </div>
                </div>
              </section>

              {/* Section B — Customer */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                    <UserCheck className="h-3.5 w-3.5" />
                  </span>
                  <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Section B — Customer &amp; Delivery
                  </h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCustomerModeChange("existing")}
                    className={`rounded-lg border-2 px-3 py-2 text-xs font-bold transition ${
                      customerMode === "existing"
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-sm"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Select Existing Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCustomerModeChange("new")}
                    className={`rounded-lg border-2 px-3 py-2 text-xs font-bold transition ${
                      customerMode === "new"
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-sm"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    + New Customer
                  </button>
                </div>
                {customerMode === "existing" && (
                  <div>
                    <label
                      htmlFor="f_existingCustomer"
                      className={fieldLabelCls}
                    >
                      Existing Customer *
                    </label>
                    <select
                      id="f_existingCustomer"
                      required
                      value={selectedCustomerId}
                      onChange={(e) =>
                        handleSelectExistingCustomer(e.target.value)
                      }
                      className={`${inputCls} border-2 border-indigo-200 bg-indigo-50/50 font-semibold`}
                    >
                      <option value="">
                        {customerLoading
                          ? "Loading customers..."
                          : customers.length
                            ? "— Choose a customer —"
                            : "No existing customers found"}
                      </option>
                      {customers.map((customer) => (
                        <option key={customer.id} value={customer.id}>
                          {customer.clientName}
                          {customer.contactInfo && customer.contactInfo !== "—"
                            ? ` · ${customer.contactInfo}`
                            : ""}
                        </option>
                      ))}
                    </select>
                    {!customerLoading && customers.length === 0 && (
                      <p className="mt-1 text-[11px] font-medium text-amber-700">
                        Walang customer record pa. Piliin ang New Customer para
                        magpatuloy.
                      </p>
                    )}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className={fieldLabelCls}>Customer Name *</label>
                    {customerMode === "existing" ? (
                      <input
                        type="text"
                        required
                        readOnly
                        value={customerName}
                        placeholder="Select an existing customer above"
                        className={`${inputCls} border-2 border-slate-200 bg-slate-100 font-semibold`}
                      />
                    ) : (
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Full name or team"
                        className={`${inputCls} border-2 border-emerald-200`}
                      />
                    )}
                  </div>
                  <div>
                    <label htmlFor="f_customerType" className={fieldLabelCls}>
                      Customer Type
                    </label>
                    <select
                      id="f_customerType"
                      value={customerType}
                      onChange={(e) => setCustomerType(e.target.value)}
                      disabled={customerMode === "existing"}
                      className={`${inputCls} border-2 border-slate-200 disabled:bg-slate-100 disabled:text-slate-600`}
                    >
                      <option value="Individual">Individual</option>
                      <option value="Team">Team</option>
                      <option value="School">School</option>
                      <option value="Business">Business</option>
                      <option value="Organization">Organization</option>
                      <option value="Government">Government</option>
                      <option value="Event">Event</option>
                      <option value="Reseller">Reseller</option>
                      <option value="Other">Other</option>
                    </select>
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Contact Info</label>
                    <input
                      type="text"
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      placeholder="Mobile / FB / Email"
                      readOnly={customerMode === "existing"}
                      className={`${inputCls} border-2 border-slate-200 read-only:bg-slate-100`}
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
                      readOnly={customerMode === "existing"}
                      className={`${inputCls} border-2 border-slate-200 read-only:bg-slate-100`}
                    />
                  </div>
                  <div>
                    <label className={fieldLabelCls}>Delivery Method</label>
                    <select
                      value={deliveryMethod}
                      onChange={(e) => handleDeliveryMethodChange(e.target.value)}
                      className={inputCls}
                    >
                      {DELIVERY_METHOD_OPTIONS.map((m) => (
                        <option key={m} value={m}>
                          {m}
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
                      className={inputCls}
                    />
                  </div>
                </div>
              </section>

              {/* Section C — Products & Services */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700">
                    <Package className="h-3.5 w-3.5" />
                  </span>
                  <h4 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Section C — Products &amp; Services
                  </h4>
                </div>

                <div className="space-y-3">
                  {items.map((row) => {
                    const jd = normalizeJerseyDetails(row.jerseyDetails);
                    const lineTotal =
                      Math.max(0, Number(row.qty) || 0) *
                      Math.max(0, Number(row.rate) || 0);

                    return (
                      <div
                        key={row.id}
                        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                      >
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                          <div>
                            <label className={fieldLabelCls}>Design / Batch</label>
                            <input
                              type="text"
                              value={row.designBatch}
                              onChange={(e) =>
                                handleUpdateItem(
                                  row.id,
                                  "designBatch",
                                  e.target.value
                                )
                              }
                              className={inputCls}
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className={fieldLabelCls}>
                              Catalog Product
                            </label>
                            <select
                              value={row.productId}
                              onChange={(e) =>
                                handleSelectCatalogProduct(
                                  row.id,
                                  e.target.value
                                )
                              }
                              className={inputCls}
                            >
                              <option value="">— Custom / Manual —</option>
                              {catalogProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({formatPeso(p.baseRate)})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-3">
                            <label className={fieldLabelCls}>
                              Product Name
                            </label>
                            <input
                              type="text"
                              value={row.productName}
                              onChange={(e) =>
                                handleUpdateItem(
                                  row.id,
                                  "productName",
                                  e.target.value
                                )
                              }
                              placeholder="e.g. Basketball Jersey, Tarpaulin"
                              className={inputCls}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                          <div className="sm:col-span-2">
                            <label className={fieldLabelCls}>
                              Service / Type
                            </label>
                            <input
                              type="text"
                              value={row.serviceType}
                              onChange={(e) =>
                                handleUpdateItem(
                                  row.id,
                                  "serviceType",
                                  e.target.value
                                )
                              }
                              className={inputCls}
                            />
                          </div>

                          <div>
                            <label className={fieldLabelCls}>Qty</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={row.qty}
                              onChange={(e) =>
                                handleUpdateItem(row.id, "qty", e.target.value)
                              }
                              className={inputCls}
                            />
                          </div>

                          <div>
                            <label className={fieldLabelCls}>Rate ₱</label>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={row.rate}
                              onChange={(e) =>
                                handleUpdateItem(row.id, "rate", e.target.value)
                              }
                              className={inputCls}
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <label className={fieldLabelCls}>Line Total</label>
                            <div className={readonlyBoxCls}>
                              {formatPeso(lineTotal)}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div>
                            <label className={fieldLabelCls}>
                              Details / Notes
                            </label>
                            <input
                              type="text"
                              value={row.details}
                              onChange={(e) =>
                                handleUpdateItem(
                                  row.id,
                                  "details",
                                  e.target.value
                                )
                              }
                              placeholder="Fabric, dimensions, or notes"
                              className={inputCls}
                            />
                          </div>
                          <div>
                            <label className={fieldLabelCls}>
                              Jersey Details
                            </label>
                            <div className="space-y-2">
                              <button
                                type="button"
                                disabled={jd.customJersey}
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.map((item) =>
                                      item.id === row.id
                                        ? {
                                            ...item,
                                            jerseyDetails: {
                                              ...normalizeJerseyDetails(
                                                item.jerseyDetails
                                              ),
                                              enabled: !jd.enabled,
                                            },
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="h-9 w-full rounded-lg border border-indigo-200 bg-indigo-50 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:cursor-not-allowed disabled:opacity-70"
                              >
                                {jd.customJersey
                                  ? "Custom Jersey Enabled"
                                  : jd.enabled
                                    ? "Hide Jersey Details"
                                    : "Show Jersey Details"}
                              </button>
                              <label className="flex h-9 cursor-pointer items-center justify-center gap-2 rounded-lg border border-indigo-200 bg-white px-3 text-xs font-semibold text-indigo-900">
                                <input
                                  type="checkbox"
                                  checked={jd.customJersey}
                                  onChange={(e) =>
                                    handleToggleCustomJersey(
                                      row.id,
                                      e.target.checked
                                    )
                                  }
                                  className="h-4 w-4 accent-indigo-600"
                                />
                                <span>Custom Jersey</span>
                              </label>
                            </div>
                          </div>
                        </div>

                        {jd.enabled && (
                          <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5">
                            <div className="text-[11px] font-bold tracking-wider text-indigo-900 uppercase">
                              JERSEY DETAILS — {row.designBatch || "Design A"}
                            </div>

                            <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
                              <div>
                                <label className={fieldLabelCls}>
                                  Jersey Type
                                </label>
                                <select
                                  value={jd.jerseyType}
                                  onChange={(e) =>
                                    handleUpdateJerseyField(
                                      row.id,
                                      "jerseyType",
                                      e.target.value
                                    )
                                  }
                                  className={`${inputCls} bg-slate-50`}
                                >
                                  {JERSEY_TYPE_OPTIONS.map((jt) => (
                                    <option key={jt} value={jt}>
                                      {jt}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className={fieldLabelCls}>
                                  Player List Link
                                </label>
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
                                  className={`${inputCls} bg-slate-50`}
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
                            <div className="mt-3">
                              <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                  SIZE BREAKDOWN (XS, S, M, L, XL, 2XL)
                                </span>
                                {formatJerseySizesSummary(jd.sizes) && (
                                  <span className="text-[11px] font-semibold text-indigo-700">
                                    Saved: {formatJerseySizesSummary(jd.sizes)}
                                  </span>
                                )}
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
                                        handleUpdateJerseySize(
                                          row.id,
                                          sz,
                                          e.target.value
                                        )
                                      }
                                      className="h-8 w-full rounded border border-slate-200 bg-white px-1.5 text-center text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none"
                                    />
                                  </div>
                                ))}
                              </div>
                            </div>

                            {/* CUSTOMIZATION */}
                            <div className="mt-3">
                              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                                CUSTOMIZATION
                              </div>

                              {jd.customJersey && (
                                <div className="mb-3 space-y-2 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
                                  <div className="text-[11px] font-medium text-slate-600">
                                    Add one row for each customized jersey.
                                  </div>
                                  {jd.customJerseyEntries.map(
                                    (entry, index) => (
                                      <div
                                        key={entry.id}
                                        className="rounded-lg border border-slate-200 bg-white p-2.5"
                                      >
                                        <div className="mb-2 flex items-center justify-between">
                                          <span className="text-[11px] font-semibold text-slate-600">
                                            Jersey entry {index + 1}
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleRemoveCustomJerseyEntry(
                                                row.id,
                                                entry.id
                                              )
                                            }
                                            aria-label={`Remove jersey entry ${index + 1}`}
                                            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-600 hover:bg-rose-50"
                                          >
                                            <X className="h-4 w-4" />
                                          </button>
                                        </div>
                                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                          <div>
                                            <label className={fieldLabelCls}>
                                              Jersey Name
                                            </label>
                                            <input
                                              type="text"
                                              value={entry.jerseyName}
                                              onChange={(e) =>
                                                handleUpdateCustomJerseyEntry(
                                                  row.id,
                                                  entry.id,
                                                  "jerseyName",
                                                  e.target.value
                                                )
                                              }
                                              placeholder="Name on jersey"
                                              className={inputCls}
                                            />
                                          </div>
                                          <div>
                                            <label className={fieldLabelCls}>
                                              Jersey Number
                                            </label>
                                            <input
                                              type="text"
                                              value={entry.jerseyNumber}
                                              onChange={(e) =>
                                                handleUpdateCustomJerseyEntry(
                                                  row.id,
                                                  entry.id,
                                                  "jerseyNumber",
                                                  e.target.value
                                                )
                                              }
                                              placeholder="e.g. 10"
                                              className={inputCls}
                                            />
                                          </div>
                                          <div>
                                            <label className={fieldLabelCls}>
                                              Size
                                            </label>
                                            <input
                                              type="text"
                                              value={entry.size}
                                              onChange={(e) =>
                                                handleUpdateCustomJerseyEntry(
                                                  row.id,
                                                  entry.id,
                                                  "size",
                                                  e.target.value
                                                )
                                              }
                                              placeholder="e.g. M, XL, 2XL"
                                              className={inputCls}
                                            />
                                          </div>
                                        </div>
                                      </div>
                                    )
                                  )}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleAddCustomJerseyEntry(row.id)
                                    }
                                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-300 bg-white px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Add
                                  </button>
                                </div>
                              )}

                              <div className="grid grid-cols-3 gap-2 sm:max-w-md">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleJerseyCustomization(
                                      row.id,
                                      "customName"
                                    )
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
                                    handleToggleJerseyCustomization(
                                      row.id,
                                      "customNumber"
                                    )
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
                                    handleToggleJerseyCustomization(
                                      row.id,
                                      "customLogo"
                                    )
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