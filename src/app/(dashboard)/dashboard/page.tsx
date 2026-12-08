"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Search,
  UserPlus,
  Edit3,
  Eye,
  X,
  Check,
  Calendar,
  Users,
  ShoppingBag,
  Plus,
  ChevronDown,
  ChevronUp,
  Copy,
  Trash2,
  Shirt,
  Ruler,
  Upload,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  FileText,
  Save,
  Send,
  Printer,
  MapPin,
  Phone,
  Building2,
  RefreshCw,
} from "lucide-react";

const SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL"] as const;
type SizeKey = (typeof SIZES)[number];

interface Customer {
  id: string;
  name: string;
  phone: string;
  email: string;
  organization: string;
  address: string;
}

interface PlayerEntry {
  id: string;
  name: string;
  number: string;
  size: SizeKey;
}

interface OrderItem {
  id: string;
  expanded: boolean;
  jerseyType: string;
  fabric: string;
  setType: string;
  gender: "Unisex" | "Men's" | "Women's" | "Kids";
  designType: string;
  productName: string;
  unitPrice: number;
  quantity: number;
  specialInstructions: string;
  sizes: Record<SizeKey, number>;
  players: PlayerEntry[];
  playerPage: number;
}

const INITIAL_CUSTOMERS: Customer[] = [
  {
    id: "CUST-001",
    name: "Marco Villanueva",
    phone: "0917-555-0192",
    email: "marco.v@echaguehoops.ph",
    organization: "Echague Hoops Club",
    address: "Purok 3, San Fabian, Echague, Isabela",
  },
  {
    id: "CUST-002",
    name: "Clarissa Mendoza",
    phone: "0928-441-8830",
    email: "cmendoza@isabelavarsity.edu.ph",
    organization: "Isabela North Varsity",
    address: "Rizal Ave, Santiago City, Isabela",
  },
  {
    id: "CUST-003",
    name: "Jomar Reyes",
    phone: "0995-210-7741",
    email: "jomar.reyes@valleystrikers.com",
    organization: "Cagayan Valley Strikers",
    address: "Maharlika Highway, Cauayan City, Isabela",
  },
];

function createEmptySizes(): Record<SizeKey, number> {
  return { XS: 0, S: 0, M: 0, L: 0, XL: 0, "2XL": 0, "3XL": 0 };
}

function createSampleItem(index: number): OrderItem {
  const sizes: Record<SizeKey, number> = {
    XS: 0,
    S: 2,
    M: 4,
    L: 4,
    XL: 2,
    "2XL": 0,
    "3XL": 0,
  };
  const players: PlayerEntry[] = [
    { id: `P-${index}-1`, name: "R. Santos", number: "04", size: "L" },
    { id: `P-${index}-2`, name: "K. Bautista", number: "07", size: "M" },
    { id: `P-${index}-3`, name: "D. Navarro", number: "11", size: "XL" },
    { id: `P-${index}-4`, name: "M. Cruz", number: "14", size: "S" },
    { id: `P-${index}-5`, name: "J. Garcia", number: "23", size: "L" },
    { id: `P-${index}-6`, name: "A. Lim", number: "32", size: "M" },
  ];

  return {
    id: `ITEM-${Date.now()}-${index}`,
    expanded: true,
    jerseyType: "Basketball Reversible",
    fabric: "Drifit Mesh 180gsm",
    setType: "Full Set (Upper + Short)",
    gender: "Men's",
    designType: "Full Sublimation",
    productName:
      index === 1 ? "Team Home Jersey Set" : `Additional Jersey Set #${index}`,
    unitPrice: 650,
    quantity: 12,
    specialInstructions: "High-res logo on left chest, bold numbers on back.",
    sizes,
    players,
    playerPage: 1,
  };
}

function getSizeTotal(sizes: Record<SizeKey, number>): number {
  return SIZES.reduce((sum, key) => sum + (Number(sizes[key]) || 0), 0);
}

function formatPeso(amount: number): string {
  return `₱${amount.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const PLAYERS_PER_PAGE = 5;

export default function OrderBuilderPage() {
  // 1. Customer State
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(
    INITIAL_CUSTOMERS[0].id
  );
  const [customerSearch, setCustomerSearch] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);

  // Customer Modal (New / Edit / View)
  const [customerModalMode, setCustomerModalMode] = useState<
    "new" | "edit" | "view" | null
  >(null);
  const [customerDraft, setCustomerDraft] = useState<Customer>({
    id: "",
    name: "",
    phone: "",
    email: "",
    organization: "",
    address: "",
  });

  // 2. Order Information State
  const [orderSource, setOrderSource] = useState("Facebook Page");
  const [orderType, setOrderType] = useState("Custom Team Order");
  const [targetReleaseDate, setTargetReleaseDate] = useState("2026-12-22");
  const [assignedStaff, setAssignedStaff] = useState("Ate Mitch (Production)");

  // 3-6. Order Items State
  const [items, setItems] = useState<OrderItem[]>([createSampleItem(1)]);

  // Player Form State per item
  const [newPlayerName, setNewPlayerName] = useState<Record<string, string>>(
    {}
  );
  const [newPlayerNumber, setNewPlayerNumber] = useState<Record<string, string>>(
    {}
  );
  const [newPlayerSize, setNewPlayerSize] = useState<Record<string, SizeKey>>(
    {}
  );
  const [editingPlayerId, setEditingPlayerId] = useState<
    Record<string, string | null>
  >({});

  const fileInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // 7. Right Sidebar (Payment & Status)
  const [paymentMethod, setPaymentMethod] = useState("GCash");
  const [paymentStatus, setPaymentStatus] = useState<
    "Unpaid" | "Partial (50% DP)" | "Paid in Full"
  >("Partial (50% DP)");
  const [amountPaid, setAmountPaid] = useState<number>(3900);
  const [orderStatus, setOrderStatus] = useState<
    "Draft" | "Pending Layout" | "In Production" | "Ready for Release"
  >("Pending Layout");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const triggerToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const selectedCustomer = useMemo(
    () =>
      customers.find((c) => c.id === selectedCustomerId) || customers[0],
    [customers, selectedCustomerId]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.organization.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  // Customer Modal Handlers
  const openNewCustomerModal = () => {
    setCustomerDraft({
      id: `CUST-${String(customers.length + 1).padStart(3, "0")}`,
      name: "",
      phone: "",
      email: "",
      organization: "",
      address: "",
    });
    setCustomerModalMode("new");
  };

  const openEditCustomerModal = () => {
    if (!selectedCustomer) return;
    setCustomerDraft({ ...selectedCustomer });
    setCustomerModalMode("edit");
  };

  const openViewCustomerModal = () => {
    if (!selectedCustomer) return;
    setCustomerDraft({ ...selectedCustomer });
    setCustomerModalMode("view");
  };

  const handleSaveCustomerModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerDraft.name.trim() || !customerDraft.phone.trim()) return;

    if (customerModalMode === "new") {
      const created: Customer = {
        ...customerDraft,
        id: `CUST-${Date.now().toString().slice(-4)}`,
      };
      setCustomers((prev) => [created, ...prev]);
      setSelectedCustomerId(created.id);
      triggerToast(`Bagong customer na-add: ${created.name}`);
    } else if (customerModalMode === "edit") {
      setCustomers((prev) =>
        prev.map((c) => (c.id === customerDraft.id ? customerDraft : c))
      );
      triggerToast(`Na-update ang details ni ${customerDraft.name}`);
    }
    setCustomerModalMode(null);
  };

  // Order Item Handlers
  const handleAddProduct = () => {
    const nextIdx = items.length + 1;
    const fresh: OrderItem = {
      id: `ITEM-${Date.now()}-${nextIdx}`,
      expanded: true,
      jerseyType: "Basketball Jersey",
      fabric: "Drifit Honeycomb 165gsm",
      setType: "Full Set (Upper + Short)",
      gender: "Unisex",
      designType: "Full Sublimation",
      productName: `Jersey Item #${nextIdx}`,
      unitPrice: 550,
      quantity: 0,
      specialInstructions: "",
      sizes: createEmptySizes(),
      players: [],
      playerPage: 1,
    };
    setItems((prev) => [...prev, fresh]);
    triggerToast("Nagdagdag ng bagong order item.");
  };

  const toggleExpandItem = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, expanded: !it.expanded } : it
      )
    );
  };

  const duplicateItem = (itemId: string) => {
    const target = items.find((it) => it.id === itemId);
    if (!target) return;
    const cloned: OrderItem = {
      ...target,
      id: `ITEM-${Date.now()}-COPY`,
      productName: `${target.productName} (Copy)`,
      sizes: { ...target.sizes },
      players: target.players.map((p, i) => ({
        ...p,
        id: `${p.id}-C-${i}`,
      })),
      playerPage: 1,
    };
    setItems((prev) => [...prev, cloned]);
    triggerToast(`Na-duplicate ang "${target.productName}".`);
  };

  const deleteItem = (itemId: string) => {
    if (items.length === 1) {
      triggerToast("Kailangan ng kahit isang product item sa order.");
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== itemId));
    triggerToast("Natanggal ang product item.");
  };

  const updateItemField = <K extends keyof OrderItem>(
    itemId: string,
    field: K,
    value: OrderItem[K]
  ) => {
    setItems((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, [field]: value } : it))
    );
  };

  // Size Breakdown Handler
  const handleSizeChange = (
    itemId: string,
    size: SizeKey,
    rawValue: string
  ) => {
    const parsed = Math.max(0, parseInt(rawValue, 10) || 0);
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const nextSizes = { ...it.sizes, [size]: parsed };
        const nextTotal = getSizeTotal(nextSizes);
        return {
          ...it,
          sizes: nextSizes,
          quantity: nextTotal,
        };
      })
    );
  };

  // Player Handlers
  const handleAddOrUpdatePlayer = (itemId: string) => {
    const name = (newPlayerName[itemId] || "").trim();
    const number = (newPlayerNumber[itemId] || "").trim();
    const size = newPlayerSize[itemId] || "M";

    if (!name || !number) {
      triggerToast("Ilagay ang Player Name at Jersey Number.");
      return;
    }

    const editingId = editingPlayerId[itemId];

    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        if (editingId) {
          return {
            ...it,
            players: it.players.map((p) =>
              p.id === editingId ? { ...p, name, number, size } : p
            ),
          };
        }
        const newP: PlayerEntry = {
          id: `PL-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name,
          number,
          size,
        };
        const nextPlayers = [...it.players, newP];
        const lastPage = Math.max(
          1,
          Math.ceil(nextPlayers.length / PLAYERS_PER_PAGE)
        );
        return {
          ...it,
          players: nextPlayers,
          playerPage: lastPage,
        };
      })
    );

    setNewPlayerName((prev) => ({ ...prev, [itemId]: "" }));
    setNewPlayerNumber((prev) => ({ ...prev, [itemId]: "" }));
    setEditingPlayerId((prev) => ({ ...prev, [itemId]: null }));
  };

  const handleStartEditPlayer = (itemId: string, player: PlayerEntry) => {
    setNewPlayerName((prev) => ({ ...prev, [itemId]: player.name }));
    setNewPlayerNumber((prev) => ({ ...prev, [itemId]: player.number }));
    setNewPlayerSize((prev) => ({ ...prev, [itemId]: player.size }));
    setEditingPlayerId((prev) => ({ ...prev, [itemId]: player.id }));
  };

  const handleDeletePlayer = (itemId: string, playerId: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const nextPlayers = it.players.filter((p) => p.id !== playerId);
        const maxPage = Math.max(
          1,
          Math.ceil(nextPlayers.length / PLAYERS_PER_PAGE)
        );
        return {
          ...it,
          players: nextPlayers,
          playerPage: Math.min(it.playerPage, maxPage),
        };
      })
    );
  };

  // CSV Import (Format: Name, Number, Size)
  const handleCsvImport = (
    itemId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || "");
      const lines = text
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      const imported: PlayerEntry[] = [];
      lines.forEach((line, idx) => {
        const parts = line.split(",").map((p) => p.trim());
        if (parts.length < 2) return;
        const [rawName, rawNum, rawSize] = parts;
        if (
          idx === 0 &&
          rawName.toLowerCase() === "name" &&
          rawNum.toLowerCase() === "number"
        ) {
          return;
        }
        const normalizedSize = (SIZES.find(
          (s) => s.toLowerCase() === (rawSize || "M").toLowerCase()
        ) || "M") as SizeKey;

        if (rawName && rawNum) {
          imported.push({
            id: `CSV-${Date.now()}-${idx}`,
            name: rawName,
            number: rawNum,
            size: normalizedSize,
          });
        }
      });

      if (imported.length > 0) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === itemId
              ? {
                  ...it,
                  players: [...it.players, ...imported],
                  playerPage: 1,
                }
              : it
          )
        );
        triggerToast(`Na-import ang ${imported.length} player(s) mula sa CSV.`);
      } else {
        triggerToast("Walang valid player row sa CSV. Format: Name, Number, Size");
      }

      e.target.value = "";
    };
    reader.readAsText(file);
  };

  // Order Totals
  const orderTotals = useMemo(() => {
    let totalPieces = 0;
    let totalAmount = 0;
    let mismatches = 0;

    for (const item of items) {
      const sizeSum = getSizeTotal(item.sizes);
      const qty = item.quantity > 0 ? item.quantity : sizeSum;
      totalPieces += qty;
      totalAmount += qty * (Number(item.unitPrice) || 0);
      if (item.players.length !== sizeSum) {
        mismatches += 1;
      }
    }

    const effectivePaid =
      paymentStatus === "Paid in Full"
        ? totalAmount
        : paymentStatus === "Unpaid"
        ? 0
        : Math.min(amountPaid, totalAmount);

    const balance = Math.max(0, totalAmount - effectivePaid);

    return { totalPieces, totalAmount, effectivePaid, balance, mismatches };
  }, [items, paymentStatus, amountPaid]);

  const handleSaveOrder = (statusLabel: "Draft" | "Pending Layout") => {
    setOrderStatus(statusLabel);
    triggerToast(
      `Order saved as "${statusLabel}" para kay ${selectedCustomer.name}.`
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-cyan-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Top Header Bar (Matches Dashboard Style) */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:flex-row lg:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold tracking-wider text-cyan-300 uppercase">
              WOOP PRINTS
            </span>
            <span className="text-xs font-medium text-slate-500">
              Order Builder
            </span>
          </div>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            WOOP PRINTS — Create Order
          </h2>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Customer details, order specs, size breakdown, at player roster sa isang page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setItems([createSampleItem(1)]);
              setAmountPaid(3900);
              setPaymentStatus("Partial (50% DP)");
              setOrderStatus("Pending Layout");
              triggerToast("Na-reset ang order form.");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 sm:text-sm"
          >
            <RefreshCw className="h-4 w-4 text-slate-500" />
            <span>Reset Form</span>
          </button>

          <button
            type="button"
            onClick={() => handleSaveOrder("Pending Layout")}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
          >
            <Send className="h-4 w-4" />
            <span>Create Order</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Responsive Layout with Sticky Right Sidebar */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Main Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* 1. CUSTOMER INFORMATION */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
                  <Users className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    1. Customer Information
                  </h3>
                  <p className="text-xs text-slate-500">
                    Search existing customer o magdagdag ng bagong customer.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openNewCustomerModal}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-slate-800"
              >
                <UserPlus className="h-3.5 w-3.5 text-cyan-300" />
                <span>New Customer</span>
              </button>
            </div>

            {/* Search Existing Customer */}
            <div className="relative mt-4">
              <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                Search Existing Customer
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={customerSearch}
                  onFocus={() => setShowCustomerDropdown(true)}
                  onChange={(e) => {
                    setCustomerSearch(e.target.value);
                    setShowCustomerDropdown(true);
                  }}
                  placeholder="Name, phone number, organization, email..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-9 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
                {customerSearch && (
                  <button
                    type="button"
                    onClick={() => setCustomerSearch("")}
                    className="absolute top-1/2 right-3 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {showCustomerDropdown && (
                <div className="mt-1.5 rounded-xl border border-slate-200 bg-white shadow-lg">
                  <div className="flex items-center justify-between border-b border-slate-100 px-3.5 py-2 text-xs text-slate-500">
                    <span>{filteredCustomers.length} matching customer(s)</span>
                    <button
                      type="button"
                      onClick={() => setShowCustomerDropdown(false)}
                      className="font-semibold text-blue-600 hover:underline"
                    >
                      Close list
                    </button>
                  </div>
                  <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto">
                    {filteredCustomers.length > 0 ? (
                      filteredCustomers.map((c) => {
                        const active = c.id === selectedCustomer.id;
                        return (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setSelectedCustomerId(c.id);
                              setShowCustomerDropdown(false);
                            }}
                            className={`flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition ${
                              active
                                ? "bg-blue-50/70 font-semibold text-slate-900"
                                : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            <div>
                              <p className="font-bold text-slate-900">
                                {c.name}{" "}
                                <span className="font-normal text-slate-500">
                                  · {c.organization}
                                </span>
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {c.phone} · {c.address}
                              </p>
                            </div>
                            {active && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-semibold text-blue-800">
                                <Check className="h-3 w-3" />
                                Selected
                              </span>
                            )}
                          </button>
                        );
                      })
                    ) : (
                      <p className="px-3.5 py-4 text-center text-xs text-slate-500">
                        Walang nahanap na customer. I-click ang &ldquo;New Customer&rdquo;.
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Selected Customer Details Card */}
            {selectedCustomer && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base font-bold text-slate-900">
                        {selectedCustomer.name}
                      </h4>
                      <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {selectedCustomer.id}
                      </span>
                    </div>

                    <div className="mt-2.5 grid grid-cols-1 gap-2 text-xs text-slate-600 sm:grid-cols-2">
                      <p className="flex items-center gap-1.5">
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span className="font-mono font-semibold text-slate-800">
                          {selectedCustomer.phone}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" />
                        <span className="font-medium text-slate-800">
                          {selectedCustomer.organization || "Individual"}
                        </span>
                      </p>
                      <p className="flex items-start gap-1.5 sm:col-span-2">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{selectedCustomer.address}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={openViewCustomerModal}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5 text-blue-600" />
                      <span>View Profile</span>
                    </button>
                    <button
                      type="button"
                      onClick={openEditCustomerModal}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-2xs transition hover:bg-slate-100"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-slate-600" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 2. ORDER INFORMATION */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
              <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
                <Calendar className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  2. Order Information
                </h3>
                <p className="text-xs text-slate-500">
                  Order source, order type, target release date, at assigned staff.
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Order Source
                </label>
                <select
                  value={orderSource}
                  onChange={(e) => setOrderSource(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="Facebook Page">Facebook Page</option>
                  <option value="Walk-in Shop">Walk-in Shop</option>
                  <option value="Messenger / Viber">Messenger / Viber</option>
                  <option value="Referral / Repeat Client">
                    Referral / Repeat Client
                  </option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Order Type
                </label>
                <select
                  value={orderType}
                  onChange={(e) => setOrderType(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="Custom Team Order">Custom Team Order</option>
                  <option value="School / Varsity Uniform">
                    School / Varsity Uniform
                  </option>
                  <option value="Event / League Apparel">
                    Event / League Apparel
                  </option>
                  <option value="Rush Order">Rush Order</option>
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Target Release Date
                </label>
                <input
                  type="date"
                  value={targetReleaseDate}
                  onChange={(e) => setTargetReleaseDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-600">
                  Assigned Staff
                </label>
                <select
                  value={assignedStaff}
                  onChange={(e) => setAssignedStaff(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="Ate Mitch (Production)">
                    Ate Mitch (Production)
                  </option>
                  <option value="Kuya Carlo (Layout Artist)">
                    Kuya Carlo (Layout Artist)
                  </option>
                  <option value="Bea Santos (Order Coordinator)">
                    Bea Santos (Order Coordinator)
                  </option>
                  <option value="Renz Dizon (Sublimation Lead)">
                    Renz Dizon (Sublimation Lead)
                  </option>
                </select>
              </div>
            </div>
          </section>

          {/* 3. ORDER ITEMS + 4. PRODUCT SPECS + 5. SIZE BREAKDOWN + 6. PLAYER LIST */}
          <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    3. Order Items ({items.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Add multiple products, expand/collapse, duplicate, or delete.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAddProduct}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-blue-700 sm:text-sm"
              >
                <Plus className="h-4 w-4" />
                <span>Add Product</span>
              </button>
            </div>

            {items.map((item, idx) => {
              const sizeSum = getSizeTotal(item.sizes);
              const activeQty = item.quantity > 0 ? item.quantity : sizeSum;
              const playerCount = item.players.length;
              const isMatched = playerCount === sizeSum;

              const totalPages = Math.max(
                1,
                Math.ceil(item.players.length / PLAYERS_PER_PAGE)
              );
              const safePage = Math.min(item.playerPage, totalPages);
              const pagedPlayers = item.players.slice(
                (safePage - 1) * PLAYERS_PER_PAGE,
                safePage * PLAYERS_PER_PAGE
              );

              return (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs"
                >
                  {/* Product Item Header */}
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleExpandItem(item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
                        title={item.expanded ? "Collapse" : "Expand"}
                      >
                        {item.expanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </button>

                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-bold text-cyan-300">
                            Item #{idx + 1}
                          </span>
                          <h4 className="text-sm font-bold text-slate-900 sm:text-base">
                            {item.productName || `Product ${idx + 1}`}
                          </h4>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {item.jerseyType} · {item.fabric} ·{" "}
                          <strong className="text-slate-900">
                            {activeQty} pcs
                          </strong>{" "}
                          @ {formatPeso(item.unitPrice || 0)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => duplicateItem(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                      >
                        <Copy className="h-3.5 w-3.5 text-slate-600" />
                        <span className="hidden sm:inline">Duplicate</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Delete</span>
                      </button>
                    </div>
                  </div>

                  {/* Expanded Product Body */}
                  {item.expanded && (
                    <div className="space-y-5 border-t border-slate-100 p-4 sm:p-5">
                      {/* 4. PRODUCT SPECIFICATIONS */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                        <div className="mb-3.5 flex items-center gap-2">
                          <Shirt className="h-4 w-4 text-blue-600" />
                          <h5 className="text-sm font-bold text-slate-900">
                            4. Product Specifications
                          </h5>
                        </div>

                        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Jersey Type
                            </label>
                            <select
                              value={item.jerseyType}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  "jerseyType",
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                            >
                              <option value="Basketball Reversible">
                                Basketball Reversible
                              </option>
                              <option value="Basketball Jersey">
                                Basketball Jersey
                              </option>
                              <option value="Volleyball Jersey">
                                Volleyball Jersey
                              </option>
                              <option value="Esports Jersey">
                                Esports Jersey
                              </option>
                              <option value="Polo / T-Shirt">
                                Polo / T-Shirt
                              </option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Fabric
                            </label>
                            <select
                              value={item.fabric}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  "fabric",
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                            >
                              <option value="Drifit Mesh 180gsm">
                                Drifit Mesh 180gsm
                              </option>
                              <option value="Drifit Honeycomb 165gsm">
                                Drifit Honeycomb 165gsm
                              </option>
                              <option value="Interlock / Polydex">
                                Interlock / Polydex
                              </option>
                              <option value="CVC Cotton Blend">
                                CVC Cotton Blend
                              </option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Set Type
                            </label>
                            <select
                              value={item.setType}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  "setType",
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                            >
                              <option value="Full Set (Upper + Short)">
                                Full Set (Upper + Short)
                              </option>
                              <option value="Upper Only">Upper Only</option>
                              <option value="Short Only">Short Only</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Gender
                            </label>
                            <select
                              value={item.gender}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  "gender",
                                  e.target.value as OrderItem["gender"]
                                )
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                            >
                              <option value="Unisex">Unisex</option>
                              <option value="Men's">Men&apos;s</option>
                              <option value="Women's">Women&apos;s</option>
                              <option value="Kids">Kids</option>
                            </select>
                          </div>

                          <div>
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Design Type
                            </label>
                            <select
                              value={item.designType}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  "designType",
                                  e.target.value
                                )
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                            >
                              <option value="Full Sublimation">
                                Full Sublimation
                              </option>
                              <option value="Sublimation + Embroidery">
                                Sublimation + Embroidery
                              </option>
                              <option value="DTF / Vinyl Print">
                                DTF / Vinyl Print
                              </option>
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Product Name
                            </label>
                            <input
                              type="text"
                              value={item.productName}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  "productName",
                                  e.target.value
                                )
                              }
                              placeholder="e.g. Team Home Jersey Set"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-slate-600">
                                Quantity
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={item.quantity}
                                onChange={(e) =>
                                  updateItemField(
                                    item.id,
                                    "quantity",
                                    Math.max(
                                      0,
                                      parseInt(e.target.value, 10) || 0
                                    )
                                  )
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                              />
                            </div>
                            <div>
                              <label className="mb-1 block text-xs font-semibold text-slate-600">
                                Price (₱)
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={item.unitPrice}
                                onChange={(e) =>
                                  updateItemField(
                                    item.id,
                                    "unitPrice",
                                    Math.max(
                                      0,
                                      parseInt(e.target.value, 10) || 0
                                    )
                                  )
                                }
                                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                              />
                            </div>
                          </div>

                          <div className="sm:col-span-2 lg:col-span-4">
                            <label className="mb-1 block text-xs font-semibold text-slate-600">
                              Special Instructions
                            </label>
                            <textarea
                              rows={2}
                              value={item.specialInstructions}
                              onChange={(e) =>
                                updateItemField(
                                  item.id,
                                  "specialInstructions",
                                  e.target.value
                                )
                              }
                              placeholder="Collar style, font style, sponsor placements, notes..."
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-sm"
                            />
                          </div>
                        </div>
                      </div>

                      {/* 5. SIZE BREAKDOWN (XS TO 3XL) */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Ruler className="h-4 w-4 text-blue-600" />
                            <h5 className="text-sm font-bold text-slate-900">
                              5. Size Breakdown (XS – 3XL)
                            </h5>
                          </div>

                          <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                            Auto Total: {sizeSum} pcs
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 md:grid-cols-7">
                          {SIZES.map((sz) => (
                            <div
                              key={sz}
                              className="rounded-xl border border-slate-200 bg-white p-2.5 text-center"
                            >
                              <label className="block text-xs font-bold tracking-wider text-slate-500 uppercase">
                                {sz}
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={item.sizes[sz]}
                                onChange={(e) =>
                                  handleSizeChange(item.id, sz, e.target.value)
                                }
                                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-center text-sm font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                              />
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* 6. INDIVIDUAL PLAYER LIST */}
                      <div className="rounded-xl border border-slate-200 bg-slate-50/40 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-200/70 pb-3">
                          <div className="flex items-center gap-2">
                            <Users className="h-4 w-4 text-blue-600" />
                            <h5 className="text-sm font-bold text-slate-900">
                              6. Individual Player List
                            </h5>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            {isMatched ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Matched ({playerCount}/{sizeSum})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                                <AlertTriangle className="h-3.5 w-3.5" />
                                {playerCount} players vs {sizeSum} sizes
                              </span>
                            )}

                            <input
                              ref={(el) => {
                                fileInputRefs.current[item.id] = el;
                              }}
                              type="file"
                              accept=".csv,text/csv"
                              onChange={(e) => handleCsvImport(item.id, e)}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                fileInputRefs.current[item.id]?.click()
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 transition hover:bg-slate-100"
                              title="CSV format: Name, Number, Size"
                            >
                              <Upload className="h-3.5 w-3.5 text-slate-600" />
                              <span>CSV Import</span>
                            </button>
                          </div>
                        </div>

                        {/* Add / Edit Player Form */}
                        <div className="mt-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                          <div className="sm:col-span-5">
                            <input
                              type="text"
                              value={newPlayerName[item.id] || ""}
                              onChange={(e) =>
                                setNewPlayerName((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Player Name"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-sm"
                            />
                          </div>

                          <div className="sm:col-span-3">
                            <input
                              type="text"
                              value={newPlayerNumber[item.id] || ""}
                              onChange={(e) =>
                                setNewPlayerNumber((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder="Jersey #"
                              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-mono text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none sm:text-sm"
                            />
                          </div>

                          <div className="sm:col-span-2">
                            <select
                              value={newPlayerSize[item.id] || "M"}
                              onChange={(e) =>
                                setNewPlayerSize((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value as SizeKey,
                                }))
                              }
                              className="w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900 focus:border-blue-500 focus:outline-none sm:text-sm"
                            >
                              {SIZES.map((sz) => (
                                <option key={sz} value={sz}>
                                  {sz}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="flex gap-1.5 sm:col-span-2">
                            <button
                              type="button"
                              onClick={() => handleAddOrUpdatePlayer(item.id)}
                              className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
                            >
                              <Plus className="h-3.5 w-3.5" />
                              <span>
                                {editingPlayerId[item.id] ? "Update" : "Add"}
                              </span>
                            </button>
                            {editingPlayerId[item.id] && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPlayerId((prev) => ({
                                    ...prev,
                                    [item.id]: null,
                                  }));
                                  setNewPlayerName((prev) => ({
                                    ...prev,
                                    [item.id]: "",
                                  }));
                                  setNewPlayerNumber((prev) => ({
                                    ...prev,
                                    [item.id]: "",
                                  }));
                                }}
                                className="rounded-xl border border-slate-200 bg-white px-2 text-xs text-slate-600 hover:bg-slate-50"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Player Table */}
                        <div className="mt-3.5 overflow-x-auto">
                          <table className="w-full min-w-[460px] border-collapse text-left text-sm">
                            <thead>
                              <tr className="border-b border-slate-200 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                <th className="py-2.5 pr-3">#</th>
                                <th className="px-3 py-2.5">Player Name</th>
                                <th className="px-3 py-2.5">Jersey #</th>
                                <th className="px-3 py-2.5">Size</th>
                                <th className="py-2.5 pl-3 text-right">
                                  Actions
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {pagedPlayers.length > 0 ? (
                                pagedPlayers.map((pl, pIdx) => {
                                  const rowNumber =
                                    (safePage - 1) * PLAYERS_PER_PAGE +
                                    pIdx +
                                    1;
                                  return (
                                    <tr
                                      key={pl.id}
                                      className="hover:bg-slate-50/80"
                                    >
                                      <td className="py-2.5 pr-3 text-xs text-slate-400">
                                        {rowNumber}
                                      </td>
                                      <td className="px-3 py-2.5 font-medium text-slate-900">
                                        {pl.name}
                                      </td>
                                      <td className="px-3 py-2.5 font-mono text-xs font-semibold text-slate-700">
                                        #{pl.number}
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                                          {pl.size}
                                        </span>
                                      </td>
                                      <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleStartEditPlayer(item.id, pl)
                                          }
                                          className="mr-1.5 inline-flex items-center rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                                        >
                                          Edit
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleDeletePlayer(item.id, pl.id)
                                          }
                                          className="inline-flex items-center rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                        >
                                          Delete
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })
                              ) : (
                                <tr>
                                  <td
                                    colSpan={5}
                                    className="py-6 text-center text-xs text-slate-500"
                                  >
                                    Walang player pa sa item na ito. Mag-add sa itaas o mag-import ng CSV (`Name, Number, Size`).
                                  </td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>

                        {/* Pagination */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                          <span>
                            Showing{" "}
                            <strong className="text-slate-900">
                              {pagedPlayers.length}
                            </strong>{" "}
                            of{" "}
                            <strong className="text-slate-900">
                              {item.players.length}
                            </strong>{" "}
                            players · Page{" "}
                            <strong className="text-slate-900">
                              {safePage}
                            </strong>{" "}
                            of{" "}
                            <strong className="text-slate-900">
                              {totalPages}
                            </strong>
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={safePage <= 1}
                              onClick={() =>
                                updateItemField(
                                  item.id,
                                  "playerPage",
                                  Math.max(1, safePage - 1)
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
                            >
                              <ChevronLeft className="h-3.5 w-3.5" />
                              <span>Prev</span>
                            </button>
                            <button
                              type="button"
                              disabled={safePage >= totalPages}
                              onClick={() =>
                                updateItemField(
                                  item.id,
                                  "playerPage",
                                  Math.min(totalPages, safePage + 1)
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 disabled:opacity-40 hover:bg-slate-50"
                            >
                              <span>Next</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        </div>

        {/* 7. STICKY RIGHT SIDEBAR (Desktop Sticky) */}
        <aside className="space-y-4 lg:sticky lg:top-6 lg:col-span-4">
          {/* Order Summary Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="text-base font-bold text-slate-900">
                Order Summary
              </h3>
              <span className="rounded-xl bg-blue-50 p-2 text-blue-600">
                <FileText className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-3.5 space-y-2.5 text-xs sm:text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Customer</span>
                <span className="font-bold text-slate-900">
                  {selectedCustomer.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Target Release</span>
                <span className="font-semibold text-slate-800">
                  {targetReleaseDate || "—"}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Products</span>
                <span className="font-semibold text-slate-800">
                  {items.length} item(s)
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Total Pieces</span>
                <span className="font-bold text-slate-900">
                  {orderTotals.totalPieces} pcs
                </span>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                    Estimated Total
                  </span>
                  <span className="text-xl font-extrabold text-slate-900">
                    {formatPeso(orderTotals.totalAmount)}
                  </span>
                </div>
              </div>

              {orderTotals.mismatches > 0 && (
                <div className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                  <span>
                    May <strong>{orderTotals.mismatches}</strong> item na hindi pa
                    magkapareho ang player count at size breakdown.
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Payment Information Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h3 className="text-base font-bold text-slate-900">
                Payment Information
              </h3>
              <span className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
                <CreditCard className="h-4 w-4" />
              </span>
            </div>

            <div className="mt-3.5 space-y-3 text-xs sm:text-sm">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Payment Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="GCash">GCash</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer (BPI / BDO)">
                    Bank Transfer (BPI / BDO)
                  </option>
                  <option value="Maya">Maya</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Payment Status
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value as typeof paymentStatus;
                    setPaymentStatus(nextStatus);
                    if (nextStatus === "Paid in Full") {
                      setAmountPaid(orderTotals.totalAmount);
                    } else if (nextStatus === "Unpaid") {
                      setAmountPaid(0);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                  <option value="Unpaid">Unpaid</option>
                  <option value="Partial (50% DP)">Partial (50% DP)</option>
                  <option value="Paid in Full">Paid in Full</option>
                </select>
              </div>

              {paymentStatus === "Partial (50% DP)" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Amount Paid / Deposit (₱)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={orderTotals.totalAmount}
                    value={amountPaid}
                    onChange={(e) =>
                      setAmountPaid(
                        Math.max(0, parseInt(e.target.value, 10) || 0)
                      )
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-bold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              <div className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Payments Collected</span>
                  <span className="font-bold text-emerald-700">
                    {formatPeso(orderTotals.effectivePaid)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Outstanding Balance</span>
                  <span className="font-extrabold text-amber-700">
                    {formatPeso(orderTotals.balance)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Order Status & Quick Actions Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
            <h3 className="text-base font-bold text-slate-900">Order Status</h3>
            <select
              value={orderStatus}
              onChange={(e) =>
                setOrderStatus(e.target.value as typeof orderStatus)
              }
              className="mt-2.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
            >
              <option value="Draft">Draft</option>
              <option value="Pending Layout">Pending Layout</option>
              <option value="In Production">In Production</option>
              <option value="Ready for Release">Ready for Release</option>
            </select>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
              <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Quick Actions
              </p>

              <button
                type="button"
                onClick={() => handleSaveOrder("Pending Layout")}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-2xs transition hover:bg-blue-700"
              >
                <Check className="h-4 w-4" />
                <span>Create Order</span>
              </button>

              <button
                type="button"
                onClick={() => handleSaveOrder("Draft")}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 sm:text-sm"
              >
                <Save className="h-4 w-4 text-slate-600" />
                <span>Save Draft</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:text-sm"
              >
                <Printer className="h-4 w-4 text-slate-500" />
                <span>Print Summary</span>
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* Customer Modal (New / Edit / View Profile) */}
      {customerModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {customerModalMode === "new" && "New Customer"}
                  {customerModalMode === "edit" && "Edit Customer Details"}
                  {customerModalMode === "view" && "Customer Profile"}
                </h3>
                <p className="text-xs text-slate-500">
                  {customerModalMode === "view"
                    ? "Kumpletong impormasyon ng napiling customer."
                    : "Ilagay o i-update ang customer contact at delivery address."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCustomerModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {customerModalMode === "view" ? (
              <div className="mt-4 space-y-3 text-xs sm:text-sm">
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-base font-bold text-slate-900">
                    {customerDraft.name}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold text-slate-600">
                    {customerDraft.organization || "Individual"}
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 p-3.5 sm:grid-cols-2">
                  <div>
                    <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Contact Number
                    </span>
                    <p className="mt-0.5 font-mono font-semibold text-slate-900">
                      {customerDraft.phone}
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Email
                    </span>
                    <p className="mt-0.5 font-medium text-slate-900">
                      {customerDraft.email || "—"}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                      Address
                    </span>
                    <p className="mt-0.5 text-slate-700">
                      {customerDraft.address || "—"}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setCustomerModalMode(null)}
                    className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSaveCustomerModal}
                className="mt-4 space-y-3.5 text-xs sm:text-sm"
              >
                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerDraft.name}
                      onChange={(e) =>
                        setCustomerDraft((prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                      placeholder="e.g. Carlo Mendoza"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Contact Number *
                    </label>
                    <input
                      type="text"
                      required
                      value={customerDraft.phone}
                      onChange={(e) =>
                        setCustomerDraft((prev) => ({
                          ...prev,
                          phone: e.target.value,
                        }))
                      }
                      placeholder="0917-000-0000"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Organization / Team
                    </label>
                    <input
                      type="text"
                      value={customerDraft.organization}
                      onChange={(e) =>
                        setCustomerDraft((prev) => ({
                          ...prev,
                          organization: e.target.value,
                        }))
                      }
                      placeholder="e.g. Echague Lions"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      Email
                    </label>
                    <input
                      type="email"
                      value={customerDraft.email}
                      onChange={(e) =>
                        setCustomerDraft((prev) => ({
                          ...prev,
                          email: e.target.value,
                        }))
                      }
                      placeholder="email@example.com"
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Address
                  </label>
                  <textarea
                    rows={2}
                    value={customerDraft.address}
                    onChange={(e) =>
                      setCustomerDraft((prev) => ({
                        ...prev,
                        address: e.target.value,
                      }))
                    }
                    placeholder="Street, Barangay, Municipality/City, Province"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setCustomerModalMode(null)}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-blue-700"
                  >
                    Save Customer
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