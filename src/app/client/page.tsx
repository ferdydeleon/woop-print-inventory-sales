"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Coffee,
  Eye,
  Gem,
  Image as ImageIcon,
  Layers,
  LoaderCircle,
  Package,
  Plus,
  Printer,
  Search,
  Shirt,
  ShoppingBag,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";

type OrderKind = "combined" | "per_piece" | "prints";
type CustomerMode = "returning" | "new";
type SizeKey = "XS" | "S" | "M" | "L" | "XL" | "2XL" | "3XL";
type ShowcaseTab = "all" | "designs" | "brochures";
type ProductCategoryFilter =
  | "All"
  | "T-Shirt & Apparel"
  | "Tarpaulin & Prints"
  | "Mugs & Drinkware"
  | "Necklace & Souvenirs";

interface CatalogProduct {
  id: string;
  name: string;
  code: string;
  categoryName: string;
  department: string;
  priceBasis: string;
  baseRate: number;
  status: "Available" | "Unavailable";
  priceTiers: Array<{
    minQty: number;
    maxQty: number | null;
    tierPrice: number;
  }>;
}

interface SampleCatalogCard {
  id: string;
  type: "designs" | "brochures";
  code: string;
  title: string;
  category: Exclude<ProductCategoryFilter, "All">;
  subtitle: string;
  startingPrice: number;
  unitLabel: string;
  turnaround: string;
  description: string;
  specs: string[];
  visualType: "tshirt" | "tarpaulin" | "mug" | "necklace" | "brochure";
  imageUrl?: string; // Opsyonal: lagyan ng "/samples/tshirt-1.jpg" kapag may real photo na
  matchedKeyword: string;
  defaultDetails: string;
  isApparel?: boolean;
}

interface OrderItemDraft {
  id: string;
  designBatch: string;
  sampleCode?: string;
  productId: string;
  productName: string;
  serviceType: string;
  qty: string;
  rate: string;
  details: string;
  length: string;
  width: string;
  dimensionUnit: string;
  showJerseyDetails: boolean;
  jerseyType: string;
  sizes: Record<SizeKey, string>;
  customName: boolean;
  customNumber: boolean;
  customLogo: boolean;
}

const SIZE_KEYS: SizeKey[] = ["XS", "S", "M", "L", "XL", "2XL", "3XL"];
const DELIVERY_METHODS = [
  "Store Pickup",
  "WOOP Delivery",
  "Lalamove",
  "J&T",
  "JRS",
  "Other Courier",
  "Other",
];
const CUSTOMER_TYPES = [
  "Individual",
  "Team",
  "School",
  "Business",
  "Organization",
  "Government",
  "Event",
  "Reseller",
  "Other",
];
const JERSEY_TYPES = [
  "Full Sublimation",
  "Semi Sublimation",
  "Cut & Sew",
  "Reversible Jersey",
];

const SAMPLE_CATALOG_ITEMS: SampleCatalogCard[] = [
  {
    id: "smp-tshirt-01",
    type: "designs",
    code: "SMP-TSH-01",
    title: "Minimalist & Streetwear Graphic T-Shirt",
    category: "T-Shirt & Apparel",
    subtitle: "DTF / Silkscreen · Cotton & CVC",
    startingPrice: 220,
    unitLabel: "/ pc",
    turnaround: "2–4 working days",
    description:
      "Malinis at matibay na print sa 220gsm combed cotton shirt—bagay sa company uniform, org shirt, family reunion, o clothing brand.",
    specs: [
      "220gsm Premium Combed Cotton / CVC",
      "Vibrant DTF o Silkscreen print (front & back)",
      "Hindi nagbi-biyak kahit labhan nang maraming beses",
    ],
    visualType: "tshirt",
    matchedKeyword: "shirt",
    defaultDetails: "Sample SMP-TSH-01 — Graphic T-Shirt Print (Front/Back)",
    isApparel: true,
  },
  {
    id: "smp-tarp-01",
    type: "designs",
    code: "SMP-TRP-01",
    title: "Business Promo & Event Tarpaulin",
    category: "Tarpaulin & Prints",
    subtitle: "13oz / 15oz Heavy Duty · With Eyelets",
    startingPrice: 18,
    unitLabel: "/ sq.ft",
    turnaround: "Same day – 1 day",
    description:
      "Matingkad na outdoor/indoor tarpaulin para sa grand opening, birthday, binyag, school event, at store signage.",
    specs: [
      "13oz standard o 15oz thick outdoor tarpaulin",
      "Weather-resistant eco-solvent ink",
      "Free eyelets (butas) at folded edges",
    ],
    visualType: "tarpaulin",
    matchedKeyword: "tarp",
    defaultDetails: "Sample SMP-TRP-01 — High-resolution Tarpaulin with eyelets",
  },
  {
    id: "smp-mug-01",
    type: "designs",
    code: "SMP-MUG-01",
    title: "Personalized Ceramic & Magic Mugs",
    category: "Mugs & Drinkware",
    subtitle: "11oz White / Inner Color / Magic Mug",
    startingPrice: 120,
    unitLabel: "/ pc",
    turnaround: "1–3 working days",
    description:
      "Full-wrap sublimation mug printing na may kasamang individual white box—paborito para sa corporate giveaways, wedding, at birthday souvenirs.",
    specs: [
      "11oz Grade-A glossy ceramic mug",
      "Full wrap-around high-definition print",
      "May kasamang individual box (bulk discount available)",
    ],
    visualType: "mug",
    matchedKeyword: "mug",
    defaultDetails: "Sample SMP-MUG-01 — 11oz Sublimation Ceramic Mug with box",
  },
  {
    id: "smp-neck-01",
    type: "designs",
    code: "SMP-NCK-01",
    title: "Custom Engraved Necklace & Dog Tag",
    category: "Necklace & Souvenirs",
    subtitle: "Stainless Steel · Laser Photo / Text",
    startingPrice: 180,
    unitLabel: "/ pc",
    turnaround: "2–3 working days",
    description:
      "Non-tarnish stainless pendant necklace na may laser-engraved portrait, initials, o date—may kasamang velvet gift box.",
    specs: [
      "316L Stainless Steel (hypoallergenic & non-tarnish)",
      "Precision laser photo / signature / date engraving",
      "Includes chain + gift box",
    ],
    visualType: "necklace",
    matchedKeyword: "necklace",
    defaultDetails: "Sample SMP-NCK-01 — Custom Laser-Engraved Pendant Necklace",
  },
  {
    id: "brc-full-2026",
    type: "brochures",
    code: "BRC-WOOP-26",
    title: "2026 Complete Printing & Souvenir Brochure",
    category: "T-Shirt & Apparel",
    subtitle: "Price Tiers · Fabric & Material Guide",
    startingPrice: 18,
    unitLabel: "starting",
    turnaround: "Bulk & Rush Ready",
    description:
      "Kumpletong brochure catalog ng WOOP Printing Shop: T-Shirts, Sublimation Jerseys, Tarpaulins, Mugs, at Custom Necklaces/Giveaways.",
    specs: [
      "Page 1: T-Shirt & Jersey fabric swatches + size chart",
      "Page 2: Tarpaulin, Stickers & Large Format rates",
      "Page 3: Mugs, Engraved Necklaces & Event Souvenir bundles",
    ],
    visualType: "brochure",
    matchedKeyword: "shirt",
    defaultDetails: "From BRC-WOOP-26 Brochure — Package / Bulk Inquiry",
  },
];

const peso = (value: number) =>
  `₱${value.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const toLocalDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

const createEmptyItem = (index = 0): OrderItemDraft => ({
  id: `item-${index + 1}`,
  designBatch: `Design ${String.fromCharCode(65 + (index % 26))}`,
  productId: "",
  productName: "",
  serviceType: "",
  qty: "1",
  rate: "0",
  details: "",
  length: "",
  width: "",
  dimensionUnit: "ft",
  showJerseyDetails: false,
  jerseyType: "Full Sublimation",
  sizes: { XS: "0", S: "0", M: "0", L: "0", XL: "0", "2XL": "0", "3XL": "0" },
  customName: false,
  customNumber: false,
  customLogo: false,
});

function getUnitPrice(product: CatalogProduct | undefined, qty: number) {
  if (!product) return 0;
  const tier = product.priceTiers?.find(
    (priceTier) =>
      qty >= priceTier.minQty &&
      (priceTier.maxQty === null || qty <= priceTier.maxQty)
  );
  return tier?.tierPrice ?? product.baseRate;
}

function makeOrderNumber(date: Date) {
  const dateSegment = `${String(date.getFullYear()).slice(-2)}${String(
    date.getMonth() + 1
  ).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
  const suffix = String(Math.floor(100 + Math.random() * 900));
  return `ORD-${dateSegment}-${suffix}`;
}

function orderTitle(kind: OrderKind) {
  if (kind === "per_piece") return "Record Per-Piece / Sublimation Order";
  if (kind === "prints") return "Record Tarp & Sticker / Prints Order";
  return "Record Combined System 1 + System 2 Order";
}

function orderSubtitle(kind: OrderKind) {
  if (kind === "per_piece") {
    return "System 1 — Per-Piece / Custom · Shared Customer & Payment Ledger";
  }
  if (kind === "prints") {
    return "System 2 — Prints / Measurement-Based · Shared Customer & Payment Ledger";
  }
  return "Combined Order — System 1 + System 2 · Shared Customer & Payment Ledger";
}

/** Realistic Product Sample Visual Preview (Supports real imageUrl with crisp fallback mockup) */
function SampleVisualArt({ item }: { item: SampleCatalogCard }) {
  if (item.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        alt={item.title}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
      />
    );
  }

  if (item.visualType === "tshirt") {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-blue-950 p-4">
        <svg viewBox="0 0 180 150" className="h-28 w-32 drop-shadow-xl">
          <path
            d="M52 22 L72 14 C78 22 102 22 108 14 L128 22 L156 46 L140 68 L124 56 L124 134 L56 134 L56 56 L40 68 L24 46 Z"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="2"
          />
          <rect x="70" y="48" width="40" height="44" rx="6" fill="#2563eb" opacity="0.9" />
          <circle cx="90" cy="64" r="9" fill="#38bdf8" />
          <rect x="76" y="78" width="28" height="4" rx="2" fill="#ffffff" />
          <rect x="80" y="84" width="20" height="3" rx="1.5" fill="#bfdbfe" />
        </svg>
        <span className="absolute right-3 bottom-2.5 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-blue-200 backdrop-blur-xs">
          Front &amp; Back Print
        </span>
      </div>
    );
  }

  if (item.visualType === "tarpaulin") {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 p-4">
        <div className="relative flex h-24 w-44 flex-col justify-between rounded-lg border-2 border-white/80 bg-white p-2.5 shadow-xl">
          {/* Corner Eyelets */}
          <span className="absolute top-1 left-1 h-1.5 w-1.5 rounded-full border border-slate-500 bg-slate-200" />
          <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full border border-slate-500 bg-slate-200" />
          <span className="absolute bottom-1 left-1 h-1.5 w-1.5 rounded-full border border-slate-500 bg-slate-200" />
          <span className="absolute right-1 bottom-1 h-1.5 w-1.5 rounded-full border border-slate-500 bg-slate-200" />

          <div className="rounded bg-rose-600 px-2 py-0.5 text-center text-[9px] font-black tracking-wider text-white uppercase">
            GRAND OPENING SALE
          </div>
          <div className="text-center">
            <p className="text-xs font-black text-slate-900">UP TO 50% OFF</p>
            <p className="text-[8px] font-medium text-slate-500">
              High-DPI Outdoor Tarpaulin
            </p>
          </div>
          <div className="h-1.5 w-full rounded-full bg-amber-400" />
        </div>
      </div>
    );
  }

  if (item.visualType === "mug") {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-cyan-700 via-teal-700 to-emerald-900 p-4">
        <div className="relative flex items-center">
          {/* Mug Body */}
          <div className="relative z-10 flex h-24 w-24 flex-col items-center justify-center rounded-b-2xl rounded-t-md border border-slate-200 bg-white shadow-xl">
            <div className="flex h-14 w-16 flex-col items-center justify-center rounded-lg bg-gradient-to-tr from-teal-500 to-cyan-400 p-1.5 text-white">
              <Coffee className="h-4 w-4" />
              <span className="mt-1 text-[8px] font-extrabold tracking-tight">
                YOUR LOGO
              </span>
            </div>
          </div>
          {/* Mug Handle */}
          <div className="-ml-2 h-14 w-7 rounded-r-2xl border-4 border-white shadow-md" />
        </div>
        <span className="absolute right-3 bottom-2.5 rounded-md bg-black/25 px-2 py-0.5 text-[10px] font-semibold text-white">
          11oz Full-Wrap
        </span>
      </div>
    );
  }

  if (item.visualType === "necklace") {
    return (
      <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-violet-900 via-purple-900 to-slate-950 p-4">
        <div className="flex flex-col items-center">
          {/* Chain Arc */}
          <div className="h-10 w-24 rounded-t-full border-t-2 border-x-2 border-amber-300/80" />
          {/* Pendant */}
          <div className="-mt-1 flex h-14 w-11 flex-col items-center justify-center rounded-xl border-2 border-amber-300 bg-gradient-to-b from-slate-100 to-slate-300 shadow-xl">
            <Gem className="h-4 w-4 text-violet-700" />
            <span className="mt-0.5 font-serif text-[8px] font-bold text-slate-800">
              A &amp; M
            </span>
          </div>
        </div>
        <span className="absolute right-3 bottom-2.5 rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
          Laser Engraved
        </span>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-800 via-indigo-800 to-slate-900 p-4">
      <div className="flex items-center gap-1.5">
        <div className="h-24 w-16 -rotate-6 rounded-lg border border-white/30 bg-white p-2 shadow-lg">
          <div className="h-2 w-8 rounded bg-blue-600" />
          <div className="mt-1.5 h-10 rounded bg-blue-100" />
          <div className="mt-1.5 space-y-1">
            <div className="h-1 w-full rounded bg-slate-200" />
            <div className="h-1 w-4/5 rounded bg-slate-200" />
          </div>
        </div>
        <div className="z-10 h-26 w-18 rounded-lg border border-white/50 bg-white p-2 shadow-xl">
          <div className="h-2 w-10 rounded bg-indigo-600" />
          <div className="mt-1.5 h-11 rounded bg-indigo-100" />
          <div className="mt-1.5 space-y-1">
            <div className="h-1 w-full rounded bg-slate-300" />
            <div className="h-1 w-3/4 rounded bg-slate-300" />
          </div>
        </div>
        <div className="h-24 w-16 rotate-6 rounded-lg border border-white/30 bg-white p-2 shadow-lg">
          <div className="h-2 w-8 rounded bg-cyan-600" />
          <div className="mt-1.5 h-10 rounded bg-cyan-100" />
          <div className="mt-1.5 space-y-1">
            <div className="h-1 w-full rounded bg-slate-200" />
            <div className="h-1 w-4/5 rounded bg-slate-200" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ClientOrderPage() {
  const [orderKind, setOrderKind] = useState<OrderKind>("combined");
  const [customerMode, setCustomerMode] = useState<CustomerMode>("new");
  const [orderNo, setOrderNo] = useState("");
  const [orderDate, setOrderDate] = useState("");
  const [targetDeadline, setTargetDeadline] = useState("");
  const [isRush, setIsRush] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerType, setCustomerType] = useState("Individual");
  const [contactInfo, setContactInfo] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState("Store Pickup");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [designLink, setDesignLink] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [items, setItems] = useState<OrderItemDraft[]>([createEmptyItem()]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [savedOrderNo, setSavedOrderNo] = useState("");

  // Catalog & Brochure Web App state
  const [showcaseTab, setShowcaseTab] = useState<ShowcaseTab>("all");
  const [categoryFilter, setCategoryFilter] = useState<ProductCategoryFilter>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [previewSample, setPreviewSample] = useState<SampleCatalogCard | null>(null);
  const [addedBanner, setAddedBanner] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const now = new Date();
      const today = toLocalDate(now);
      setOrderNo(makeOrderNumber(now));
      setOrderDate(today);
      setTargetDeadline(today);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    let active = true;

    async function loadCatalog() {
      try {
        const response = await fetch("/api/catalog", { cache: "no-store" });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.error || "Hindi ma-load ang product catalog.");
        }

        const categories = new Map<string, { name: string; department: string }>(
          (data.categories ?? []).map(
            (category: { id: string; name: string; department: string }) => [
              String(category.id),
              { name: String(category.name), department: String(category.department) },
            ]
          )
        );
        const availableProducts: CatalogProduct[] = (data.products ?? [])
          .filter(
            (product: CatalogProduct) => product.status === "Available"
          )
          .map(
            (
              product: CatalogProduct & {
                categoryId: string;
                priceTiers?: CatalogProduct["priceTiers"];
              }
            ) => {
              const category = categories.get(product.categoryId);
              return {
                ...product,
                categoryName: category?.name || "Printing service",
                department: category?.department || "",
                priceTiers: product.priceTiers || [],
              };
            }
          );
        if (active) setProducts(availableProducts);
      } catch (error) {
        if (active) {
          setCatalogError(
            error instanceof Error
              ? error.message
              : "Hindi ma-load ang product catalog."
          );
        }
      } finally {
        if (active) setCatalogLoading(false);
      }
    }

    void loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return SAMPLE_CATALOG_ITEMS.filter((item) => {
      const matchTab = showcaseTab === "all" || item.type === showcaseTab;
      const matchCategory =
        categoryFilter === "All" || item.category === categoryFilter;
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return matchTab && matchCategory && matchSearch;
    });
  }, [showcaseTab, categoryFilter, searchQuery]);

  const computedTotals = useMemo(() => {
    const activeItemsCount = items.filter((i) => i.productName.trim()).length;
    const totalQty = items.reduce(
      (sum, item) => sum + Math.max(0, Number(item.qty) || 0),
      0
    );
    const subtotal = items.reduce(
      (sum, item) =>
        sum +
        Math.max(0, Number(item.qty) || 0) *
          Math.max(0, Number(item.rate) || 0),
      0
    );
    return {
      activeItemsCount,
      totalQty,
      subtotal,
      grandTotal: subtotal,
      balance: subtotal,
    };
  }, [items]);

  const inputClass =
    "h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10";
  const labelClass =
    "mb-1 block text-[11px] font-semibold leading-4 text-slate-700";
  const readOnlyClass =
    "flex h-9 w-full items-center rounded-lg border border-slate-200 bg-slate-100 px-2.5 text-xs font-bold text-slate-900";

  const updateItem = (
    itemId: string,
    changes: Partial<OrderItemDraft>
  ) => {
    setItems((current) =>
      current.map((item) =>
        item.id === itemId ? { ...item, ...changes } : item
      )
    );
  };

  const selectProduct = (itemId: string, productId: string) => {
    const product = products.find((entry) => entry.id === productId);
    setItems((current) =>
      current.map((item) => {
        if (item.id !== itemId) return item;
        const jerseyProduct =
          `${product?.name || ""} ${product?.department || ""}`
            .toLowerCase()
            .includes("jersey") ||
          `${product?.name || ""} ${product?.department || ""}`
            .toLowerCase()
            .includes("sublimation");
        const qty = Number(item.qty) || 0;
        return {
          ...item,
          productId,
          productName: product?.name || "",
          serviceType: product?.department || "",
          rate: String(getUnitPrice(product, qty)),
          showJerseyDetails: jerseyProduct || item.showJerseyDetails,
        };
      })
    );
  };

  const handleAddSampleToOrder = (sample: SampleCatalogCard) => {
    const matched = products.find((p) =>
      `${p.name} ${p.categoryName} ${p.department}`
        .toLowerCase()
        .includes(sample.matchedKeyword.toLowerCase())
    );

    setItems((current) => {
      const emptyIndex = current.findIndex((i) => !i.productName.trim());
      const base =
        emptyIndex >= 0
          ? current[emptyIndex]
          : {
              ...createEmptyItem(current.length),
              id: `item-${crypto.randomUUID()}`,
            };

      const qty = Math.max(1, Number(base.qty) || 1);
      const rate = matched ? getUnitPrice(matched, qty) : sample.startingPrice;

      const updated: OrderItemDraft = {
        ...base,
        designBatch: sample.code,
        sampleCode: sample.code,
        productId: matched?.id || base.productId,
        productName: matched?.name || sample.title,
        serviceType: matched?.department || sample.category,
        rate: String(rate),
        details: base.details.trim()
          ? `${base.details.trim()} · ${sample.defaultDetails}`
          : sample.defaultDetails,
        showJerseyDetails: Boolean(sample.isApparel || base.showJerseyDetails),
      };

      if (emptyIndex >= 0) {
        return current.map((entry, i) => (i === emptyIndex ? updated : entry));
      }
      return [...current, updated];
    });

    if (sample.category === "Tarpaulin & Prints") {
      setOrderKind("prints");
    } else if (sample.category === "T-Shirt & Apparel") {
      setOrderKind("per_piece");
    }

    setPreviewSample(null);
    setAddedBanner(`Naidagdag sa order: ${sample.title} (${sample.code})`);
    window.setTimeout(() => setAddedBanner(""), 3500);
    document
      .getElementById("order-form-section")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const addItem = () => {
    setItems((current) => [
      ...current,
      {
        ...createEmptyItem(current.length),
        id: `item-${crypto.randomUUID()}`,
      },
    ]);
  };

  const removeItem = (itemId: string) => {
    setItems((current) =>
      current.length <= 1 ? current : current.filter((item) => item.id !== itemId)
    );
  };

  const resetForm = () => {
    const now = new Date();
    const today = toLocalDate(now);
    setOrderNo(makeOrderNumber(now));
    setOrderDate(today);
    setTargetDeadline(today);
    setIsRush(false);
    setCustomerMode("new");
    setCustomerName("");
    setCustomerType("Individual");
    setContactInfo("");
    setCustomerAddress("");
    setDeliveryMethod("Store Pickup");
    setDeliveryAddress("");
    setDesignLink("");
    setCustomerNotes("");
    setItems([createEmptyItem()]);
    setErrorMessage("");
    setSavedOrderNo("");
  };

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (!orderNo.trim() || !customerName.trim()) {
      setErrorMessage("Kailangan ang Order No. at Customer Name.");
      return;
    }
    if (
      customerMode === "returning" &&
      (!contactInfo.trim() || !customerName.trim())
    ) {
      setErrorMessage(
        "Ilagay ang parehong pangalan at contact info na ginamit mo dati."
      );
      return;
    }
    if (deliveryMethod !== "Store Pickup" && !deliveryAddress.trim()) {
      setErrorMessage("Ilagay ang delivery address para maihatid ang order.");
      return;
    }
    if (
      items.some(
        (item) =>
          !item.productName.trim() ||
          Number(item.qty) <= 0 ||
          !Number.isFinite(Number(item.rate))
      )
    ) {
      setErrorMessage(
        "Ilagay ang Product Name at valid na Qty para sa bawat item."
      );
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNo: orderNo.trim().toUpperCase(),
          orderKind,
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
          artworkStatus: designLink.trim() ? "Client Link Provided" : "No Artwork Yet",
          approvalStatus: "Pending Approval",
          proofVersion: "V1",
          customerNotes: customerNotes.trim(),
          extrasAmount: 0,
          rushFee: 0,
          discountAmount: 0,
          deliveryFee: 0,
          alreadyPaid: 0,
          amountPaidNow: 0,
          paymentMethod: "Cash",
          salesChannel: "Website",
          createdBy: "Client",
          productionStatus: "Pending",
          deliveryStatus:
            deliveryMethod === "Store Pickup" ? "For Pickup" : "For Delivery",
          items: items.map((item) => {
            const qty = Math.max(0.001, Number(item.qty) || 1);
            const sizes = item.showJerseyDetails
              ? SIZE_KEYS.filter((size) => Number(item.sizes[size]) > 0)
                  .map((size) => `${size}: ${Number(item.sizes[size])}`)
                  .join(", ")
              : "";
            const customization = [
              item.customName ? "Name" : "",
              item.customNumber ? "Number" : "",
              item.customLogo ? "Logo" : "",
            ]
              .filter(Boolean)
              .join(", ");

            return {
              productId: item.productId || null,
              designBatch: item.designBatch.trim() || "Design A",
              productName: item.productName.trim(),
              serviceType: item.serviceType.trim(),
              details: item.details.trim(),
              length: item.length,
              width: item.width,
              dimensionUnit: item.dimensionUnit,
              qty,
              rate: Math.max(0, Number(item.rate) || 0),
              jerseyType: item.showJerseyDetails ? item.jerseyType : undefined,
              sizes: sizes || undefined,
              customization: customization || undefined,
            };
          }),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Hindi na-save ang order.");
      }
      setSavedOrderNo(String(data.order?.orderNo || orderNo));
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "May error habang sine-save ang order."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (savedOrderNo) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
        <section className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xl sm:p-10">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h1 className="mt-4 text-2xl font-extrabold text-slate-950">
            Order submitted
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Na-save na ang order mo. Itabi ang order number at maghintay ng
            kumpirmasyon mula sa WOOP PRINTING SHOP.
          </p>
          <p className="mt-5 rounded-xl bg-slate-50 p-4 font-mono text-lg font-bold text-blue-700">
            {savedOrderNo}
          </p>
          <button
            type="button"
            onClick={resetForm}
            className="mt-6 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-700"
          >
            Create another order
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 pb-28 text-slate-900">
      {/* Web App Sticky Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-700 to-cyan-500 text-white shadow-sm">
              <Printer className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold tracking-tight text-slate-900">
                WOOP PRINTING SHOP
              </p>
              <p className="text-[11px] text-slate-500">
                Sample Designs, Brochure Catalog &amp; Online Order App
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="#catalog-showcase"
              className="hidden rounded-lg px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-block"
            >
              Catalog
            </a>
            <a
              href="#order-form-section"
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              Order Form
              {computedTotals.activeItemsCount > 0 && (
                <span className="rounded-full bg-white/20 px-1.5 py-0.2 text-[10px]">
                  {computedTotals.activeItemsCount}
                </span>
              )}
            </a>
            <Link
              href="/login"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              aria-label="Staff Login"
              title="Staff Login"
            >
              <X className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-3 pt-5 sm:px-6">
        {/* Web App Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-blue-950 to-indigo-900 p-6 text-white shadow-lg sm:p-8">
          <div className="relative z-10 max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-cyan-300 backdrop-blur-xs">
              <Sparkles className="h-3.5 w-3.5" />
              2026 Print &amp; Merchandise Showcase
            </span>
            <h1 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              Pumili ng Sample Design o Brochure, at Mag-Order Agad Online
            </h1>
            <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
              I-browse ang mga gawa naming T-Shirt prints, Tarpaulins, Personalized Mugs, at Custom Necklaces. I-click lang ang{" "}
              <span className="font-bold text-white">Add to Order</span> para awtomatikong mailagay sa order form mo.
            </p>
          </div>
        </section>

        {/* Catalog & Brochure Showcase */}
        <section
          id="catalog-showcase"
          className="space-y-4 rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Sample Designs &amp; Brochure Catalog
              </h2>
              <p className="text-xs text-slate-500">
                T-Shirt · Tarpaulin · Mugs · Necklace · Brochures
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
                {(
                  [
                    ["all", "All Items", Sparkles],
                    ["designs", "Sample Designs", ImageIcon],
                    ["brochures", "Brochures", BookOpen],
                  ] as const
                ).map(([tabKey, label, Icon]) => (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setShowcaseTab(tabKey)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      showcaseTab === tabKey
                        ? "bg-white text-blue-700 shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category Filter Chips + Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["All", Sparkles],
                  ["T-Shirt & Apparel", Shirt],
                  ["Tarpaulin & Prints", ImageIcon],
                  ["Mugs & Drinkware", Coffee],
                  ["Necklace & Souvenirs", Gem],
                ] as const
              ).map(([cat, Icon]) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                    categoryFilter === cat
                      ? "border-blue-600 bg-blue-600 text-white shadow-xs"
                      : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search t-shirt, tarp, mug, necklace..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          {addedBanner && (
            <div
              role="status"
              className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {addedBanner}
              </span>
              <a
                href="#order-form-section"
                className="underline hover:text-emerald-950"
              >
                Tingnan sa Order ↓
              </a>
            </div>
          )}

          {/* Product & Brochure Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((sample) => (
              <article
                key={sample.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
              >
                <div className="relative h-40 w-full overflow-hidden">
                  <SampleVisualArt item={sample} />
                  <span className="absolute top-3 left-3 rounded-lg bg-slate-950/75 px-2.5 py-1 font-mono text-[10px] font-bold text-white backdrop-blur-xs">
                    {sample.code}
                  </span>
                  <span className="absolute top-3 right-3 rounded-lg bg-white/90 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
                    {sample.type === "brochures" ? "Brochure" : "Sample"}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <p className="text-[11px] font-semibold text-blue-600">
                      {sample.category}
                    </p>
                    <h3 className="mt-0.5 text-sm font-extrabold text-slate-900">
                      {sample.title}
                    </h3>
                    <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                      {sample.subtitle}
                    </p>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {sample.description}
                    </p>
                  </div>

                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-3">
                    <div className="flex items-baseline justify-between">
                      <div>
                        <span className="text-[10px] font-medium text-slate-400 uppercase">
                          Starts at{" "}
                        </span>
                        <span className="text-sm font-extrabold text-slate-900">
                          {peso(sample.startingPrice)}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {" "}
                          {sample.unitLabel}
                        </span>
                      </div>
                      <span className="text-[11px] font-medium text-slate-500">
                        {sample.turnaround}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewSample(sample)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAddSampleToOrder(sample)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-blue-700"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add to Order
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Client Order Form Container */}
        <section
          id="order-form-section"
          className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm"
        >
          <div className="border-b border-slate-200 bg-slate-50/80 px-4 py-4 sm:px-6">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["combined", "Combined"],
                  ["per_piece", "Per-Piece / Sublimation"],
                  ["prints", "Tarp & Stickers / Prints"],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setOrderKind(kind)}
                  className={`rounded-lg border px-3 py-2 text-xs font-bold transition ${
                    orderKind === kind
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="mt-3">
              <h2 className="text-base font-bold text-slate-900">
                {orderTitle(orderKind)}
              </h2>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                {orderSubtitle(orderKind)}
              </p>
            </div>
          </div>

          <div className="space-y-4 bg-slate-50/40 px-4 py-5 sm:px-6">
            {errorMessage && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorMessage}
              </div>
            )}

            <form
              id="client-order-form"
              onSubmit={handleSubmit}
              className="space-y-4 text-xs"
            >
              {/* Section A */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                    <ClipboardList className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Section A — Order
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <label className="block">
                    <span className={labelClass}>Order No.</span>
                    <input
                      required
                      value={orderNo}
                      onChange={(event) => setOrderNo(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Order Date</span>
                    <input
                      required
                      type="date"
                      value={orderDate}
                      onChange={(event) => setOrderDate(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Target Deadline</span>
                    <input
                      required
                      type="date"
                      value={targetDeadline}
                      onChange={(event) => setTargetDeadline(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 self-end pb-2 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={isRush}
                      onChange={(event) => setIsRush(event.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-600"
                    />
                    Rush Order
                  </label>
                </div>
              </section>

              {/* Section B */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-700">
                    <UserRound className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Section B — Customer &amp; Delivery
                  </h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setCustomerMode("returning")}
                    className={`rounded-lg border-2 px-3 py-2 text-xs font-bold transition ${
                      customerMode === "returning"
                        ? "border-indigo-600 bg-indigo-600 text-white shadow-xs"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    Returning Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomerMode("new")}
                    className={`rounded-lg border-2 px-3 py-2 text-xs font-bold transition ${
                      customerMode === "new"
                        ? "border-emerald-600 bg-emerald-600 text-white shadow-xs"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    + New Customer
                  </button>
                </div>
                {customerMode === "returning" && (
                  <p className="text-[11px] font-medium text-indigo-700">
                    Ilagay ang parehong pangalan at contact info na ginamit mo dati
                    para maitugma ang order sa iyong customer record.
                  </p>
                )}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className={labelClass}>Customer Name *</span>
                    <input
                      required
                      autoComplete="name"
                      value={customerName}
                      onChange={(event) => setCustomerName(event.target.value)}
                      placeholder="Full name or team"
                      className={`${inputClass} ${
                        customerMode === "new"
                          ? "border-emerald-200"
                          : "border-indigo-200"
                      }`}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Customer Type</span>
                    <select
                      value={customerType}
                      onChange={(event) => setCustomerType(event.target.value)}
                      className={inputClass}
                    >
                      {CUSTOMER_TYPES.map((type) => (
                        <option key={type}>{type}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className={labelClass}>Contact Info</span>
                    <input
                      autoComplete="email"
                      value={contactInfo}
                      onChange={(event) => setContactInfo(event.target.value)}
                      placeholder="Mobile / FB / Email"
                      className={inputClass}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <label className="block">
                    <span className={labelClass}>Customer Address</span>
                    <input
                      autoComplete="street-address"
                      value={customerAddress}
                      onChange={(event) => setCustomerAddress(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Delivery Method</span>
                    <select
                      value={deliveryMethod}
                      onChange={(event) => setDeliveryMethod(event.target.value)}
                      className={inputClass}
                    >
                      {DELIVERY_METHODS.map((method) => (
                        <option key={method}>{method}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className={labelClass}>Delivery Address</span>
                    <input
                      autoComplete="street-address"
                      value={deliveryAddress}
                      onChange={(event) => setDeliveryAddress(event.target.value)}
                      className={inputClass}
                    />
                  </label>
                </div>
              </section>

              {/* Section C */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-50 text-cyan-700">
                      <Package className="h-3.5 w-3.5" />
                    </span>
                    <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                      Section C — Products &amp; Services
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={addItem}
                    className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 transition hover:bg-blue-100"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Item
                  </button>
                </div>

                {catalogError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {catalogError}
                  </div>
                )}

                <div className="space-y-3">
                  {items.map((item, idx) => {
                    const qty = Math.max(0, Number(item.qty) || 0);
                    const lineTotal =
                      qty * Math.max(0, Number(item.rate) || 0);
                    return (
                      <div
                        key={item.id}
                        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              Item #{idx + 1}
                            </span>
                            {item.sampleCode && (
                              <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                                Catalog Sample: {item.sampleCode}
                              </span>
                            )}
                          </div>
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                          <label className="block">
                            <span className={labelClass}>Design / Batch</span>
                            <input
                              value={item.designBatch}
                              onChange={(event) =>
                                updateItem(item.id, {
                                  designBatch: event.target.value,
                                })
                              }
                              className={inputClass}
                            />
                          </label>
                          <label className="block sm:col-span-2">
                            <span className={labelClass}>Catalog Product</span>
                            <select
                              value={item.productId}
                              onChange={(event) =>
                                selectProduct(item.id, event.target.value)
                              }
                              className={inputClass}
                            >
                              <option value="">— Custom / Sample —</option>
                              {products.map((product) => (
                                <option key={product.id} value={product.id}>
                                  {product.name} ({peso(product.baseRate)})
                                </option>
                              ))}
                            </select>
                            {catalogLoading && (
                              <span className="mt-1 flex items-center gap-1 text-[10px] text-slate-500">
                                <LoaderCircle className="h-3 w-3 animate-spin" />
                                Loading catalog...
                              </span>
                            )}
                          </label>
                          <label className="block sm:col-span-3">
                            <span className={labelClass}>Product Name *</span>
                            <input
                              required
                              value={item.productName}
                              onChange={(event) =>
                                updateItem(item.id, {
                                  productName: event.target.value,
                                })
                              }
                              placeholder="e.g. Graphic T-Shirt, Tarpaulin, Mug, Necklace"
                              className={inputClass}
                            />
                          </label>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-6">
                          <label className="block sm:col-span-2">
                            <span className={labelClass}>Service / Type</span>
                            <input
                              value={item.serviceType}
                              onChange={(event) =>
                                updateItem(item.id, {
                                  serviceType: event.target.value,
                                })
                              }
                              className={inputClass}
                            />
                          </label>
                          <label className="block">
                            <span className={labelClass}>Qty</span>
                            <input
                              required
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={item.qty}
                              onChange={(event) => {
                                const qtyValue = Number(event.target.value) || 0;
                                const product = products.find(
                                  (entry) => entry.id === item.productId
                                );
                                updateItem(item.id, {
                                  qty: event.target.value,
                                  rate: product
                                    ? String(getUnitPrice(product, qtyValue))
                                    : item.rate,
                                });
                              }}
                              className={inputClass}
                            />
                          </label>
                          <label className="block">
                            <span className={labelClass}>Rate ₱</span>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={item.rate}
                              onChange={(event) =>
                                updateItem(item.id, { rate: event.target.value })
                              }
                              readOnly
                              className={`${inputClass} read-only:bg-slate-100`}
                            />
                          </label>
                          <div className="sm:col-span-2">
                            <span className={labelClass}>Line Total</span>
                            <div className={readOnlyClass}>{peso(lineTotal)}</div>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-3">
                          <label className="block">
                            <span className={labelClass}>Length</span>
                            <input type="number" min="0.001" step="any" value={item.length}
                              onChange={(event) => updateItem(item.id, { length: event.target.value })}
                              className={inputClass} />
                          </label>
                          <label className="block">
                            <span className={labelClass}>Width</span>
                            <input type="number" min="0.001" step="any" value={item.width}
                              onChange={(event) => updateItem(item.id, { width: event.target.value })}
                              className={inputClass} />
                          </label>
                          <label className="block">
                            <span className={labelClass}>Dimension Unit</span>
                            <select value={item.dimensionUnit}
                              onChange={(event) => updateItem(item.id, { dimensionUnit: event.target.value })}
                              className={inputClass}>
                              <option value="ft">Feet</option>
                              <option value="inch">Inches</option>
                              <option value="cm">Centimeters</option>
                              <option value="m">Meters</option>
                            </select>
                          </label>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="block">
                            <span className={labelClass}>Details / Notes</span>
                            <input
                              value={item.details}
                              onChange={(event) =>
                                updateItem(item.id, {
                                  details: event.target.value,
                                })
                              }
                              placeholder="Shirt color, tarp size, mug text, or engraving name"
                              className={inputClass}
                            />
                          </label>
                          <div className="flex flex-wrap items-end gap-3 pb-1">
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={item.showJerseyDetails}
                                onChange={(event) =>
                                  updateItem(item.id, {
                                    showJerseyDetails: event.target.checked,
                                  })
                                }
                                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                              />
                              Apparel / Jersey Sizes
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-700">
                              <input
                                type="checkbox"
                                checked={item.customName}
                                onChange={(event) =>
                                  updateItem(item.id, {
                                    customName: event.target.checked,
                                  })
                                }
                                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                              />
                              Name
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-700">
                              <input
                                type="checkbox"
                                checked={item.customNumber}
                                onChange={(event) =>
                                  updateItem(item.id, {
                                    customNumber: event.target.checked,
                                  })
                                }
                                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                              />
                              Number
                            </label>
                            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-700">
                              <input
                                type="checkbox"
                                checked={item.customLogo}
                                onChange={(event) =>
                                  updateItem(item.id, {
                                    customLogo: event.target.checked,
                                  })
                                }
                                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                              />
                              Logo
                            </label>
                          </div>
                        </div>

                        {item.showJerseyDetails && (
                          <div className="space-y-2.5 rounded-xl border border-blue-100 bg-blue-50/40 p-3">
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
                              <label className="block sm:col-span-2">
                                <span className={labelClass}>Print / Cut Style</span>
                                <select
                                  value={item.jerseyType}
                                  onChange={(event) =>
                                    updateItem(item.id, {
                                      jerseyType: event.target.value,
                                    })
                                  }
                                  className={inputClass}
                                >
                                  {JERSEY_TYPES.map((jt) => (
                                    <option key={jt}>{jt}</option>
                                  ))}
                                </select>
                              </label>
                              {SIZE_KEYS.map((size) => (
                                <label key={size} className="block">
                                  <span className={labelClass}>{size}</span>
                                  <input
                                    type="number"
                                    min="0"
                                    value={item.sizes[size]}
                                    onChange={(event) =>
                                      updateItem(item.id, {
                                        sizes: {
                                          ...item.sizes,
                                          [size]: event.target.value,
                                        },
                                      })
                                    }
                                    className={inputClass}
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Section D */}
              <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-violet-50 text-violet-700">
                    <Layers className="h-3.5 w-3.5" />
                  </span>
                  <h3 className="text-xs font-bold tracking-wider text-slate-800 uppercase">
                    Section D — Design Link &amp; Notes
                  </h3>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>
                      Artwork / Photo Link (Google Drive, Canva, FB)
                    </span>
                    <input
                      type="url"
                      value={designLink}
                      onChange={(event) => setDesignLink(event.target.value)}
                      placeholder="https://..."
                      className={inputClass}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Additional Instructions</span>
                    <input
                      value={customerNotes}
                      onChange={(event) => setCustomerNotes(event.target.value)}
                      placeholder="Color motif, engraving text, or special requests"
                      className={inputClass}
                    />
                  </label>
                </div>
              </section>
            </form>
          </div>
        </section>
      </main>

      {/* Sticky Bottom App Bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-2xl backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-5 text-xs">
            <div>
              <span className="text-[11px] text-slate-500">Total Qty: </span>
              <span className="font-bold text-slate-900">
                {computedTotals.totalQty}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-500">Estimated Total: </span>
              <span className="text-sm font-extrabold text-blue-700">
                {peso(computedTotals.grandTotal)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            form="client-order-form"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Submitting Order...
              </>
            ) : (
              "Submit Order"
            )}
          </button>
        </div>
      </div>

      {/* Quick Preview Modal */}
      {previewSample && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={previewSample.title}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
            <div className="relative h-48 w-full">
              <SampleVisualArt item={previewSample} />
              <button
                type="button"
                onClick={() => setPreviewSample(null)}
                className="absolute top-3 right-3 rounded-full bg-slate-950/60 p-2 text-white backdrop-blur-xs transition hover:bg-slate-950"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
              <span className="absolute bottom-3 left-4 rounded-lg bg-slate-950/75 px-2.5 py-1 font-mono text-[11px] font-bold text-white">
                {previewSample.code}
              </span>
            </div>

            <div className="space-y-4 p-5 text-xs">
              <div>
                <p className="text-[11px] font-bold text-blue-600">
                  {previewSample.category} · {previewSample.turnaround}
                </p>
                <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                  {previewSample.title}
                </h3>
                <p className="mt-1.5 leading-relaxed text-slate-600">
                  {previewSample.description}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
                <p className="mb-2 text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                  Product Specs &amp; Inclusions
                </p>
                <ul className="space-y-1.5 text-slate-700">
                  {previewSample.specs.map((spec) => (
                    <li key={spec} className="flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                      <span>{spec}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                <div>
                  <span className="block text-[10px] font-medium text-slate-400 uppercase">
                    Starting Price
                  </span>
                  <span className="text-base font-extrabold text-slate-900">
                    {peso(previewSample.startingPrice)}{" "}
                    <span className="text-xs font-normal text-slate-500">
                      {previewSample.unitLabel}
                    </span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewSample(null)}
                    className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddSampleToOrder(previewSample)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    Add to Order
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}