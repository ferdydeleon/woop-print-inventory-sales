import {
  LayoutDashboard,
  Users,
  Printer,
  BookOpen,
  Layers,
  Receipt,
  Truck,
  BarChart3,
  ArrowLeftRight,
  ShieldCheck,
  UserCog,
  Archive,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

export const WOOP_NAV_GROUPS: NavGroup[] = [
  {
    title: "Overview",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "Sales & Production",
    items: [
      { label: "Orders & Production", href: "/dashboard/orders-production", icon: Printer, badge: "Live" },
      { label: "Customer Database", href: "/dashboard/customer-database", icon: Users },
      { label: "Catalog & Services", href: "/dashboard/catalog-services", icon: BookOpen },
    ],
  },
  {
    title: "Inventory & Finance",
    items: [
      { label: "Materials Inventory", href: "/dashboard/materials-inventory", icon: Layers },
      { label: "Stock Movements", href: "/dashboard/stock-movements", icon: ArrowLeftRight },
      { label: "Expenses", href: "/dashboard/expenses", icon: Receipt },
      { label: "Supplier Contacts", href: "/dashboard/supplier-contacts", icon: Truck },
      { label: "Sales & Reports", href: "/dashboard/sales-reports", icon: BarChart3 },
    ],
  },
  {
    title: "System & Admin",
    items: [
      { label: "User Management", href: "/dashboard/user-management", icon: UserCog },
      { label: "Audit Trail", href: "/dashboard/audit-trail", icon: ShieldCheck },
      { label: "Archive", href: "/dashboard/archive", icon: Archive },
    ],
  },
];