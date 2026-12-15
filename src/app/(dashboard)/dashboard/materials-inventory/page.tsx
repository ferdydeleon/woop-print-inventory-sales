"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Check, Truck, X, Search, Layers } from "lucide-react";

type DeptFilter = "ALL" | "SUBLIMATION" | "TARP_STICKERS";
type MaterialDeptLabel =
  | "Shared / Both"
  | "Shared / Both Departments"
  | "Sublimation"
  | "Tarp/Stickers";

interface LinkedSupplierItem {
  id: string;
  supplierId: string;
  supplierName: string;
  unitPrice: number;
  uom: string;
  notes: string;
}

interface SupplierContactInfo {
  contactName?: string;
  phone?: string;
  email?: string;
}

interface AvailableSupplierOption {
  id: string;
  name: string;
  contact?: string;
  leadTime?: string;
  contacts?: SupplierContactInfo[];
}

interface MaterialItem {
  id: string;
  name: string;
  code: string;
  category: string;
  department: MaterialDeptLabel;
  stockQuantity: number;
  unit: string;
  adjustmentReason?: string;
  suppliers: LinkedSupplierItem[];
}

const CATEGORY_OPTIONS = [
  "Blank Shirts",
  "DTF Materials",
  "Sublimation Materials",
  "Tarpaulin Materials",
  "Stickers & Vinyl",
  "General Materials",
];

const UNIT_OPTIONS = [
  "Pieces",
  "ML",
  "Liter",
  "Grams",
  "Feet",
  "Rolls",
  "Sheets",
];

function formatQuantity(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : String(qty);
}

function formatPeso(amount: number): string {
  return `P${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatSupplierOptionLabel(sup: AvailableSupplierOption): string {
  const primary = sup.contacts?.[0];
  const contactDetails =
    [primary?.contactName, primary?.phone, primary?.email]
      .filter(Boolean)
      .join(" • ") ||
    sup.contact ||
    "";

  return contactDetails ? `${sup.name} (${contactDetails})` : sup.name;
}

export default function MaterialsInventoryPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>([]);
  const [availableSuppliers, setAvailableSuppliers] = useState<
    AvailableSupplierOption[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedDept, setSelectedDept] = useState<DeptFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Material Suppliers Modal state
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>(null);
  const [selectedSupplierId, setSelectedSupplierId] = useState("");
  const [supplierUnitPrice, setSupplierUnitPrice] = useState("");
  const [supplierUom, setSupplierUom] = useState("Liter");
  const [supplierNotes, setSupplierNotes] = useState("");
  const [isSavingSupplier, setIsSavingSupplier] = useState(false);
  const [supplierError, setSupplierError] = useState<string | null>(null);

  // Add Material Modal state
  const [showAddMaterial, setShowAddMaterial] = useState(false);
  const [stockInMaterial, setStockInMaterial] = useState<MaterialItem | null>(null);
  const [materialName, setMaterialName] = useState("");
  const [materialCode, setMaterialCode] = useState("");
  const [materialCategory, setMaterialCategory] = useState("Blank Shirts");
  const [materialDept, setMaterialDept] =
    useState<MaterialDeptLabel>("Shared / Both");
  const [stockQuantity, setStockQuantity] = useState("1");
  const [unitOfMeasurement, setUnitOfMeasurement] = useState("Pieces");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/materials", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setLoadError(
          data?.error || `Failed to load data (HTTP ${res.status})`
        );
        return;
      }
      setMaterials(Array.isArray(data?.materials) ? data.materials : []);
      setAvailableSuppliers(
        Array.isArray(data?.availableSuppliers) ? data.availableSuppliers : []
      );
    } catch {
      setLoadError("Network error habang kumukuha ng data.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeSupplierMaterial = useMemo(
    () => materials.find((m) => m.id === activeMaterialId) ?? null,
    [materials, activeMaterialId]
  );

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return materials.filter((item) => {
      const isShared =
        item.department === "Shared / Both" ||
        item.department === "Shared / Both Departments";

      const matchesDept =
        selectedDept === "ALL" ||
        isShared ||
        (selectedDept === "SUBLIMATION" && item.department === "Sublimation") ||
        (selectedDept === "TARP_STICKERS" &&
          item.department === "Tarp/Stickers");

      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q);

      return matchesDept && matchesSearch;
    });
  }, [materials, selectedDept, searchQuery]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback
    }
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1500);
  };

  const openSuppliersModal = (item: MaterialItem) => {
    setActiveMaterialId(item.id);
    setSelectedSupplierId("");
    setSupplierUnitPrice("");
    setSupplierUom(item.unit === "ML" ? "Liter" : item.unit || "Pieces");
    setSupplierNotes("");
    setSupplierError(null);
  };

  const handleLinkSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSupplierMaterial || !selectedSupplierId) return;

    setIsSavingSupplier(true);
    setSupplierError(null);

    try {
      const res = await fetch(
        `/api/materials/${activeSupplierMaterial.id}/suppliers`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            supplierId: selectedSupplierId,
            unitPrice: Number(supplierUnitPrice || 0),
            uom: supplierUom.trim() || "Pieces",
            notes: supplierNotes.trim(),
          }),
        }
      );

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSupplierError(
          data?.error || `Failed to save supplier price (HTTP ${res.status})`
        );
        return;
      }

      setSelectedSupplierId("");
      setSupplierUnitPrice("");
      setSupplierNotes("");
      await loadData();
    } catch {
      setSupplierError("Network error habang sine-save ang supplier price.");
    } finally {
      setIsSavingSupplier(false);
    }
  };

  const handleAddMaterialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = materialName.trim();
    const normalizedCode = materialCode.trim().toUpperCase();
    if (!trimmedName || !normalizedCode) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          code: normalizedCode,
          category: materialCategory.trim() || "Blank Shirts",
          department: materialDept,
          stockQuantity: Number(stockQuantity || 0),
          stockInMaterialId: stockInMaterial?.id,
          unit: unitOfMeasurement.trim() || "Pieces",
          adjustmentReason: adjustmentReason.trim(),
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setSubmitError(
          `${data?.error || "Hindi na-save ang material."} (HTTP ${res.status})`
        );
        return;
      }

      if (Array.isArray(data?.materials)) {
        setMaterials(data.materials);
      } else {
        await loadData();
      }

      setMaterialName("");
      setMaterialCode("");
      setMaterialCategory("Blank Shirts");
      setMaterialDept("Shared / Both");
      setStockQuantity("1");
      setUnitOfMeasurement("Pieces");
      setAdjustmentReason("");
      setStockInMaterial(null);
      setShowAddMaterial(false);
    } catch {
      setSubmitError("Network error habang sine-save ang material.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deptTabs: { key: DeptFilter; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "SUBLIMATION", label: "Sublimation" },
    { key: "TARP_STICKERS", label: "Tarp/Stickers" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & Department Filter */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              Raw Stock &amp; Consumables
            </span>
          </div>

          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Materials Inventory
          </h2>
          <p className="mt-1 text-xs font-medium text-slate-600 sm:text-sm">
            Total Tracked Raw Materials: {materials.length}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <span className="px-2.5 text-xs font-semibold text-slate-500">
              Department
            </span>
            {deptTabs.map((tab) => {
              const active = selectedDept === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setSelectedDept(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setSubmitError(null);
              setStockInMaterial(null);
              setMaterialName("");
              setMaterialCode("");
              setMaterialCategory("Blank Shirts");
              setMaterialDept("Shared / Both");
              setStockQuantity("1");
              setUnitOfMeasurement("Pieces");
              setAdjustmentReason("");
              setShowAddMaterial(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Material</span>
          </button>
        </div>
      </div>

      {/* Materials Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Raw Materials Stock List
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredMaterials.length} of {materials.length} tracked
                materials
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search material, code, or category..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {loadError && (
          <div className="mt-4 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            <span>{loadError}</span>
            <button
              type="button"
              onClick={loadData}
              className="rounded-lg bg-red-700 px-2.5 py-1 text-white hover:bg-red-800"
            >
              Retry
            </button>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[840px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-4">Material Name</th>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3 text-right">Stock Quantity</th>
                <th className="px-4 py-3">Unit</th>
                <th className="py-3 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    Loading materials...
                  </td>
                </tr>
              ) : filteredMaterials.length > 0 ? (
                filteredMaterials.map((item) => {
                  const isCopied = copiedCode === item.code;
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        {item.name}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">
                        {item.code}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {item.category}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {item.department}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">
                        {formatQuantity(item.stockQuantity)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{item.unit}</td>
                      <td className="py-3 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setStockInMaterial(item);
                              setMaterialName(item.name);
                              setMaterialCode(item.code);
                              setMaterialCategory(item.category);
                              setMaterialDept(item.department);
                              setUnitOfMeasurement(item.unit);
                              setStockQuantity("1");
                              setAdjustmentReason("");
                              setSubmitError(null);
                              setShowAddMaterial(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            <span>Stock In</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.code)}
                            title={`Copy code ${item.code}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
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
                            onClick={() => openSuppliersModal(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50/70 px-2.5 py-1 text-xs font-semibold text-blue-700 transition hover:bg-blue-100"
                          >
                            <Truck className="h-3.5 w-3.5" />
                            <span>Suppliers</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    Walang raw material na tumugma sa napiling filter o search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Material Modal */}
      {showAddMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {stockInMaterial ? "Stock In" : "Add Material"}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddMaterial(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleAddMaterialSubmit}
              className="mt-4 space-y-3.5 text-sm"
            >
              {submitError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                  {submitError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Material Name
                </label>
                <input
                  type="text"
                  required
                  value={materialName}
                  readOnly={Boolean(stockInMaterial)}
                  onChange={(e) => setMaterialName(e.target.value)}
                  placeholder="e.g. Drifit Shirt White L"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Code / Identifier
                  </label>
                  <input
                    type="text"
                    required
                    value={materialCode}
                    readOnly={Boolean(stockInMaterial)}
                    onChange={(e) => setMaterialCode(e.target.value)}
                    placeholder="e.g. SHT-W-L"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 uppercase"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Category
                  </label>
                  <input
                    type="text"
                    list="material-category-options"
                    required
                    value={materialCategory}
                    readOnly={Boolean(stockInMaterial)}
                    onChange={(e) => setMaterialCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                  <datalist id="material-category-options">
                    {CATEGORY_OPTIONS.map((cat) => (
                      <option key={cat} value={cat} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Department
                </label>
                <select
                  value={materialDept}
                  disabled={Boolean(stockInMaterial)}
                  onChange={(e) =>
                    setMaterialDept(e.target.value as MaterialDeptLabel)
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                >
                  <option value="Shared / Both">
                    Shared / Both Departments
                  </option>
                  <option value="Sublimation">Sublimation</option>
                  <option value="Tarp/Stickers">Tarp/Stickers</option>
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    {stockInMaterial ? "Quantity to Add" : "Stock Quantity"}
                  </label>
                  <input
                    type="number"
                    step="0.001"
                    min={stockInMaterial ? "0.001" : undefined}
                    required
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Unit of Measurement
                  </label>
                  <input
                    type="text"
                    list="material-unit-options"
                    required
                    value={unitOfMeasurement}
                    readOnly={Boolean(stockInMaterial)}
                    onChange={(e) => setUnitOfMeasurement(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                  <datalist id="material-unit-options">
                    {UNIT_OPTIONS.map((u) => (
                      <option key={u} value={u} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reason for stock addition / adjustment
                </label>
                <textarea
                  rows={2}
                  value={adjustmentReason}
                  onChange={(e) => setAdjustmentReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setShowAddMaterial(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? "Saving..." : stockInMaterial ? "Add Stock" : "Save Material"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Material Suppliers Modal */}
      {activeSupplierMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Material Suppliers — {activeSupplierMaterial.name} (
                {activeSupplierMaterial.code})
              </h3>
              <button
                type="button"
                onClick={() => setActiveMaterialId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Link an Existing Supplier Form */}
            <form
              onSubmit={handleLinkSupplierSubmit}
              className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
            >
              <p className="font-bold text-slate-800">
                Link an Existing Supplier
              </p>

              {supplierError && (
                <p className="mt-1.5 text-xs font-medium text-red-600">
                  {supplierError}
                </p>
              )}

              <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                <select
                  required
                  value={selectedSupplierId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setSelectedSupplierId(id);
                    const existingLink = activeSupplierMaterial.suppliers.find(
                      (s) => s.supplierId === id
                    );
                    if (existingLink) {
                      setSupplierUnitPrice(String(existingLink.unitPrice));
                      setSupplierUom(existingLink.uom);
                      setSupplierNotes(existingLink.notes);
                    }
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900 sm:col-span-2"
                >
                  <option value="">Select supplier</option>
                  {availableSuppliers.map((sup) => (
                    <option key={sup.id} value={sup.id}>
                      {formatSupplierOptionLabel(sup)}
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  step="0.01"
                  required
                  value={supplierUnitPrice}
                  onChange={(e) => setSupplierUnitPrice(e.target.value)}
                  placeholder="Unit Price (e.g. 800)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900"
                />

                <input
                  type="text"
                  required
                  value={supplierUom}
                  onChange={(e) => setSupplierUom(e.target.value)}
                  placeholder="UOM (e.g. Liter)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900"
                />
              </div>

              <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="text"
                  value={supplierNotes}
                  onChange={(e) => setSupplierNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900"
                />
                <button
                  type="submit"
                  disabled={isSavingSupplier}
                  className="rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSavingSupplier ? "Saving..." : "Add / Set Price"}
                </button>
              </div>
            </form>

            {/* Linked Suppliers Table */}
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 font-semibold text-slate-500 uppercase">
                    <th className="py-2 pr-3">Supplier</th>
                    <th className="px-3 py-2">Unit Price</th>
                    <th className="px-3 py-2">UOM</th>
                    <th className="py-2 pl-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeSupplierMaterial.suppliers.length > 0 ? (
                    activeSupplierMaterial.suppliers.map((sup) => (
                      <tr key={sup.id}>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">
                          {sup.supplierName}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-800">
                          {formatPeso(sup.unitPrice)}
                        </td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {sup.uom}
                        </td>
                        <td className="py-2.5 pl-3 text-slate-500">
                          {sup.notes || "—"}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-4 text-center text-slate-500"
                      >
                        Wala pang naka-link na supplier para sa material na ito.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveMaterialId(null)}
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