"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Truck,
  UserSquare2,
  X,
  RotateCcw,
  Tag,
  Phone,
} from "lucide-react";

type TopDeptFilter = "ALL" | "SUBLIMATION" | "TARP_STICKERS";
type SupplierDepartment = "Shared / Both" | "Sublimation" | "Tarp/Stickers";
type SortOption = "supplier-name" | "contact" | "pricing-count";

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
  linkedCount: number;
  priceBreakdown: LinkedPriceDetail[];
  notes?: string;
}

const INITIAL_SUPPLIERS: SupplierRecord[] = [
  {
    id: "sup-1",
    supplier: "ES PRINT",
    contact: "91623333",
    department: "Shared / Both",
    materials: "POLYDEX",
    pricing: "165 PER KILO",
    linkedCount: 1,
    priceBreakdown: [{ material: "POLYDEX", priceLabel: "₱165.00 / kilo" }],
    notes: "Primary fabric & polyflex/polydex supplier",
  },
  {
    id: "sup-2",
    supplier: "ES PRINT",
    contact: "9162373333",
    department: "Shared / Both",
    materials: "DTF White Ink (ML) (MAT-DTF-WHITE)",
    pricing: "1 linked price(s)",
    linkedCount: 1,
    priceBreakdown: [
      { material: "DTF White Ink (ML) (MAT-DTF-WHITE)", priceLabel: "₱1.45 / ML" },
    ],
    notes: "DTF ink restock contact",
  },
  {
    id: "sup-3",
    supplier: "JOEY ONEEIGHTEIGHT",
    contact: "9270441288",
    department: "Shared / Both",
    materials:
      "DTF White Ink (ML) (MAT-DTF-WHITE), DTF Film 22x39 Inches (MAT-DTF-FILM-PC)",
    pricing: "2 linked price(s)",
    linkedCount: 2,
    priceBreakdown: [
      { material: "DTF White Ink (ML) (MAT-DTF-WHITE)", priceLabel: "₱1.40 / ML" },
      {
        material: "DTF Film 22x39 Inches (MAT-DTF-FILM-PC)",
        priceLabel: "₱28.00 / piece",
      },
    ],
    notes: "Bulk DTF film and white ink supplier",
  },
];

export default function SupplierContactsPage() {
  const [suppliers, setSuppliers] = useState<SupplierRecord[]>(INITIAL_SUPPLIERS);

  // Top Department Pill Filter
  const [topDept, setTopDept] = useState<TopDeptFilter>("ALL");

  // Filter Bar Inputs
  const [searchInput, setSearchInput] = useState("");
  const [dropdownDeptInput, setDropdownDeptInput] = useState<"All" | SupplierDepartment>("All");
  const [sortInput, setSortInput] = useState<SortOption>("supplier-name");

  // Applied Filter States
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedDropdownDept, setAppliedDropdownDept] = useState<"All" | SupplierDepartment>("All");
  const [appliedSort, setAppliedSort] = useState<SortOption>("supplier-name");

  // Modals
  const [selectedProfile, setSelectedProfile] = useState<SupplierRecord | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add Supplier Form States
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newContact, setNewContact] = useState("");
  const [newDepartment, setNewDepartment] = useState<SupplierDepartment>("Shared / Both");
  const [newMaterials, setNewMaterials] = useState("");
  const [newPricing, setNewPricing] = useState("");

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
      // Top pill filter
      const matchesTopDept =
        topDept === "ALL" ||
        item.department === "Shared / Both" ||
        (topDept === "SUBLIMATION" && item.department === "Sublimation") ||
        (topDept === "TARP_STICKERS" && item.department === "Tarp/Stickers");

      // Dropdown department filter
      const matchesDropdownDept =
        appliedDropdownDept === "All" || item.department === appliedDropdownDept;

      // Search query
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

  const handleAddSupplierSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupplierName.trim() || !newContact.trim()) return;

    const matText = newMaterials.trim() || "General Printing Supplies";
    const priceText = newPricing.trim() || "1 linked price(s)";

    const created: SupplierRecord = {
      id: `sup-${Date.now()}`,
      supplier: newSupplierName.trim().toUpperCase(),
      contact: newContact.trim(),
      department: newDepartment,
      materials: matText,
      pricing: priceText,
      linkedCount: 1,
      priceBreakdown: [{ material: matText, priceLabel: priceText }],
      notes: "Added via Supplier Contacts",
    };

    setSuppliers((prev) => [...prev, created]);
    setNewSupplierName("");
    setNewContact("");
    setNewDepartment("Shared / Both");
    setNewMaterials("");
    setNewPricing("");
    setShowAddModal(false);
  };

  const topTabs: { key: TopDeptFilter; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "SUBLIMATION", label: "Sublimation" },
    { key: "TARP_STICKERS", label: "Tarp/Stickers" },
  ];

  const hasActiveFilters =
    topDept !== "ALL" ||
    appliedSearch !== "" ||
    appliedDropdownDept !== "All" ||
    appliedSort !== "supplier-name";

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Department Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">
            Department
          </span>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {topTabs.map((tab) => {
              const active = topDept === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setTopDept(tab.key)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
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
        </div>

        <span className="text-xs text-slate-500">
          {suppliers.length} registered supplier profiles
        </span>
      </div>

      {/* Main Title & Add Supplier Button */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              Procurement &amp; Vendor Directory
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Supplier Contacts
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Search, supplier profiles, material links and comparable purchase prices.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          <span>Add Supplier</span>
        </button>
      </div>

      {/* Search / Department / Sort Filter Card */}
      <form
        onSubmit={handleApplyFilters}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12 lg:items-end">
          {/* Search (Enter to apply) */}
          <div className="lg:col-span-5">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Search (Enter to apply)
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Name, phone, material, department"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Department */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Department
            </label>
            <select
              value={dropdownDeptInput}
              onChange={(e) =>
                setDropdownDeptInput(e.target.value as "All" | SupplierDepartment)
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="All">All</option>
              <option value="Shared / Both">Shared / Both</option>
              <option value="Sublimation">Sublimation</option>
              <option value="Tarp/Stickers">Tarp/Stickers</option>
            </select>
          </div>

          {/* Sort */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Sort
            </label>
            <select
              value={sortInput}
              onChange={(e) => setSortInput(e.target.value as SortOption)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="supplier-name">Supplier name</option>
              <option value="contact">Contact</option>
              <option value="pricing-count">Linked prices</option>
            </select>
          </div>

          {/* Search / Apply */}
          <div className="flex items-center gap-2 lg:col-span-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <span>Search / Apply</span>
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                title="Reset filters"
                className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-100"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Supplier Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Supplier Directory
              </h3>
              <p className="text-xs text-slate-500">
                Showing {visibleSuppliers.length} of {suppliers.length} suppliers
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-4">Supplier</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Materials</th>
                <th className="px-4 py-3">Pricing</th>
                <th className="py-3 pl-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {visibleSuppliers.length > 0 ? (
                visibleSuppliers.map((sup) => (
                  <tr key={sup.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 pr-4 font-bold whitespace-nowrap text-slate-900">
                      {sup.supplier}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs whitespace-nowrap text-slate-700">
                      {sup.contact}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {sup.department}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs leading-relaxed text-slate-700">
                      {sup.materials}
                    </td>
                    <td className="px-4 py-3.5 font-semibold whitespace-nowrap text-slate-800">
                      {sup.pricing}
                    </td>
                    <td className="py-3.5 pl-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedProfile(sup)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                      >
                        <UserSquare2 className="h-3.5 w-3.5 text-blue-600" />
                        <span>Profile</span>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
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
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {selectedProfile.supplier} — Supplier Profile
                </h3>
                <p className="text-xs text-slate-500">
                  Material links &amp; comparable purchase prices
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
                <div>
                  <span className="text-slate-500">Contact Number</span>
                  <p className="mt-0.5 flex items-center gap-1 font-mono font-bold text-slate-900">
                    <Phone className="h-3 w-3 text-blue-600" />
                    {selectedProfile.contact}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Department</span>
                  <p className="mt-0.5 flex items-center gap-1 font-semibold text-slate-900">
                    <Tag className="h-3 w-3 text-cyan-600" />
                    {selectedProfile.department}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-slate-600">
                  Linked Materials &amp; Comparable Prices
                </p>
                <div className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {selectedProfile.priceBreakdown.map((row, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                    >
                      <span className="font-medium text-slate-800">
                        {row.material}
                      </span>
                      <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-800">
                        {row.priceLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {selectedProfile.notes && (
                <p className="text-xs text-slate-500">
                  Note: {selectedProfile.notes}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedProfile(null)}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Close Profile
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Supplier Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Supplier</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleAddSupplierSubmit}
              className="mt-4 space-y-3 text-sm"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Supplier Name
                </label>
                <input
                  type="text"
                  required
                  value={newSupplierName}
                  onChange={(e) => setNewSupplierName(e.target.value)}
                  placeholder="e.g. NORTH LUZON PRINT SUPPLY"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Contact Number
                  </label>
                  <input
                    type="text"
                    required
                    value={newContact}
                    onChange={(e) => setNewContact(e.target.value)}
                    placeholder="e.g. 09171234567"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Department
                  </label>
                  <select
                    value={newDepartment}
                    onChange={(e) =>
                      setNewDepartment(e.target.value as SupplierDepartment)
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="Shared / Both">Shared / Both</option>
                    <option value="Sublimation">Sublimation</option>
                    <option value="Tarp/Stickers">Tarp/Stickers</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Linked Materials
                </label>
                <input
                  type="text"
                  value={newMaterials}
                  onChange={(e) => setNewMaterials(e.target.value)}
                  placeholder="e.g. DTF White Ink (ML) (MAT-DTF-WHITE)"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Pricing Summary
                </label>
                <input
                  type="text"
                  value={newPricing}
                  onChange={(e) => setNewPricing(e.target.value)}
                  placeholder="e.g. 1 linked price(s) or 165 PER KILO"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}