"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  FolderKanban,
  Copy,
  Check,
  Trash2,
  X,
  Tag,
} from "lucide-react";

type DepartmentType = "Sublimation" | "Tarp/Stickers";
type CatalogFilterType = "All" | DepartmentType;

interface CatalogProduct {
  id: string;
  categoryId: string;
  name: string;
  code: string;
  priceBasis: "Per Piece / Per Job" | "Per Square Foot";
  baseRate: number;
  status: "Available" | "Unavailable";
}

interface CatalogCategory {
  id: string;
  name: string;
  department: DepartmentType;
}

const INITIAL_CATEGORIES: CatalogCategory[] = [
  { id: "cat-dtf", name: "Direct to Film", department: "Tarp/Stickers" },
  { id: "cat-sub-print", name: "Sublimation Print", department: "Sublimation" },
  { id: "cat-tshirt", name: "Regular T-Shirt", department: "Sublimation" },
  { id: "cat-tarp", name: "Tarpaulin & Sticker", department: "Tarp/Stickers" },
  { id: "cat-jersey", name: "Jersey", department: "Sublimation" },
  { id: "cat-full-sub", name: "Full Sublimation Printing", department: "Sublimation" },
  { id: "cat-mug", name: "Mug Printing", department: "Sublimation" },
];

const INITIAL_PRODUCTS: CatalogProduct[] = [
  {
    id: "prod-1",
    categoryId: "cat-dtf",
    name: "DTF Print Only - Small",
    code: "DTF-OWNTS-S",
    priceBasis: "Per Piece / Per Job",
    baseRate: 80.0,
    status: "Available",
  },
  {
    id: "prod-2",
    categoryId: "cat-dtf",
    name: "DTF Print Only - Medium",
    code: "DTF-OWNTS-M",
    priceBasis: "Per Piece / Per Job",
    baseRate: 110.0,
    status: "Available",
  },
  {
    id: "prod-3",
    categoryId: "cat-dtf",
    name: "DTF Print Only - Large",
    code: "DTF-OWNTS-L",
    priceBasis: "Per Piece / Per Job",
    baseRate: 140.0,
    status: "Available",
  },
  {
    id: "prod-4",
    categoryId: "cat-dtf",
    name: "DTF Print Only - Per Meter",
    code: "DTF-METER",
    priceBasis: "Per Piece / Per Job",
    baseRate: 250.0,
    status: "Available",
  },
  {
    id: "prod-5",
    categoryId: "cat-tarp",
    name: "Tarpaulin Printing - With Layout",
    code: "TARP-WLAYOUT",
    priceBasis: "Per Square Foot",
    baseRate: 20.0,
    status: "Available",
  },
  {
    id: "prod-6",
    categoryId: "cat-tarp",
    name: "Tarpaulin Printing - Without Layout",
    code: "TARP-NLAYOUT",
    priceBasis: "Per Square Foot",
    baseRate: 25.0,
    status: "Available",
  },
  {
    id: "prod-7",
    categoryId: "cat-jersey",
    name: "Basketball Jersey Sando",
    code: "SUB-JERSEY",
    priceBasis: "Per Piece / Per Job",
    baseRate: 450.0,
    status: "Available",
  },
  {
    id: "prod-8",
    categoryId: "cat-jersey",
    name: "Basketball Shorts",
    code: "SUB-SHORTS",
    priceBasis: "Per Piece / Per Job",
    baseRate: 450.0,
    status: "Available",
  },
];

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CatalogServicesPage() {
  const [selectedFilter, setSelectedFilter] = useState<CatalogFilterType>("All");
  const [categories, setCategories] = useState<CatalogCategory[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<CatalogProduct[]>(INITIAL_PRODUCTS);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Modals
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showManageCategories, setShowManageCategories] = useState(false);

  // Add Product form state
  const [prodName, setProdName] = useState("");
  const [prodCode, setProdCode] = useState("");
  const [prodCategoryId, setProdCategoryId] = useState(INITIAL_CATEGORIES[0].id);
  const [prodPriceBasis, setProdPriceBasis] =
    useState<CatalogProduct["priceBasis"]>("Per Piece / Per Job");
  const [prodBaseRate, setProdBaseRate] = useState("100.00");
  const [prodStatus, setProdStatus] = useState<CatalogProduct["status"]>("Available");

  // Manage Categories form state
  const [newCatName, setNewCatName] = useState("");
  const [newCatDept, setNewCatDept] = useState<DepartmentType>("Sublimation");

  const visibleCategories = useMemo(() => {
    if (selectedFilter === "All") return categories;
    return categories.filter((cat) => cat.department === selectedFilter);
  }, [categories, selectedFilter]);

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

  const handleToggleStatus = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, status: p.status === "Available" ? "Unavailable" : "Available" }
          : p
      )
    );
  };

  const handleDeleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  const handleAddProductSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || !prodCode.trim()) return;

    const rateNum = Math.max(0, Number(prodBaseRate) || 0);
    const created: CatalogProduct = {
      id: `prod-${Date.now()}`,
      categoryId: prodCategoryId,
      name: prodName.trim(),
      code: prodCode.trim().toUpperCase(),
      priceBasis: prodPriceBasis,
      baseRate: rateNum,
      status: prodStatus,
    };

    setProducts((prev) => [...prev, created]);
    setProdName("");
    setProdCode("");
    setProdBaseRate("100.00");
    setProdStatus("Available");
    setShowAddProduct(false);
  };

  const handleAddCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;

    const createdCat: CatalogCategory = {
      id: `cat-${Date.now()}`,
      name: newCatName.trim(),
      department: newCatDept,
    };

    setCategories((prev) => [...prev, createdCat]);
    setProdCategoryId(createdCat.id);
    setNewCatName("");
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
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
          >
            <FolderKanban className="h-4 w-4 text-slate-600" />
            <span>Manage Categories</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddProduct(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      {/* Category Sections */}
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
              {/* Category Header */}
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

              {/* Category Products Table */}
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
                        return (
                          <tr key={item.id} className="hover:bg-slate-50/80">
                            <td className="py-3 pr-4 font-semibold text-slate-900">
                              {item.name}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700">
                              {item.code}
                            </td>
                            <td className="px-4 py-3 text-slate-700">
                              {item.priceBasis}
                            </td>
                            <td className="px-4 py-3 text-right font-bold text-slate-900">
                              {formatPeso(item.baseRate)}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(item.id)}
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
                                  onClick={() => handleDeleteProduct(item.id)}
                                  title="Remove product"
                                  aria-label={`Remove ${item.name}`}
                                  className="inline-flex items-center rounded-lg border border-rose-200 bg-rose-50/70 p-1.5 text-rose-700 transition hover:bg-rose-100"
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

      {/* Add Product Modal */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Add Product / Service</h3>
              <button
                type="button"
                onClick={() => setShowAddProduct(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddProductSubmit} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Category
                </label>
                <select
                  value={prodCategoryId}
                  onChange={(e) => setProdCategoryId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name} ({cat.department})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Product / Service Name
                </label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="e.g. Sublimation Jersey Full Set"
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
                    value={prodCode}
                    onChange={(e) => setProdCode(e.target.value)}
                    placeholder="e.g. SUB-FULLSET"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 uppercase"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Base Rate (₱)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={prodBaseRate}
                    onChange={(e) => setProdBaseRate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Price Basis
                  </label>
                  <select
                    value={prodPriceBasis}
                    onChange={(e) =>
                      setProdPriceBasis(e.target.value as CatalogProduct["priceBasis"])
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="Per Piece / Per Job">Per Piece / Per Job</option>
                    <option value="Per Square Foot">Per Square Foot</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Status
                  </label>
                  <select
                    value={prodStatus}
                    onChange={(e) =>
                      setProdStatus(e.target.value as CatalogProduct["status"])
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="Available">Available</option>
                    <option value="Unavailable">Unavailable</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Save Product
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {showManageCategories && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">Manage Categories</h3>
              <button
                type="button"
                onClick={() => setShowManageCategories(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddCategorySubmit} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  New Category Name
                </label>
                <input
                  type="text"
                  required
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="e.g. Sticker Die-Cut"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Department
                </label>
                <select
                  value={newCatDept}
                  onChange={(e) => setNewCatDept(e.target.value as DepartmentType)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900"
                >
                  <option value="Sublimation">Sublimation</option>
                  <option value="Tarp/Stickers">Tarp/Stickers</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Add Category
                </button>
              </div>
            </form>

            <div className="mt-4 max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200 p-2 text-xs">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between py-2 px-2"
                >
                  <span className="font-semibold text-slate-800">{cat.name}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {cat.department}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}