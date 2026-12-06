import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { platformSections } from "@/modules/platform/platform-nav";
import {
  collectActiveGroupIds,
  FINANCIAL_OPERATIONS_GROUP_IDS,
  financialOperationsNavGroup,
  filterVisibleNavItems,
  hasActiveNavChild,
  isNavItemActive,
  type SidebarNavItem,
} from "@/modules/financial-operations/navigation";
import {
  LayoutDashboard,
  Users,
  Car,
  ShieldCheck,
  Settings,
  ChevronDown,
  ChevronRight,
  DollarSign,
  FileText,
  Activity,
  Navigation,
  Bell,
  LifeBuoy,
  Landmark,
  CreditCard,
  Tag,
  Gift,
  History,
  Globe2,
  MapPin,
  Shield,
  Compass,
  Radio,
  Scale,
  ShieldAlert,
  Send,
  Clock,
} from "lucide-react";
import { useAppStore } from "@/store/app.store";
import { useAuthStore } from "@/store/auth.store";
import { useTranslation } from "@/store/i18n.store";
import { hasPermission, roleDisplayName } from "@/infrastructure/permissions";
import navbarLogo from "@/assets/images/navbar_logo.jpg";
import heroLogo from "@/assets/images/hero-logo.jpg";
import { cn } from "@/shared/utils";

type NavItem = SidebarNavItem;

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  {
    label: "Access Control & Admin Users",
    href: "access-control",
    icon: ShieldCheck,
    children: [
      { href: "/access-control/users", label: "Admin Users", icon: Users, permission: "staff:write" },
      { href: "/access-control/roles", label: "Roles & Permissions", icon: ShieldCheck, permission: "rbac:manage" },
    ],
  },
  {
    label: "Customer Management",
    href: "rider-management",
    icon: Users,
    children: [
      { href: "/riders/overview", label: "Overview", icon: LayoutDashboard, permission: "riders:read" },
      {
        href: "/riders",
        label: "Customers Directory",
        icon: Users,
        permission: "riders:read",
        matchActive: (path: string) =>
          path === "/riders" ||
          (/^\/riders\/[^/]+$/.test(path) && path !== "/riders/overview" && path !== "/riders/deletion-requests"),
      },
      { href: "/riders/deletion-requests", label: "Deletion Requests", icon: ShieldAlert, permission: "riders:read" },
    ],
  },
  {
    label: "Driver Management",
    href: "driver-management",
    icon: Car,
    children: [
      {
        href: "/driver-management",
        label: "Overview",
        icon: LayoutDashboard,
        permission: "drivers:read",
        matchActive: (path: string) => path === "/driver-management" || path === "/driver-management/overview",
      },
      { href: "/driver-management/applications", label: "Driver Applications", icon: ShieldCheck, permission: "drivers:read" },
      { href: "/driver-management/drivers", label: "Drivers", icon: Users, permission: "drivers:read" },
      { href: "/driver-management/documents", label: "Document Expiry", icon: FileText, permission: "documents:read" },
    ],
  },
  {
    label: "Vehicle Management",
    href: "vehicle-management",
    icon: Car,
    children: [
      { href: "/vehicle-management/vehicles", label: "Vehicles Directory", icon: Car, permission: "vehicles:read" },
      { href: "/vehicle-management/services", label: "Fleet Services", icon: Tag, permission: "vehicles:read" },
    ],
  },
  {
    label: "Geographic Management",
    href: "geographic-management",
    icon: Globe2,
    children: [
      {
        href: "/geographic-management",
        label: "Coverage Dashboard",
        icon: LayoutDashboard,
        permission: "geography:read",
        matchActive: (path: string) => path === "/geographic-management" || path === "/geographic-management/coverage",
      },
      { href: "/geographic-management/countries", label: "Countries", icon: Globe2, permission: "geography:read" },
      { href: "/geographic-management/states", label: "States", icon: MapPin, permission: "geography:read" },
      { href: "/geographic-management/cities", label: "Cities", icon: MapPin, permission: "geography:read" },
      { href: "/geographic-management/service-zones", label: "Service Zones", icon: Shield, permission: "geography:read" },
      { href: "/geographic-management/surge-zones", label: "Surge Zones", icon: Activity, permission: "pricing:read" },
    ],
  },
  {
    label: "Pricing Management",
    href: "pricing-management",
    icon: DollarSign,
    children: [
      {
        href: "/pricing-management",
        label: "Pricing Control Center",
        icon: LayoutDashboard,
        permission: "pricing:read",
        matchActive: (path: string) => path === "/pricing-management" || path === "/pricing-management/overview",
      },
      { href: "/pricing-management/fare-rules", label: "Fare Rules", icon: DollarSign },
      { href: "/pricing-management/rentals", label: "Rental Packages", icon: Clock, permission: "pricing:read" },
      { href: "/pricing-management/outstation", label: "Outstation Plans", icon: Compass, permission: "pricing:read" },
      { href: "/pricing-management/surge-rules", label: "Surge Rules", icon: Activity },
      { href: "/pricing-management/cancellation-rules", label: "Cancellation Rules", icon: ShieldCheck },
      { href: "/pricing-management/pricing-history", label: "Pricing History", icon: FileText },
      { href: "/pricing-management/gst", label: "GST & Taxation", icon: Landmark },
      { href: "/pricing-management/invoices", label: "Invoices Console", icon: FileText }
    ],
  },
  {
    label: "Communications",
    href: "communications",
    icon: Bell,
    children: [
      { href: "/communications/templates", label: "Templates", icon: FileText, permission: "communications:read" },
      { href: "/communications/push/compose", label: "Compose Push", icon: Send, permission: "communications:write" },
      { href: "/communications/push/history", label: "Push History", icon: History, permission: "communications:read" },
      { href: "/communications/delivery-history", label: "Delivery History", icon: Activity, permission: "communications:read" },
    ],
  },
  {
    label: "Operations",
    href: "operations",
    icon: Activity,
    children: [
      { href: "/operations/ride-monitor", label: "Ride Monitor", icon: Navigation, permission: "operations:read" },
      { href: "/operations/live-dashboard", label: "Live Dashboard", icon: Radio, permission: "operations:read" },
      { href: "/operations/dispatch", label: "Dispatch Console", icon: Compass, permission: "operations:read" },
      { href: "/operations/complaints", label: "Complaints Queue", icon: LifeBuoy, permission: "operations:read" },
      { href: "/operations/disputes", label: "Disputes", icon: Scale, permission: "operations:read" },
      { href: "/operations/safety-center", label: "Safety Center", icon: ShieldAlert, permission: "operations:read" }
    ],
  },
  financialOperationsNavGroup,
  {
    label: "Promotions & Campaigns",
    href: "promotions-management",
    icon: Tag,
    children: [
      { href: "/promotions-management/promotions", label: "Promotions", icon: Tag, permission: "campaigns:read" },
      { href: "/promotions-management/campaigns", label: "Campaigns", icon: Bell },
      { href: "/promotions-management/batches", label: "Coupon Batches", icon: CreditCard },
      { href: "/promotions-management/segments", label: "Audience Segments", icon: Users },
      { href: "/promotions-management/banners", label: "Banners", icon: FileText },
      { href: "/promotions-management/reports", label: "Reports", icon: Activity },
    ],
  },
  {
    label: "Referral & Rewards",
    href: "referral-management",
    icon: Gift,
    children: [
      { href: "/referral-management/rider/programs", label: "Rider programs", icon: Users, permission: "referrals:read" },
      { href: "/referral-management/rider/codes", label: "Rider codes", icon: Tag, permission: "referrals:read" },
      { href: "/referral-management/rider/history", label: "Rider history", icon: History, permission: "referrals:read" },
      { href: "/referral-management/driver/programs", label: "Driver programs", icon: Car, permission: "referrals:read" },
      { href: "/referral-management/driver/codes", label: "Driver codes", icon: Tag, permission: "referrals:read" },
      { href: "/referral-management/driver/history", label: "Driver history", icon: History, permission: "referrals:read" },
    ],
  },
  { href: "/audit-log", label: "Audit Log", icon: FileText, permission: "audit:read" },
  {
    label: "Platform",
    href: "platform",
    icon: Settings,
    children: [],
  },
];

function buildPlatformNavChildren(user: ReturnType<typeof useAuthStore.getState>["user"]): NavItem[] {
  return platformSections
    .filter((section) => hasPermission(user, section.permission))
    .map((section) => ({
      href: section.defaultHref,
      label: section.label,
      icon: section.icon,
      permission: section.permission,
      matchActive: section.isActive,
    }));
}

export const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isSidebarOpen } = useAppStore();
  const { user } = useAuthStore();
  const { t } = useTranslation();

  const navWithPlatform = useMemo(() => {
    const platformChildren = buildPlatformNavChildren(user);
    return navItems.map((item) =>
      item.href === "platform" ? { ...item, children: platformChildren } : item,
    );
  }, [user]);

  const visibleNav = useMemo(
    () => filterVisibleNavItems(navWithPlatform, user),
    [navWithPlatform, user],
  );

  const [expandedSections, setExpandedSections] = useState<string[]>([
    "access-control",
    "user-management",
    "rider-management",
    "driver-management",
    "vehicle-management",
    "geographic-management",
    "pricing-management",
    "promotions-management",
    "referral-management",
    "communications",
    "operations",
    ...FINANCIAL_OPERATIONS_GROUP_IDS,
    "platform",
  ]);

  useEffect(() => {
    const activeGroupIds = collectActiveGroupIds(visibleNav, location.pathname, location.search);
    if (activeGroupIds.length === 0) return;
    setExpandedSections((prev) => {
      const missing = activeGroupIds.filter((id) => !prev.includes(id));
      return missing.length > 0 ? [...prev, ...missing] : prev;
    });
  }, [location.pathname, location.search, visibleNav]);

  const toggleSection = (href: string) => {
    setExpandedSections((prev) =>
      prev.includes(href) ? prev.filter((item) => item !== href) : [...prev, href],
    );
  };

  const renderNavItem = (item: NavItem, siblings: NavItem[], depth = 0): React.ReactNode => {
    const Icon = item.icon;
    const hasChildren = Boolean(item.children?.length);
    const isExpanded = expandedSections.includes(item.href);
    const hasActiveChild = hasChildren && hasActiveNavChild(item, location.pathname, location.search);
    const active = !hasChildren && isNavItemActive(item, location.pathname, location.search, siblings);

    const buttonClasses = cn(
      "w-full flex items-center gap-3 rounded-lg transition-all cursor-pointer",
      depth === 0
        ? "px-3 py-2.5 text-sm font-medium"
        : depth === 1
          ? "px-3 py-2 text-xs"
          : "px-2.5 py-1.5 text-[11.5px] gap-2.5",
      hasChildren
        ? hasActiveChild
          ? "text-[#2B317A] bg-[#2B317A]/[0.06] font-semibold dark:text-[#4F5FBF] dark:bg-[#4F5FBF]/[0.15]"
          : depth === 0
            ? "text-slate-600 hover:bg-[#2B317A]/[0.06] hover:text-[#2B317A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            : "text-slate-600 hover:bg-[#2B317A]/[0.06] hover:text-[#2B317A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white font-medium"
        : active
          ? depth === 0
            ? "bg-[#2B317A] text-white font-bold shadow-sm"
            : "bg-[#2B317A] text-white font-semibold shadow-sm ring-1 ring-[#2B317A]/20"
          : depth === 0
            ? "text-slate-600 hover:bg-[#2B317A]/[0.06] hover:text-[#2B317A] dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
            : "text-slate-500 hover:bg-[#2B317A]/[0.06] hover:text-[#2B317A] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white",
    );

    const iconSize = depth === 0 ? "w-4 h-4 flex-shrink-0" : "w-3.5 h-3.5 flex-shrink-0";

    return (
      <div key={item.href}>
        <button
          type="button"
          onClick={() => {
            if (hasChildren) {
              toggleSection(item.href);
            } else {
              navigate(item.href);
            }
          }}
          className={buttonClasses}
        >
          <Icon className={iconSize} />
          {isSidebarOpen && (
            <>
              <span className="flex-1 text-left">{t(`nav.${item.label}`, item.label)}</span>
              {item.badge && (
                <span
                  className={cn(
                    depth === 0 ? "text-[10px]" : "text-[9px]",
                    "px-1.5 py-0.5 rounded font-semibold border",
                    active
                      ? "bg-white/20 text-white border-white/20"
                      : "bg-[#2B317A]/[0.06] text-[#2B317A] border-[#2B317A]/15 dark:bg-[#4F5FBF]/[0.15] dark:text-[#4F5FBF] dark:border-[#4F5FBF]/30",
                  )}
                >
                  {item.badge}
                </span>
              )}
              {hasChildren &&
                (isExpanded ? (
                  <ChevronDown className={depth === 0 ? "w-3.5 h-3.5" : "w-3 h-3"} />
                ) : (
                  <ChevronRight className={depth === 0 ? "w-3.5 h-3.5" : "w-3 h-3"} />
                ))}
            </>
          )}
        </button>

        {hasChildren && isExpanded && isSidebarOpen && (
          <div
            className={cn(
              "mt-1 space-y-1 border-l border-slate-200 dark:border-slate-800 pl-2",
              depth === 0 ? "ml-4" : "ml-3.5",
            )}
          >
            {item.children!.map((child) => renderNavItem(child, item.children!, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      className={cn(
        "h-screen bg-surface border-r border-border flex flex-col sticky top-0 left-0 transition-all duration-200 z-30 select-none",
        isSidebarOpen ? "w-[260px]" : "w-20"
      )}
    >
      {/* Logo Header */}
      <div className={cn("h-16 flex items-center border-b border-border justify-center", isSidebarOpen ? "px-5" : "px-3")}>
        <Link to="/dashboard" className="flex items-center justify-center w-full">
          {isSidebarOpen ? (
            <div className="flex items-center justify-center px-2 py-1">
              <img
                src={navbarLogo}
                alt="Zaroorat Mobility"
                className="h-8 max-w-[180px] object-contain block mix-blend-multiply dark:mix-blend-screen dark:invert dark:grayscale dark:contrast-200"
              />
            </div>
          ) : (
            <div className="w-9 h-9 rounded-xl overflow-hidden bg-white shadow-2xs border border-slate-200/80 dark:border-slate-700 flex items-center justify-center">
              <img src={heroLogo} alt="Zaroorat" className="w-full h-full object-cover scale-[1.08] block" />
            </div>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-3">
        <nav className="space-y-1">
          {visibleNav.map((item) => renderNavItem(item, visibleNav, 0))}
        </nav>
      </div>

      {/* Footer / Account card */}
      <div className="p-3 border-t border-border mt-auto">
        <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 dark:bg-slate-800/40 dark:border-slate-800 flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-violet-500 to-fuchsia-600 flex items-center justify-center text-white text-xs font-semibold shadow-sm flex-shrink-0">
            {user?.name ? user.name.substring(0, 2).toUpperCase() : "AD"}
          </div>
          {isSidebarOpen && (
            <div className="flex-1 min-w-0 text-left">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{user?.name || "Administrator"}</div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{user?.role ? roleDisplayName(user.role) : "Super Admin"}</div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
export default Sidebar;
