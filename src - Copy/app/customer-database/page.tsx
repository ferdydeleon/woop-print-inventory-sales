"use client";

import React, { useMemo, useState } from "react";
import { Users, Search, ShoppingBag, PhilippinePeso, UserCheck } from "lucide-react";

type DepartmentFilter = "ALL" | "SUBLIMATION" | "TARP_STICKERS";

interface CustomerRecord {
  id: number;
  clientName: string;
  customerType: "Individual" | "Business";
  contactInfo: string;
  address: string;
  orders: number;
  totalSpent: number;
  departments: Exclude<DepartmentFilter, "ALL">[];
}

const CUSTOMER_RECORDS: CustomerRecord[] = [
  {
    id: 1,
    clientName: "Jayvee Ibaraa",
    customerType: "Individual",
    contactInfo: "JayVee Trinidad Ibarra",
    address: "Silauan Sur, Echague, Isabela",
    orders: 4,
    totalSpent: 38650.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 2,
    clientName: "Patrick Macadandang",
    customerType: "Individual",
    contactInfo: "—",
    address: "Santiago City",
    orders: 2,
    totalSpent: 7600.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 3,
    clientName: "Jane Doe Wedding",
    customerType: "Individual",
    contactInfo: "jane@email.com",
    address: "QC",
    orders: 1,
    totalSpent: 3050.0,
    departments: ["TARP_STICKERS"],
  },
  {
    id: 4,
    clientName: "MUTILPLE ORDER TEST",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 2500.0,
    departments: ["SUBLIMATION", "TARP_STICKERS"],
  },
  {
    id: 5,
    clientName: "NEW TEST ORDER MULTIPLE",
    customerType: "Individual",
    contactInfo: "—",
    address: "ECHAGUE",
    orders: 1,
    totalSpent: 1470.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 6,
    clientName: "TEST UNIFIED",
    customerType: "Individual",
    contactInfo: "9162373344",
    address: "ECHAGUE",
    orders: 1,
    totalSpent: 1420.0,
    departments: ["TARP_STICKERS"],
  },
  {
    id: 7,
    clientName: "Jersey Test Inventory",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 1350.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 8,
    clientName: "TEST BOM EDIT",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 1350.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 9,
    clientName: "TEST INVENTORY EDIT",
    customerType: "Individual",
    contactInfo: "TEST ONLY",
    address: "—",
    orders: 1,
    totalSpent: 1350.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 10,
    clientName: "STOCK JERSEY TEST",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 900.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 11,
    clientName: "TEST BOM EDIT 2",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 900.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 12,
    clientName: "TEST BOM CANCEL",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 900.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 13,
    clientName: "TEST BOM CANCEL 2",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 900.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 14,
    clientName: "TEST PARTIAL CANCEL",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 900.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 15,
    clientName: "TEST SAVE SPEED",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 1,
    totalSpent: 450.0,
    departments: ["TARP_STICKERS"],
  },
  {
    id: 16,
    clientName: "Alpha Athletics",
    customerType: "Individual",
    contactInfo: "0917-111-2222",
    address: "Makati City",
    orders: 0,
    totalSpent: 0.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 17,
    clientName: "TEST ORDER 2 SUBLIMATION",
    customerType: "Individual",
    contactInfo: "—",
    address: "—",
    orders: 0,
    totalSpent: 0.0,
    departments: ["SUBLIMATION"],
  },
  {
    id: 18,
    clientName: "Jr Guevara",
    customerType: "Individual",
    contactInfo: "jr@gmail.com/ 09162373333",
    address: "Jones, Isabela",
    orders: 0,
    totalSpent: 0.0,
    departments: ["SUBLIMATION", "TARP_STICKERS"],
  },
];

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function CustomerDatabasePage() {
  const [selectedDept, setSelectedDept] = useState<DepartmentFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const filteredCustomers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return CUSTOMER_RECORDS.filter((customer) => {
      const matchesDept =
        selectedDept === "ALL" || customer.departments.includes(selectedDept);

      const matchesSearch =
        !query ||
        customer.clientName.toLowerCase().includes(query) ||
        customer.contactInfo.toLowerCase().includes(query) ||
        customer.address.toLowerCase().includes(query) ||
        customer.customerType.toLowerCase().includes(query);

      return matchesDept && matchesSearch;
    });
  }, [selectedDept, searchQuery]);

  const totalClients = filteredCustomers.length;
  const totalOrders = useMemo(
    () => filteredCustomers.reduce((sum, c) => sum + c.orders, 0),
    [filteredCustomers]
  );
  const totalClientSpend = useMemo(
    () => filteredCustomers.reduce((sum, c) => sum + c.totalSpent, 0),
    [filteredCustomers]
  );

  const deptTabs: { key: DepartmentFilter; label: string }[] = [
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

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Clients</span>
            <Users className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {totalClients}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Linked Orders</span>
            <ShoppingBag className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {totalOrders}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Total Client Spend</span>
            <PhilippinePeso className="h-4 w-4 text-cyan-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {formatPeso(totalClientSpend)}
          </p>
        </div>
      </div>

      {/* Customer Database Table Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
              <UserCheck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Client Profiles
              </h3>
              <p className="text-xs text-slate-500">
                Showing {filteredCustomers.length} of {CUSTOMER_RECORDS.length} records
              </p>
            </div>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client, contact, or address..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-4">Client Name</th>
                <th className="px-4 py-3">Customer Type</th>
                <th className="px-4 py-3">Contact Info</th>
                <th className="px-4 py-3">Address</th>
                <th className="px-4 py-3 text-right">Orders</th>
                <th className="py-3 pl-4 text-right">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCustomers.length > 0 ? (
                filteredCustomers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-slate-50/80">
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {customer.clientName}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {customer.customerType}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {customer.contactInfo}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {customer.address}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800">
                      {customer.orders}
                    </td>
                    <td className="py-3 pl-4 text-right font-bold text-slate-900">
                      {formatPeso(customer.totalSpent)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={6}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    Walang nahanap na customer record para sa napiling filter o search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}