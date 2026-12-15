"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Palette,
  Wallet,
  Settings,
  Settings2,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertCircle,
  ImagePlus,
  ChevronDown,
  ChevronUp,
  Shirt,
  Copy,
  Tag,
  Users,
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
import { parsePlayerListCsv } from "@/lib/player-list-csv";
import { filterOrdersByStatusAndType, type OrderTypeFilter } from "@/lib/order-list-filters";

type OrderKind = "combined" | "per_piece" | "prints";
type OrderItemTab = "specifications" | "artwork" | "pricing" | "notes" | "production";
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

const SIZE_KEYS = ["XS", "S", "M", "L", "XL", "2XL", "3XL"] as const;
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
  email: string;
  facebook: string;
  address: string;
}

interface JerseyDetailsDraft {
  enabled: boolean;
  jerseyType: string;
  fabric: string;
  setType: string;
  gender: string;
  designType: string;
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
  length: string;
  width: string;
  dimensionUnit: string;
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
  length?: number | null;
  width?: number | null;
  dimensionUnit?: string;
  qty: number;
  rate: number;
  lineTotal: number;
  sizes?: string;
  jerseyType?: string;
  fabric?: string;
  setType?: string;
  gender?: string;
  designType?: string;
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
  customerEmail?: string;
  customerFacebook?: string;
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
  code?: string;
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
    throw new Error("The original image exceeds 12 MB. Please choose a smaller file.");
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
        throw new Error("This browser cannot compress the image.");
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const quality = Math.max(0.42, 0.84 - attempt * 0.07);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality)
      );
      if (!blob) {
        throw new Error("The selected image could not be compressed.");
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
      "The image could not be reduced below 500 KB. Please choose a smaller file."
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
        reject(new Error("The selected image could not be read."));
      }
    };
    reader.onerror = () => reject(new Error("The selected image could not be read."));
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
  if (cleaned === "3XL" || cleaned === "XXXL") return "3XL";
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
    "3XL": 0,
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
    fabric: "",
    setType: "",
    gender: "",
    designType: "",
    playerListLink: "",
    playerListFileName: "",
    sizes: {
      XS: "0",
      S: "0",
      M: "0",
      L: "0",
      XL: "0",
      "2XL": "0",
      "3XL": "0",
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
    fabric: raw.fabric ?? "",
    setType: raw.setType ?? "",
    gender: raw.gender ?? "",
    designType: raw.designType ?? "",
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

function createDraftId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyCustomJerseyEntry(): CustomJerseyEntry {
  return {
    id: createDraftId("custom-jersey"),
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
    length: "",
    width: "",
    dimensionUnit: "ft",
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
  const [productionStatusFilter, setProductionStatusFilter] = useState("");
  const [orderTypeFilter, setOrderTypeFilter] = useState<OrderTypeFilter>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  // Create Order modal kind
  const [activeKind, setActiveKind] = useState<OrderKind | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const orderDrafts = useRef(new Map<string, () => void>());

  // Action Modals: View | Jobs | Payments
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [activeActionModal, setActiveActionModal] = useState<
    null | "view" | "jobs" | "payments"
  >(null);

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
  const [customerSearch, setCustomerSearch] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerType, setCustomerType] = useState("Individual");
  const [contactInfo, setContactInfo] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerFacebook, setCustomerFacebook] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<string>("Store Pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");

  // Section C — Products & Services
  const [items, setItems] = useState<OrderLineItemDraft[]>([
    createEmptyItem(1, "init"),
  ]);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [itemTabs, setItemTabs] = useState<Record<string, OrderItemTab>>({});
  const [playerPages, setPlayerPages] = useState<Record<string, number>>({});
  const [csvFeedback, setCsvFeedback] = useState<{
    itemId: string;
    type: "success" | "error";
    message: string;
  } | null>(null);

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
          throw new Error(data.error || "Could not load the customer list.");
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
                : "An error occurred while loading the customer list.",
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

  const suggestedCustomers = useMemo(() => {
    const q = customerName.trim().toLowerCase();
    if (!q) return [];
    return customers.filter((c) =>
      [c.clientName, c.contactInfo, c.email, c.facebook, c.address].some(
        (v) => (v || "").toLowerCase().includes(q)
      )
    );
  }, [customers, customerName]);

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
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Could not load order details.");
      }

      const fullOrder: OrderRecord = data.order;
      syncOrderIntoList(fullOrder);

      if (modalMode === "payments") {
        setPayAmount(String(Math.max(0, Number(fullOrder.balance) || 0)));
        setPayMethod(fullOrder.paymentMethod || "Cash");
      }

      if (modalMode === "jobs") {
        const freshJobs = buildJobCardsFromOrder(fullOrder);
        const matched =
          freshJobs.find((j) => j.id === selectedJobId) || freshJobs[0];
        if (matched) {
          applyJobCardToForm(matched, fullOrder);
        }
      }
    } catch (error: unknown) {
      setSubmitFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "An error occurred while loading order details.",
      });
    }
  };

  const handleSelectJobCard = (job: JobCardRecord) => {
    setSubmitFeedback(null);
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
        message: "Select a design/job item before uploading an image.",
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
        throw new Error(data.error || "The design image could not be saved.");
      }
      if (!data.order) {
        throw new Error("The server did not return the saved order.");
      }

      syncOrderIntoList(data.order);
      setJobArtworkImage(artworkImage);
      setSubmitFeedback({
        type: "success",
        message: `${data.message || "The design image was saved."}${
          preparedFile
            ? ` (${(preparedFile.size / 1024).toFixed(1)} KB${
                file && preparedFile.size < file.size ? ", compressed" : ""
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
            : "An error occurred while saving the design image.",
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
        message: "Only PNG, JPG, or WEBP images can be uploaded.",
      });
      return;
    }
    if (file.size > MAX_ARTWORK_SOURCE_BYTES) {
      setSubmitFeedback({
        type: "error",
        message: "The original image exceeds 12 MB. Please choose a smaller file.",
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
          "Complete all QC checks before setting the production status to Ready.",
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
          code: data.code,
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
          `Job Card (${selectedDesignLabel}) saved for ${selectedOrder.orderNo}.`,
      });
    } catch {
      setSubmitFeedback({
        type: "error",
        message: "An error occurred while saving the production details.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleReconcileProductionStock = async () => {
    if (!selectedOrder || !selectedJobId || !selectedOrderItemId) return;
    const notes = window.prompt(
      "After reconciling stock manually in Materials Inventory, describe the adjustments made. This will not change stock automatically."
    );
    if (notes === null) return;
    if (!notes.trim()) {
      setSubmitFeedback({ type: "error", message: "Enter reconciliation notes.", code: "LEGACY_RECONCILIATION_REQUIRED" });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/orders/${selectedOrder.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reconcile_production_stock",
          jobId: selectedJobId,
          orderItemId: selectedOrderItemId,
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reconcile production stock.");
      if (data.order) syncOrderIntoList(data.order);
      setSubmitFeedback({ type: "success", message: data.message });
    } catch (error) {
      setSubmitFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to reconcile production stock.",
        code: "LEGACY_RECONCILIATION_REQUIRED",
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
        message: "Allow pop-ups or new tabs to open the Job Card.",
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
        message: "Enter a valid payment amount.",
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
          `Payment of ${formatPeso(numericAmount)} recorded for ${selectedOrder.orderNo}.`,
      });
    } catch {
      setSubmitFeedback({
        type: "error",
        message: "An error occurred while saving the payment.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelOrder = async (ord: OrderRecord) => {
    if (ord.orderStatus === "Cancelled") return;
    const confirmed = window.confirm(
      `Cancel order ${ord.orderNo} (${ord.customerName})? This order will be locked.`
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
          data.message || `Order ${ord.orderNo} was cancelled and locked.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleArchiveOrder = async (ord: OrderRecord) => {
    const confirmed = window.confirm(
      `Archive order ${ord.orderNo} (${ord.customerName})?`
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
        message: data.message || `Order ${ord.orderNo} was archived.`,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openPrintableDocument = async (
    ord: OrderRecord,
    docType: "receipt" | "invoice"
  ) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setSubmitFeedback({
        type: "error",
        message: "Allow pop-ups or new tabs to open the document.",
      });
      return;
    }

    try {
      const res = await fetch(`/api/orders/${ord.id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Could not load the order document.");
      }
      const order = data.order as OrderRecord;
      syncOrderIntoList(order);

      const title = docType === "invoice" ? "INVOICE" : "DELIVERY RECEIPT";
      const itemRows = order.items
        .map(
          (item) => `
            <tr>
              <td>${escapeHtml(item.designBatch)} — ${escapeHtml(item.productName)}</td>
              <td>${escapeHtml(item.serviceType || "—")}</td>
              <td class="number">${Number(item.qty)}</td>
              <td class="number">${formatPeso(item.rate)}</td>
              <td class="number">${formatPeso(item.lineTotal)}</td>
            </tr>`
        )
        .join("");
      const paymentRows = (order.payments || [])
        .map(
          (payment) => `
            <tr>
              <td>${escapeHtml(payment.paymentDate)}</td>
              <td>${escapeHtml(payment.paymentMethod)}</td>
              <td>${escapeHtml(payment.notes || "—")}</td>
              <td class="number">${formatPeso(payment.amount)}</td>
            </tr>`
        )
        .join("");
      const totals =
        docType === "invoice"
          ? `
              <div><span>Subtotal</span><strong>${formatPeso(order.subtotal ?? order.grandTotal)}</strong></div>
              <div><span>Extras</span><strong>${formatPeso(order.extrasAmount || 0)}</strong></div>
              <div><span>Rush Fee</span><strong>${formatPeso(order.rushFee || 0)}</strong></div>
              <div><span>Delivery Fee</span><strong>${formatPeso(order.deliveryFee || 0)}</strong></div>
              <div><span>Discount</span><strong>-${formatPeso(order.discountAmount || 0)}</strong></div>
              <div class="grand-total"><span>Grand Total</span><strong>${formatPeso(order.grandTotal)}</strong></div>
              <div><span>Total Paid</span><strong>${formatPeso(order.totalPaid || 0)}</strong></div>
              <div class="balance"><span>Balance</span><strong>${formatPeso(order.balance)}</strong></div>`
          : `
              <div class="grand-total"><span>Total</span><strong>${formatPeso(order.grandTotal)}</strong></div>
              <div><span>Paid</span><strong>${formatPeso(order.totalPaid || 0)}</strong></div>
              <div class="balance"><span>Balance</span><strong>${formatPeso(order.balance)}</strong></div>`;

      printWindow.document.open();
      printWindow.document.write(`<!doctype html>
        <html lang="en">
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>${title} · ${escapeHtml(order.orderNo)}</title>
            <style>
              * { box-sizing: border-box; }
              body { margin: 0; padding: 28px; color: #0f172a; font: 13px Arial, sans-serif; }
              .toolbar { max-width: 800px; margin: 0 auto 16px; text-align: right; }
              .toolbar button { padding: 9px 16px; border: 0; border-radius: 6px; background: #0f172a; color: white; font-weight: 700; cursor: pointer; }
              .sheet { max-width: 800px; margin: 0 auto; border: 1px solid #cbd5e1; padding: 30px; }
              header { display: flex; justify-content: space-between; gap: 20px; border-bottom: 2px solid #0f172a; padding-bottom: 18px; }
              h1, h2, p { margin: 0; }
              h1 { font-size: 19px; }
              .muted { margin-top: 5px; color: #64748b; font-size: 11px; }
              .doc-title { text-align: right; font-size: 20px; font-weight: 800; }
              .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; padding: 18px 0; }
              .meta strong { display: inline-block; min-width: 100px; }
              h2 { margin: 18px 0 8px; font-size: 13px; }
              table { width: 100%; border-collapse: collapse; }
              th, td { padding: 8px; border: 1px solid #cbd5e1; text-align: left; vertical-align: top; }
              th { background: #f1f5f9; font-size: 11px; }
              .number { text-align: right; white-space: nowrap; }
              .totals { width: min(100%, 340px); margin: 16px 0 0 auto; }
              .totals div { display: flex; justify-content: space-between; gap: 20px; padding: 4px 0; }
              .grand-total { border-top: 1px solid #94a3b8; margin-top: 5px; padding-top: 9px !important; font-size: 15px; }
              .balance { font-size: 14px; font-weight: 800; }
              .signoff { display: flex; justify-content: space-between; gap: 40px; margin-top: 52px; }
              .signoff span { width: 45%; border-top: 1px solid #64748b; padding-top: 7px; text-align: center; }
              @media print { body { padding: 0; } .toolbar { display: none; } .sheet { border: 0; padding: 0; } }
              @media (max-width: 600px) { body { padding: 12px; } .sheet { padding: 16px; } header { flex-direction: column; } .doc-title { text-align: left; } }
            </style>
          </head>
          <body>
            <div class="toolbar"><button onclick="window.print()">Print ${title}</button></div>
            <main class="sheet">
              <header>
                <div><h1>WOOP PRINTS</h1><p class="muted">Order and payment record</p></div>
                <div class="doc-title">${title}<p class="muted">${escapeHtml(order.orderNo)}</p></div>
              </header>
              <section class="meta">
                <div><strong>Customer</strong>${escapeHtml(order.customerName)} (${escapeHtml(order.customerType)})</div>
                <div><strong>Order Date</strong>${escapeHtml(formatReadableDate(order.orderDate))}</div>
                <div><strong>Contact</strong>${escapeHtml(order.contactInfo || "—")}</div>
                <div><strong>Deadline</strong>${escapeHtml(formatReadableDate(order.targetDeadline))}</div>
                <div><strong>Address</strong>${escapeHtml(order.customerAddress || "—")}</div>
                <div><strong>Delivery</strong>${escapeHtml(order.deliveryMethod)} · ${escapeHtml(order.deliveryStatus || "For Pickup")}</div>
              </section>
              <h2>Order Items</h2>
              <table>
                <thead><tr><th>Design / Product</th><th>Service</th><th class="number">Qty</th><th class="number">Rate</th><th class="number">Total</th></tr></thead>
                <tbody>${itemRows || '<tr><td colspan="5">No order items.</td></tr>'}</tbody>
              </table>
              <section class="totals">${totals}</section>
              <h2>Payment History</h2>
              <table>
                <thead><tr><th>Date</th><th>Method</th><th>Notes</th><th class="number">Amount</th></tr></thead>
                <tbody>${paymentRows || '<tr><td colspan="4">No payment records.</td></tr>'}</tbody>
              </table>
              ${docType === "receipt" ? '<div class="signoff"><span>Received By</span><span>Authorized Signature</span></div>' : ""}
            </main>
          </body>
        </html>`);
      printWindow.document.close();
    } catch (error: unknown) {
      printWindow.close();
      setSubmitFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "An error occurred while creating the invoice or receipt.",
      });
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

    setEditingOrderId(null);
    setOrderNo(generateOrderNoFromDate(now));
    setOrderDate(today);
    setTargetDeadline(today);
    setIsRush(false);

    setCustomerName("");
    setCustomerType("Individual");
    setContactInfo("");
    setCustomerEmail("");
    setCustomerFacebook("");
    setCustomerAddress("");
    setCustomerMode("existing");
    setSelectedCustomerId("");
    setDeliveryMethod("Store Pickup");
    setDeliveryAddress("");

    setItems([createEmptyItem(1, seed)]);
    setExpandedItemId(null);
    setItemTabs({});
    setCsvFeedback(null);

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

  const closeOrderModal = () => {
    const key = editingOrderId ? `edit:${editingOrderId}` : "new";
    orderDrafts.current.set(key, () => {
      setEditingOrderId(editingOrderId);
      setOrderNo(orderNo);
      setOrderDate(orderDate);
      setTargetDeadline(targetDeadline);
      setIsRush(isRush);
      setCustomerMode(customerMode);
      setSelectedCustomerId(selectedCustomerId);
      setCustomerName(customerName);
      setCustomerType(customerType);
      setContactInfo(contactInfo);
      setCustomerEmail(customerEmail);
      setCustomerFacebook(customerFacebook);
      setCustomerAddress(customerAddress);
      setDeliveryMethod(deliveryMethod);
      setDeliveryAddress(deliveryAddress);
      setItems(items);
      setExpandedItemId(expandedItemId);
      setItemTabs(itemTabs);
      setDesignLink(designLink);
      setArtworkStatus(artworkStatus);
      setApprovalStatus(approvalStatus);
      setApprovalDate(approvalDate);
      setApprovedBy(approvedBy);
      setProofVersion(proofVersion);
      setCustomerNotes(customerNotes);
      setInternalNotes(internalNotes);
      setExtrasAmount(extrasAmount);
      setRushFee(rushFee);
      setDiscountAmount(discountAmount);
      setDeliveryFee(deliveryFee);
      setAlreadyPaid(alreadyPaid);
      setAmountPaidNow(amountPaidNow);
      setPaymentMethod(paymentMethod);
      setSalesChannel(salesChannel);
      setCreatedBy(createdBy);
      setProductionStatus(productionStatus);
      setDeliveryStatus(deliveryStatus);
      setCreatedDateLabel(createdDateLabel);
      setCreatedTimeLabel(createdTimeLabel);
    });
    setActiveKind(null);
    setEditingOrderId(null);
    setSubmitFeedback(null);
  };

  const openOrderModal = () => {
    const restoreDraft = orderDrafts.current.get("new");
    if (restoreDraft) restoreDraft();
    else resetOrderForm();
    setSubmitFeedback(null);
    setActiveKind("combined");
  };

  const openOrderForEdit = async (order: OrderRecord) => {
    setSubmitFeedback(null);
    try {
      const res = await fetch(`/api/orders/${order.id}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok || !data.order) {
        throw new Error(data.error || "Could not load the order for editing.");
      }

      const fullOrder = data.order as OrderRecord;
      const restoreDraft = orderDrafts.current.get(`edit:${fullOrder.id}`);
      if (restoreDraft) {
        restoreDraft();
        syncOrderIntoList(fullOrder);
        setActiveActionModal(null);
        setActiveKind(fullOrder.orderKind);
        return;
      }
      const editItems = fullOrder.items.map((item) => {
        const sizes = createEmptyJerseyDetails().sizes;
        for (const part of (item.sizes || "").split(",")) {
          const [rawSize, rawQuantity] = part.split(":");
          const size = normalizeSizeToken(rawSize || "");
          const quantity = Number((rawQuantity || "").trim());
          if (size && Number.isFinite(quantity) && quantity > 0) {
            sizes[size] = String(quantity);
          }
        }

        const customOptions = (item.customization || "")
          .split(",")
          .map((option) => option.trim().toLowerCase());
        const playerListParts = (item.playerList || "")
          .split("·")
          .map((part) => part.trim())
          .filter(Boolean);
        const playerListLink =
          playerListParts.find((part) => /^https?:\/\//i.test(part)) || "";

        return {
          id: item.id,
          productId: item.productId || "",
          designBatch: item.designBatch,
          productName: item.productName,
          serviceType: item.serviceType,
          details: item.details,
          length: item.length == null ? "" : String(item.length),
          width: item.width == null ? "" : String(item.width),
          dimensionUnit: item.dimensionUnit || "ft",
          qty: String(item.qty),
          rate: String(item.rate),
          artworkImage: item.artworkImage || "",
          jerseyDetails: normalizeJerseyDetails({
            enabled: Boolean(
              item.jerseyType ||
                item.sizes ||
                item.customization ||
                item.customJersey
            ),
            jerseyType: item.jerseyType || "Full Sublimation",
            fabric: item.fabric || "",
            setType: item.setType || "",
            gender: item.gender || "",
            designType: item.designType || "",
            playerListLink,
            playerListFileName: playerListParts
              .filter((part) => part !== playerListLink)
              .join(" · "),
            sizes,
            customName: customOptions.includes("name"),
            customNumber: customOptions.includes("number"),
            customLogo: customOptions.includes("logo"),
            customJersey: Boolean(item.customJersey),
            customJerseyEntries: item.customJerseyEntries || [],
          }),
        };
      });

      setEditingOrderId(fullOrder.id);
      setOrderNo(fullOrder.orderNo);
      setOrderDate(fullOrder.orderDate.slice(0, 10));
      setTargetDeadline(fullOrder.targetDeadline.slice(0, 10));
      setIsRush(fullOrder.isRush);
      setCustomerMode("new");
      setSelectedCustomerId("");
      setCustomerName(fullOrder.customerName);
      setCustomerType(fullOrder.customerType);
      setContactInfo(fullOrder.contactInfo);
      setCustomerEmail(fullOrder.customerEmail || "");
      setCustomerFacebook(fullOrder.customerFacebook || "");
      setCustomerAddress(fullOrder.customerAddress);
      setDeliveryMethod(fullOrder.deliveryMethod);
      setDeliveryAddress(fullOrder.deliveryAddress);
      setItems(editItems.length > 0 ? editItems : [createEmptyItem()]);
      setExpandedItemId(null);
      setItemTabs({});
      setDesignLink(fullOrder.designLink || "");
      setArtworkStatus(fullOrder.artworkStatus || "No Artwork Yet");
      setApprovalStatus(fullOrder.approvalStatus || "Pending Approval");
      setApprovalDate(fullOrder.approvalDate?.slice(0, 10) || "");
      setApprovedBy(fullOrder.approvedBy || "");
      setProofVersion(fullOrder.proofVersion || "V1");
      setCustomerNotes(fullOrder.customerNotes || "");
      setInternalNotes(fullOrder.internalNotes || "");
      setExtrasAmount(String(fullOrder.extrasAmount || 0));
      setRushFee(String(fullOrder.rushFee || 0));
      setDiscountAmount(String(fullOrder.discountAmount || 0));
      setDeliveryFee(String(fullOrder.deliveryFee || 0));
      setAlreadyPaid(String(fullOrder.totalPaid ?? fullOrder.alreadyPaid ?? 0));
      setAmountPaidNow("0");
      setPaymentMethod(fullOrder.paymentMethod || "Cash");
      setSalesChannel(fullOrder.salesChannel || "In-store");
      setCreatedBy(fullOrder.createdBy || "Staff A");
      setProductionStatus(fullOrder.productionStatus || "Pending");
      setDeliveryStatus(fullOrder.deliveryStatus || "For Pickup");
      syncOrderIntoList(fullOrder);
      setSubmitFeedback(null);
      setActiveActionModal(null);
      setActiveKind(fullOrder.orderKind);
    } catch (error: unknown) {
      setSubmitFeedback({
        type: "error",
        message:
          error instanceof Error
            ? error.message
            : "An error occurred while loading the order for editing.",
      });
    }
  };

  const handleCustomerModeChange = (mode: "existing" | "new") => {
    setCustomerMode(mode);
    setSelectedCustomerId("");
    setCustomerName("");
    setCustomerType("Individual");
    setContactInfo("");
    setCustomerEmail("");
    setCustomerFacebook("");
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
      setCustomerEmail("");
      setCustomerFacebook("");
      setCustomerAddress("");
      return;
    }

    const contactInfo =
      customer.contactInfo === "—" ? "" : customer.contactInfo;
    const address = customer.address === "—" ? "" : customer.address;
    setCustomerName(customer.clientName);
    setCustomerType(customer.customerType || "Individual");
    setContactInfo(contactInfo);
    setCustomerEmail(customer.email || "");
    setCustomerFacebook(customer.facebook || "");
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
    setActiveKind("combined");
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
            enabled: currentJersey.customJersey || isJerseyProductOrService(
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
    field: "jerseyType" | "fabric" | "setType" | "gender" | "designType" | "playerListLink" | "playerListFileName",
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

  const handleImportPlayerList = async (
    itemId: string,
    file: File | undefined
  ) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv") || file.size > 1024 * 1024) {
      setCsvFeedback({ itemId, type: "error", message: "Choose a CSV file no larger than 1 MB." });
      return;
    }
    setSubmitting(true);
    try {
      const players = parsePlayerListCsv(await file.text());
      if (!window.confirm(
        `Import ${players.length} players? This replaces this item's player list and sets its size breakdown and quantity from the CSV.`
      )) return;
      const sizes = createEmptyJerseyDetails().sizes;
      for (const player of players) {
        const size = normalizeSizeToken(player.size);
        if (size) sizes[size] = String(Number(sizes[size]) + 1);
      }
      setItems((prev) => prev.map((row) => row.id !== itemId ? row : {
        ...row,
        qty: String(players.length),
        jerseyDetails: {
          ...normalizeJerseyDetails(row.jerseyDetails, true),
          enabled: true,
          customJersey: true,
          sizes,
          customJerseyEntries: players.map((player) => ({
            ...createEmptyCustomJerseyEntry(),
            ...player,
          })),
        },
      }));
      setPlayerPages((prev) => ({ ...prev, [itemId]: 0 }));
      setCsvFeedback({ itemId, type: "success", message: `Imported ${players.length} players. Save the order to keep them.` });
    } catch (error) {
      setCsvFeedback({
        itemId,
        type: "error",
        message: error instanceof Error ? error.message : "Could not read the CSV file.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleItemArtwork = async (itemId: string, file: File | undefined) => {
    if (!file) return;
    setSubmitting(true);
    try {
      if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
        throw new Error("Choose a PNG, JPG, or WEBP image.");
      }
      const prepared = await prepareArtworkImage(file);
      handleUpdateItem(itemId, "artworkImage", await readFileAsDataUrl(prepared));
      setSubmitFeedback({ type: "success", message: "Artwork added. Save the order to keep it." });
    } catch (error) {
      setSubmitFeedback({
        type: "error",
        message: error instanceof Error ? error.message : "Could not read the artwork image.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddItem = () => {
    const seed = String(Date.now());
    const newItem = createEmptyItem(items.length + 1, seed);
    setItems((prev) => [...prev, newItem]);
    setExpandedItemId(newItem.id);
  };

  const handleCopyItem = (item: OrderLineItemDraft) => {
    const newItemId = createDraftId("item");
    const jersey = normalizeJerseyDetails(item.jerseyDetails);
    const copiedEntries = jersey.customJerseyEntries.map((entry) => ({
      ...entry,
      id: createDraftId("custom-jersey"),
    }));
    setItems((prev) => [...prev, {
      ...item,
      id: newItemId,
      jerseyDetails: {
        ...jersey,
        sizes: { ...jersey.sizes },
        customJerseyEntries: copiedEntries,
      },
    }]);
    setExpandedItemId(newItemId);
  };

  const handleRemoveItem = (itemId: string) => {
    if (expandedItemId === itemId) setExpandedItemId(null);
    setItems((prev) =>
      prev.length <= 1 ? prev : prev.filter((row) => row.id !== itemId)
    );
  };

  const displayedOrders = useMemo(
    () => filterOrdersByStatusAndType(orders, productionStatusFilter, orderTypeFilter),
    [orders, productionStatusFilter, orderTypeFilter]
  );

  const summaryStats = useMemo(() => {
    const activeOrders = displayedOrders.filter((o) => o.orderStatus === "Active");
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
  }, [displayedOrders]);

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

  const printOrderSummary = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setSubmitFeedback({ type: "error", message: "Allow pop-ups or new tabs to print the order summary." });
      return;
    }
    const rows = items.map((item) => {
      const qty = Math.max(0, Number(item.qty) || 0);
      const rate = Math.max(0, Number(item.rate) || 0);
      return `<tr><td>${escapeHtml(item.productName || item.designBatch || "New item")}</td><td>${qty}</td><td>${formatPeso(rate)}</td><td>${formatPeso(qty * rate)}</td></tr>`;
    }).join("");
    printWindow.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Order Summary</title><style>
      body{font:14px Arial,sans-serif;color:#0f172a;max-width:800px;margin:32px auto;padding:0 16px}
      table{border-collapse:collapse;width:100%;margin:20px 0}th,td{border:1px solid #cbd5e1;padding:8px;text-align:left}
      .total{margin-left:auto;max-width:320px}.total p{display:flex;justify-content:space-between}
      @media print{button{display:none}}
    </style></head><body><button onclick="window.print()">Print</button><h1>Order Summary</h1>
      <p>Current form values; changes are not saved until the order is saved.</p>
      <p><strong>Customer:</strong> ${escapeHtml(customerName || "—")} &nbsp; <strong>Order:</strong> ${escapeHtml(orderNo || "—")}</p>
      <table><thead><tr><th>Product</th><th>Qty</th><th>Rate</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="total"><p><span>Subtotal</span><strong>${formatPeso(computedTotals.subtotal)}</strong></p>
      <p><span>Extras</span><span>${formatPeso(Math.max(0, Number(extrasAmount) || 0))}</span></p>
      <p><span>Rush Fee</span><span>${formatPeso(Math.max(0, Number(rushFee) || 0))}</span></p>
      <p><span>Delivery Fee</span><span>${formatPeso(Math.max(0, Number(deliveryFee) || 0))}</span></p>
      <p><span>Discount</span><span>-${formatPeso(Math.max(0, Number(discountAmount) || 0))}</span></p>
      <p><strong>Grand Total</strong><strong>${formatPeso(computedTotals.grandTotal)}</strong></p>
      <p><strong>Balance</strong><strong>${formatPeso(computedTotals.balance)}</strong></p></div></body></html>`);
    printWindow.document.close();
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !activeKind ||
      !customerName.trim() ||
      (customerMode === "existing" &&
        !selectedCustomerId &&
        !editingOrderId)
    ) {
      setSubmitFeedback({
        type: "error",
        message:
          customerMode === "existing"
            ? "Select an existing customer or choose New Customer."
            : "Enter the customer name before saving the order.",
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
        entries.some((entry) => {
          const nameRequired = jersey.customName && !entry.jerseyName.trim();
          const numberRequired = jersey.customNumber && !entry.jerseyNumber.trim();
          const sizeRequired = !entry.size.trim();
          return nameRequired || numberRequired || sizeRequired;
        })
      );
    });
    if (hasIncompleteCustomJerseyEntry) {
      setSubmitFeedback({
        type: "error",
        message:
          "Enter the jersey name, jersey number, and size for each custom jersey before saving.",
      });
      return;
    }

    setSubmitting(true);
    setSubmitFeedback(null);
    try {
      const payload = {
        orderNo: orderNo.trim().toUpperCase(),
        orderKind: activeKind,
        orderDate,
        targetDeadline,
        isRush,
        customerName: customerName.trim(),
        customerType,
        contactInfo: contactInfo.trim(),
        customerEmail: customerEmail.trim(),
        customerFacebook: customerFacebook.trim(),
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
        amountPaidNow: editingOrderId
          ? 0
          : Math.max(0, Number(amountPaidNow) || 0),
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
            id: row.id,
            productId: row.productId || null,
            designBatch: row.designBatch.trim() || "Design A",
            productName: row.productName.trim(),
            serviceType:
              row.serviceType.trim() || (jd.enabled ? jd.jerseyType : ""),
            details: row.details.trim(),
            length: row.length,
            width: row.width,
            dimensionUnit: row.dimensionUnit,
            qty: Math.max(0.001, Number(row.qty) || 1),
            rate: Math.max(0, Number(row.rate) || 0),
            jerseyType: jd.enabled ? jd.jerseyType : undefined,
            fabric: jd.enabled ? jd.fabric : undefined,
            setType: jd.enabled ? jd.setType : undefined,
            gender: jd.enabled ? jd.gender : undefined,
            designType: jd.enabled ? jd.designType : undefined,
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
      };
      const res = await fetch(
        editingOrderId ? `/api/orders/${editingOrderId}` : "/api/orders",
        {
          method: editingOrderId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            editingOrderId
              ? { ...payload, action: "update_order" }
              : payload
          ),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        setSubmitFeedback({
          type: "error",
          message: data.error || "The order could not be saved.",
        });
        return;
      }

      if (data.order) {
        if (editingOrderId) {
          syncOrderIntoList(data.order);
        } else {
          setOrders((prev) => [data.order, ...prev]);
        }
        const savedCustomer: CustomerOption = {
          id: String(data.order.id),
          clientName: String(data.order.customerName || customerName.trim()),
          customerType: String(data.order.customerType || customerType),
          contactInfo: String(data.order.contactInfo || contactInfo.trim()),
          email: String(data.order.customerEmail || customerEmail.trim()),
          facebook: String(data.order.customerFacebook || customerFacebook.trim()),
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
      orderDrafts.current.delete(editingOrderId ? `edit:${editingOrderId}` : "new");
      resetOrderForm();
      setActiveKind(null);
      setEditingOrderId(null);
      setSubmitFeedback({
        type: "success",
        message:
          data.message ||
          (editingOrderId
            ? `Order ${data.order?.orderNo || orderNo} was updated.`
            : `Order ${data.order?.orderNo || orderNo} was saved for ${customerName.trim()}.`),
      });
    } catch {
      setSubmitFeedback({
        type: "error",
        message: "An error occurred while saving the order.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const modalTitle = editingOrderId
    ? `Edit Order ${orderNo}`
    : "Create New Order";

  const modalBanner = editingOrderId
    ? "Update order details and line items"
    : "Combined order · Multiple items and designs";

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
              {displayedOrders.length} unique master orders · cancelled orders are locked
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={openOrderModal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Combined Order</span>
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

        <div className="lg:col-span-3">
          <label htmlFor="production-status-filter" className={fieldLabelCls}>Production Status</label>
          <select
            id="production-status-filter"
            value={productionStatusFilter}
            onChange={(e) => setProductionStatusFilter(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="">All Production Statuses</option>
            {PRODUCTION_STATUS_OPTIONS.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label htmlFor="order-type-filter" className={fieldLabelCls}>Order Type</label>
          <select
            id="order-type-filter"
            value={orderTypeFilter}
            onChange={(e) => {
              const value = e.target.value;
              if (value === "all" || value === "regular" || value === "rush") setOrderTypeFilter(value);
            }}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            <option value="all">All Order Types</option>
            <option value="regular">Regular</option>
            <option value="rush">Rush</option>
          </select>
        </div>

        <div className="lg:col-span-3">
          <label className={fieldLabelCls}>From</label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs text-slate-900 transition focus:border-blue-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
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
            ) : displayedOrders.length === 0 ? (
              <tbody>
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    No orders found. Click Combined Order to
                    create one.
                  </td>
                </tr>
              </tbody>
            ) : (
              <tbody className="divide-y divide-slate-100">
                {displayedOrders.map((ord) => {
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
                            onClick={() => void openOrderForEdit(ord)}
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
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-2 backdrop-blur-xs sm:items-center sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] min-w-0 w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:max-h-[92vh]">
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

            <div className="min-w-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto bg-slate-50/60 px-3 py-5 text-xs sm:px-6">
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
                          <div className="min-w-0 space-y-1">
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
                                <div className="mt-2 w-full min-w-0 max-w-full overflow-x-auto rounded-lg border border-slate-200 bg-white">
                                  <div className="border-b border-slate-200 bg-slate-900 px-2.5 py-1.5 text-[10px] font-bold text-white">
                                    PLAYER LAYOUT MASTERLIST ·{" "}
                                    {
                                      getPlayerLayoutSummary(it.playerLayout)
                                        .totalPlayers
                                    }{" "}
                                    PLAYERS
                                  </div>
                                  <table className="w-full min-w-[640px] border-collapse text-[10px] lg:min-w-[900px]">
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
                              className="block h-auto max-h-48 max-w-full rounded-lg border border-slate-200 bg-white object-contain"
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

      {activeActionModal === "payments" && selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Payments · {selectedOrder.orderNo}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedOrder.customerName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                aria-label="Close payments"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto bg-slate-50/60 px-6 py-5 text-xs">
              {submitFeedback && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                    submitFeedback.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {submitFeedback.message}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Grand Total
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-900">
                    {formatPeso(selectedOrder.grandTotal)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Paid
                  </div>
                  <div className="mt-1 text-sm font-bold text-emerald-700">
                    {formatPeso(selectedOrder.totalPaid || 0)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <div className="text-[11px] font-semibold text-slate-500">
                    Balance
                  </div>
                  <div className="mt-1 text-sm font-bold text-rose-700">
                    {formatPeso(selectedOrder.balance)}
                  </div>
                </div>
              </div>

              <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-900">
                  Payment History
                </div>
                {selectedOrder.payments && selectedOrder.payments.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[600px] text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] font-semibold text-slate-500">
                        <tr>
                          <th className="px-4 py-2.5">Date</th>
                          <th className="px-4 py-2.5">Method</th>
                          <th className="px-4 py-2.5">Notes</th>
                          <th className="px-4 py-2.5">Recorded By</th>
                          <th className="px-4 py-2.5 text-right">Amount</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedOrder.payments.map((payment) => (
                          <tr key={payment.id}>
                            <td className="whitespace-nowrap px-4 py-2.5">
                              {payment.paymentDate}
                            </td>
                            <td className="px-4 py-2.5">
                              {payment.paymentMethod}
                            </td>
                            <td className="px-4 py-2.5">
                              {payment.notes || "—"}
                            </td>
                            <td className="px-4 py-2.5">
                              {payment.createdBy}
                            </td>
                            <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-slate-900">
                              {formatPeso(payment.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="px-4 py-6 text-center text-xs text-slate-400">
                    No payment records yet.
                  </div>
                )}
              </section>

              <form
                id="payment-form"
                onSubmit={handleSavePayment}
                className="space-y-3 rounded-xl border border-slate-200 bg-white p-4"
              >
                <h4 className="text-xs font-bold text-slate-900">
                  Record a Payment
                </h4>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                      required
                      min="0.01"
                      step="0.01"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      className={inputCls}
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
                  <div>
                    <label className={fieldLabelCls}>Notes</label>
                    <input
                      type="text"
                      value={payNotes}
                      onChange={(e) => setPayNotes(e.target.value)}
                      placeholder="Optional payment note"
                      className={inputCls}
                    />
                  </div>
                </div>
              </form>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setActiveActionModal(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void openPrintableDocument(selectedOrder, "invoice")
                  }
                  className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  Invoice
                </button>
                <button
                  type="submit"
                  form="payment-form"
                  disabled={submitting}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting ? "Saving Payment..." : "Record Payment"}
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

              {submitFeedback?.code === "LEGACY_RECONCILIATION_REQUIRED" && (
                <button type="button" disabled={submitting}
                  onClick={handleReconcileProductionStock}
                  className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-semibold text-rose-800 disabled:opacity-50">
                  Mark Stock Reconciled
                </button>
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
        <div className="fixed inset-0 z-50 bg-slate-950/60">
          <div role="dialog" aria-modal="true" aria-labelledby="create-order-title" className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="rounded-lg bg-blue-600 p-2 text-white"><ClipboardList className="h-5 w-5" /></span>
                <div>
                <h3 id="create-order-title" className="text-base font-bold text-slate-900">
                  {modalTitle}
                </h3>
                <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                  {editingOrderId ? modalBanner : "Staff Order Entry · Multiple Products in One Order"}
                </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeOrderModal}
                disabled={submitting}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Back to Orders
              </button>
            </div>

            <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12 lg:items-start lg:gap-3 lg:p-3">
            <form
              id="create-order-form"
              onSubmit={handleSaveOrder}
              onInvalidCapture={(event) => {
                (event.target as HTMLElement).closest("details")?.setAttribute("open", "");
                const itemId = (event.target as HTMLElement).closest<HTMLElement>("[data-order-item-id]")?.dataset.orderItemId;
                if (itemId) {
                  setExpandedItemId(itemId);
                  setItemTabs((prev) => ({ ...prev, [itemId]: "specifications" }));
                  setSubmitFeedback({ type: "error", message: "Check the highlighted item details before saving." });
                }
              }}
              className="flex min-w-0 flex-col gap-3 p-3 text-xs lg:col-span-8 lg:p-0"
            >
              {submitFeedback && (
                <div
                  className={`-order-1 flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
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
              <section className="order-2 space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-8 items-center justify-center rounded-md bg-blue-600 font-bold text-white">
                    02
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">
                    Order Information
                  </h4>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <label><span className={fieldLabelCls}>Order Source</span><select value={salesChannel} onChange={(e) => setSalesChannel(e.target.value)} className={inputCls}>{SALES_CHANNEL_OPTIONS.map((channel) => <option key={channel} value={channel}>{channel}</option>)}</select></label>
                  <label><span className={fieldLabelCls}>Order Type</span><select value={isRush ? "Rush" : "Regular"} onChange={(e) => setIsRush(e.target.value === "Rush")} className={inputCls}><option>Regular</option><option>Rush</option></select></label>
                  <label><span className={fieldLabelCls}>Target Release Date</span><input type="date" value={targetDeadline} onChange={(e) => setTargetDeadline(e.target.value)} className={inputCls} /></label>
                  <label><span className={fieldLabelCls}>Order Taken By</span><select value={createdBy} onChange={(e) => setCreatedBy(e.target.value)} disabled={Boolean(editingOrderId)} className={inputCls}>{ORDER_TAKEN_BY_OPTIONS.map((staff) => <option key={staff} value={staff}>{staff}</option>)}</select></label>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                </div>
              </section>

              {/* Section B — Customer */}
              <section className="order-1 space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-8 items-center justify-center rounded-md bg-blue-600 font-bold text-white">
                    01
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">
                    Customer Information
                  </h4>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleCustomerModeChange("existing")}
                    className={`rounded-lg border-2 px-3 py-2 text-xs font-bold transition ${
                      customerMode === "existing"
                        ? "border-blue-600 bg-blue-600 text-white shadow-sm"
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
                        ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    + New Customer
                  </button>
                </div>
                {customerMode === "existing" && (
                  <div className="space-y-2">
                    <label className="relative block">
                      <span className="sr-only">Search customers</span>
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input type="search" value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} placeholder="Search by customer name, contact number, or organization..." className={`${inputCls} pl-9`} />
                    </label>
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
                      {customers.filter((customer) => customer.id === selectedCustomerId || [customer.clientName, customer.contactInfo, customer.email, customer.facebook, customer.address].some((value) => (value || "").toLowerCase().includes(customerSearch.toLowerCase().trim()))).map((customer) => (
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
                        No customer records yet. Choose New Customer to continue.
                      </p>
                    )}
                  </div>
                )}
                {customerMode === "existing" && customerName && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-indigo-100 bg-indigo-50/70 p-3">
                    <UserCheck className="h-5 w-5 text-blue-700" />
                    <strong className="text-slate-900">{customerName}</strong>
                    {selectedCustomerId && <span className="rounded bg-indigo-100 px-2 py-0.5 font-semibold text-indigo-800">{selectedCustomerId}</span>}
                    <span className="text-slate-600">{contactInfo}</span>
                    <span className="text-slate-600">{customerEmail}</span>
                    <span className="text-slate-600">{customerFacebook}</span>
                    <span className="text-slate-600">{customerType}</span>
                    <span className="text-slate-600">{customerAddress}</span>
                  </div>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="relative">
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
                      <>
                        <input
                          type="text"
                          required
                          value={customerName}
                          onChange={(e) => {
                            setCustomerName(e.target.value);
                            if (selectedCustomerId) setSelectedCustomerId("");
                          }}
                          placeholder="Full name or team"
                          className={`${inputCls} border-2 border-emerald-200`}
                        />
                        {customerName.trim().length > 0 &&
                          suggestedCustomers.length > 0 &&
                          !selectedCustomerId && (
                          <ul className="absolute z-20 mt-1 w-full max-h-60 overflow-auto rounded-xl border border-slate-200 bg-white shadow-lg ring-1 ring-slate-900/5">
                            {suggestedCustomers.slice(0, 8).map((c) => (
                              <li key={c.id}>
                                <button
                                  type="button"
                                  onClick={() => handleSelectExistingCustomer(c.id)}
                                  className="w-full flex items-center gap-2 px-3 py-2 text-sm text-left hover:bg-blue-50"
                                >
                                  <span className="font-semibold text-slate-900">
                                    {c.clientName}
                                  </span>
                                  {c.contactInfo && c.contactInfo !== "—" ? (
                                    <span className="text-[11px] text-slate-500">
                                      · {c.contactInfo}
                                    </span>
                                  ) : null}
                                </button>
                              </li>
                            ))}
                          </ul>
                        )}
                        {selectedCustomerId && (
                          <p className="mt-1 text-[11px] text-blue-700">
                            Existing customer matched — details pre-filled.
                          </p>
                        )}
                      </>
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
                    <label className={fieldLabelCls}>Contact Number / Existing Contact</label>
                    <input
                      type="tel"
                      maxLength={160}
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      placeholder="Contact number"
                      readOnly={customerMode === "existing"}
                      className={`${inputCls} border-2 border-slate-200 read-only:bg-slate-100`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label>
                    <span className={fieldLabelCls}>Email</span>
                    <input type="email" maxLength={255} value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="Email address" readOnly={customerMode === "existing"} className={`${inputCls} read-only:bg-slate-100`} />
                  </label>
                  <label>
                    <span className={fieldLabelCls}>Facebook</span>
                    <input type="text" maxLength={255} value={customerFacebook} onChange={(e) => setCustomerFacebook(e.target.value)}
                      placeholder="Facebook name or link" readOnly={customerMode === "existing"} className={`${inputCls} read-only:bg-slate-100`} />
                  </label>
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
              <section className="order-3 space-y-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-8 items-center justify-center rounded-md bg-blue-600 font-bold text-white">
                    03
                  </span>
                  <h4 className="text-sm font-bold text-slate-900">
                    Order Items
                  </h4>
                  <span className="text-[11px] text-slate-500">{items.length} {items.length === 1 ? "item" : "items"}</span>
                  <button type="button" onClick={handleAddItem}
                    className="ml-auto inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                    <Plus className="h-3.5 w-3.5" /> Add Product
                  </button>
                </div>

                <div className="space-y-3">
                  {items.map((row, index) => {
                    const jd = normalizeJerseyDetails(row.jerseyDetails);
                    const lineTotal =
                      Math.max(0, Number(row.qty) || 0) *
                      Math.max(0, Number(row.rate) || 0);
                    const expanded = expandedItemId === null ? index === 0 : expandedItemId === row.id;
                    const activeTab = itemTabs[row.id] || "specifications";
                    const playerPageCount = Math.max(1, Math.ceil(jd.customJerseyEntries.length / 5));
                    const playerPage = Math.min(playerPages[row.id] || 0, playerPageCount - 1);
                    const sizeTotal = SIZE_KEYS.reduce((sum, size) => sum + Math.max(0, Number(jd.sizes[size]) || 0), 0);
                    const players = jd.customJerseyEntries.filter(
                      (entry) => entry.jerseyName.trim() || entry.jerseyNumber.trim() || entry.size.trim()
                    );
                    const playerSizes = SIZE_KEYS.map((size) =>
                      players.filter((entry) => normalizeSizeToken(entry.size) === size).length
                    );
                    const playersMatch = jd.customJersey && players.length > 0 &&
                      players.every((entry) => entry.jerseyName.trim() && entry.jerseyNumber.trim() && normalizeSizeToken(entry.size)) &&
                      players.length === Number(row.qty) && players.length === sizeTotal &&
                      SIZE_KEYS.every((size, sizeIndex) => Number(jd.sizes[size] || 0) === playerSizes[sizeIndex]);

                    return (
                      <div
                        key={row.id}
                        data-order-item-id={row.id}
                        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-indigo-50 border border-indigo-100 rounded-xl p-3">
                          <div className="flex items-center gap-3">
                            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-100 text-indigo-700">
                              <Shirt className="h-4 w-4" />
                            </span>
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="inline-flex items-center rounded-md bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                                  ITEM {String(index + 1).padStart(2, "0")}
                                </span>
                                <span className="text-base font-semibold text-slate-900">
                                  {row.productName || row.designBatch || "New item / design"}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 leading-tight">
                                {row.designBatch || "Design A"}
                                {jd.enabled && ` · ${formatJerseySizesSummary(jd.sizes)}`}
                              </p>
                            </div>
                          </div>
                          <div className="hidden items-center gap-2 text-right sm:flex">
                            <div className="text-slate-600">
                              <div className="text-xs font-medium text-slate-900">
                                Qty: {row.qty} pcs
                              </div>
                              <div className="text-xs font-medium text-slate-900">
                                {formatPeso(Number(row.rate))}/pc
                              </div>
                            </div>
                            <div className="text-sm font-bold text-indigo-700">
                              {formatPeso(lineTotal)}
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setExpandedItemId(expanded ? "" : row.id)}
                              aria-label={`${expanded ? "Collapse" : "Expand"} item ${index + 1}`}
                              aria-expanded={expanded}
                              className="rounded-lg p-1.5 text-indigo-600 hover:bg-indigo-100 transition"
                            >
                              {expanded ? (
                                <ChevronUp className="h-4 w-4" />
                              ) : (
                                <ChevronDown className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopyItem(row)}
                              aria-label={`Copy item ${index + 1}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                            >
                              <Copy className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(row.id)}
                              disabled={items.length === 1}
                              aria-label={`Remove item ${index + 1}`}
                              className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50 hover:text-rose-700 transition disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <div hidden={!expanded} className="space-y-3 mt-3">
                          {/* Tab bar */}
                          <div role="tablist" aria-label={`Item ${index + 1} sections`} className="flex flex-wrap gap-1 border-b border-slate-200 pb-2">
                            {([
                              {
                                key: "specifications",
                                label: "Specifications",
                                icon: <Settings className="h-4 w-4" />,
                              },
                              {
                                key: "artwork",
                                label: "Artwork & Files",
                                icon: <ImagePlus className="h-4 w-4" />,
                                count: row.artworkImage ? 1 : 0,
                              },
                              { key: "pricing", label: "Pricing", icon: <Tag className="h-4 w-4" /> },
                              { key: "notes", label: "Notes", icon: <FileText className="h-4 w-4" /> },
                              {
                                key: "production",
                                label: "Production Card",
                                icon: <ClipboardList className="h-4 w-4" />,
                                isNew: true,
                              },
                            ] as const).map((tab) => {
                              const active = activeTab === tab.key;
                              const count = "count" in tab ? tab.count : 0;
                              const isNew = "isNew" in tab && tab.isNew;
                              return (
                                <button
                                  key={tab.key}
                                  type="button"
                                  role="tab"
                                  aria-selected={active}
                                  onClick={() =>
                                    setItemTabs((prev) => ({ ...prev, [row.id]: tab.key }))
                                  }
                                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border-b-2 transition ${
                                    active
                                      ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                                      : "border-transparent text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                  }`}
                                >
                                  {tab.icon}
                                  <span>{tab.label}</span>
                                  {count > 0 && (
                                    <span className="rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] text-slate-600">
                                      {count}
                                    </span>
                                  )}
                                  {isNew && (
                                    <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                                      NEW
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        <div hidden={activeTab !== "specifications"}>
                        <div className="grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                              {/* Column 1: Product Details */}
                              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
                                <h5 className="mb-2 flex items-center gap-1.5 font-bold text-slate-900">
                                  <Wrench className="h-4 w-4 text-indigo-600" />
                                  Product Details
                                </h5>
                                <div className="space-y-2">
                                  <div className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,1.2fr)] items-center gap-2">
                                    <label className="flex items-center justify-between text-xs font-medium text-slate-700">
                                      <span>Jersey Type</span>
                                      <span className="text-[10px] font-bold text-rose-500">*</span>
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
                                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                                    >
                                      {JERSEY_TYPE_OPTIONS.map((type) => (
                                        <option key={type} value={type}>
                                          {type}
                                        </option>
                                      ))}
                                    </select>
                                  </div>

                                  <div className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,1.2fr)] items-center gap-2">
                                    <label className="flex items-center justify-between text-xs font-medium text-slate-700">
                                      <span>Fabric</span>
                                      <span className="text-[10px] font-bold text-rose-500">*</span>
                                    </label>
                                    <input
                                      type="text"
                                      maxLength={120}
                                      value={jd.fabric}
                                      onChange={(e) =>
                                        handleUpdateJerseyField(
                                          row.id,
                                          "fabric",
                                          e.target.value
                                        )
                                      }
                                      placeholder="e.g. Drift"
                                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                                    />
                                  </div>
                                  <div className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,1.2fr)] items-center gap-2">
                                    <label className="flex items-center justify-between text-xs font-medium text-slate-700">
                                      <span>Set Type</span>
                                      <span className="text-[10px] font-bold text-rose-500">*</span>
                                    </label>
                                    <input
                                      type="text"
                                      maxLength={120}
                                      value={jd.setType}
                                      onChange={(e) =>
                                        handleUpdateJerseyField(
                                          row.id,
                                          "setType",
                                          e.target.value
                                        )
                                      }
                                      placeholder="e.g. Upper + Lower"
                                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                                    />
                                  </div>
                                  <div className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,1.2fr)] items-center gap-2">
                                    <label className="flex items-center justify-between text-xs font-medium text-slate-700">
                                      <span>Gender</span>
                                      <span className="text-[10px] font-bold text-rose-500">*</span>
                                    </label>
                                    <input
                                      type="text"
                                      maxLength={120}
                                      value={jd.gender}
                                      onChange={(e) =>
                                        handleUpdateJerseyField(
                                          row.id,
                                          "gender",
                                          e.target.value
                                        )
                                      }
                                      placeholder="e.g. Unisex"
                                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                                    />
                                  </div>
                                  <div className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,1.2fr)] items-center gap-2">
                                    <label className="flex items-center justify-between text-xs font-medium text-slate-700">
                                      <span>Design Type</span>
                                    </label>
                                    <input
                                      type="text"
                                      maxLength={120}
                                      value={jd.designType}
                                      onChange={(e) =>
                                        handleUpdateJerseyField(
                                          row.id,
                                          "designType",
                                          e.target.value
                                        )
                                      }
                                      placeholder="e.g. Sublimation"
                                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                                    />
                                  </div>
                                  <div className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,1.2fr)] items-center gap-2">
                                    <label className="flex items-center justify-between text-xs font-medium text-slate-700">
                                      <span>Product Name</span>
                                      <span className="text-[10px] font-bold text-rose-500">*</span>
                                    </label>
                                    <input
                                      type="text"
                                      value={row.productName}
                                      onChange={(e) =>
                                        handleUpdateItem(row.id, "productName", e.target.value)
                                      }
                                      placeholder="e.g. Basketball Jersey"
                                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none"
                                    />
                                  </div>

                                  <label className="grid grid-cols-[minmax(90px,0.8fr)_minmax(0,1.2fr)] items-center gap-2">
                                    <span className={fieldLabelCls}>Quantity</span>
                                    <input type="number" min="0" step="0.01" value={row.qty}
                                      onChange={(e) => handleUpdateItem(row.id, "qty", e.target.value)} className={inputCls} />
                                  </label>
                                  <label className="block">
                                    <span className={fieldLabelCls}>Special Instructions</span>
                                    <textarea rows={2} value={row.details}
                                      onChange={(e) => handleUpdateItem(row.id, "details", e.target.value)}
                                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none" />
                                  </label>
                        </div>
                        </div>
                        <div className="min-w-0 space-y-3">
                                  <details className="rounded-lg border border-slate-200 p-2">
                                  <summary className="cursor-pointer font-semibold text-slate-700">Additional Product Details</summary>
                                  <div className="mt-2 space-y-2">
                                  <label className="block">
                                    <span className={fieldLabelCls}>Catalog Product</span>
                                    <select value={row.productId} onChange={(e) => handleSelectCatalogProduct(row.id, e.target.value)} className={inputCls}>
                                      <option value="">— Custom / Manual —</option>
                                      {catalogProducts.map((product) => <option key={product.id} value={product.id}>{product.name} ({formatPeso(product.baseRate)})</option>)}
                                    </select>
                                  </label>
                                  <div className="grid grid-cols-2 gap-3">
                                    <label><span className={fieldLabelCls}>Design / Batch</span><input value={row.designBatch} onChange={(e) => handleUpdateItem(row.id, "designBatch", e.target.value)} className={inputCls} /></label>
                                    <label><span className={fieldLabelCls}>Service / Type</span><input value={row.serviceType} onChange={(e) => handleUpdateItem(row.id, "serviceType", e.target.value)} className={inputCls} /></label>
                                  </div>

                        <div className="grid grid-cols-3 gap-3">
                          <label>
                            <span className={fieldLabelCls}>Length</span>
                            <input type="number" min="0.001" step="any" value={row.length}
                              onChange={(e) => handleUpdateItem(row.id, "length", e.target.value)}
                              className={inputCls} />
                          </label>
                          <label>
                            <span className={fieldLabelCls}>Width</span>
                            <input type="number" min="0.001" step="any" value={row.width}
                              onChange={(e) => handleUpdateItem(row.id, "width", e.target.value)}
                              className={inputCls} />
                          </label>
                          <label>
                            <span className={fieldLabelCls}>Dimension Unit</span>
                            <select value={row.dimensionUnit}
                              onChange={(e) => handleUpdateItem(row.id, "dimensionUnit", e.target.value)}
                              className={inputCls}>
                              <option value="ft">Feet</option>
                              <option value="inch">Inches</option>
                              <option value="cm">Centimeters</option>
                              <option value="m">Meters</option>
                            </select>
                          </label>
                        </div>
                        <div>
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

                                  </div>
                                  </details>
                        {jd.enabled && (
                          <div className="rounded-xl border border-indigo-200/80 bg-white p-3.5">
                            <div className="text-[11px] font-bold tracking-wider text-indigo-900 uppercase">
                              JERSEY DETAILS — {row.designBatch || "Design A"}
                            </div>

                            <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(120px,0.65fr)_minmax(0,1.35fr)]">
                              <section className="rounded-lg border border-slate-200 p-2">
                                <h5 className="mb-2 font-bold text-slate-900">A. Size Breakdown</h5>
                                <table className="w-full text-xs">
                                  <thead className="bg-slate-100 text-slate-600"><tr><th className="p-1 text-left">Size</th><th className="p-1 text-right">Quantity</th></tr></thead>
                                  <tbody>
                                    {SIZE_KEYS.map((size) => (
                                      <tr key={size} className="border-b border-slate-100">
                                        <th className="p-1 text-left font-semibold">{size}</th>
                                        <td className="p-1"><input type="number" min="0" step="1" value={jd.sizes[size]}
                                          aria-label={`${size} quantity`}
                                          onChange={(e) => handleUpdateJerseySize(row.id, size, e.target.value)}
                                          className="h-7 w-full min-w-0 rounded border border-slate-200 px-1 text-right" /></td>
                                      </tr>
                                    ))}
                                  </tbody>
                                  <tfoot className="bg-blue-50 font-bold text-blue-900"><tr><td className="p-1">Total</td><td className="p-1 text-right">{sizeTotal}</td></tr></tfoot>
                                </table>
                              </section>
                              <section className="min-w-0 rounded-lg border border-slate-200 p-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <h5 className="mr-auto font-bold text-slate-900">B. Individual Player List</h5>
                                  <button type="button" onClick={() => {
                                    if (!jd.customJersey) handleToggleCustomJersey(row.id, true);
                                    else handleAddCustomJerseyEntry(row.id);
                                    setPlayerPages((prev) => ({ ...prev, [row.id]: jd.customJersey ? Math.floor(jd.customJerseyEntries.length / 5) : 0 }));
                                  }} disabled={submitting || (jd.customJersey && jd.customJerseyEntries.length >= PLAYER_LAYOUT_ROW_COUNT)}
                                    className="rounded-lg border border-blue-200 px-2 py-1 font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-50">
                                    + Add Player
                                  </button>
                                  <label className="cursor-pointer rounded-lg border border-blue-200 px-2 py-1 font-semibold text-blue-700 hover:bg-blue-50">
                                    Import CSV
                                    <input type="file" accept=".csv,text/csv" className="sr-only" disabled={submitting}
                                      onChange={(e) => {
                                        const file = e.currentTarget.files?.[0];
                                        e.currentTarget.value = "";
                                        void handleImportPlayerList(row.id, file);
                                      }} />
                                  </label>
                                </div>
                                <p className="mt-2 text-[10px] text-slate-500">CSV columns: Player Name, Jersey Number, Size. Maximum {PLAYER_LAYOUT_ROW_COUNT} players per item.</p>
                                {csvFeedback?.itemId === row.id && (
                                  <p role="status" className={`mt-2 rounded-lg p-2 ${csvFeedback.type === "error" ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                                    {csvFeedback.message}
                                  </p>
                                )}
                                {jd.customJersey && jd.customJerseyEntries.length > 0 ? (
                                  <div className="mt-2 overflow-x-auto">
                                    <table className="w-full min-w-[380px] text-left text-xs">
                                      <thead className="bg-slate-100 text-slate-600"><tr><th className="p-1">#</th><th className="p-1">Player Name</th><th className="p-1">No.</th><th className="p-1">Size</th><th className="p-1">Action</th></tr></thead>
                                      <tbody>
                                        {jd.customJerseyEntries.slice(playerPage * 5, playerPage * 5 + 5).map((entry, indexOnPage) => {
                                          const playerIndex = playerPage * 5 + indexOnPage;
                                          return (
                                          <tr key={entry.id} className="border-b border-slate-100">
                                            <td className="p-1">{playerIndex + 1}</td>
                                            <td className="p-1"><input aria-label={`Player ${playerIndex + 1} name`} maxLength={120} value={entry.jerseyName}
                                              onChange={(e) => handleUpdateCustomJerseyEntry(row.id, entry.id, "jerseyName", e.target.value)} className={inputCls} /></td>
                                            <td className="w-16 p-1"><input aria-label={`Player ${playerIndex + 1} number`} maxLength={20} value={entry.jerseyNumber}
                                              onChange={(e) => handleUpdateCustomJerseyEntry(row.id, entry.id, "jerseyNumber", e.target.value)} className={inputCls} /></td>
                                            <td className="w-16 p-1"><input aria-label={`Player ${playerIndex + 1} size`} maxLength={30} value={entry.size}
                                              onChange={(e) => handleUpdateCustomJerseyEntry(row.id, entry.id, "size", e.target.value)} className={inputCls} /></td>
                                            <td className="p-1"><button type="button" onClick={() => handleRemoveCustomJerseyEntry(row.id, entry.id)}
                                              aria-label={`Remove player ${playerIndex + 1}`} className="rounded p-1 text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /></button></td>
                                          </tr>
                                        );})}
                                      </tbody>
                                    </table>
                                  </div>
                                ) : <p className="mt-3 text-slate-500">Add players or import a CSV.</p>}
                                {jd.customJersey && jd.customJerseyEntries.length > 5 && (
                                  <nav aria-label={`Player pages for item ${index + 1}`} className="mt-2 flex flex-wrap items-center gap-1">
                                    <span className="mr-auto text-slate-500">Showing {playerPage * 5 + 1}–{Math.min((playerPage + 1) * 5, jd.customJerseyEntries.length)} of {jd.customJerseyEntries.length}</span>
                                    {Array.from({ length: playerPageCount }, (_, page) => (
                                      <button key={page} type="button" aria-label={`Page ${page + 1}`} aria-current={page === playerPage ? "page" : undefined} onClick={() => setPlayerPages((prev) => ({ ...prev, [row.id]: page }))}
                                        className={`h-7 min-w-7 rounded px-2 font-semibold ${page === playerPage ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{page + 1}</button>
                                    ))}
                                  </nav>
                                )}
                                {jd.customJersey && (
                                  <p className={`mt-2 rounded-lg p-2 font-semibold ${playersMatch ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                                    {playersMatch ? "Player list, sizes, and quantity match." : "Check player details, size breakdown, and order quantity."} ({players.length} players · {sizeTotal} sizes · {row.qty || 0} ordered)
                                  </p>
                                )}
                              </section>
                            </div>
                            <div className="mt-3">
                              <label className={fieldLabelCls}>Player List Link</label>
                              <input type="text" value={jd.playerListLink}
                                onChange={(e) => handleUpdateJerseyField(row.id, "playerListLink", e.target.value)}
                                placeholder="Optional Drive link" className={inputCls} />
                            </div>
                            <div className="mt-3">
                              <div className="mb-1.5 text-[10px] font-bold tracking-wider text-slate-500 uppercase">CUSTOMIZATION</div>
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
                        </div>
                        </div>
                        </div>
                        {activeTab === "artwork" && (
                          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3">
                            <p className="font-semibold text-slate-800">Item artwork</p>
                            <p className="text-slate-500">One PNG, JPG, or WEBP image. Images are saved with the order.</p>
                            {row.artworkImage && (
                              <div className="flex items-center gap-3">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={row.artworkImage} alt={`Artwork for item ${index + 1}`} className="h-20 w-20 rounded-lg border border-slate-200 object-contain" />
                                <button type="button" onClick={() => handleUpdateItem(row.id, "artworkImage", "")}
                                  className="rounded-lg border border-rose-200 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-50">Remove Artwork</button>
                              </div>
                            )}
                            <label className="inline-flex cursor-pointer rounded-lg border border-blue-200 px-3 py-2 font-semibold text-blue-700 hover:bg-blue-50">
                              {row.artworkImage ? "Replace Image" : "Choose Image"}
                              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" disabled={submitting}
                                onChange={(e) => {
                                  const file = e.currentTarget.files?.[0];
                                  e.currentTarget.value = "";
                                  void handleItemArtwork(row.id, file);
                                }} />
                            </label>
                          </div>
                        )}
                        {activeTab === "pricing" && (
                          <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3 sm:grid-cols-3">
                            <label><span className={fieldLabelCls}>Quantity</span><input type="number" min="0" step="0.01" value={row.qty}
                              onChange={(e) => handleUpdateItem(row.id, "qty", e.target.value)} className={inputCls} /></label>
                            <label><span className={fieldLabelCls}>Rate ₱</span><input type="number" min="0" step="0.01" value={row.rate}
                              onChange={(e) => handleUpdateItem(row.id, "rate", e.target.value)} className={inputCls} /></label>
                            <div><span className={fieldLabelCls}>Line Total</span><div className={readonlyBoxCls}>{formatPeso(lineTotal)}</div></div>
                          </div>
                        )}
                        {activeTab === "notes" && (
                          <label className="block rounded-xl border border-slate-200 bg-white p-3">
                            <span className={fieldLabelCls}>Item Notes / Special Instructions</span>
                            <textarea rows={3} value={row.details} onChange={(e) => handleUpdateItem(row.id, "details", e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none" />
                          </label>
                        )}
                        {activeTab === "production" && (
                          <div className="rounded-xl border border-slate-200 bg-white p-3 text-slate-600">
                            Save the order, then open its job card from Order Monitoring to manage production and the player masterlist.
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
                      </div>
                    );
                  })}
                </div>

              </section>

              {/* Section D — Artwork & Notes */}
              <section className="order-4 space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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

              {/* Section F — System */}
              <section className="order-6 space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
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
                      disabled={Boolean(editingOrderId)}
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
                      disabled={Boolean(editingOrderId)}
                      className={inputCls}
                    >
                      {PRODUCTION_STATUS_OPTIONS.filter((status) =>
                        editingOrderId || !["In Production", "QC", "Ready", "Released"].includes(status)
                      ).map((status) => (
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

            <aside aria-label="Order summary and payment" className="min-w-0 space-y-3 px-3 pb-3 text-xs lg:sticky lg:top-3 lg:col-span-4 lg:max-h-[calc(100dvh-8rem)] lg:overflow-y-auto lg:p-0">
              <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
                  <h4 className="flex items-center gap-2 bg-blue-600 px-4 py-3 text-sm font-bold text-white"><ClipboardList className="h-4 w-4" /> Order Summary</h4>
                  <dl className="space-y-2.5 p-4 text-slate-700">
                    <div className="flex justify-between gap-3"><dt>Total Items</dt><dd className="font-semibold">{items.length}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Total Quantity</dt><dd className="font-semibold">{items.reduce((sum, item) => sum + Math.max(0, Number(item.qty) || 0), 0)}</dd></div>
                    <div className="flex justify-between gap-3 border-t border-blue-100 pt-2.5"><dt>Items Subtotal</dt><dd>{formatPeso(computedTotals.subtotal)}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Extras</dt><dd>{formatPeso(Math.max(0, Number(extrasAmount) || 0))}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Rush Fee</dt><dd>{formatPeso(Math.max(0, Number(rushFee) || 0))}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Delivery Fee</dt><dd>{formatPeso(Math.max(0, Number(deliveryFee) || 0))}</dd></div>
                    <div className="flex justify-between gap-3"><dt>Discount</dt><dd>-{formatPeso(Math.max(0, Number(discountAmount) || 0))}</dd></div>
                    <div className="flex justify-between gap-3 rounded-lg bg-indigo-50 p-3 text-sm font-bold text-blue-700"><dt>Grand Total</dt><dd>{formatPeso(computedTotals.grandTotal)}</dd></div>
                  </dl>
              </div>
              <section className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                <h4 className="flex items-center gap-2 font-bold text-slate-900"><Wallet className="h-4 w-4 text-blue-700" /> Payment Information</h4>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label><span className={fieldLabelCls}>Extras ₱</span><input form="create-order-form" type="number" step="0.01" min="0" value={extrasAmount} onChange={(e) => setExtrasAmount(e.target.value)} className={inputCls} /></label>
                  <label><span className={fieldLabelCls}>Rush Fee ₱</span><input form="create-order-form" type="number" step="0.01" min="0" value={rushFee} onChange={(e) => setRushFee(e.target.value)} className={inputCls} /></label>
                  <label><span className={fieldLabelCls}>Discount ₱</span><input form="create-order-form" type="number" step="0.01" min="0" value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} className={inputCls} /></label>
                  <label><span className={fieldLabelCls}>Delivery Fee ₱</span><input form="create-order-form" type="number" step="0.01" min="0" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} className={inputCls} /></label>
                  {!editingOrderId && (
                    <>
                      <label><span className={fieldLabelCls}>Already Paid</span><input form="create-order-form" type="number" step="0.01" min="0" value={alreadyPaid} onChange={(e) => setAlreadyPaid(e.target.value)} className={inputCls} /></label>
                      <label><span className={fieldLabelCls}>Amount Paid Now ₱</span><input form="create-order-form" type="number" step="0.01" min="0" value={amountPaidNow} onChange={(e) => setAmountPaidNow(e.target.value)} className={inputCls} /></label>
                      <label className="col-span-2"><span className={fieldLabelCls}>Payment Method</span><select form="create-order-form" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className={inputCls}>
                        <option value="Cash">Cash</option>
                        <option value="GCash">GCash</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                      </select></label>
                    </>
                  )}
                  <div className="col-span-2 space-y-2 text-slate-700">
                    <div className="flex justify-between gap-3"><span>Total Paid</span><span>{formatPeso(editingOrderId ? selectedOrder?.totalPaid ?? Number(alreadyPaid) : Math.max(0, Number(alreadyPaid) || 0) + Math.max(0, Number(amountPaidNow) || 0))}</span></div>
                    <div className="flex justify-between gap-3 font-semibold"><span>Balance</span><span>{formatPeso(computedTotals.balance)}</span></div>
                    <div className="flex justify-between gap-3"><span>Payment Status</span><span>{computedTotals.paymentStatus}</span></div>
                  </div>
                </div>
              </section>
              <div className="space-y-3">
                <div className="rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <h4 className="font-bold text-slate-900">Order Status</h4>
                  <select aria-label="Production status" value={productionStatus} onChange={(e) => setProductionStatus(e.target.value)} disabled={Boolean(editingOrderId)} className={`${inputCls} mt-2`}>
                    {PRODUCTION_STATUS_OPTIONS.filter((status) => editingOrderId || !["In Production", "QC", "Ready", "Released"].includes(status)).map((status) => <option key={status} value={status}>{status}</option>)}
                  </select>
                </div>
                <div className="space-y-2 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm">
                  <h4 className="font-bold text-slate-900">Quick Actions</h4>
                  <button type="submit" form="create-order-form" disabled={submitting} className="w-full rounded-lg bg-blue-600 px-3 py-2.5 font-bold text-white hover:bg-blue-700 disabled:opacity-60">
                    {submitting ? "Saving..." : editingOrderId ? "Save Changes" : "Save Order"}
                  </button>
                  <button type="button" onClick={printOrderSummary} className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 font-semibold text-slate-700 hover:bg-slate-50"><Printer className="h-4 w-4" /> Print Order Summary</button>
                  <button type="button" onClick={closeOrderModal} disabled={submitting} className="w-full rounded-lg border border-slate-200 px-3 py-2.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
                  {submitFeedback?.type === "error" && <p role="alert" className="text-rose-700">{submitFeedback.message}</p>}
                </div>
                <p className="text-[11px] leading-relaxed text-slate-500">Closing this form keeps your entries on this page until you save or leave the page.</p>
              </div>
            </aside>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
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
                  onClick={closeOrderModal}
                  disabled={submitting}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="create-order-form"
                  disabled={submitting}
                  className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting
                    ? editingOrderId
                      ? "Saving Changes..."
                      : "Saving Order..."
                    : editingOrderId
                      ? "Save Changes"
                      : "Save Order"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}