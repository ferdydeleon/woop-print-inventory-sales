"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  Eye,
  Trash2,
  Printer,
} from "lucide-react";
import { createStatementHtml, filterOrdersByDate, formatPeso, getStatementTotals } from "@/lib/customer-statement";

type DepartmentFilter = "ALL" | "SUBLIMATION" | "TARP_STICKERS";
type PaymentStatusFilter = "ALL" | "Paid" | "Partial" | "Unpaid";

interface CustomerRecord {
  id: string;
  clientName: string;
  customerType: string;
  contactInfo: string;
  email: string;
  facebook: string;
  address: string;
  orders: number;
  totalSpent: number;
  totalBalance: number;
  paymentStatus: "Paid" | "Partial" | "Unpaid";
  departments: Exclude<DepartmentFilter, "ALL">[];
}

interface CustomerOrderItem {
  id: string;
  designBatch: string;
  productName: string;
  serviceType: string;
  details: string;
  qty: number;
  rate: number;
  lineTotal: number;
}

interface CustomerOrder {
  id: string;
  orderNo: string;
  orderKind: "combined" | "per_piece" | "prints";
  orderDate: string;
  productionStatus: string;
  grandTotal: number;
  totalPaid: number;
  balance: number;
  orderStatus: "Active" | "Cancelled" | "Archived";
  items: CustomerOrderItem[];
}

interface CustomerPayment {
  id: string;
  orderId: string;
  orderNo: string;
  paymentDate: string;
  paymentMethod: string;
  amount: number;
}

interface CustomerProfile {
  customer: Pick<
    CustomerRecord,
    "id" | "clientName" | "customerType" | "contactInfo" | "email" | "facebook" | "address"
  >;
  summary: {
    orders: number;
    purchases: number;
    payments: number;
    outstanding: number;
  };
  orders: CustomerOrder[];
  payments: CustomerPayment[];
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
  const [editEmail, setEditEmail] = useState("");
  const [editFacebook, setEditFacebook] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [viewingCustomer, setViewingCustomer] =
    useState<CustomerRecord | null>(null);
  const [customerProfile, setCustomerProfile] =
    useState<CustomerProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(
    null
  );
  const [orderDateFrom, setOrderDateFrom] = useState("");
  const [orderDateTo, setOrderDateTo] = useState("");
  const [statementHtml, setStatementHtml] = useState("");
  const [statementReady, setStatementReady] = useState(false);
  const [statementError, setStatementError] = useState("");
  const statementFrame = useRef<HTMLIFrameElement>(null);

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
    setViewingCustomer(null);
    setCustomerProfile(null);
    setEditingCustomer(cust);
    setEditName(cust.clientName);
    setEditType(cust.customerType || "Individual");
    setEditContact(cust.contactInfo === "—" ? "" : cust.contactInfo);
    setEditEmail(cust.email || "");
    setEditFacebook(cust.facebook || "");
    setEditAddress(cust.address === "—" ? "" : cust.address);
  };

  const openCustomerProfile = async (customer: CustomerRecord) => {
    setViewingCustomer(customer);
    setCustomerProfile(null);
    setProfileError("");
    setProfileLoading(true);
    setOrderDateFrom("");
    setOrderDateTo("");
    try {
      const response = await fetch(
        `/api/customers/${encodeURIComponent(customer.id)}`,
        { cache: "no-store" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load the customer profile.");
      }
      setCustomerProfile(data as CustomerProfile);
    } catch (error) {
      setProfileError(
        error instanceof Error
          ? error.message
          : "An error occurred while loading the customer profile."
      );
    } finally {
      setProfileLoading(false);
    }
  };

  const closeCustomerProfile = () => {
    setViewingCustomer(null);
    setCustomerProfile(null);
    setProfileError("");
    setSelectedOrder(null);
    setStatementHtml("");
  };

  const invalidDateRange = Boolean(orderDateFrom && orderDateTo && orderDateFrom > orderDateTo);
  const filteredOrders = useMemo(
    () => customerProfile && !invalidDateRange
      ? filterOrdersByDate(customerProfile.orders, orderDateFrom, orderDateTo)
      : [],
    [customerProfile, orderDateFrom, orderDateTo, invalidDateRange]
  );
  const filteredPayments = useMemo(() => {
    const ids = new Set(filteredOrders.map((order) => order.id));
    return customerProfile?.payments.filter((payment) => ids.has(payment.orderId)) || [];
  }, [customerProfile, filteredOrders]);
  const statementTotals = useMemo(() => getStatementTotals(filteredOrders), [filteredOrders]);

  const openStatement = () => {
    if (!customerProfile || invalidDateRange) return;
    setStatementReady(false);
    setStatementError("");
    const date = new Date().toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
    setStatementHtml(createStatementHtml(customerProfile.customer, filteredOrders, orderDateFrom, orderDateTo, date));
  };

  const printStatement = () => {
    const frame = statementFrame.current?.contentWindow;
    if (!frame) {
      setStatementError("The statement is not ready to print. Please try again.");
      return;
    }
    try {
      frame.focus();
      frame.print();
    } catch {
      setStatementError("Could not open the print dialog. Please try again.");
    }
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
          email: editEmail.trim(),
          facebook: editFacebook.trim(),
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

  const handleArchiveCustomer = async (customer: CustomerRecord) => {
    if (
      !window.confirm(
        `Archive ${customer.clientName} and all orders under this name? Orders and payments will be preserved and orders can be restored from Archive.`
      )
    ) return;
    try {
      const response = await fetch("/api/customers", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: customer.id, clientName: customer.clientName }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Failed to archive customer.");
      await fetchCustomers();
    } catch (error) {
      alert(error instanceof Error ? error.message : "Failed to archive customer.");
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
        customer.email.toLowerCase().includes(query) ||
        customer.facebook.toLowerCase().includes(query) ||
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
                  <th className="py-3 pl-3 text-right">Actions</th>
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
                        <button
                          type="button"
                          onClick={() => openCustomerProfile(customer)}
                          className="text-left font-semibold text-blue-700 underline-offset-2 hover:text-blue-900 hover:underline"
                          aria-label={`View orders for ${customer.clientName}`}
                        >
                          {customer.clientName}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {customer.customerType}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">
                        {customer.contactInfo}
                        {customer.email && <span className="block">{customer.email}</span>}
                        {customer.facebook && <span className="block">{customer.facebook}</span>}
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
                        <button
                          type="button"
                          onClick={() => handleArchiveCustomer(customer)}
                          className="ml-2 inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                          title="Archive customer and orders"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Archive</span>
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
                      No customer records match the selected filters or search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {viewingCustomer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 backdrop-blur-2xs sm:p-5"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeCustomerProfile();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-profile-title"
            className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-sky-100 px-5 py-4">
              <h2
                id="customer-profile-title"
                className="text-base font-extrabold text-sky-800 sm:text-lg"
              >
                Customer Profile — {viewingCustomer.clientName}
              </h2>
              <button
                type="button"
                onClick={closeCustomerProfile}
                className="rounded-lg p-1.5 text-sky-600 transition hover:bg-sky-50"
                aria-label="Close customer profile"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {profileLoading ? (
                <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Loading customer orders...
                </div>
              ) : profileError ? (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {profileError}
                </div>
              ) : customerProfile ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-sky-800">
                          {customerProfile.customer.clientName}
                        </h3>
                        <span className="rounded-full bg-fuchsia-50 px-2.5 py-1 text-[10px] font-bold text-fuchsia-700">
                          Customer ID: {customerProfile.customer.id}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-sky-500">
                        {customerProfile.customer.customerType}
                        {customerProfile.customer.contactInfo
                          ? ` · ${customerProfile.customer.contactInfo}`
                          : ""}
                        {customerProfile.customer.email ? ` · ${customerProfile.customer.email}` : ""}
                        {customerProfile.customer.facebook ? ` · ${customerProfile.customer.facebook}` : ""}
                        {customerProfile.customer.address
                          ? ` · ${customerProfile.customer.address}`
                          : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openEditModal(viewingCustomer)}
                      className="rounded-full border border-sky-300 px-3.5 py-1.5 text-xs font-semibold text-sky-700 transition hover:bg-sky-50"
                    >
                      Edit Customer
                    </button>
                  </div>

                  <div className="space-y-2 rounded-xl border border-sky-200 bg-sky-50/60 p-3">
                    <div className="flex flex-wrap items-end gap-3">
                      <label className="text-xs font-semibold text-slate-700">
                        From order date
                        <input type="date" value={orderDateFrom} onChange={(event) => setOrderDateFrom(event.target.value)}
                          className="mt-1 block rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900" />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        To order date
                        <input type="date" value={orderDateTo} onChange={(event) => setOrderDateTo(event.target.value)}
                          className="mt-1 block rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-slate-900" />
                      </label>
                      <button type="button" onClick={() => { setOrderDateFrom(""); setOrderDateTo(""); }}
                        className="rounded-lg border border-sky-300 bg-white px-3 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50">Clear</button>
                      <button type="button" onClick={openStatement} disabled={invalidDateRange}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">
                        <Eye className="h-4 w-4" /> View / Print Statement
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-600">Filters orders by order date. Payments and balances are current. Cancelled orders remain in history but are excluded from totals and statements.</p>
                    {invalidDateRange && <p role="alert" className="text-xs font-semibold text-rose-700">The start date must be on or before the end date.</p>}
                  </div>

                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    {[
                      {
                        label: "Orders",
                        value: String(statementTotals.count),
                      },
                      {
                        label: "Purchases",
                        value: formatPeso(statementTotals.amount),
                      },
                      {
                        label: "Payments",
                        value: formatPeso(statementTotals.paid),
                      },
                      {
                        label: "Outstanding",
                        value: formatPeso(statementTotals.balance),
                      },
                    ].map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl border border-sky-200 bg-white p-3.5 shadow-sm"
                      >
                        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-500">
                          {stat.label}
                        </p>
                        <p className="mt-1 text-lg font-extrabold text-sky-800">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>

                  <section>
                    <h3 className="mb-2 text-sm font-bold text-sky-800">
                      Combined Order History
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[650px] text-left text-xs">
                        <thead className="border-b border-sky-200 text-[10px] font-bold uppercase tracking-wider text-sky-500">
                          <tr>
                            <th className="px-2.5 py-2">Order</th>
                            <th className="px-2.5 py-2">System</th>
                            <th className="px-2.5 py-2">Date</th>
                            <th className="px-2.5 py-2">Status</th>
                            <th className="px-2.5 py-2">Total</th>
                            <th className="px-2.5 py-2">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sky-50">
                          {filteredOrders.length ? (
                            filteredOrders.map((order) => (
                              <tr key={order.id}>
                                <td className="px-2.5 py-3 font-mono font-bold text-sky-800">
                                  {order.orderNo}
                                </td>
                                <td className="px-2.5 py-3 text-slate-700">
                                  {order.orderKind === "per_piece"
                                    ? "Per-Piece"
                                    : order.orderKind === "prints"
                                      ? "Prints"
                                      : "Combined"}
                                </td>
                                <td className="px-2.5 py-3 text-slate-700">
                                  {order.orderDate}
                                </td>
                                <td className="px-2.5 py-3 text-slate-700">
                                  {order.orderStatus === "Cancelled"
                                    ? "Cancelled"
                                    : order.productionStatus}
                                </td>
                                <td className="px-2.5 py-3 font-semibold text-slate-800">
                                  {formatPeso(order.grandTotal)}
                                </td>
                                <td className="px-2.5 py-3">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedOrder(order)}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-sky-300 px-3 py-1.5 font-semibold text-sky-700 transition hover:bg-sky-50"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                    Details
                                  </button>
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td
                                colSpan={6}
                                className="px-2.5 py-6 text-center text-slate-500"
                              >
                                No orders match the selected date range.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>

                  <section>
                    <h3 className="mb-2 text-sm font-bold text-sky-800">
                      Payments for Selected Orders
                    </h3>
                    <p className="mb-2 text-[11px] text-slate-500">This history shows recorded payment transactions, including those for cancelled orders. Totals also include amounts previously paid when an order was created.</p>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-left text-xs">
                        <thead className="border-b border-sky-200 text-[10px] font-bold uppercase tracking-wider text-sky-500">
                          <tr>
                            <th className="px-2.5 py-2">Date</th>
                            <th className="px-2.5 py-2">Order</th>
                            <th className="px-2.5 py-2">Method</th>
                            <th className="px-2.5 py-2 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-sky-50">
                          {filteredPayments.length ? (
                            filteredPayments.map((payment) => (
                              <tr key={payment.id}>
                                <td className="px-2.5 py-3 text-slate-700">
                                  {payment.paymentDate}
                                </td>
                                <td className="px-2.5 py-3 font-mono font-bold text-sky-800">
                                  {payment.orderNo}
                                </td>
                                <td className="px-2.5 py-3 text-slate-700">
                                  {payment.paymentMethod}
                                </td>
                                <td className="px-2.5 py-3 text-right font-semibold text-slate-800">
                                  {formatPeso(payment.amount)}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td
                                colSpan={4}
                                className="px-2.5 py-6 text-center text-slate-500"
                              >
                                No payment records for the selected orders.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </section>
                </>
              ) : null}
            </div>

            <footer className="flex justify-end border-t border-sky-100 bg-sky-50 px-5 py-3">
              <button
                type="button"
                onClick={closeCustomerProfile}
                className="rounded-full border border-sky-300 bg-white px-4 py-2 text-xs font-semibold text-sky-700 transition hover:bg-sky-100"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

      {statementHtml && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/65 p-2 sm:p-5">
          <section role="dialog" aria-modal="true" aria-labelledby="statement-title"
            className="flex h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-2xl">
            <header className="flex items-center justify-between border-b border-sky-100 px-5 py-3">
              <h2 id="statement-title" className="text-base font-bold text-sky-800">Statement Preview</h2>
              <button type="button" onClick={() => setStatementHtml("")} aria-label="Close statement preview"
                className="rounded-lg p-1.5 text-sky-600 hover:bg-sky-50"><X className="h-4 w-4" /></button>
            </header>
            <iframe ref={statementFrame} title="Customer statement" srcDoc={statementHtml}
              sandbox="allow-same-origin allow-modals" onLoad={() => setStatementReady(true)} className="min-h-0 w-full flex-1 border-0" />
            <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-sky-100 bg-sky-50 px-5 py-3">
              {statementError && <p role="alert" className="mr-auto text-xs text-rose-700">{statementError}</p>}
              <button type="button" onClick={() => setStatementHtml("")}
                className="rounded-lg border border-sky-300 bg-white px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-50">Close</button>
              <button type="button" onClick={printStatement} disabled={!statementReady}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Printer className="h-4 w-4" /> Print Statement</button>
            </footer>
          </section>
        </div>
      )}

      {selectedOrder && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/65 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-order-title"
            className="w-full max-w-2xl overflow-hidden rounded-2xl border border-sky-200 bg-white shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-sky-100 px-5 py-4">
              <div>
                <h2
                  id="customer-order-title"
                  className="text-sm font-extrabold text-sky-800"
                >
                  Order Details — {selectedOrder.orderNo}
                </h2>
                <p className="mt-1 text-[11px] text-slate-500">
                  {selectedOrder.orderDate} · {selectedOrder.productionStatus}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
                aria-label="Close order details"
              >
                <X className="h-4 w-4" />
              </button>
            </header>
            <div className="max-h-[65vh] overflow-y-auto p-5">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[450px] text-left text-xs">
                  <thead className="border-b border-slate-200 text-[10px] font-bold uppercase text-slate-500">
                    <tr>
                      <th className="py-2">Design / Product</th>
                      <th className="py-2">Service</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-3 pr-3">
                          <span className="font-semibold text-slate-800">
                            {item.designBatch} · {item.productName}
                          </span>
                          {item.details && (
                            <span className="mt-1 block text-[11px] text-slate-500">
                              {item.details}
                            </span>
                          )}
                        </td>
                        <td className="py-3 text-slate-600">
                          {item.serviceType || "—"}
                        </td>
                        <td className="py-3 text-right text-slate-700">
                          {item.qty}
                        </td>
                        <td className="py-3 text-right font-semibold text-slate-800">
                          {formatPeso(item.lineTotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex justify-end border-t border-slate-100 pt-4 text-xs">
                <div className="space-y-1 text-right">
                  <p className="text-slate-600">
                    Grand Total:{" "}
                    <strong className="text-slate-900">
                      {formatPeso(selectedOrder.grandTotal)}
                    </strong>
                  </p>
                  <p className="text-slate-600">
                    Balance:{" "}
                    <strong className="text-amber-700">
                      {formatPeso(selectedOrder.balance)}
                    </strong>
                  </p>
                </div>
              </div>
            </div>
            <footer className="flex justify-end border-t border-sky-100 bg-sky-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full border border-sky-300 bg-white px-4 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                Close
              </button>
            </footer>
          </section>
        </div>
      )}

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
                  Contact Number / Existing Contact
                </label>
                <input
                  type="tel"
                  maxLength={160}
                  value={editContact}
                  onChange={(e) => setEditContact(e.target.value)}
                  placeholder="Contact number"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900"
                />
              </div>

              <label className="block">
                <span className="mb-1 block font-semibold text-slate-600">Email</span>
                <input type="email" maxLength={255} value={editEmail} onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </label>
              <label className="block">
                <span className="mb-1 block font-semibold text-slate-600">Facebook</span>
                <input type="text" maxLength={255} value={editFacebook} onChange={(e) => setEditFacebook(e.target.value)}
                  placeholder="Facebook name or link" className="w-full rounded-xl border border-slate-200 px-3 py-2 text-slate-900" />
              </label>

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