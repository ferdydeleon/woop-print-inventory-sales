import {
  LayoutDashboard,
  Users,
  Printer,
  CalendarDays,
  BookOpen,
  Layers,
  Receipt,
  Truck,
  BarChart3,
  Archive,
  WalletCards,
  ArrowLeftRight,
  Settings,
  ShieldCheck,
  UserCog,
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
      { label: "Dashboard", href: "/", icon: LayoutDashboard },
      { label: "Activity Calendar", href: "/activity-calendar", icon: CalendarDays },
    ],
  },
  {
    title: "Sales & Production",
    items: [
      { label: "Orders & Production", href: "/orders-production", icon: Printer, badge: "Live" },
      { label: "Customer Database", href: "/customer-database", icon: Users },
      { label: "Catalog & Services", href: "/catalog-services", icon: BookOpen },
      { label: "Client Outstanding", href: "/client-outstanding", icon: WalletCards },
    ],
  },
  {
    title: "Inventory & Finance",
    items: [
      { label: "Materials Inventory", href: "/materials-inventory", icon: Layers },
      { label: "Stock Movements", href: "/stock-movements", icon: ArrowLeftRight },
      { label: "Expenses", href: "/expenses", icon: Receipt },
      { label: "Supplier Contacts", href: "/supplier-contacts", icon: Truck },
      { label: "Sales & Reports", href: "/sales-reports", icon: BarChart3 },
    ],
  },
  {
    title: "System & Admin",
    items: [
      { label: "Archive", href: "/archive", icon: Archive },
      { label: "User Management", href: "/user-management", icon: UserCog },
      { label: "Audit Trail", href: "/audit-trail", icon: ShieldCheck },
      { label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];