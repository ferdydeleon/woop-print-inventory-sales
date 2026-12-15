"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  Truck,
  UserSquare2,
  X,
  RotateCcw,
  Tag,
  Phone,
  History,
  Copy,
  Check,
  Layers,
  Sparkles,
  Pencil,
  Trash2,
} from "lucide-react";

type TopDeptFilter = "ALL" | "SUBLIMATION" | "TARP_STICKERS";
type SupplierDepartment =
  | "Shared / Both Departments"
  | "Shared / Both"
  | "Sublimation"
  | "Tarp/Stickers";
type SortOption = "supplier-name" | "contact" | "pricing-count";
type NormalizedDepartment = "SHARED" | "SUBLIMATION" | "TARP_STICKERS" | "OTHER";

interface LinkedPriceDetail {
  material: string;
  priceLabel: string;
}

interface SupplierRecord {
  id: string;
  supplier: string;
  contact: string;
  department: SupplierDepartment;
  materials: string;
  pricing: string;
  materialsSupplied: string;
  pricingNotes: string;
  linkedCount: number;
  priceBreakdown: LinkedPriceDetail[];
  notes?: string;
}

interface MaterialSupplier {
  id: string;
  supplierId: string;
  supplierName: string;
  unitPrice: number;
  uom: string;
  notes: string;
}

interface InventoryMaterial {
  id: string;
  name: string;
  code: string;
  department: string;
  unit: string;
  suppliers: MaterialSupplier[];
}

interface AuditTrailEntry {
  id: string;
  userName: string;
  action: string;
  module: string;
  orderOrRecord: string | null;
  details: string | null;
  createdAt: string;
}

function normalizeDepartment(dept: string): NormalizedDepartment {
  const cleaned = dept.trim().toLowerCase().replace(/\s+/g, " ");

  if (
    cleaned === "shared / both departments" ||
    cleaned === "shared / both" ||
    cleaned === "shared" ||
    cleaned === "both"
  ) {
    return "SHARED";
  }

  if (cleaned === "sublimation") {
    return "SUBLIMATION";
  }

  if (
    cleaned === "tarp/stickers" ||
    cleaned === "tarp / stickers" ||
    cleaned === "tarp & stickers" ||
    cleaned === "tarp and stickers"
  ) {
    return "TARP_STICKERS";
  }

  return "OTHER";
}

function isSharedDept(dept: string): boolean {
  return normalizeDepartment(dept) === "SHARED";
}

function getDeptBadgeStyle(dept: string): string {
  const norm = normalizeDepartment(dept);
  if (norm === "SHARED") {
    return "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200";
  }
  if (norm === "SUBLIMATION") {
    return "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200";
  }
  return "bg-amber-50 text-amber-800 ring-1 ring-amber-200";
}

function splitMaterials(materialsText: string): string[] {
  return materialsText
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
}

function formatTimestamp(raw: string): string {
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDetails(raw: string | null): string | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.entries(parsed)
      .filter(([, v]) => v !== null && v !== undefined && v !== "")
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(" • ");
  } catch {
    return raw;
  }
}

export default function SupplierContactsPage() {
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Top Department Pill Filter
  const [topDept, setTopDept] = useState<TopDeptFilter>("ALL");

  // Filter Bar Inputs
  const [searchInput, setSearchInput] = useState("");
  const [dropdownDeptInput, setDropdownDeptInput] = useState<
    "All" | SupplierDepartment
  >("All");
  const [sortInput, setSortInput] = useState<SortOption>("supplier-name");

  // Applied Filter States
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedDropdownDept, setAppliedDropdownDept] = useState<
    "All" | SupplierDepartment
  >("All");
  const [appliedSort, setAppliedSort] = useState<SortOption>("supplier-name");

  // Modals & Audit Trail Drawer
  const [selectedProfile, setSelectedProfile] =
    useState<SupplierRecord | null>(null);
  const [copiedContact, setCopiedContact] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [inventoryMaterials, setInventoryMaterials] = useState<InventoryMaterial[]>([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);
  const [materialsError, setMaterialsError] = useState<string | null>(null);
  const [editingMaterial, setEditingMaterial] = useState<{
    materialId: string;
    linkId: string | null;
  } | null>(null);
  const [materialPrice, setMaterialPrice] = useState("");
  const [materialUnit, setMaterialUnit] = useState("");
  const [materialNotes, setMaterialNotes] = useState("");
  const [savingMaterial, setSavingMaterial] = useState(false);
  const [comparisonMaterialId, setComparisonMaterialId] = useState<string | null>(null);

  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditLogs, setAuditLogs] = useState<AuditTrailEntry[]>([]);
  const [isLoadingAudit, setIsLoadingAudit] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  // Add Supplier Contact Form States
  const [supplierName, setSupplierName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [department, setDepartment] = useState<SupplierDepartment>(
    "Shared / Both Departments"
  );
  const [materialsSupplied, setMaterialsSupplied] = useState("");
  const [pricingNotes, setPricingNotes] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadSuppliers = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/suppliers", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setLoadError(
          data?.error || `Failed to load suppliers (HTTP ${res.status})`
        );
        return;
      }
      setSuppliers(Array.isArray(data?.suppliers) ? data.suppliers : []);
    } catch {
      setLoadError("Network error habang kumukuha ng supplier contacts.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadAuditTrails = useCallback(async () => {
    setIsLoadingAudit(true);
    setAuditError(null);
    try {
      const res = await fetch(
        "/api/audit-trails?module=Supplier%20Contacts&limit=30",
        { cache: "no-store" }
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setAuditError(
          data?.error || `Failed to load audit trail (HTTP ${res.status})`
        );
        return;
      }
      setAuditLogs(Array.isArray(data?.logs) ? data.logs : []);
    } catch {
      setAuditError("Network error habang kinukuha ang audit trail.");
    } finally {
      setIsLoadingAudit(false);
    }
  }, []);

  const loadInventoryMaterials = useCallback(async () => {
    setMaterialsLoading(true);
    setMaterialsError(null);
    try {
      const res = await fetch("/api/materials", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load materials.");
      }
      if (!Array.isArray(data.materials)) {
        throw new Error("The server returned an invalid materials list.");
      }
      setInventoryMaterials(data.materials);
    } catch (error: unknown) {
      setMaterialsError(
        error instanceof Error ? error.message : "Failed to load materials."
      );
    } finally {
      setMaterialsLoading(false);
    }
  }, []);

  const openSupplierProfile = (supplier: SupplierRecord) => {
    setSelectedProfile(supplier);
    setCopiedContact(false);
    setInventoryMaterials([]);
    setEditingMaterial(null);
    setComparisonMaterialId(null);
    void loadInventoryMaterials();
  };

  const openMaterialForm = (material?: InventoryMaterial, link?: MaterialSupplier) => {
    setEditingMaterial({ materialId: material?.id || "", linkId: link?.id || null });
    setMaterialPrice(link ? String(link.unitPrice) : "");
    setMaterialUnit(link?.uom || material?.unit || "");
    setMaterialNotes(link?.notes || "");
    setMaterialsError(null);
  };

  const saveSupplierMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile || !editingMaterial) return;
    const price = Number(materialPrice);
    if (!editingMaterial.materialId || !materialUnit.trim() || !materialPrice.trim() || !Number.isFinite(price) || price < 0) {
      setMaterialsError("Select a material and enter a valid price and unit.");
      return;
    }
    if (
      !editingMaterial.linkId &&
      inventoryMaterials.find((material) => material.id === editingMaterial.materialId)
        ?.suppliers.some((supplier) => supplier.supplierId === selectedProfile.id)
    ) {
      setMaterialsError("This material is already linked. Use Edit to change its price.");
      return;
    }
    setSavingMaterial(true);
    setMaterialsError(null);
    try {
      const res = await fetch(
        `/api/materials/${encodeURIComponent(editingMaterial.materialId)}/suppliers`,
        {
          method: editingMaterial.linkId ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplierId: selectedProfile.id,
            linkId: editingMaterial.linkId,
            unitPrice: price,
            uom: materialUnit.trim(),
            notes: materialNotes.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save material pricing.");
      setEditingMaterial(null);
      await loadInventoryMaterials();
    } catch (error: unknown) {
      setMaterialsError(
        error instanceof Error ? error.message : "Failed to save material pricing."
      );
    } finally {
      setSavingMaterial(false);
    }
  };

  const removeSupplierMaterial = async (material: InventoryMaterial, link: MaterialSupplier) => {
    if (!window.confirm(`Remove ${material.name} from this supplier?`)) return;
    setSavingMaterial(true);
    setMaterialsError(null);
    try {
      const res = await fetch(
        `/api/materials/${encodeURIComponent(material.id)}/suppliers?linkId=${encodeURIComponent(link.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to remove the material.");
      setComparisonMaterialId(null);
      await loadInventoryMaterials();
    } catch (error: unknown) {
      setMaterialsError(
        error instanceof Error ? error.message : "Failed to remove the material."
      );
    } finally {
      setSavingMaterial(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, [loadSuppliers]);

  useEffect(() => {
    if (showAuditModal) {
      loadAuditTrails();
    }
  }, [showAuditModal, loadAuditTrails]);

  const stats = useMemo(() => {
    const total = suppliers.length;
    const sublimationCount = suppliers.filter(
      (s) => normalizeDepartment(s.department) === "SUBLIMATION"
    ).length;
    const tarpStickersCount = suppliers.filter(
      (s) => normalizeDepartment(s.department) === "TARP_STICKERS"
    ).length;
    const sharedCount = suppliers.filter(
      (s) => normalizeDepartment(s.department) === "SHARED"
    ).length;

    return {
      total,
      sublimationTotal: sublimationCount + sharedCount,
      tarpStickersTotal: tarpStickersCount + sharedCount,
    };
  }, [suppliers]);

  const handleSelectTopTab = (key: TopDeptFilter) => {
    setTopDept(key);
    if (key === "ALL") {
      setDropdownDeptInput("All");
      setAppliedDropdownDept("All");
    } else if (key === "SUBLIMATION") {
      setDropdownDeptInput("Sublimation");
      setAppliedDropdownDept("Sublimation");
    } else if (key === "TARP_STICKERS") {
      setDropdownDeptInput("Tarp/Stickers");
      setAppliedDropdownDept("Tarp/Stickers");
    }
  };

  const handleDropdownChange = (val: "All" | SupplierDepartment) => {
    setDropdownDeptInput(val);
    const norm = val === "All" ? null : normalizeDepartment(val);
    if (norm === "SUBLIMATION") {
      setTopDept("SUBLIMATION");
    } else if (norm === "TARP_STICKERS") {
      setTopDept("TARP_STICKERS");
    } else {
      setTopDept("ALL");
    }
  };

  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setAppliedDropdownDept(dropdownDeptInput);
    setAppliedSort(sortInput);
  };

  const handleResetFilters = () => {
    setTopDept("ALL");
    setSearchInput("");
    setDropdownDeptInput("All");
    setSortInput("supplier-name");
    setAppliedSearch("");
    setAppliedDropdownDept("All");
    setAppliedSort("supplier-name");
  };

  const visibleSuppliers = useMemo(() => {
    const q = appliedSearch.toLowerCase();

    const filtered = suppliers.filter((item) => {
      const itemDept = normalizeDepartment(item.department);

      const matchesTopDept =
        topDept === "ALL" ||
        (topDept === "SUBLIMATION" && itemDept === "SUBLIMATION") ||
        (topDept === "TARP_STICKERS" && itemDept === "TARP_STICKERS");

      const matchesDropdownDept =
        appliedDropdownDept === "All" ||
        itemDept === normalizeDepartment(appliedDropdownDept);

      const matchesQuery =
        !q ||
        item.supplier.toLowerCase().includes(q) ||
        item.contact.toLowerCase().includes(q) ||
        item.materials.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q) ||
        item.pricing.toLowerCase().includes(q);

      return matchesTopDept && matchesDropdownDept && matchesQuery;
    });

    return [...filtered].sort((a, b) => {
      if (appliedSort === "contact") {
        return a.contact.localeCompare(b.contact);
      }
      if (appliedSort === "pricing-count") {
        return b.linkedCount - a.linkedCount;
      }
      return a.supplier.localeCompare(b.supplier);
    });
  }, [suppliers, topDept, appliedSearch, appliedDropdownDept, appliedSort]);

  const resetAddForm = () => {
    setEditingId(null);
    setSupplierName("");
    setContactInfo("");
    setDepartment("Shared / Both Departments");
    setMaterialsSupplied("");
    setPricingNotes("");
    setSubmitError(null);
  };

  const openEditForm = (supplier: SupplierRecord) => {
    setEditingId(supplier.id);
    setSupplierName(supplier.supplier);
    setContactInfo(supplier.contact);
    setDepartment(
      supplier.department === "Shared / Both"
        ? "Shared / Both Departments"
        : supplier.department
    );
    setMaterialsSupplied(supplier.materialsSupplied);
    setPricingNotes(supplier.pricingNotes);
    setSubmitError(null);
    setSuccessMessage(null);
    setSelectedProfile(null);
    setShowAddModal(true);
  };

  const handleAddSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierName.trim() || !contactInfo.trim()) {
      setSubmitError("Supplier name and contact information are required.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/suppliers", {
        method: editingId ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          supplierName: supplierName.trim(),
          contactInfo: contactInfo.trim(),
          department,
          materialsSupplied: materialsSupplied.trim(),
          pricingNotes: pricingNotes.trim(),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSubmitError(
          `${data?.error || "Failed to save supplier."} (HTTP ${res.status})`
        );
        return;
      }

      if (Array.isArray(data?.suppliers)) {
        setSuppliers(data.suppliers);
      } else {
        await loadSuppliers();
      }

      if (showAuditModal) {
        await loadAuditTrails();
      }

      setSuccessMessage(
        editingId ? "Supplier contact updated." : "Supplier contact added."
      );
      resetAddForm();
      setShowAddModal(false);
    } catch {
      setSubmitError("Network error while saving the supplier.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyContact = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedContact(true);
      setTimeout(() => setCopiedContact(false), 1800);
    } catch {
      setCopiedContact(false);
    }
  };

  const topTabs: { key: TopDeptFilter; label: string }[] = [
    { key: "ALL", label: "All Departments" },
    { key: "SUBLIMATION", label: "Sublimation" },
    { key: "TARP_STICKERS", label: "Tarp / Stickers" },
  ];

  const hasActiveFilters =
    topDept !== "ALL" ||
    appliedSearch !== "" ||
    appliedDropdownDept !== "All" ||
    appliedSort !== "supplier-name";

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3 py-4 sm:px-6">
      {/* Top Department & Audit Trail Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-[11px] font-bold tracking-wider text-slate-500 uppercase">
            Quick Filter
          </span>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
            {topTabs.map((tab) => {
              const active = topDept === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => handleSelectTopTab(tab.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-xs"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowAuditModal(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
        >
          <History className="h-3.5 w-3.5 text-indigo-600" />
          <span>Audit Trail</span>
        </button>
      </div>

      {/* Hero Header + Stats */}
      <div className="rounded-2xl border border-slate-200/90 bg-gradient-to-br from-white via-white to-slate-50/90 p-5 shadow-xs">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
                <Sparkles className="h-3 w-3" />
                WOOP PRINTING SHOP
              </span>
              <span className="text-xs font-medium text-slate-500">
                Procurement &amp; Vendor Directory
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
              Supplier Contacts
            </h1>
            <p className="mt-1 text-xs text-slate-600 sm:text-sm">
              Manage vendor contacts, materials supplied, comparable pricing notes, and activity logs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                resetAddForm();
                setSuccessMessage(null);
                setShowAddModal(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Supplier</span>
            </button>
          </div>
        </div>

        {/* Compact KPI Strip */}
        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-200/70 bg-white px-4 py-2.5">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">
                Total Suppliers
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {stats.total}
              </p>
            </div>
            <div className="rounded-lg bg-slate-100 p-2 text-slate-700">
              <Truck className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-cyan-200/60 bg-cyan-50/30 px-4 py-2.5">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-cyan-800 uppercase">
                Sublimation &amp; Shared
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {stats.sublimationTotal}
              </p>
            </div>
            <div className="rounded-lg bg-cyan-100/80 p-2 text-cyan-800">
              <Layers className="h-4 w-4" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-amber-200/60 bg-amber-50/30 px-4 py-2.5">
            <div>
              <p className="text-[11px] font-semibold tracking-wide text-amber-800 uppercase">
                Tarp / Stickers &amp; Shared
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {stats.tarpStickersTotal}
              </p>
            </div>
            <div className="rounded-lg bg-amber-100/80 p-2 text-amber-800">
              <Tag className="h-4 w-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Search / Department / Sort Filter Card */}
      {successMessage && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          {successMessage}
        </div>
      )}
      <form
        onSubmit={handleApplyFilters}
        className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Search (Press Enter to apply)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Supplier name, phone, material, pricing..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/80 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 transition focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Department
            </label>
            <select
              value={dropdownDeptInput}
              onChange={(e) =>
                handleDropdownChange(e.target.value as "All" | SupplierDepartment)
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-800 transition focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="All">All</option>
              <option value="Shared / Both Departments">
                Shared / Both Departments
              </option>
              <option value="Sublimation">Sublimation</option>
              <option value="Tarp/Stickers">Tarp/Stickers</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Sort By
            </label>
            <select
              value={sortInput}
              onChange={(e) => setSortInput(e.target.value as SortOption)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-sm text-slate-800 transition focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="supplier-name">Supplier name</option>
              <option value="contact">Contact</option>
              <option value="pricing-count">Linked prices</option>
            </select>
          </div>

          <div className="flex items-center gap-2 lg:col-span-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <span>Apply</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset filters"
                className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Supplier Directory Table Card */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-900 p-2 text-white">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Supplier Directory
              </h2>
              <p className="text-xs text-slate-500">
                Showing {visibleSuppliers.length} of {suppliers.length} suppliers
              </p>
            </div>
          </div>
        </div>

        {loadError && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadSuppliers}
              className="rounded-lg bg-red-700 px-2.5 py-1 text-white hover:bg-red-800"
            >
              Retry
            </button>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/60 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                <th className="rounded-tl-lg py-3 pr-4 pl-3">Supplier</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Materials</th>
                <th className="px-4 py-3">Pricing</th>
                <th className="rounded-tr-lg py-3 pr-3 pl-4 text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    Loading supplier contacts...
                  </td>
                </tr>
              ) : visibleSuppliers.length > 0 ? (
                visibleSuppliers.map((sup) => {
                  const materialChips = splitMaterials(sup.materials);
                  return (
                    <tr
                      key={sup.id}
                      className="transition-colors hover:bg-slate-50/90"
                    >
                      <td className="py-3.5 pr-4 pl-3 font-bold whitespace-nowrap text-slate-900">
                        {sup.supplier}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-slate-700">
                        {sup.contact}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getDeptBadgeStyle(
                            sup.department
                          )}`}
                        >
                          {sup.department}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-700">
                        <div className="flex flex-wrap gap-1.5">
                          {materialChips.map((mat, i) => (
                            <span
                              key={`${sup.id}-mat-${i}`}
                              className="inline-flex rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                            >
                              {mat}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold text-slate-800">
                        {sup.pricing}
                      </td>
                      <td className="py-3.5 pr-3 pl-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openSupplierProfile(sup)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700"
                        >
                          <UserSquare2 className="h-3.5 w-3.5 text-blue-600" />
                          <span>Profile</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(sup)}
                          aria-label={`Edit ${sup.supplier}`}
                          className="ml-1 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:border-blue-200 hover:bg-blue-50/60 hover:text-blue-700"
                        >
                          <Pencil className="h-3.5 w-3.5 text-blue-600" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    Walang supplier record na tumugma sa iyong filter o search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Supplier Profile Modal */}
      {selectedProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div role="dialog" aria-modal="true" aria-labelledby="supplier-profile-title" className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-xl">
            <div className="flex items-center justify-between gap-3 border-b border-sky-100 px-6 py-5">
              <h3 id="supplier-profile-title" className="text-lg font-bold text-sky-800 sm:text-xl">
                Supplier Profile — {selectedProfile.supplier}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                aria-label="Close supplier profile"
                className="rounded-lg p-1.5 text-sky-700 transition hover:bg-sky-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5 text-sm text-sky-900">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border-2 border-sky-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold tracking-widest text-sky-400 uppercase">Supplier</p>
                  <p className="mt-2 text-lg font-bold text-sky-800">{selectedProfile.supplier}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <p className="flex items-center gap-1 text-sky-700">
                      <Phone className="h-3.5 w-3.5" />
                      {selectedProfile.contact}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopyContact(selectedProfile.contact)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                    >
                      {copiedContact ? (
                        <>
                          <Check className="h-3 w-3 text-emerald-600" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
                <div className="rounded-xl border-2 border-sky-200 bg-white p-5 shadow-sm">
                  <p className="text-xs font-bold tracking-widest text-sky-400 uppercase">Linked Materials</p>
                  <p className="mt-2 text-3xl font-bold text-sky-800">
                    {materialsLoading || (!editingMaterial && materialsError) ? "—" : inventoryMaterials.filter((material) => material.suppliers.some((supplier) => supplier.supplierId === selectedProfile.id)).length}
                  </p>
                  <p className="mt-2 text-sky-700">{selectedProfile.department}</p>
                </div>
              </div>

              <div className="text-sm text-sky-800">
                <p><strong>Original material notes:</strong> {selectedProfile.materialsSupplied || "—"}</p>
                <p><strong>General pricing notes:</strong> {selectedProfile.pricingNotes || "—"}</p>
              </div>
              {selectedProfile.priceBreakdown.length > 0 && (
                <details className="text-xs text-sky-800">
                  <summary className="cursor-pointer font-semibold">Pricing references</summary>
                  <ul className="mt-2 space-y-1">
                    {selectedProfile.priceBreakdown.map((row, index) => (
                      <li key={index}>{row.material}: {row.priceLabel}</li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => openMaterialForm()} disabled={materialsLoading || Boolean(materialsError)} className="rounded-full bg-sky-500 px-4 py-2 text-xs font-bold text-white hover:bg-sky-600 disabled:opacity-50">
                  + Add Material
                </button>
                <button type="button" onClick={() => openEditForm(selectedProfile)} className="rounded-full border-2 border-sky-200 px-4 py-2 text-xs font-bold text-sky-700 hover:bg-sky-50">
                  Edit Supplier
                </button>
              </div>
              {materialsError && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {materialsError}{" "}
                  {!editingMaterial && <button type="button" onClick={() => void loadInventoryMaterials()} className="font-semibold underline">Retry</button>}
                </div>
              )}
              {editingMaterial && (
                <form onSubmit={saveSupplierMaterial} className="space-y-3 rounded-xl border border-sky-200 bg-sky-50 p-4">
                  <h4 className="font-bold text-sky-900">{editingMaterial.linkId ? "Edit Material Pricing" : "Add Material"}</h4>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <label className="text-xs font-semibold">Material
                      <select required disabled={Boolean(editingMaterial.linkId)} value={editingMaterial.materialId} onChange={(e) => {
                        const material = inventoryMaterials.find((item) => item.id === e.target.value);
                        setEditingMaterial({ ...editingMaterial, materialId: e.target.value });
                        setMaterialUnit(material?.unit || "");
                      }} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm disabled:bg-slate-100">
                        <option value="">Select a material</option>
                        {inventoryMaterials.filter((material) => material.id === editingMaterial.materialId || !material.suppliers.some((supplier) => supplier.supplierId === selectedProfile.id)).map((material) => (
                          <option key={material.id} value={material.id}>{material.name} ({material.code})</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-xs font-semibold">Unit
                      <input required value={materialUnit} onChange={(e) => setMaterialUnit(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold">Price
                      <input required type="number" min="0" step="0.01" value={materialPrice} onChange={(e) => setMaterialPrice(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                    </label>
                    <label className="text-xs font-semibold">Pricing Notes
                      <input value={materialNotes} onChange={(e) => setMaterialNotes(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" />
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button disabled={savingMaterial} type="submit" className="rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">{savingMaterial ? "Saving..." : "Save Material"}</button>
                    <button disabled={savingMaterial} type="button" onClick={() => { setEditingMaterial(null); setMaterialsError(null); }} className="rounded-lg border border-sky-200 bg-white px-4 py-2 text-xs font-bold text-sky-700">Cancel</button>
                  </div>
                </form>
              )}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[840px] text-left text-xs">
                  <thead className="border-b-2 border-sky-200 text-[11px] font-bold tracking-wider text-sky-400 uppercase">
                    <tr><th className="px-3 py-3">Material</th><th className="px-3 py-3">Department</th><th className="px-3 py-3">UOM</th><th className="px-3 py-3 text-right">Price</th><th className="px-3 py-3">Pricing Notes</th><th className="px-3 py-3">Compare</th><th className="px-3 py-3">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-sky-100">
                    {materialsLoading ? (
                      <tr><td colSpan={7} className="p-5 text-center text-slate-500">Loading materials...</td></tr>
                    ) : inventoryMaterials.filter((material) => material.suppliers.some((supplier) => supplier.supplierId === selectedProfile.id)).length === 0 ? (
                      <tr><td colSpan={7} className="p-5 text-center text-slate-500">{materialsError ? "Unable to load linked materials." : "No linked materials yet."}</td></tr>
                    ) : inventoryMaterials.flatMap((material) =>
                      material.suppliers.filter((supplier) => supplier.supplierId === selectedProfile.id).map((link) => (
                        <React.Fragment key={link.id}>
                          <tr>
                            <td className="px-3 py-3"><strong>{material.name}</strong><div className="mt-1 text-sky-600">{material.code}</div></td>
                            <td className="px-3 py-3">{material.department}</td>
                            <td className="px-3 py-3">{link.uom}</td>
                            <td className="px-3 py-3 text-right font-semibold">₱{Number(link.unitPrice).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            <td className="px-3 py-3">{link.notes || "—"}</td>
                            <td className="px-3 py-3"><button type="button" onClick={() => setComparisonMaterialId(comparisonMaterialId === material.id ? null : material.id)} className="rounded-full border-2 border-sky-200 px-3 py-1.5 font-bold text-sky-700 hover:bg-sky-50">{material.suppliers.length} supplier(s)</button></td>
                            <td className="whitespace-nowrap px-3 py-3">
                              <button type="button" disabled={savingMaterial} onClick={() => openMaterialForm(material, link)} aria-label={`Edit ${material.name} pricing`} className="rounded-lg border border-sky-200 p-2 text-sky-700 hover:bg-sky-50"><Pencil className="h-4 w-4" /></button>{" "}
                              <button type="button" disabled={savingMaterial} onClick={() => void removeSupplierMaterial(material, link)} aria-label={`Remove ${material.name} from supplier`} className="rounded-lg border border-sky-200 p-2 text-sky-700 hover:bg-sky-50"><Trash2 className="h-4 w-4" /></button>
                            </td>
                          </tr>
                          {comparisonMaterialId === material.id && (
                            <tr><td colSpan={7} className="bg-sky-50 px-4 py-3">
                              <strong>Supplier price comparison</strong>
                              <ul className="mt-2 space-y-1">
                                {material.suppliers.map((supplier) => <li key={supplier.id}>{supplier.supplierName}: ₱{Number(supplier.unitPrice).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / {supplier.uom}{supplier.notes ? ` — ${supplier.notes}` : ""}</li>)}
                              </ul>
                            </td></tr>
                          )}
                        </React.Fragment>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end border-t border-sky-100 bg-sky-50 px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="rounded-full border-2 border-sky-200 bg-white px-5 py-2 text-xs font-bold text-sky-700 transition hover:bg-sky-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Supplier Contact Form Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {editingId ? "Edit Supplier Contact" : "Add Supplier Contact"}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {editingId
                    ? "Update supplier information and record the change in the audit trail."
                    : "Add a supplier contact and record it in the audit trail."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  resetAddForm();
                  setShowAddModal(false);
                }}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleAddSupplierSubmit}
              className="mt-4 flex flex-1 flex-col overflow-hidden text-sm"
            >
              <div className="flex-1 space-y-4 overflow-y-auto pr-1">
                {submitError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {submitError}
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Supplier Name / Company
                  </label>
                  <input
                    type="text"
                    required
                    value={supplierName}
                    onChange={(e) => setSupplierName(e.target.value)}
                    placeholder="e.g. Metro Supplies Hub"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Contact Information
                    </label>
                    <input
                      type="text"
                      required
                      value={contactInfo}
                      onChange={(e) => setContactInfo(e.target.value)}
                      placeholder="Phone / Email / Address"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Department
                    </label>
                    <select
                      value={department}
                      onChange={(e) =>
                        setDepartment(e.target.value as SupplierDepartment)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                    >
                      <option value="Shared / Both Departments">
                        Shared / Both Departments
                      </option>
                      <option value="Sublimation">Sublimation</option>
                      <option value="Tarp/Stickers">Tarp/Stickers</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Materials Supplied
                  </label>
                  <input
                    type="text"
                    value={materialsSupplied}
                    onChange={(e) => setMaterialsSupplied(e.target.value)}
                    placeholder="e.g. Blank shirts, Subli paper..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    Pricing List / General Notes
                  </label>
                  <textarea
                    rows={4}
                    value={pricingNotes}
                    onChange={(e) => setPricingNotes(e.target.value)}
                    placeholder="Manual inputs for pricing reference..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-500/15 focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    resetAddForm();
                    setShowAddModal(false);
                  }}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50 sm:text-sm"
                >
                  {isSubmitting
                    ? "Saving..."
                    : editingId
                      ? "Save Changes"
                      : "Save Supplier"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Audit Trail Modal */}
      {showAuditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-indigo-50 p-2 text-indigo-700">
                  <History className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Audit Trail — Supplier Contacts
                  </h3>
                  <p className="text-xs text-slate-500">
                    Recent actions recorded in{" "}
                    <code className="text-slate-700">audit_trails</code>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={loadAuditTrails}
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  title="Refresh logs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowAuditModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto">
              {auditError && (
                <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
                  {auditError}
                </div>
              )}

              {isLoadingAudit ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  Loading audit logs...
                </div>
              ) : auditLogs.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
                  Wala pang audit trail logs para sa Supplier Contacts.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {auditLogs.map((log) => {
                    const formattedDetails = formatDetails(log.details);
                    return (
                      <div key={log.id} className="space-y-1 p-3.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900">
                              {log.action}
                            </span>
                            {log.orderOrRecord && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                                {log.orderOrRecord}
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {formatTimestamp(log.createdAt)}
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500">
                          By{" "}
                          <strong className="text-slate-700">
                            {log.userName}
                          </strong>{" "}
                          • <span>{log.module}</span>
                        </p>

                        {formattedDetails && (
                          <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                            {formattedDetails}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}