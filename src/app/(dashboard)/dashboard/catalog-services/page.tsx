"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  FolderKanban,
  Check,
  Trash2,
  X,
  Tag,
  Ruler,
  Layers,
  PackageCheck,
  Pencil,
} from "lucide-react";

type DepartmentType = "Sublimation" | "Tarp/Stickers";
type CatalogFilterType = "All" | DepartmentType;
type PriceUnitValue =
  | "piece"
  | "meter"
  | "ft"
  | "sqft"
  | "sqm"
  | "sheet"
  | "set"
  | "roll"
  | "other";
type BomBasisValue =
  | "Order quantity (per piece / per job)"
  | "Total area (square feet)";
type DimensionUomValue = "Inch" | "cm" | "ft" | "m";
type JerseySizeValue = "" | "XS" | "S" | "M" | "L" | "XL" | "2XL";

const PRICE_BASIS_OPTIONS: { value: PriceUnitValue; label: string }[] = [
  { value: "piece", label: "Per Piece / Per Job" },
  { value: "meter", label: "Per Linear Meter" },
  { value: "ft", label: "Per Linear Foot" },
  { value: "sqft", label: "Per Square Foot" },
  { value: "sqm", label: "Per Square Meter" },
  { value: "sheet", label: "Per Sheet" },
  { value: "set", label: "Per Set" },
  { value: "roll", label: "Per Roll" },
  { value: "other", label: "Other (Quantity-Based)" },
];

const BOM_CONSUMPTION_OPTIONS: {
  value: BomBasisValue;
  label: string;
  helper: string;
}[] = [
  {
    value: "Order quantity (per piece / per job)",
    label: "Order quantity (per piece / per job)",
    helper: "Consumes BOM materials per ordered piece, set, meter, or job.",
  },
  {
    value: "Total area (square feet)",
    label: "Total area (square feet)",
    helper: "Consumes BOM materials scaled by computed square footage.",
  },
];

const DIMENSION_UOM_OPTIONS: DimensionUomValue[] = ["Inch", "cm", "ft", "m"];

const JERSEY_SIZE_OPTIONS: { value: JerseySizeValue; label: string }[] = [
  { value: "", label: "Auto / Shared" },
  { value: "XS", label: "XS" },
  { value: "S", label: "S" },
  { value: "M", label: "M" },
  { value: "L", label: "L" },
  { value: "XL", label: "XL" },
  { value: "2XL", label: "2XL" },
];

const BOM_MATERIAL_OPTIONS: {
  id: string;
  label: string;
  materialName: string;
  defaultUnit: string;
}[] = [
  {
    id: "mv9mxbod83466",
    label: "DTF Film 22x39 Inches (Pieces)",
    materialName: "DTF Film 22x39 Inches",
    defaultUnit: "Pieces",
  },
  {
    id: "mv9nlok41n16q",
    label: "DTF CMYK Ink (ML) (ML)",
    materialName: "DTF CMYK Ink (ML)",
    defaultUnit: "ML",
  },
  {
    id: "mv9np0382ajuw",
    label: "DTF White Ink (ML) (ML)",
    materialName: "DTF White Ink (ML)",
    defaultUnit: "ML",
  },
  {
    id: "mv9nuzz89me89",
    label: "DTF Powder (GRAMS) (Grams)",
    materialName: "DTF Powder (GRAMS)",
    defaultUnit: "Grams",
  },
  {
    id: "mvac18uj4qirq",
    label: "Tarpaulin Media 39in x 164ft (Feet)",
    materialName: "Tarpaulin Media 39in x 164ft",
    defaultUnit: "Feet",
  },
  {
    id: "mvac51yujcy7i",
    label: "Eco Solvent Ink (ml)",
    materialName: "Eco Solvent Ink",
    defaultUnit: "ml",
  },
  {
    id: "mvf845ux0lk52",
    label: "XS — Sublimation Fabric (Pieces)",
    materialName: "XS — Sublimation Fabric",
    defaultUnit: "Pieces",
  },
  {
    id: "mvf84oygv6d2n",
    label: "S — Sublimation Fabric (Pieces)",
    materialName: "S — Sublimation Fabric",
    defaultUnit: "Pieces",
  },
  {
    id: "mvf853nmnmxuv",
    label: "M — Sublimation Fabric (Pieces)",
    materialName: "M — Sublimation Fabric",
    defaultUnit: "Pieces",
  },
  {
    id: "mvf85crei56g2",
    label: "L — Sublimation Fabric (Pieces)",
    materialName: "L — Sublimation Fabric",
    defaultUnit: "Pieces",
  },
  {
    id: "mvf866ejqntf7",
    label: "XL — Sublimation Fabric (Pieces)",
    materialName: "XL — Sublimation Fabric",
    defaultUnit: "Pieces",
  },
  {
    id: "mvf8713mqyhhj",
    label: "2XL — Sublimation Fabric (Pieces)",
    materialName: "2XL — Sublimation Fabric",
    defaultUnit: "Pieces",
  },
];

interface PriceTierInputItem {
  id?: string;
  minQty?: number | string;
  maxQty?: number | string | null;
  tierPrice?: number | string;
  price?: number | string;
}

interface BomInputItem {
  id?: string;
  materialId?: string | null;
  materialName?: string;
  sizeVariant?: string | null;
  size_variant?: string | null;
  qtyPerUnit?: number | string;
  unit?: string;
}

interface CatalogProduct {
  id: string;
  categoryId: string;
  name: string;
  code: string;
  priceBasis: PriceUnitValue | string;
  bomBasis?: BomBasisValue;
  defaultLengthFt?: number;
  defaultWidthFt?: number;
  defaultHeightFt?: number;
  baseRate: number;
  status: "Available" | "Unavailable";
  priceTiers?: PriceTierInputItem[];
  bomItems?: BomInputItem[];
}

interface CatalogCategory {
  id: string;
  name: string;
  department: DepartmentType;
}

interface PriceTierDraft {
  id: string;
  minQty: string;
  maxQty: string;
  price: string;
}

interface BomItemDraft {
  id: string;
  materialId: string;
  materialName: string;
  sizeVariant: JerseySizeValue;
  qtyPerUnit: string;
  unit: string;
}

function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatPriceBasisLabel(basis: string): string {
  if (basis === "Per Piece / Per Job") return "Per Piece / Per Job";
  if (basis === "Per Square Foot") return "Per Square Foot";
  const found = PRICE_BASIS_OPTIONS.find((opt) => opt.value === basis);
  return found ? found.label : basis;
}

function normalizePriceBasisValue(basis: string): PriceUnitValue {
  if (basis === "Per Piece / Per Job") return "piece";
  if (basis === "Per Square Foot") return "sqft";
  const found = PRICE_BASIS_OPTIONS.find((opt) => opt.value === basis);
  return found ? found.value : "piece";
}

function normalizeSizeVariant(val: unknown): JerseySizeValue {
  const allowed: JerseySizeValue[] = ["", "XS", "S", "M", "L", "XL", "2XL"];
  return allowed.includes(val as JerseySizeValue) ? (val as JerseySizeValue) : "";
}

export default function CatalogServicesPage() {
  const [selectedFilter, setSelectedFilter] = useState<CatalogFilterType>("All");
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modals
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [showManageCategories, setShowManageCategories] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Product form state (shared by Add & Edit)
  const [prodName, setProdName] = useState("");
  const [prodCode, setProdCode] = useState("");
  const [prodCategoryId, setProdCategoryId] = useState("");
  const [prodPriceBasis, setProdPriceBasis] = useState<PriceUnitValue>("piece");
  const [prodBomBasis, setProdBomBasis] = useState<BomBasisValue>(
    "Order quantity (per piece / per job)"
  );
  const [prodLengthFt, setProdLengthFt] = useState("0");
  const [prodWidthFt, setProdWidthFt] = useState("0");
  const [prodHeightFt, setProdHeightFt] = useState("0");
  const [prodDimensionUom, setProdDimensionUom] = useState<DimensionUomValue>("ft");
  const [prodBaseRate, setProdBaseRate] = useState("200");
  const [prodStatus, setProdStatus] = useState<CatalogProduct["status"]>("Available");
  const [priceTiers, setPriceTiers] = useState<PriceTierDraft[]>([]);
  const [bomItems, setBomItems] = useState<BomItemDraft[]>([]);

  // Manage Categories form state (Add + Edit via Selection)
  const [selectedCategoryEditId, setSelectedCategoryEditId] = useState<string>("");
  const [catNameInput, setCatNameInput] = useState("");
  const [catDeptInput, setCatDeptInput] = useState<DepartmentType>("Tarp/Stickers");

  const handleSelectCategoryToEdit = (categoryId: string) => {
    setSelectedCategoryEditId(categoryId);
    if (!categoryId) {
      setCatNameInput("");
      setCatDeptInput("Tarp/Stickers");
      return;
    }
    const target = categories.find((c) => c.id === categoryId);
    if (target) {
      setCatNameInput(target.name);
      setCatDeptInput(target.department);
    }
  };

  const handleSaveCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catNameInput.trim()) return;
    setSubmitting(true);
    try {
      const isUpdating = Boolean(selectedCategoryEditId);
      const url = isUpdating
        ? `/api/categories/${selectedCategoryEditId}`
        : "/api/categories";
      const method = isUpdating ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: catNameInput.trim(),
          department: catDeptInput,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not save category.");
        return;
      }
      if (isUpdating) {
        setCategories((prev) =>
          prev.map((c) => (c.id === selectedCategoryEditId ? data.category : c))
        );
      } else {
        setCategories((prev) => [...prev, data.category]);
        setProdCategoryId(data.category.id);
      }
      setSelectedCategoryEditId("");
      setCatNameInput("");
      setCatDeptInput("Tarp/Stickers");
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      try {
        setLoading(true);
        setErrorMsg(null);
        const res = await fetch("/api/catalog", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load catalog");
        }
        if (!active) return;
        setCategories(data.categories ?? []);
        setProducts(data.products ?? []);
        if (data.categories?.length > 0) {
          setProdCategoryId((prev) => prev || data.categories[0].id);
        }
      } catch (err: unknown) {
        if (!active) return;
        setErrorMsg(
          err instanceof Error ? err.message : "Error loading catalog data."
        );
      } finally {
        if (active) setLoading(false);
      }
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  const visibleCategories = useMemo(() => {
    if (selectedFilter === "All") return categories;
    return categories.filter((cat) => cat.department === selectedFilter);
  }, [categories, selectedFilter]);

  const selectedProductCategory = useMemo(
    () => categories.find((cat) => cat.id === prodCategoryId),
    [categories, prodCategoryId]
  );

  const selectedBomMeta = useMemo(
    () =>
      BOM_CONSUMPTION_OPTIONS.find((opt) => opt.value === prodBomBasis) ??
      BOM_CONSUMPTION_OPTIONS[0],
    [prodBomBasis]
  );

  const resetProductForm = () => {
    setProdName("");
    setProdCode("");
    setProdPriceBasis("piece");
    setProdBomBasis("Order quantity (per piece / per job)");
    setProdLengthFt("0");
    setProdWidthFt("0");
    setProdHeightFt("0");
    setProdDimensionUom("ft");
    setProdBaseRate("200");
    setProdStatus("Available");
    setPriceTiers([]);
    setBomItems([]);
    setEditingProductId(null);
  };

  const handleOpenAddProduct = () => {
    resetProductForm();
    if (categories.length > 0) {
      setProdCategoryId(categories[0].id);
    }
    setShowAddProduct(true);
  };

  const handleOpenEditProduct = (item: CatalogProduct) => {
    setEditingProductId(item.id);
    setProdName(item.name);
    setProdCode(item.code);
    setProdCategoryId(item.categoryId);
    setProdPriceBasis(normalizePriceBasisValue(String(item.priceBasis)));
    setProdBomBasis(item.bomBasis || "Order quantity (per piece / per job)");
    setProdLengthFt(String(item.defaultLengthFt ?? 0));
    setProdWidthFt(String(item.defaultWidthFt ?? 0));
    setProdHeightFt(String(item.defaultHeightFt ?? 0));
    setProdDimensionUom("ft");
    setProdBaseRate(String(item.baseRate ?? 0));
    setProdStatus(item.status);

    setPriceTiers(
      Array.isArray(item.priceTiers)
        ? item.priceTiers.map((t, idx) => ({
            id: t.id || `tier-${item.id}-${idx}`,
            minQty: String(t.minQty ?? 1),
            maxQty:
              t.maxQty === null || t.maxQty === undefined ? "" : String(t.maxQty),
            price: String(t.tierPrice ?? t.price ?? 0),
          }))
        : []
    );

    setBomItems(
      Array.isArray(item.bomItems)
        ? item.bomItems.map((b, idx) => ({
            id: b.id || `bom-${item.id}-${idx}`,
            materialId: b.materialId ? String(b.materialId) : "",
            materialName: b.materialName || "",
            sizeVariant: normalizeSizeVariant(b.sizeVariant ?? b.size_variant),
            qtyPerUnit: String(b.qtyPerUnit ?? 1),
            unit: b.unit || "Pieces",
          }))
        : []
    );

    setShowAddProduct(true);
  };

  const handleCloseProductModal = () => {
    resetProductForm();
    setShowAddProduct(false);
  };

  const handlePriceBasisChange = (nextBasis: PriceUnitValue) => {
    setProdPriceBasis(nextBasis);
    if (nextBasis === "sqft" || nextBasis === "sqm") {
      setProdBomBasis("Total area (square feet)");
    } else {
      setProdBomBasis("Order quantity (per piece / per job)");
    }
  };

  const handleAddPriceTier = () => {
    setPriceTiers((prev) => [
      ...prev,
      {
        id: `tier-${Date.now()}-${prev.length + 1}`,
        minQty: "1",
        maxQty: "",
        price: prodBaseRate || "0",
      },
    ]);
  };

  const handleUpdatePriceTier = (
    id: string,
    field: keyof PriceTierDraft,
    value: string
  ) => {
    setPriceTiers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, [field]: value } : t))
    );
  };

  const handleRemovePriceTier = (id: string) => {
    setPriceTiers((prev) => prev.filter((t) => t.id !== id));
  };

  const handleAddBomItem = () => {
    setBomItems((prev) => [
      ...prev,
      {
        id: `bom-${Date.now()}-${prev.length + 1}`,
        materialId: "",
        materialName: "",
        sizeVariant: "",
        qtyPerUnit: "1",
        unit: "Pieces",
      },
    ]);
  };

  const handleSelectBomMaterial = (id: string, materialId: string) => {
    const selected = BOM_MATERIAL_OPTIONS.find((m) => m.id === materialId);
    setBomItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        if (!selected) {
          return {
            ...item,
            materialId: "",
            materialName: "",
            sizeVariant: "",
          };
        }
        const sizePrefixMatch = selected.materialName.match(
          /^(XS|S|M|L|XL|2XL)\s—/
        );
        const inferredSize = (sizePrefixMatch?.[1] ?? "") as JerseySizeValue;
        return {
          ...item,
          materialId: selected.id,
          materialName: selected.materialName,
          unit: selected.defaultUnit,
          sizeVariant: inferredSize,
        };
      })
    );
  };

  const handleUpdateBomItem = (
    id: string,
    field: keyof BomItemDraft,
    value: string
  ) => {
    setBomItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveBomItem = (id: string) => {
    setBomItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => {
        setCopiedCode((prev) => (prev === code ? null : prev));
      }, 1500);
    } catch {
      setCopiedCode(code);
    }
  };

  const handleToggleStatus = async (product: CatalogProduct) => {
    const nextStatus =
      product.status === "Available" ? "Unavailable" : "Available";
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, status: nextStatus } : p))
    );
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        throw new Error("Failed to update status");
      }
    } catch {
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, status: product.status } : p
        )
      );
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    const backup = products;
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    try {
      const res = await fetch(`/api/products/${productId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        throw new Error("Failed to delete product");
      }
    } catch {
      setProducts(backup);
    }
  };

  const handleProductFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodCode.trim() || !prodCategoryId) return;
    setSubmitting(true);
    try {
      const cleanTiers = priceTiers.map((t, index) => ({
        minQty: Math.max(1, Number(t.minQty) || 1),
        maxQty:
          t.maxQty.trim() === ""
            ? null
            : Math.max(1, Number(t.maxQty) || 1),
        tierPrice: Math.max(0, Number(t.price) || 0),
        sortOrder: index,
      }));

      const cleanBom = bomItems
        .filter((b) => b.materialName.trim() !== "")
        .map((b) => ({
          materialId: b.materialId || null,
          materialName: b.materialName.trim(),
          sizeVariant: b.sizeVariant || null,
          qtyPerUnit: Math.max(0, Number(b.qtyPerUnit) || 0),
          unit: b.unit.trim() || "Pieces",
        }));

      const payload = {
        categoryId: prodCategoryId,
        name: prodName.trim(),
        code: prodCode.trim().toUpperCase(),
        priceBasis: prodPriceBasis,
        bomBasis: prodBomBasis,
        defaultLengthFt: Math.max(0, Number(prodLengthFt) || 0),
        defaultWidthFt: Math.max(0, Number(prodWidthFt) || 0),
        defaultHeightFt: Math.max(0, Number(prodHeightFt) || 0),
        dimensionUom: prodDimensionUom,
        baseRate: Math.max(0, Number(prodBaseRate) || 0),
        status: prodStatus,
        priceTiers: cleanTiers,
        bomItems: cleanBom,
      };

      const isEditing = Boolean(editingProductId);
      const url = isEditing
        ? `/api/products/${editingProductId}`
        : "/api/products";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Could not save product.");
        return;
      }

      const savedProduct: CatalogProduct = {
        ...(data.product ?? payload),
        id: data.product?.id ?? editingProductId ?? String(Date.now()),
        priceTiers: data.priceTiers ?? cleanTiers,
        bomItems: data.bomItems ?? cleanBom,
      };

      if (isEditing && editingProductId) {
        setProducts((prev) =>
          prev.map((p) => (p.id === editingProductId ? savedProduct : p))
        );
      } else {
        setProducts((prev) => [...prev, savedProduct]);
      }

      resetProductForm();
      setShowAddProduct(false);
    } finally {
      setSubmitting(false);
    }
  };

  const filterTabs: { key: CatalogFilterType; label: string }[] = [
    { key: "All", label: "All" },
    { key: "Sublimation", label: "Sublimation" },
    { key: "Tarp/Stickers", label: "Tarp/Stickers" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Catalog Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">
            Catalog Filter
          </span>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {filterTabs.map((tab) => {
              const isActive = selectedFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedFilter(tab.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    isActive
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
        <span className="text-xs text-slate-500">
          {visibleCategories.length} categories shown · {products.length} total catalog items
        </span>
      </div>

      {/* Main Header & Actions */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              Pricing &amp; Service Directory
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Catalog &amp; Services
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Each category belongs to either Sublimation or Tarp/Stickers. Filters above show the assigned categories and products.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowManageCategories(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <FolderKanban className="h-4 w-4 text-slate-600" />
            <span>Manage Categories</span>
          </button>
          <button
            type="button"
            onClick={handleOpenAddProduct}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Loading catalog from database...
        </div>
      ) : (
        <div className="space-y-5">
          {visibleCategories.map((category) => {
            const categoryProducts = products.filter(
              (prod) => prod.categoryId === category.id
            );
            return (
              <div
                key={category.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h3 className="text-base font-bold text-slate-900 sm:text-lg">
                      {category.name}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        category.department === "Sublimation"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-cyan-50 text-cyan-800"
                      }`}
                    >
                      <Tag className="h-3 w-3" />
                      {category.department}
                    </span>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                    {categoryProducts.length}{" "}
                    {categoryProducts.length === 1 ? "product" : "products"}
                  </span>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                        <th className="py-2.5 pr-4">Product / Service</th>
                        <th className="px-4 py-2.5">Code</th>
                        <th className="px-4 py-2.5">Price Basis</th>
                        <th className="px-4 py-2.5 text-right">Base Rate</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="py-2.5 pl-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    {categoryProducts.length > 0 ? (
                      <tbody className="divide-y divide-slate-100">
                        {categoryProducts.map((item) => {
                          const isCopied = copiedCode === item.code;
                          const tierCount = item.priceTiers?.length ?? 0;
                          const bomCount = item.bomItems?.length ?? 0;
                          return (
                            <tr key={item.id} className="hover:bg-slate-50/80">
                              <td className="py-3 pr-4">
                                <div className="font-semibold text-slate-900">
                                  {item.name}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  <span className="rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                                    {tierCount} Price {tierCount === 1 ? "Tier" : "Tiers"}
                                  </span>
                                  <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
                                    {bomCount} {bomCount === 1 ? "Material" : "Materials"}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">
                                {item.code}
                              </td>
                              <td className="px-4 py-3 text-slate-700">
                                {formatPriceBasisLabel(item.priceBasis)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-900">
                                {formatPeso(item.baseRate)}
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(item)}
                                  title="Click to toggle status"
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold transition ${
                                    item.status === "Available"
                                      ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                                      : "bg-slate-200 text-slate-700 hover:bg-slate-300"
                                  }`}
                                >
                                  {item.status}
                                </button>
                              </td>
                              <td className="py-3 pl-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyCode(item.code)}
                                    title={`Copy code ${item.code}`}
                                    aria-label={`Copy code ${item.code}`}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                                        <span className="text-[11px] font-semibold text-emerald-700">
                                          Copied
                                        </span>
                                      </>
                                    ) : (
                                      <span className="text-sm leading-none">⧉</span>
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditProduct(item)}
                                    title={`Edit ${item.name}`}
                                    aria-label={`Edit ${item.name}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(item.id)}
                                    title="Remove product"
                                    aria-label={`Remove ${item.name}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50/70 text-rose-700 transition hover:bg-rose-100"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    ) : (
                      <tbody>
                        <tr>
                          <td
                            colSpan={6}
                            className="py-6 text-center text-xs font-medium text-slate-400"
                          >
                            No products in this category yet.
                          </td>
                        </tr>
                      </tbody>
                    )}
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-6 py-4">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-slate-900">
                  {editingProductId ? "Edit Product" : "Add Product"}
                </h3>
                <p className="text-xs text-slate-500">
                  {editingProductId
                    ? "Update product pricing unit, BOM consumption basis, tiers, and material recipe."
                    : "Configure product pricing unit, BOM consumption basis, tiers, and material recipe."}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseProductModal}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              id="add-product-form"
              onSubmit={handleProductFormSubmit}
              className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm"
            >
              {/* Basic Info */}
              <div className="space-y-4 rounded-2xl border border-slate-200/90 bg-slate-50/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                    Basic Info
                  </span>
                  <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                    Catalog Item
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-7">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Product / Service Name
                    </label>
                    <input
                      type="text"
                      required
                      value={prodName}
                      onChange={(e) => setProdName(e.target.value)}
                      placeholder="e.g. DTF A4"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-2xs transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Short Code / Tag
                    </label>
                    <input
                      type="text"
                      required
                      value={prodCode}
                      onChange={(e) => setProdCode(e.target.value)}
                      placeholder="DTF-A4"
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-xs font-semibold text-slate-900 uppercase shadow-2xs transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Category Section
                    </label>
                    <select
                      value={prodCategoryId}
                      onChange={(e) => setProdCategoryId(e.target.value)}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-2xs transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-6">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Department (controlled by category)
                    </label>
                    <div className="flex h-10 items-center justify-between rounded-xl border border-slate-200 bg-slate-100 px-3.5 text-sm font-semibold text-slate-700">
                      <span>{selectedProductCategory?.department ?? "Tarp/Stickers"}</span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                        Auto
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label
                      htmlFor="i_priceUnit"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                    >
                      <Layers className="h-3.5 w-3.5 text-blue-600" />
                      <span>Price Basis (configurable)</span>
                    </label>
                    <select
                      id="i_priceUnit"
                      value={prodPriceBasis}
                      onChange={(e) =>
                        handlePriceBasisChange(e.target.value as PriceUnitValue)
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-2xs transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                    >
                      {PRICE_BASIS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-6">
                    <label
                      htmlFor="i_bomBasis"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                    >
                      <PackageCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>BOM consumption based on</span>
                    </label>
                    <select
                      id="i_bomBasis"
                      value={prodBomBasis}
                      onChange={(e) =>
                        setProdBomBasis(e.target.value as BomBasisValue)
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-2xs transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                    >
                      {BOM_CONSUMPTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-800">BOM rule:</span>{" "}
                  {selectedBomMeta.helper}
                </div>

                {/* Aligned Default Dimensions Row */}
                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Ruler className="h-3.5 w-3.5 text-slate-500" />
                    <span>Default Dimensions (Optional — Length / Width / Height / Unit)</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-3">
                      <span className="mb-1 block text-[11px] font-medium text-slate-500">
                        Length
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={prodLengthFt}
                        onChange={(e) => setProdLengthFt(e.target.value)}
                        placeholder="0"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-right font-mono text-sm tabular-nums text-slate-900 shadow-2xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <span className="mb-1 block text-[11px] font-medium text-slate-500">
                        Width
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={prodWidthFt}
                        onChange={(e) => setProdWidthFt(e.target.value)}
                        placeholder="0"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-right font-mono text-sm tabular-nums text-slate-900 shadow-2xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <span className="mb-1 block text-[11px] font-medium text-slate-500">
                        Height
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={prodHeightFt}
                        onChange={(e) => setProdHeightFt(e.target.value)}
                        placeholder="0"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-right font-mono text-sm tabular-nums text-slate-900 shadow-2xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <span className="mb-1 block text-[11px] font-medium text-slate-500">
                        Unit
                      </span>
                      <select
                        id="i_uom"
                        value={prodDimensionUom}
                        onChange={(e) =>
                          setProdDimensionUom(e.target.value as DimensionUomValue)
                        }
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-2xs focus:border-blue-500 focus:outline-none"
                      >
                        {DIMENSION_UOM_OPTIONS.map((uom) => (
                          <option key={uom} value={uom}>
                            {uom}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Base Retail Rate (₱)
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-bold text-slate-400">
                        ₱
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={prodBaseRate}
                        onChange={(e) => setProdBaseRate(e.target.value)}
                        placeholder="200"
                        className="h-10 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-8 text-right font-mono text-sm font-semibold tabular-nums text-slate-900 shadow-2xs focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="sm:col-span-6">
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Status
                    </label>
                    <select
                      value={prodStatus}
                      onChange={(e) =>
                        setProdStatus(e.target.value as CatalogProduct["status"])
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 shadow-2xs focus:border-blue-500 focus:outline-none"
                    >
                      <option value="Available">Available</option>
                      <option value="Unavailable">Unavailable</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Price Tiers */}
              <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                      Price Tiers (Quantity Based)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Optional volume pricing brackets for bulk orders.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddPriceTier}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5 text-blue-600" />
                    <span>+ Add Price Tier</span>
                  </button>
                </div>

                {priceTiers.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-12 items-center gap-2 px-1 text-[11px] font-semibold text-slate-500">
                      <span className="col-span-3">Min Qty</span>
                      <span className="col-span-3">Max Qty</span>
                      <span className="col-span-5 text-right">Tier Price (₱)</span>
                      <span className="col-span-1 text-center">Del</span>
                    </div>
                    {priceTiers.map((tier) => (
                      <div
                        key={tier.id}
                        className="grid grid-cols-12 items-center gap-2"
                      >
                        <input
                          type="number"
                          min="1"
                          value={tier.minQty}
                          onChange={(e) =>
                            handleUpdatePriceTier(tier.id, "minQty", e.target.value)
                          }
                          placeholder="1"
                          className="col-span-3 h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs tabular-nums text-slate-900"
                        />
                        <input
                          type="number"
                          min="1"
                          value={tier.maxQty}
                          onChange={(e) =>
                            handleUpdatePriceTier(tier.id, "maxQty", e.target.value)
                          }
                          placeholder="Unlimited"
                          className="col-span-3 h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs tabular-nums text-slate-900"
                        />
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={tier.price}
                          onChange={(e) =>
                            handleUpdatePriceTier(tier.id, "price", e.target.value)
                          }
                          placeholder="0.00"
                          className="col-span-5 h-10 rounded-xl border border-slate-200 bg-slate-50 px-3 text-right font-mono text-xs tabular-nums text-slate-900"
                        />
                        <div className="col-span-1 flex justify-center">
                          <button
                            type="button"
                            onClick={() => handleRemovePriceTier(tier.id)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* BOM / Material Recipe */}
              <div className="space-y-3 rounded-2xl border border-slate-200/90 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold tracking-wider text-slate-700 uppercase">
                      BOM / Material Recipe
                    </h4>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Auto-deducts from inventory when sold.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddBomItem}
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                  >
                    <Plus className="h-3.5 w-3.5 text-emerald-600" />
                    <span>+ Add Material</span>
                  </button>
                </div>

                {bomItems.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-12 items-center gap-2 px-1 text-[11px] font-semibold text-slate-500">
                      <span className="col-span-5">Inventory Material</span>
                      <span className="col-span-2">Size / Scope</span>
                      <span className="col-span-2 text-right">Qty</span>
                      <span className="col-span-2">Unit</span>
                      <span className="col-span-1 text-center">Del</span>
                    </div>
                    {bomItems.map((item) => (
                      <div
                        key={item.id}
                        className="grid grid-cols-12 items-center gap-2"
                      >
                        <select
                          value={item.materialId}
                          onChange={(e) =>
                            handleSelectBomMaterial(item.id, e.target.value)
                          }
                          className="col-span-5 h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs text-slate-900"
                        >
                          <option value="">Select Material...</option>
                          {BOM_MATERIAL_OPTIONS.map((mat) => (
                            <option key={mat.id} value={mat.id}>
                              {mat.label}
                            </option>
                          ))}
                        </select>
                        <select
                          value={item.sizeVariant}
                          onChange={(e) =>
                            handleUpdateBomItem(
                              item.id,
                              "sizeVariant",
                              e.target.value
                            )
                          }
                          title="Apply this material only to the selected jersey size"
                          className="col-span-2 h-10 rounded-xl border border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-900"
                        >
                          {JERSEY_SIZE_OPTIONS.map((sz) => (
                            <option key={sz.value || "auto"} value={sz.value}>
                              {sz.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          step="0.001"
                          min="0"
                          value={item.qtyPerUnit}
                          onChange={(e) =>
                            handleUpdateBomItem(
                              item.id,
                              "qtyPerUnit",
                              e.target.value
                            )
                          }
                          placeholder="1"
                          className="col-span-2 h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-right font-mono text-xs tabular-nums text-slate-900"
                        />
                        <input
                          type="text"
                          value={item.unit}
                          onChange={(e) =>
                            handleUpdateBomItem(item.id, "unit", e.target.value)
                          }
                          placeholder="Pieces"
                          className="col-span-2 h-10 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-center text-[11px] font-medium text-slate-700"
                        />
                        <div className="col-span-1 flex justify-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveBomItem(item.id)}
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </form>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <button
                type="button"
                onClick={handleCloseProductModal}
                className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="add-product-form"
                disabled={submitting}
                className="h-10 rounded-xl bg-blue-600 px-5 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {showManageCategories && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Manage Categories
                </h3>
                <p className="text-[11px] text-slate-500">
                  Select an existing category to edit, or create a new one.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowManageCategories(false);
                  handleSelectCategoryToEdit("");
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveCategorySubmit}
              className="space-y-3.5 p-5 text-sm"
            >
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Select Category to Edit (or New)
                </label>
                <select
                  value={selectedCategoryEditId}
                  onChange={(e) => handleSelectCategoryToEdit(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="">+ New Category</option>
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  {selectedCategoryEditId
                    ? "Category Name"
                    : "New Category Name"}
                </label>
                <input
                  type="text"
                  required
                  value={catNameInput}
                  onChange={(e) => setCatNameInput(e.target.value)}
                  placeholder="e.g. Sticker Die-Cut"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Department
                </label>
                <select
                  value={catDeptInput}
                  onChange={(e) =>
                    setCatDeptInput(e.target.value as DepartmentType)
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                >
                  <option value="Tarp/Stickers">Tarp/Stickers</option>
                  <option value="Sublimation">Sublimation</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                {selectedCategoryEditId && (
                  <button
                    type="button"
                    onClick={() => handleSelectCategoryToEdit("")}
                    className="h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Clear Selection
                  </button>
                )}
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-10 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {submitting
                    ? "Saving..."
                    : selectedCategoryEditId
                    ? "Save Changes"
                    : "Add Category"}
                </button>
              </div>
            </form>

            <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                <span>Existing Categories (click to edit)</span>
                <span>{categories.length} total</span>
              </div>
              <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1.5 text-xs">
                {categories.map((cat) => {
                  const isSelected = selectedCategoryEditId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleSelectCategoryToEdit(cat.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition ${
                        isSelected
                          ? "bg-blue-50 text-blue-900"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <span className="font-semibold text-slate-800">
                        {cat.name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          cat.department === "Sublimation"
                            ? "bg-blue-100/80 text-blue-700"
                            : "bg-cyan-100/80 text-cyan-800"
                        }`}
                      >
                        {cat.department}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}