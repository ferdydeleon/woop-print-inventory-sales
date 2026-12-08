"use client";

import React, { useMemo, useState } from "react";
import {
  Plus,
  Search,
  Filter,
  Lock,
  Eye,
  Wrench,
  Pencil,
  Wallet,
  XCircle,
  Archive,
  X,
  RotateCcw,
} from "lucide-react";

type OrderStatus = "Active" | "Cancelled";
type ProductionStatus = "Pending" | "In Production" | "Released" | "Cancelled";
type PaymentStatus = "Unpaid" | "Partial" | "Paid";
type OrderCategory = "All Orders" | "Sublimation" | "DTF" | "Tarpaulin & Sticker";

interface OrderItemLine {
  label: string;
  category: Exclude<OrderCategory, "All Orders">;
}

interface MasterOrderRow {
  id: string;
  orderDate: string;
  dueDate: string;
  orderCode: string;
  customerName: string;
  items: OrderItemLine[];
  orderStatus: OrderStatus;
  productionStatus: ProductionStatus;
  paymentStatus: PaymentStatus;
  total: number;
  balance: number;
  archived?: boolean;
}

const INITIAL_ORDERS: MasterOrderRow[] = [
  {
    id: "1",
    orderDate: "2026-11-05",
    dueDate: "2026-11-05",
    orderCode: "ORD-261105-001",
    customerName: "TEST SAVE SPEED",
    items: [{ label: "TEST SAVE SPEED — Basketball Jersey Sando × 1", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 450.0,
    balance: 450.0,
  },
  {
    id: "2",
    orderDate: "2026-10-30",
    dueDate: "2026-10-30",
    orderCode: "ORD-261030-001",
    customerName: "TEST INVENTORY EDIT",
    items: [{ label: "Design A — Basketball Jersey Sando × 3", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Released",
    paymentStatus: "Partial",
    total: 1350.0,
    balance: 1250.0,
  },
  {
    id: "3",
    orderDate: "2026-10-30",
    dueDate: "2026-10-30",
    orderCode: "ORD-261030-002",
    customerName: "TEST PARTIAL CANCEL",
    items: [{ label: "Design A — Basketball Jersey Sando × 2", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Partial",
    total: 900.0,
    balance: 800.0,
  },
  {
    id: "4",
    orderDate: "2026-10-29",
    dueDate: "2026-10-29",
    orderCode: "ORD-261029-001",
    customerName: "TEST BOM CANCEL 2",
    items: [{ label: "Design A — Basketball Jersey Sando × 2", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 900.0,
    balance: 900.0,
  },
  {
    id: "5",
    orderDate: "2026-10-28",
    dueDate: "2026-10-28",
    orderCode: "ORD-261028-001",
    customerName: "TEST UNIFIED",
    items: [
      { label: "Design A — DTF Print Only - Small × 20", category: "DTF" },
      { label: "Design B — Tarpaulin Printing - With Layout × 1", category: "Tarpaulin & Sticker" },
    ],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Paid",
    total: 1420.0,
    balance: 0.0,
  },
  {
    id: "6",
    orderDate: "2026-10-28",
    dueDate: "2026-10-28",
    orderCode: "ORD-261028-002",
    customerName: "STOCK JERSEY TEST",
    items: [{ label: "Design A — Basketball Jersey Sando × 2", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 900.0,
    balance: 900.0,
  },
  {
    id: "7",
    orderDate: "2026-10-28",
    dueDate: "2026-10-28",
    orderCode: "ORD-261028-003",
    customerName: "TEST BOM EDIT",
    items: [{ label: "Design A — Basketball Jersey Sando × 3", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Released",
    paymentStatus: "Unpaid",
    total: 1350.0,
    balance: 1350.0,
  },
  {
    id: "8",
    orderDate: "2026-10-28",
    dueDate: "2026-10-28",
    orderCode: "ORD-261028-004",
    customerName: "TEST BOM EDIT 2",
    items: [{ label: "Design A — Basketball Jersey Sando × 2", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 900.0,
    balance: 900.0,
  },
  {
    id: "9",
    orderDate: "2026-10-28",
    dueDate: "2026-10-28",
    orderCode: "ORD-261028-005",
    customerName: "TEST BOM CANCEL",
    items: [{ label: "Design A — Basketball Jersey Sando × 2", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 900.0,
    balance: 900.0,
  },
  {
    id: "10",
    orderDate: "2026-10-24",
    dueDate: "2026-10-24",
    orderCode: "ORD-261024-001",
    customerName: "Jane Doe Wedding",
    items: [
      { label: "Design A — DTF Print Only - Small × 10", category: "DTF" },
      { label: "Design B — Basketball Jersey Sando × 5", category: "Sublimation" },
    ],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 3050.0,
    balance: 3050.0,
  },
  {
    id: "11",
    orderDate: "2026-10-19",
    dueDate: "2026-10-19",
    orderCode: "ORD-261019-002",
    customerName: "MUTILPLE ORDER TEST",
    items: [
      { label: "Design A — DTF Print Only - Small × 20", category: "DTF" },
      { label: "Design B — Tarpaulin Printing - With Layout × 10", category: "Tarpaulin & Sticker" },
    ],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 2500.0,
    balance: 2500.0,
  },
  {
    id: "12",
    orderDate: "2026-10-19",
    dueDate: "2026-10-19",
    orderCode: "ORD-261019-003",
    customerName: "NEW TEST ORDER MULTIPLE",
    items: [
      { label: "Design A — Basketball Jersey Sando × 3", category: "Sublimation" },
      { label: "Design B — Tarpaulin Printing - With Layout × 1", category: "Tarpaulin & Sticker" },
    ],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Paid",
    total: 1470.0,
    balance: 0.0,
  },
  {
    id: "13",
    orderDate: "2026-10-19",
    dueDate: "2026-10-19",
    orderCode: "ORD-261019-004",
    customerName: "Jersey Test Inventory",
    items: [{ label: "Design A — Basketball Jersey Sando × 3", category: "Sublimation" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 1350.0,
    balance: 1350.0,
  },
  {
    id: "14",
    orderDate: "2026-10-16",
    dueDate: "2026-10-16",
    orderCode: "ORD-261016-002",
    customerName: "Jayvee Ibaraa",
    items: [
      { label: "Baison White Sando — Basketball Jersey Sando × 1", category: "Sublimation" },
    ],
    orderStatus: "Active",
    productionStatus: "Released",
    paymentStatus: "Unpaid",
    total: 1200.0,
    balance: 1200.0,
  },
  {
    id: "15",
    orderDate: "2026-10-16",
    dueDate: "2026-10-16",
    orderCode: "ORD-261016-003",
    customerName: "Jr Guevara",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 360.0,
    balance: 360.0,
  },
  {
    id: "16",
    orderDate: "2026-10-16",
    dueDate: "2026-10-16",
    orderCode: "ORD-261016-004",
    customerName: "Jayvee Ibaraa",
    items: [
      { label: "Design A — Tarpaulin Printing - With Layout × 1", category: "Tarpaulin & Sticker" },
    ],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 600.0,
    balance: 600.0,
  },
  {
    id: "17",
    orderDate: "2026-10-15",
    dueDate: "2026-10-15",
    orderCode: "ORD-261015-001",
    customerName: "Alpha Athletics",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 1800.0,
    balance: 1800.0,
  },
  {
    id: "18",
    orderDate: "2026-10-15",
    dueDate: "2026-10-19",
    orderCode: "ORD-261015-002",
    customerName: "Jr Guevara",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 2750.0,
    balance: 2750.0,
  },
  {
    id: "19",
    orderDate: "2026-10-11",
    dueDate: "2026-10-11",
    orderCode: "ORD-261011-002",
    customerName: "Jane Doe Wedding",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 900.0,
    balance: 900.0,
  },
  {
    id: "20",
    orderDate: "2026-10-11",
    dueDate: "2026-10-11",
    orderCode: "ORD-261011-004",
    customerName: "MUTILPLE ORDER TEST",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 2250.0,
    balance: 2250.0,
  },
  {
    id: "21",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-002",
    customerName: "Ricalyn Caniedo",
    items: [],
    orderStatus: "Active",
    productionStatus: "Released",
    paymentStatus: "Paid",
    total: 1200.0,
    balance: 0.0,
  },
  {
    id: "22",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-003",
    customerName: "Ricalyn Caniedo",
    items: [],
    orderStatus: "Active",
    productionStatus: "Released",
    paymentStatus: "Partial",
    total: 5100.0,
    balance: 4100.0,
  },
  {
    id: "23",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-004",
    customerName: "Ricalyn Caniedo",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Paid",
    total: 120.0,
    balance: 0.0,
  },
  {
    id: "24",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-005",
    customerName: "Jane Doe Wedding",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Paid",
    total: 500.0,
    balance: 0.0,
  },
  {
    id: "25",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-006",
    customerName: "Jr Guevara",
    items: [],
    orderStatus: "Active",
    productionStatus: "In Production",
    paymentStatus: "Unpaid",
    total: 2000.0,
    balance: 2000.0,
  },
  {
    id: "26",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-007",
    customerName: "TEST CUSTOMER",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 2000.0,
    balance: 2000.0,
  },
  {
    id: "27",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-008",
    customerName: "TEST ORDER 3",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Paid",
    total: 500.0,
    balance: 0.0,
  },
  {
    id: "28",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-009",
    customerName: "WOOP DELETE TEST",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 100.0,
    balance: 100.0,
  },
  {
    id: "29",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-010",
    customerName: "TEST CUSTOMER",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Paid",
    total: 400.0,
    balance: 0.0,
  },
  {
    id: "30",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-011",
    customerName: "TEST CUSTOMER",
    items: [],
    orderStatus: "Active",
    productionStatus: "In Production",
    paymentStatus: "Partial",
    total: 500.0,
    balance: 300.0,
  },
  {
    id: "31",
    orderDate: "2026-10-10",
    dueDate: "2026-10-10",
    orderCode: "ORD-261010-012",
    customerName: "WOOP TEST CUSTOMER",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 9000.0,
    balance: 9000.0,
  },
  {
    id: "32",
    orderDate: "2026-10-09",
    dueDate: "2026-10-09",
    orderCode: "ORD-261009-001",
    customerName: "Ricalyn Caniedo",
    items: [],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Partial",
    total: 120.0,
    balance: 50.0,
  },
  {
    id: "33",
    orderDate: "2026-09-25",
    dueDate: "2026-09-25",
    orderCode: "ORD-260925-001",
    customerName: "Patrick Macadandang",
    items: [{ label: "Design A ot V — DTF Print Only - Per Meter × 40", category: "DTF" }],
    orderStatus: "Cancelled",
    productionStatus: "Cancelled",
    paymentStatus: "Unpaid",
    total: 6000.0,
    balance: 0.0,
  },
  {
    id: "34",
    orderDate: "2026-09-19",
    dueDate: "2026-09-19",
    orderCode: "ORD-260919-001",
    customerName: "Patrick Macadandang",
    items: [{ label: "Design A to D — DTF Print Only - Per Meter × 8", category: "DTF" }],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Unpaid",
    total: 1600.0,
    balance: 1600.0,
  },
  {
    id: "35",
    orderDate: "2026-09-10",
    dueDate: "2026-09-18",
    orderCode: "ORD-261016-001",
    customerName: "Jayvee Ibaraa",
    items: [
      { label: "Baison White Short — Basketball Shorts × 14", category: "Sublimation" },
      { label: "Baison White Short — Basketball Shorts × 15", category: "Sublimation" },
      { label: "Baison White Sando — Basketball Jersey Sando × 15", category: "Sublimation" },
    ],
    orderStatus: "Active",
    productionStatus: "Pending",
    paymentStatus: "Partial",
    total: 24400.0,
    balance: 20000.0,
  },
  {
    id: "36",
    orderDate: "2026-08-25",
    dueDate: "2026-09-19",
    orderCode: "ORD-261015-003",
    customerName: "Jayvee Ibaraa",
    items: [
      { label: "Baison White Sando — Basketball Jersey Sando × 30", category: "Sublimation" },
      { label: "Baison White Sando — Basketball Jersey Sando × 30", category: "Sublimation" },
    ],
    orderStatus: "Active",
    productionStatus: "Released",
    paymentStatus: "Partial",
    total: 12450.0,
    balance: 2050.0,
  },
];

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function parseMmDdYyyyToIso(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Support YYYY-MM-DD directly if browser/user enters it
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }

  // Support mm/dd/yyyy
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (!match) return null;

  const mm = match[1].padStart(2, "0");
  const dd = match[2].padStart(2, "0");
  const yyyy = match[3];
  return `${yyyy}-${mm}-${dd}`;
}

export default function OrdersProductionPage() {
  const [orders, setOrders] = useState<MasterOrderRow[]>(INITIAL_ORDERS);

  // Live input states
  const [searchInput, setSearchInput] = useState("");
  const [categoryInput, setCategoryInput] = useState<OrderCategory>("All Orders");
  const [fromInput, setFromInput] = useState("");
  const [toInput, setToInput] = useState("");

  // Applied filter states
  const [appliedSearch, setAppliedSearch] = useState("");
  const [appliedCategory, setAppliedCategory] = useState<OrderCategory>("All Orders");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");

  // Modal / Drawer states
  const [selectedOrder, setSelectedOrder] = useState<MasterOrderRow | null>(null);
  const [modalMode, setModalMode] = useState<
    "view" | "jobs" | "edit" | "payments" | "create-combined" | "create-per-piece" | "create-prints" | null
  >(null);
  const [paymentAmountInput, setPaymentAmountInput] = useState("");
  const [nextProdStatus, setNextProdStatus] = useState<ProductionStatus>("Pending");
  const [editDueDate, setEditDueDate] = useState("");
  const [editCustomer, setEditCustomer] = useState("");

  // New Order quick form states
  const [newCustomer, setNewCustomer] = useState("");
  const [newDesignLabel, setNewDesignLabel] = useState("");
  const [newDueDate, setNewDueDate] = useState("2026-12-10");
  const [newTotal, setNewTotal] = useState("1000");

  const handleApplyFilters = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAppliedSearch(searchInput.trim());
    setAppliedCategory(categoryInput);
    setAppliedFrom(fromInput.trim());
    setAppliedTo(toInput.trim());
  };

  const handleResetFilters = () => {
    setSearchInput("");
    setCategoryInput("All Orders");
    setFromInput("");
    setToInput("");
    setAppliedSearch("");
    setAppliedCategory("All Orders");
    setAppliedFrom("");
    setAppliedTo("");
  };

  const visibleOrders = useMemo(() => {
    const q = appliedSearch.toLowerCase();
    const fromIso = parseMmDdYyyyToIso(appliedFrom);
    const toIso = parseMmDdYyyyToIso(appliedTo);

    return orders.filter((ord) => {
      if (ord.archived) return false;

      if (appliedCategory !== "All Orders") {
        const hasCategory = ord.items.some((i) => i.category === appliedCategory);
        if (!hasCategory) return false;
      }

      if (fromIso && ord.orderDate < fromIso) return false;
      if (toIso && ord.orderDate > toIso) return false;

      if (q) {
        const matchesCode = ord.orderCode.toLowerCase().includes(q);
        const matchesCustomer = ord.customerName.toLowerCase().includes(q);
        const matchesItems = ord.items.some((i) => i.label.toLowerCase().includes(q));
        if (!matchesCode && !matchesCustomer && !matchesItems) return false;
      }

      return true;
    });
  }, [orders, appliedSearch, appliedCategory, appliedFrom, appliedTo]);

  const openModal = (
    mode: NonNullable<typeof modalMode>,
    order?: MasterOrderRow
  ) => {
    setModalMode(mode);
    if (order) {
      setSelectedOrder(order);
      setNextProdStatus(order.productionStatus);
      setPaymentAmountInput(order.balance > 0 ? String(order.balance) : "");
      setEditDueDate(order.dueDate);
      setEditCustomer(order.customerName);
    } else {
      setSelectedOrder(null);
      setNewCustomer("");
      setNewDesignLabel("");
      setNewTotal("1000");
    }
  };

  const closeModal = () => {
    setModalMode(null);
    setSelectedOrder(null);
  };

  const handleSaveJobsStatus = () => {
    if (!selectedOrder) return;
    setOrders((prev) =>
      prev.map((row) =>
        row.id === selectedOrder.id
          ? { ...row, productionStatus: nextProdStatus }
          : row
      )
    );
    closeModal();
  };

  const handleSaveEdit = () => {
    if (!selectedOrder) return;
    setOrders((prev) =>
      prev.map((row) =>
        row.id === selectedOrder.id
          ? {
              ...row,
              customerName: editCustomer.trim() || row.customerName,
              dueDate: editDueDate || row.dueDate,
            }
          : row
      )
    );
    closeModal();
  };

  const handleRecordPayment = () => {
    if (!selectedOrder) return;
    const paid = Number(paymentAmountInput);
    if (Number.isNaN(paid) || paid <= 0) return;

    setOrders((prev) =>
      prev.map((row) => {
        if (row.id !== selectedOrder.id) return row;
        const nextBalance = Math.max(0, Number((row.balance - paid).toFixed(2)));
        const nextPaymentStatus: PaymentStatus =
          nextBalance === 0
            ? "Paid"
            : nextBalance < row.total
            ? "Partial"
            : "Unpaid";
        return {
          ...row,
          balance: nextBalance,
          paymentStatus: nextPaymentStatus,
        };
      })
    );
    closeModal();
  };

  const handleCancelOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((row) =>
        row.id === orderId
          ? {
              ...row,
              orderStatus: "Cancelled",
              productionStatus: "Cancelled",
            }
          : row
      )
    );
  };

  const handleArchiveOrder = (orderId: string) => {
    setOrders((prev) =>
      prev.map((row) => (row.id === orderId ? { ...row, archived: true } : row))
    );
  };

  const handleCreateOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const totalNum = Math.max(0, Number(newTotal) || 0);
    const defaultCat: Exclude<OrderCategory, "All Orders"> =
      modalMode === "create-prints"
        ? "Tarpaulin & Sticker"
        : modalMode === "create-per-piece"
        ? "DTF"
        : "Sublimation";

    const todayStr = "2026-12-03";
    const nextSeq = String(orders.length + 1).padStart(3, "0");

    const created: MasterOrderRow = {
      id: String(Date.now()),
      orderDate: todayStr,
      dueDate: newDueDate || todayStr,
      orderCode: `ORD-261203-${nextSeq}`,
      customerName: newCustomer.trim() || "Walk-in Client",
      items: newDesignLabel.trim()
        ? [{ label: newDesignLabel.trim(), category: defaultCat }]
        : [],
      orderStatus: "Active",
      productionStatus: "Pending",
      paymentStatus: totalNum > 0 ? "Unpaid" : "Paid",
      total: totalNum,
      balance: totalNum,
    };

    setOrders((prev) => [created, ...prev]);
    closeModal();
  };

  const activeMasterCount = orders.filter((o) => !o.archived).length;

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Top Header & Quick Order Buttons */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTING SHOP
            </span>
            <span className="text-xs font-medium text-slate-500">
              Production Queue &amp; Job Orders
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Orders &amp; Production
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {activeMasterCount} unique master orders · cancelled orders are locked
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openModal("create-combined")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700 sm:text-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Combined Order</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("create-per-piece")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 sm:text-sm"
          >
            <Plus className="h-4 w-4 text-blue-600" />
            <span>Per-Piece</span>
          </button>

          <button
            type="button"
            onClick={() => openModal("create-prints")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50 sm:text-sm"
          >
            <Plus className="h-4 w-4 text-cyan-600" />
            <span>Prints</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <form
        onSubmit={handleApplyFilters}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-12 lg:items-end">
          {/* Search */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Search
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Order #, customer, design..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Category */}
          <div className="lg:col-span-3">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Category
            </label>
            <select
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value as OrderCategory)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="All Orders">All Orders</option>
              <option value="Sublimation">Sublimation</option>
              <option value="DTF">DTF</option>
              <option value="Tarpaulin & Sticker">Tarpaulin &amp; Sticker</option>
            </select>
          </div>

          {/* From */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              From
            </label>
            <input
              type="text"
              value={fromInput}
              onChange={(e) => setFromInput(e.target.value)}
              placeholder="mm/dd/yyyy"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* To */}
          <div className="lg:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              To
            </label>
            <input
              type="text"
              value={toInput}
              onChange={(e) => setToInput(e.target.value)}
              placeholder="mm/dd/yyyy"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Apply Filters */}
          <div className="flex items-center gap-2 lg:col-span-2">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <Filter className="h-4 w-4" />
              <span>Apply Filters</span>
            </button>

            {(appliedSearch || appliedCategory !== "All Orders" || appliedFrom || appliedTo) && (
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

      {/* Master Orders Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <strong className="text-slate-800">{visibleOrders.length}</strong> orders
          </span>
          <span>Filter: {appliedCategory}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                <th className="py-3 pr-3">Date / Deadline</th>
                <th className="px-3 py-3">Order / Customer</th>
                <th className="px-3 py-3">Products / Designs</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 text-right">Balance</th>
                <th className="py-3 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 align-top">
              {visibleOrders.length > 0 ? (
                visibleOrders.map((order) => {
                  const isCancelled = order.orderStatus === "Cancelled";

                  return (
                    <tr
                      key={order.id}
                      className={`transition ${
                        isCancelled ? "bg-rose-50/35 hover:bg-rose-50/50" : "hover:bg-slate-50/80"
                      }`}
                    >
                      {/* Date / Deadline */}
                      <td className="py-3.5 pr-3 whitespace-nowrap">
                        <p className="font-semibold text-slate-900">{order.orderDate}</p>
                        <p className="mt-0.5 text-xs text-slate-500">Due {order.dueDate}</p>
                      </td>

                      {/* Order / Customer */}
                      <td className="px-3 py-3.5">
                        <p className="font-mono text-xs font-bold text-blue-700">
                          {order.orderCode}
                        </p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {order.customerName}
                        </p>
                      </td>

                      {/* Products / Designs */}
                      <td className="px-3 py-3.5">
                        {order.items.length > 0 ? (
                          <ul className="space-y-1 text-xs text-slate-700">
                            {order.items.map((item, idx) => (
                              <li key={idx} className="leading-snug">
                                {item.label}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-xs italic text-slate-400">
                            No line items listed
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <div className="space-y-1 text-xs">
                          <div>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                                isCancelled
                                  ? "bg-rose-100 text-rose-700"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {isCancelled && <Lock className="h-3 w-3" />}
                              {order.orderStatus}
                            </span>
                          </div>
                          <p className="font-medium text-slate-700">
                            Production: {order.productionStatus}
                          </p>
                          <p
                            className={`font-medium ${
                              order.paymentStatus === "Paid"
                                ? "text-emerald-700"
                                : order.paymentStatus === "Partial"
                                ? "text-amber-700"
                                : "text-slate-600"
                            }`}
                          >
                            Payment: {order.paymentStatus}
                          </p>
                        </div>
                      </td>

                      {/* Total */}
                      <td className="px-3 py-3.5 text-right font-semibold whitespace-nowrap text-slate-900">
                        {formatPeso(order.total)}
                      </td>

                      {/* Balance */}
                      <td
                        className={`px-3 py-3.5 text-right font-bold whitespace-nowrap ${
                          order.balance > 0 ? "text-amber-700" : "text-slate-700"
                        }`}
                      >
                        {formatPeso(order.balance)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pl-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openModal("view", order)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Eye className="h-3 w-3" />
                            <span>View</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openModal("jobs", order)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            <Wrench className="h-3 w-3" />
                            <span>Jobs</span>
                          </button>

                          {!isCancelled && (
                            <>
                              <button
                                type="button"
                                onClick={() => openModal("edit", order)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                <Pencil className="h-3 w-3" />
                                <span>Edit</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => openModal("payments", order)}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
                              >
                                <Wallet className="h-3 w-3" />
                                <span>Payments</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleCancelOrder(order.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                              >
                                <XCircle className="h-3 w-3" />
                                <span>Cancel</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => handleArchiveOrder(order.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                          >
                            <Archive className="h-3 w-3" />
                            <span>Archive</span>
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
                    className="py-10 text-center text-sm text-slate-500"
                  >
                    Walang tugmang master order sa kasalukuyang search o filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Dialogs */}
      {modalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                {modalMode === "view" && `Order Details — ${selectedOrder?.orderCode}`}
                {modalMode === "jobs" && `Production Jobs — ${selectedOrder?.orderCode}`}
                {modalMode === "edit" && `Edit Order — ${selectedOrder?.orderCode}`}
                {modalMode === "payments" && `Record Payment — ${selectedOrder?.orderCode}`}
                {modalMode === "create-combined" && "New Combined Order"}
                {modalMode === "create-per-piece" && "New Per-Piece Order"}
                {modalMode === "create-prints" && "New Prints Order"}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {modalMode === "view" && selectedOrder && (
              <div className="mt-4 space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                  <div>
                    <span className="text-slate-500">Customer:</span>
                    <p className="font-semibold text-slate-900">{selectedOrder.customerName}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Date / Due:</span>
                    <p className="font-semibold text-slate-900">
                      {selectedOrder.orderDate} / Due {selectedOrder.dueDate}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500">Total:</span>
                    <p className="font-bold text-slate-900">{formatPeso(selectedOrder.total)}</p>
                  </div>
                  <div>
                    <span className="text-slate-500">Balance:</span>
                    <p className="font-bold text-amber-700">{formatPeso(selectedOrder.balance)}</p>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-600">Products / Designs</p>
                  {selectedOrder.items.length > 0 ? (
                    <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-slate-800">
                      {selectedOrder.items.map((item, i) => (
                        <li key={i}>{item.label}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-xs italic text-slate-400">No line items listed</p>
                  )}
                </div>
              </div>
            )}

            {modalMode === "jobs" && selectedOrder && (
              <div className="mt-4 space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Production Status
                  </label>
                  <select
                    value={nextProdStatus}
                    onChange={(e) => setNextProdStatus(e.target.value as ProductionStatus)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="Pending">Pending</option>
                    <option value="In Production">In Production</option>
                    <option value="Released">Released</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveJobsStatus}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Save Status
                  </button>
                </div>
              </div>
            )}

            {modalMode === "edit" && selectedOrder && (
              <div className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    value={editCustomer}
                    onChange={(e) => setEditCustomer(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Due Date
                  </label>
                  <input
                    type="text"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Save Changes
                  </button>
                </div>
              </div>
            )}

            {modalMode === "payments" && selectedOrder && (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-slate-50 p-3 text-xs">
                  <p className="text-slate-500">
                    Current Balance:{" "}
                    <strong className="text-slate-900">{formatPeso(selectedOrder.balance)}</strong>
                  </p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Payment Amount (₱)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={selectedOrder.balance}
                    value={paymentAmountInput}
                    onChange={(e) => setPaymentAmountInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    onClick={handleRecordPayment}
                    className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Apply Payment
                  </button>
                </div>
              </div>
            )}

            {(modalMode === "create-combined" ||
              modalMode === "create-per-piece" ||
              modalMode === "create-prints") && (
              <form onSubmit={handleCreateOrder} className="mt-4 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Customer Name
                  </label>
                  <input
                    type="text"
                    required
                    value={newCustomer}
                    onChange={(e) => setNewCustomer(e.target.value)}
                    placeholder="e.g. Jayvee Ibaraa"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Product / Design Item
                  </label>
                  <input
                    type="text"
                    value={newDesignLabel}
                    onChange={(e) => setNewDesignLabel(e.target.value)}
                    placeholder="e.g. Design A — Basketball Jersey Sando × 5"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Due Date
                    </label>
                    <input
                      type="text"
                      value={newDueDate}
                      onChange={(e) => setNewDueDate(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Total Amount (₱)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={newTotal}
                      onChange={(e) => setNewTotal(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Create Order
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}