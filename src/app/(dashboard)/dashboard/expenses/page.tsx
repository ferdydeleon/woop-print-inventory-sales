"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Receipt,
  Trash2,
  X,
  Calendar,
  Building2,
  FileText,
  Wallet,
} from "lucide-react";

type Department = "Sublimation" | "Tarp/Stickers";
type DepartmentFilter = "ALL" | Department;

interface ExpenseRecord {
  id: string;
  monthKey: string; // e.g. "2026-11"
  date: string; // e.g. "Nov 18, 2026"
  categoryAndItem: string;
  department: Department;
  notes: string;
  amount: number;
}

const INITIAL_EXPENSES: ExpenseRecord[] = [];

const CATEGORY_PRESETS: { label: string; department: Department }[] = [
  { label: "Sublimation Fabric & Paper", department: "Sublimation" },
  { label: "Sublimation Ink", department: "Sublimation" },
  { label: "DTF Powder, Ink & Film", department: "Sublimation" },
  { label: "Tarpaulin Media Roll", department: "Tarp/Stickers" },
  { label: "Vinyl Sticker Media & Laminate", department: "Tarp/Stickers" },
  { label: "Solvent / Eco-Solvent Ink", department: "Tarp/Stickers" },
  { label: "Shop Supplies & Maintenance", department: "Sublimation" },
];

function formatPeso(amount: number): string {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function getDepartmentBadgeClass(department: Department): string {
  switch (department) {
    case "Sublimation":
      return "bg-cyan-50 text-cyan-800 ring-1 ring-cyan-200/80";
    case "Tarp/Stickers":
      return "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200/80";
  }
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<ExpenseRecord[]>(INITIAL_EXPENSES);
  const [selectedMonth, setSelectedMonth] = useState<string>("2026-11");
  const [departmentFilter, setDepartmentFilter] = useState<DepartmentFilter>("ALL");

  // Log Expense Modal State
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [dateInput, setDateInput] = useState("2026-11-15");
  const [categoryInput, setCategoryInput] = useState("Sublimation Fabric & Paper");
  const [departmentInput, setDepartmentInput] = useState<Department>("Sublimation");
  const [notesInput, setNotesInput] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [formError, setFormError] = useState("");

  const availableMonths = useMemo(() => {
    const set = new Set<string>(["2026-11"]);
    for (const item of expenses) {
      set.add(item.monthKey);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [expenses]);

  const monthHeading = useMemo(() => {
    const [yearStr, monthStr] = selectedMonth.split("-");
    const year = Number(yearStr);
    const monthIndex = Number(monthStr) - 1;
    if (!year || Number.isNaN(monthIndex)) return selectedMonth;
    const dateObj = new Date(year, monthIndex, 1);
    return dateObj.toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [selectedMonth]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((item) => {
      const matchesMonth = item.monthKey === selectedMonth;
      const matchesDept =
        departmentFilter === "ALL" || item.department === departmentFilter;
      return matchesMonth && matchesDept;
    });
  }, [expenses, selectedMonth, departmentFilter]);

  const monthTotal = useMemo(() => {
    return filteredExpenses.reduce((sum, item) => sum + item.amount, 0);
  }, [filteredExpenses]);

  const handleOpenLogModal = () => {
    const defaultDay =
      selectedMonth === "2026-11" ? "2026-11-15" : `${selectedMonth}-01`;
    setDateInput(defaultDay);
    setCategoryInput("Sublimation Fabric & Paper");
    setDepartmentInput("Sublimation");
    setNotesInput("");
    setAmountInput("");
    setFormError("");
    setIsLogOpen(true);
  };

  const handlePresetSelect = (preset: {
    label: string;
    department: Department;
  }) => {
    setCategoryInput(preset.label);
    setDepartmentInput(preset.department);
  };

  const handleSaveExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = Number(amountInput);

    if (!categoryInput.trim()) {
      setFormError("Please enter a category or related item.");
      return;
    }
    if (!dateInput) {
      setFormError("Please select a date.");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError("Please enter a valid amount greater than 0.");
      return;
    }

    const [y, m, d] = dateInput.split("-").map(Number);
    const parsedDate = new Date(y, (m || 1) - 1, d || 1);
    const formattedDate = parsedDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
    const monthKey = `${y}-${String(m).padStart(2, "0")}`;

    const newRecord: ExpenseRecord = {
      id: `exp-${Date.now()}`,
      monthKey,
      date: formattedDate,
      categoryAndItem: categoryInput.trim(),
      department: departmentInput,
      notes: notesInput.trim() || "—",
      amount: parsedAmount,
    };

    setExpenses((prev) => [newRecord, ...prev]);
    setSelectedMonth(monthKey);
    setIsLogOpen(false);
  };

  const handleDeleteExpense = (id: string) => {
    setExpenses((prev) => prev.filter((item) => item.id !== id));
  };

  const deptTabs: { key: DepartmentFilter; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "Sublimation", label: "Sublimation" },
    { key: "Tarp/Stickers", label: "Tarp/Stickers" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Department Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold tracking-wider text-slate-600 uppercase">
            Department
          </span>
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {deptTabs.map((tab) => {
              const active = departmentFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setDepartmentFilter(tab.key)}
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

        <div className="flex items-center gap-2">
          <label
            htmlFor="expense-month-select"
            className="text-xs font-semibold text-slate-500"
          >
            Period:
          </label>
          <select
            id="expense-month-select"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs font-semibold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
          >
            {availableMonths.map((mKey) => (
              <option key={mKey} value={mKey}>
                {mKey}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Header & Monthly Total Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              Operating Costs &amp; Purchases
            </span>
          </div>
          <h1 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Expenses
          </h1>
          <p className="mt-1 font-mono text-sm font-semibold text-slate-700">
            Total for {selectedMonth}:{" "}
            <span className="text-blue-700">{formatPeso(monthTotal)}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenLogModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            <span>Log Expense</span>
          </button>
        </div>
      </div>

      {/* Monthly Section Header & Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">
              {monthHeading}
            </h2>
          </div>
          <span className="text-xs font-medium text-slate-500">
            {filteredExpenses.length}{" "}
            {filteredExpenses.length === 1 ? "entry" : "entries"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Category &amp; Related Item</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-12 text-center text-sm text-slate-500"
                  >
                    No expenses found for this month.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((row) => (
                  <tr
                    key={row.id}
                    className="transition hover:bg-slate-50/90"
                  >
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600">
                      {row.date}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {row.categoryAndItem}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getDepartmentBadgeClass(
                          row.department
                        )}`}
                      >
                        {row.department}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {row.notes}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-semibold whitespace-nowrap text-slate-900">
                      {formatPeso(row.amount)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleDeleteExpense(row.id)}
                        title="Delete expense"
                        className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Expense Modal */}
      {isLogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Receipt className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Log Expense
                  </h3>
                  <p className="text-xs text-slate-500">
                    Record a new expense under Sublimation or Tarp/Stickers.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLogOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="mt-4 space-y-4">
              {/* Quick Category Presets */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Quick Presets
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORY_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handlePresetSelect(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        categoryInput === preset.label &&
                        departmentInput === preset.department
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white hover:text-slate-900"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Date
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="date"
                      value={dateInput}
                      onChange={(e) => setDateInput(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Department
                  </label>
                  <div className="relative">
                    <Building2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <select
                      value={departmentInput}
                      onChange={(e) =>
                        setDepartmentInput(e.target.value as Department)
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
                    >
                      <option value="Sublimation">Sublimation</option>
                      <option value="Tarp/Stickers">Tarp/Stickers</option>
                    </select>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Category &amp; Related Item
                </label>
                <input
                  type="text"
                  value={categoryInput}
                  onChange={(e) => setCategoryInput(e.target.value)}
                  placeholder="e.g., Tarpaulin Media 39in x 164ft"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Amount (₱)
                </label>
                <div className="relative">
                  <Wallet className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 font-mono text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Notes
                </label>
                <div className="relative">
                  <FileText className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                  <textarea
                    rows={2}
                    value={notesInput}
                    onChange={(e) => setNotesInput(e.target.value)}
                    placeholder="Supplier receipt #, batch details, or remarks..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsLogOpen(false)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}