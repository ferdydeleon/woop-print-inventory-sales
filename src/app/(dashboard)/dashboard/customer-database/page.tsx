"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Users,
  Search,
  ShoppingBag,
  PhilippinePeso,
  UserCheck,
  RefreshCw,
  Pencil,
  CheckCircle2,
  AlertCircle,
  Wallet,
  X,
} from "lucide-react";

type DepartmentFilter = "ALL" | "SUBLIMATION" | "TARP_STICKERS";
type PaymentStatusFilter = "ALL" | "Paid" | "Partial" | "Unpaid";

interface CustomerRecord {
  id: string;
  clientName: string;
  customerType: string;
  contactInfo: string;
  address: string;
  orders: number;
  totalSpent: number;
  totalBalance: number;
  paymentStatus: "Paid" | "Partial" | "Unpaid";
  departments: Exclude<DepartmentFilter, "ALL">[];
}

function formatPeso(amount: number): string {
  return `₱${Number(amount || 0).toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function getPaymentBadge(status: "Paid" | "Partial" | "Unpaid") {
  if (status === "Paid") {
    return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200";
  }
  if (status === "Partial") {
    return "bg-amber-50 text-amber-700 ring-1 ring-amber-200";
  }
  return "bg-rose-50 text-rose-700 ring-1 ring-rose-200";
}

export default function CustomerDatabasePage() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedDept, setSelectedDept] = useState<DepartmentFilter>("ALL");
  const [paymentFilter, setPaymentFilter] = useState<PaymentStatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  // Edit modal state
  const [editingCustomer, setEditingCustomer] = useState<CustomerRecord | null>(
    null
  );
  const [editName, setEditName] = useState("");
  const [editType, setEditType] = useState("Individual");
  const [editContact, setEditContact] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchCustomers = useCallback(async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch("/api/customers", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load customers.");
      }
      setCustomers(Array.isArray(data.customers) ? data.customers : []);
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error loading customer records."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const openEditModal = (cust: CustomerRecord) => {
    setEditingCustomer(cust);
    setEditName(cust.clientName);
    setEditType(cust.customerType || "Individual");
    setEditContact(cust.contactInfo === "—" ? "" : cust.contactInfo);
    setEditAddress(cust.address === "—" ? "" : cust.address);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCustomer || !editName.trim()) return;

    setSavingEdit(true);
    try {
      const res = await fetch("/api/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalName: editingCustomer.clientName,
          clientName: editName.trim(),
          customerType: editType,
          contactInfo: editContact.trim(),
          address: editAddress.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || "Failed to update customer.");
        return;
      }
      setEditingCustomer(null);
      await fetchCustomers();
    } finally {
      setSavingEdit(false);
    }
  };

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return customers.filter((customer) => {
      const matchesDept =
        selectedDept === "ALL" || customer.departments.includes(selectedDept);

      const matchesPayment =
        paymentFilter === "ALL" || customer.paymentStatus === paymentFilter;

      const matchesSearch =
        !query ||
        customer.clientName.toLowerCase().includes(query) ||
        customer.contactInfo.toLowerCase().includes(query) ||
        customer.address.toLowerCase().includes(query) ||
        customer.customerType.toLowerCase().includes(query) ||
        customer.paymentStatus.toLowerCase().includes(query);

      return matchesDept && matchesPayment && matchesSearch;
    });
  }, [customers, selectedDept, paymentFilter, searchQuery]);

  const cardStats = useMemo(() => {
    const totalClients = filteredCustomers.length;
    const totalOrders = filteredCustomers.reduce((sum, c) => sum + c.orders, 0);
    const totalClientSpend = filteredCustomers.reduce(
      (sum, c) => sum + c.totalSpent,
      0
    );
    const totalBalance = filteredCustomers.reduce(
      (sum, c) => sum + c.totalBalance,
      0
    );
    const paidClientsCount = filteredCustomers.filter(
      (c) => c.paymentStatus === "Paid"
    ).length;
    const unpaidClientsCount = filteredCustomers.filter(
      (c) => c.paymentStatus !== "Paid"
    ).length;

    return {
      totalClients,
      totalOrders,
      totalClientSpend,
      totalBalance,
      paidClientsCount,
      unpaidClientsCount,
    };
  }, [filteredCustomers]);

  const deptTabs: { key: DepartmentFilter; label: string }[] = [
    { key: "ALL", label: "All" },
    { key: "SUBLIMATION", label: "Sublimation" },
    { key: "TARP_STICKERS", label: "Tarp/Stickers" },
  ];

  const paymentTabs: { key: PaymentStatusFilter; label: string }[] = [
    { key: "ALL", label: "All Status" },
    { key: "Paid", label: "Paid" },
    { key: "Partial", label: "Partial" },
    { key: "Unpaid", label: "Not Paid" },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Header & Department Filter */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTS
            </span>
            <span className="text-xs font-medium text-slate-500">
              CRM &amp; Client Directory
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Customer Database
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Customer profiles are updated automatically when an order is saved.
          </p>
        </div>

        {/* Department Filter */}
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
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
      </div>

      {/* Summary Card Boxes (Clients, Orders, Paid vs Not Paid, Balance, Total) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Clients</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {cardStats.totalClients}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {cardStats.totalOrders} linked orders
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-emerald-800">
            <span>Paid Clients</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-900">
            {cardStats.paidClientsCount}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700">
            Settled accounts
          </p>
        </div>

        <div className="rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-800">
            <span>Not Paid / Partial</span>
            <AlertCircle className="h-4 w-4 text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-rose-900">
            {cardStats.unpaidClientsCount}
          </p>
          <p className="mt-1 text-[11px] text-rose-700">
            With open balance
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
            <span>Total Balance</span>
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-amber-900">
            {formatPeso(cardStats.totalBalance)}
          </p>
          <p className="mt-1 text-[11px] text-amber-700">
            Remaining receivable
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Order Value</span>
            <PhilippinePeso className="h-4 w-4 text-cyan-600" />
          </div>
          <p className="mt-2 text-xl font-extrabold text-slate-900">
            {formatPeso(cardStats.totalClientSpend)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            <ShoppingBag className="mr-1 inline h-3 w-3 text-slate-400" />
            All non-cancelled orders
          </p>
        </div>
      </div>

      {/* Customer Database Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Client Profiles
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredCustomers.length} of {customers.length} records
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Payment Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              {paymentTabs.map((pt) => (
                <button
                  key={pt.key}
                  type="button"
                  onClick={() => setPaymentFilter(pt.key)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                    paymentFilter === pt.key
                      ? "bg-blue-600 text-white"
                      : "text-slate-600 hover:bg-white hover:text-slate-900"
                  }`}
                >
                  {pt.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client, contact, or address..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={fetchCustomers}
              disabled={loading}
              title="Refresh customer list"
              className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {errorMsg ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                  <th className="py-3 pr-4">Client Name</th>
                  <th className="px-3 py-3">Customer Type</th>
                  <th className="px-3 py-3">Contact Info</th>
                  <th className="px-3 py-3">Address</th>
                  <th className="px-3 py-3 text-right">Orders</th>
                  <th className="px-3 py-3">Payment Status</th>
                  <th className="px-3 py-3 text-right">Balance</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="py-3 pl-3 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      Loading customer profiles from orders...
                    </td>
                  </tr>
                ) : filteredCustomers.length > 0 ? (
                  filteredCustomers.map((customer) => (
                    <tr key={customer.id} className="hover:bg-slate-50/80">
                      <td className="py-3 pr-4 font-semibold text-slate-900">
                        {customer.clientName}
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {customer.customerType}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {customer.contactInfo}
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {customer.address}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold text-slate-800">
                        {customer.orders}
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getPaymentBadge(
                            customer.paymentStatus
                          )}`}
                        >
                          {customer.paymentStatus === "Unpaid"
                            ? "Not Paid"
                            : customer.paymentStatus}
                        </span>
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-semibold ${
                          customer.totalBalance > 0
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {formatPeso(customer.totalBalance)}
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-slate-900">
                        {formatPeso(customer.totalSpent)}
                      </td>
                      <td className="py-3 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditModal(customer)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-blue-700"
                          title="Edit customer profile"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-8 text-center text-sm text-slate-500"
                    >
                      Walang nahanap na customer record para sa napiling filter o search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* EDIT CUSTOMER MODAL */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">
                Edit Customer — {editingCustomer.clientName}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCustomer(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Client Name *
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Customer Type
                </label>
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                >
                  <option value="Individual">Individual</option>
                  <option value="Business">Business</option>
                  <option value="Organization">Organization</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Contact Info
                </label>
                <input
                  type="text"
                  value={editContact}
                  onChange={(e) => setEditContact(e.target.value)}
                  placeholder="Phone, email, or Facebook name"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-600">
                  Address
                </label>
                <input
                  type="text"
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  placeholder="Municipality / City / Province"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="rounded-xl border border-slate-200 px-3.5 py-2 font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}