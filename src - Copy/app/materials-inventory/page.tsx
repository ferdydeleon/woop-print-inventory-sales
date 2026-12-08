"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Copy,
  Check,
  Truck,
  X,
  Search,
  Layers,
} from "lucide-react";

type DeptFilter = "ALL" | "SUBLIMATION" | "TARP_STICKERS";
type MaterialDeptLabel = "Shared / Both" | "Sublimation" | "Tarp/Stickers";

interface SupplierOption {
  name: string;
  contact: string;
  leadTime: string;
}

interface MaterialItem {
  id: string;
  name: string;
  code: string;
  category: string;
  department: MaterialDeptLabel;
  stockQuantity: number;
  unit: string;
  suppliers: SupplierOption[];
}

const DEFAULT_SUPPLIERS: Record<string, SupplierOption[]> = {
  dtf: [
    { name: "NorthLuzon DTF & Sublimation Supply", contact: "0917-550-1122", leadTime: "1-2 days" },
    { name: "Manila Print Media Hub", contact: "0918-402-8891", leadTime: "2-3 days" },
  ],
  tarp: [
    { name: "Isabela Wide Format & Ink Center", contact: "0926-771-3340", leadTime: "Same day / 1 day" },
    { name: "Cagayan Valley Sign & Media", contact: "0915-890-4412", leadTime: "2 days" },
  ],
  sublimation: [
    { name: "Premier Jersey & Fabric Trading", contact: "0917-832-1904", leadTime: "2-3 days" },
    { name: "NorthLuzon DTF & Sublimation Supply", contact: "0917-550-1122", leadTime: "1-2 days" },
  ],
};

const INITIAL_MATERIALS: MaterialItem[] = [
  {
    id: "mat-1",
    name: "DTF Film 22x39 Inches",
    code: "MAT-DTF-FILM-PC",
    category: "DTF Materials",
    department: "Shared / Both",
    stockQuantity: 85.375,
    unit: "Pieces",
    suppliers: DEFAULT_SUPPLIERS.dtf,
  },
  {
    id: "mat-2",
    name: "DTF CMYK Ink (ML)",
    code: "MAT-DTF-CMYK",
    category: "DTF Materials",
    department: "Shared / Both",
    stockQuantity: 3865.16,
    unit: "ML",
    suppliers: DEFAULT_SUPPLIERS.dtf,
  },
  {
    id: "mat-3",
    name: "DTF White Ink (ML)",
    code: "MAT-DTF-WHITE",
    category: "DTF Materials",
    department: "Shared / Both",
    stockQuantity: 3998.98,
    unit: "ML",
    suppliers: DEFAULT_SUPPLIERS.dtf,
  },
  {
    id: "mat-4",
    name: "DTF Powder (GRAMS)",
    code: "MAT-DTF-PWD",
    category: "DTF Materials",
    department: "Shared / Both",
    stockQuantity: 24996.25,
    unit: "Grams",
    suppliers: DEFAULT_SUPPLIERS.dtf,
  },
  {
    id: "mat-5",
    name: "Tarpaulin Media 39in x 164ft",
    code: "MAT-TARP-39-164",
    category: "Blank Shirts",
    department: "Shared / Both",
    stockQuantity: 141.848,
    unit: "Feet",
    suppliers: DEFAULT_SUPPLIERS.tarp,
  },
  {
    id: "mat-6",
    name: "Eco Solvent Ink",
    code: "MAT-ECO-INK",
    category: "Tarpaulin Materials",
    department: "Shared / Both",
    stockQuantity: 4000,
    unit: "ml",
    suppliers: DEFAULT_SUPPLIERS.tarp,
  },
  {
    id: "mat-7",
    name: "XS — Sublimation Fabric",
    code: "MAT-SUB-FABRIC-XS",
    category: "Sublimation Materials",
    department: "Sublimation",
    stockQuantity: 5,
    unit: "Pieces",
    suppliers: DEFAULT_SUPPLIERS.sublimation,
  },
  {
    id: "mat-8",
    name: "S — Sublimation Fabric",
    code: "MAT-SUB-FABRIC-S",
    category: "Sublimation Materials",
    department: "Sublimation",
    stockQuantity: 5,
    unit: "Pieces",
    suppliers: DEFAULT_SUPPLIERS.sublimation,
  },
  {
    id: "mat-9",
    name: "M — Sublimation Fabric",
    code: "MAT-SUB-FABRIC-M",
    category: "Sublimation Materials",
    department: "Sublimation",
    stockQuantity: 4,
    unit: "Pieces",
    suppliers: DEFAULT_SUPPLIERS.sublimation,
  },
  {
    id: "mat-10",
    name: "L — Sublimation Fabric",
    code: "MAT-SUB-FABRIC-L",
    category: "Sublimation Materials",
    department: "Sublimation",
    stockQuantity: 2,
    unit: "Pieces",
    suppliers: DEFAULT_SUPPLIERS.sublimation,
  },
  {
    id: "mat-11",
    name: "XL — Sublimation Fabric",
    code: "MAT-SUB-FABRIC-XL",
    category: "Sublimation Materials",
    department: "Sublimation",
    stockQuantity: 2,
    unit: "Pieces",
    suppliers: DEFAULT_SUPPLIERS.sublimation,
  },
  {
    id: "mat-12",
    name: "2XL — Sublimation Fabric",
    code: "MAT-SUB-FABRIC-2XL",
    category: "Sublimation Materials",
    department: "Sublimation",
    stockQuantity: 2,
    unit: "Pieces",
    suppliers: DEFAULT_SUPPLIERS.sublimation,
  },
];

function formatQuantity(qty: number): string {
  return Number.isInteger(qty) ? String(qty) : String(qty);
}

export default function MaterialsInventoryPage() {
  const [materials, setMaterials] = useState<MaterialItem[]>(INITIAL_MATERIALS);
  const [selectedDept, setSelectedDept] = useState<DeptFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Suppliers modal state
  const [activeSupplierMaterial, setActiveSupplierMaterial] = useState<MaterialItem | null>(null);

  // Add Supply modal state
  const [showAddSupply, setShowAddSupply] = useState(false);
  const [supplyName, setSupplyName] = useState("");
  const [supplyCode, setSupplyCode] = useState("");
  const [supplyCategory, setSupplyCategory] = useState("DTF Materials");
  const [supplyDept, setSupplyDept] = useState<MaterialDeptLabel>("Shared / Both");
  const [supplyQty, setSupplyQty] = useState("100");
  const [supplyUnit, setSupplyUnit] = useState("Pieces");

  const filteredMaterials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return materials.filter((item) => {
      const matchesDept =
        selectedDept === "ALL" ||
        item.department === "Shared / Both" ||
        (selectedDept === "SUBLIMATION" && item.department === "Sublimation") ||
        (selectedDept === "TARP_STICKERS" && item.department === "Tarp/Stickers");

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
      // Fallback if clipboard is restricted
    }
    setCopiedCode(code);
    setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 1500);
  };

  const handleAddSupplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplyName.trim() || !supplyCode.trim()) return;

    const parsedQty = Number(supplyQty);
    const validQty = Number.isNaN(parsedQty) ? 0 : parsedQty;

    const newItem: MaterialItem = {
      id: `mat-${Date.now()}`,
      name: supplyName.trim(),
      code: supplyCode.trim().toUpperCase(),
      category: supplyCategory.trim() || "General Materials",
      department: supplyDept,
      stockQuantity: validQty,
      unit: supplyUnit.trim() || "Pieces",
      suppliers: DEFAULT_SUPPLIERS.dtf,
    };

    setMaterials((prev) => [...prev, newItem]);
    setSupplyName("");
    setSupplyCode("");
    setSupplyQty("100");
    setShowAddSupply(false);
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
          {/* Department Filter */}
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

          {/* Add Supply Button */}
          <button
            type="button"
            onClick={() => setShowAddSupply(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Supply</span>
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
                Showing {filteredMaterials.length} of {materials.length} tracked materials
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
              {filteredMaterials.length > 0 ? (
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
                      <td className="px-4 py-3 text-slate-700">
                        {item.unit}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyCode(item.code)}
                            title={`Copy code ${item.code}`}
                            aria-label={`Copy code ${item.code}`}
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
                            onClick={() => setActiveSupplierMaterial(item)}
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
                    Walang raw material na tumugma sa napiling department o search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Supply Modal */}
      {showAddSupply && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Supply</h3>
              <button
                type="button"
                onClick={() => setShowAddSupply(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddSupplySubmit} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Material Name
                </label>
                <input
                  type="text"
                  required
                  value={supplyName}
                  onChange={(e) => setSupplyName(e.target.value)}
                  placeholder="e.g. 3XL — Sublimation Fabric"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Code
                  </label>
                  <input
                    type="text"
                    required
                    value={supplyCode}
                    onChange={(e) => setSupplyCode(e.target.value)}
                    placeholder="e.g. MAT-SUB-FABRIC-3XL"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 uppercase"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Category
                  </label>
                  <input
                    type="text"
                    required
                    value={supplyCategory}
                    onChange={(e) => setSupplyCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Department
                  </label>
                  <select
                    value={supplyDept}
                    onChange={(e) => setSupplyDept(e.target.value as MaterialDeptLabel)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
                  >
                    <option value="Shared / Both">Shared / Both</option>
                    <option value="Sublimation">Sublimation</option>
                    <option value="Tarp/Stickers">Tarp/Stickers</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={supplyQty}
                    onChange={(e) => setSupplyQty(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Unit
                  </label>
                  <input
                    type="text"
                    required
                    value={supplyUnit}
                    onChange={(e) => setSupplyUnit(e.target.value)}
                    placeholder="Pieces / ML / Grams"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddSupply(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Save Supply
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Suppliers Modal */}
      {activeSupplierMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Suppliers — {activeSupplierMaterial.name}
                </h3>
                <p className="font-mono text-xs text-slate-500">
                  {activeSupplierMaterial.code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSupplierMaterial(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {activeSupplierMaterial.suppliers.map((sup, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <p className="font-bold text-slate-900">{sup.name}</p>
                  <p className="mt-0.5 text-slate-600">Contact: {sup.contact}</p>
                  <p className="mt-0.5 text-slate-500">Lead Time: {sup.leadTime}</p>
                </div>
              ))}
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setActiveSupplierMaterial(null)}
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