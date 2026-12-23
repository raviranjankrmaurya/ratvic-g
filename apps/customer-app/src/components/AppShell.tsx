// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileText,
  GitBranch,
  HelpCircle,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Receipt,
  Scale,
  Search,
  Settings,
  Shield,
  Users,
  X,
} from "lucide-react";
import {
  Modal,
  PrimaryButton,
  SecondaryButton,
  TextInput,
  ThemeSwitcher,
  Toast,
} from "../../../../packages/ui/src";
import type { UserProfile } from "../../../../packages/types/src";
import { apiClient, ApiError, WEBSITE_URL } from "../lib/api";
import { CommandPalette } from "./CommandPalette";
import { OrganizationSwitcher } from "./OrganizationSwitcher";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  requiresAdmin?: boolean;
}

interface NavGroup {
  group: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    group: "Workspace",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard },
      { to: "/agents", label: "AI Agents", icon: Bot },
      { to: "/automations", label: "Automations", icon: GitBranch },
      { to: "/documents", label: "Documents", icon: FileText },
      { to: "/integrations", label: "Integrations", icon: Plug },
    ],
  },
  {
    group: "Financial Operations",
    items: [
      { to: "/reconciliation", label: "Invoice Reconciliation", icon: Scale },
      { to: "/purchase-orders", label: "Purchase Orders", icon: Receipt },
      { to: "/goods-receipts", label: "Goods Receipts", icon: PackageCheck },
      { to: "/exceptions", label: "Exceptions", icon: AlertTriangle },
      { to: "/approvals", label: "Approvals", icon: CheckSquare },
    ],
  },
  {
    group: "Management",
    items: [
      { to: "/analytics", label: "Analytics", icon: Activity },
      { to: "/audit-logs", label: "Audit Logs", icon: KeyRound },
      { to: "/members", label: "Team Members", icon: Users, requiresAdmin: true },
      { to: "/settings", label: "Organization Settings", icon: Settings },
    ],
  },
];

function userInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

const ACTIVE_ORG_SESSION_KEY = "ratvic_active_org_id";

export function AppShell({
  user,
  onLoggedOut,
  children,
}: {
  user: UserProfile;
  onLoggedOut: () => void;
  children: React.ReactNode;
}) {
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>(() => {
    const saved =
      typeof window !== "undefined" ? window.sessionStorage.getItem(ACTIVE_ORG_SESSION_KEY) : null;
    const initial = saved || user.organizationId || "";
    apiClient.setOrganizationId(initial || null);
    return initial;
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgIndustry, setNewOrgIndustry] = useState("Manufacturing");
  const [newOrgCountry, setNewOrgCountry] = useState("India");
  const [orgToast, setOrgToast] = useState<string | null>(null);
  const [orgError, setOrgError] = useState<string | null>(null);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const { data: organizations = [] } = useQuery({
    queryKey: ["app", "organizations"],
    queryFn: apiClient.app.getOrganizations,
  });

  const { data: overview } = useQuery({
    queryKey: ["app", "overview"],
    queryFn: () => apiClient.app.getOverview(),
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const { data: audits = [] } = useQuery({
    queryKey: ["app", "audit-logs"],
    queryFn: apiClient.app.getAuditLogs,
  });

  useEffect(() => {
    if (organizations.length === 0) return;
    const valid = organizations.some((o) => o.id === selectedOrgId);
    if (!valid) {
      const nextId = organizations[0].id;
      setSelectedOrgId(nextId);
      apiClient.setOrganizationId(nextId);
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(ACTIVE_ORG_SESSION_KEY, nextId);
      }
      void qc.invalidateQueries({ queryKey: ["app"] });
    } else if (selectedOrgId) {
      apiClient.setOrganizationId(selectedOrgId);
    }
  }, [organizations, selectedOrgId, qc]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onMouseDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onMouseDown);
    };
  }, []);

  const activeOrg = organizations.find((o) => o.id === selectedOrgId) || organizations[0];
  const effectiveOrgRole = (activeOrg?.memberRole || user.role || "MEMBER").toUpperCase();
  const isViewerOnly = effectiveOrgRole === "VIEWER";

  const currentNav = useMemo(() => {
    for (const g of NAV_GROUPS) {
      const hit = g.items.find((i) => i.to === location.pathname);
      if (hit) return { group: g.group, label: hit.label };
    }
    return { group: "Workspace", label: "Overview" };
  }, [location.pathname]);

  const notifications = useMemo(() => {
    const pendingRuns = runs
      .filter((r) => r.approvalStatus === "PENDING_APPROVAL")
      .slice(0, 5)
      .map((r) => ({
        id: `pending-${r.id}`,
        title: `Approval needed: ${r.invoiceNumber}`,
        detail: `${r.purchaseOrderNumber} · Variance ${r.currency} ${Math.abs(r.totalVariance).toFixed(2)}`,
        to: "/approvals",
      }));
    const recentAudits = audits.slice(0, 4).map((a) => ({
      id: `audit-${a.id}`,
      title: a.eventType
        .toLowerCase()
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase()),
      detail: `${a.resourceType || "Workspace"} · ${new Date(a.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })}`,
      to: "/audit-logs",
    }));
    return [...pendingRuns, ...recentAudits];
  }, [runs, audits]);

  const unreadCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;

  const switchOrganization = async (orgId: string) => {
    setSelectedOrgId(orgId);
    apiClient.setOrganizationId(orgId || null);
    if (typeof window !== "undefined") {
      if (orgId) window.sessionStorage.setItem(ACTIVE_ORG_SESSION_KEY, orgId);
      else window.sessionStorage.removeItem(ACTIVE_ORG_SESSION_KEY);
    }
    await qc.invalidateQueries({ queryKey: ["app"] });
  };

  const handleCreateWorkspace = async () => {
    if (!newOrgName.trim()) {
      setOrgError("Workspace name is required.");
      return;
    }
    setOrgError(null);
    try {
      const created = await apiClient.app.createOrganization({
        name: newOrgName.trim(),
        industry: newOrgIndustry.trim() || undefined,
        country: newOrgCountry.trim() || undefined,
      });
      setNewOrgName("");
      setCreateOpen(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      await switchOrganization(created.id);
      setOrgToast(`Switched to organization ${created.name}`);
    } catch (err) {
      setOrgError(err instanceof ApiError ? err.message : "Could not create workspace.");
    }
  };

  const handleLogout = async () => {
    apiClient.setOrganizationId(null);
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(ACTIVE_ORG_SESSION_KEY);
    }
    await apiClient.logout().catch(() => undefined);
    onLoggedOut();
  };

  const renderNavContent = (isCollapsed: boolean, mobileSheet = false) => (
    <nav
      className={mobileSheet ? "grid gap-4 p-3 sm:grid-cols-3" : "space-y-5 p-3"}
      aria-label="Customer App Navigation"
    >
      {NAV_GROUPS.map((section) => {
        const visibleItems = section.items.filter(
          (item) => !(item.requiresAdmin && isViewerOnly)
        );
        if (visibleItems.length === 0) return null;

        return (
          <div key={section.group}>
            {!isCollapsed && (
              <p className="px-3.5 pb-1.5 text-[11px] font-medium text-[#94A3B8]">
                {section.group}
              </p>
            )}
            <div className={mobileSheet ? "grid grid-cols-2 gap-1 sm:grid-cols-1" : "space-y-1"}>
              {visibleItems.map((item) => {
                const Icon = item.icon;
                const badge =
                  item.to === "/approvals" && overview && overview.pendingApprovals > 0
                    ? overview.pendingApprovals
                    : item.to === "/exceptions" &&
                        runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length > 0
                      ? runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length
                      : null;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.to === "/"}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `group relative flex items-center rounded-full ${
                        isCollapsed ? "justify-center px-2.5" : "justify-between px-3.5"
                      } py-2.5 text-xs font-medium transition-colors ${
                        isActive
                          ? "bg-[#007A74]/14 text-[#E8EDF2]"
                          : "text-[#94A3B8] hover:bg-[#1B232B]/70 hover:text-[#E8EDF2]"
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && !isCollapsed && (
                          <motion.span
                            layoutId={mobileSheet ? "customer-mobile-pill" : "customer-nav-pill"}
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                            aria-hidden="true"
                            className="absolute inset-0 -z-0 rounded-full border border-[#007A74]/30 bg-[#007A74]/12"
                          />
                        )}
                        <span className="relative z-10 flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 transition-colors ${
                              isActive
                                ? "text-[#007A74]"
                                : "text-[#94A3B8] group-hover:text-[#007A74]"
                            }`}
                          />
                          {!isCollapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {!isCollapsed && badge !== null && (
                          <span className="relative z-10 rounded-full border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-2 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                            {badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex h-dvh overflow-hidden ratvic-portal-bg text-[#E8EDF2]">
      {/* Desktop Independent Collapsible Sidebar */}
      <aside
        className={`hidden h-full shrink-0 flex-col justify-between overflow-hidden border-r border-[#26313B] bg-[#10161D]/90 backdrop-blur-xl transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[72px]" : "w-[248px]"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-16 items-center justify-between border-b border-[#26313B] px-3.5">
            <a
              href={WEBSITE_URL}
              title="RATVIC Corporate Website"
              className="flex items-center gap-2.5 text-sm font-semibold tracking-[0.14em] text-[#E8EDF2]"
            >
              <img
                src="/ratvic-logo.png"
                alt="RATVIC"
                className="h-7 w-7 shrink-0 rounded-md object-contain"
              />
              {!collapsed && <span>RATVIC</span>}
            </a>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#94A3B8] transition-colors hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftClose className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{renderNavContent(collapsed)}</div>
        </div>

        <div className="border-t border-[#26313B] p-3 space-y-2.5">
          {!collapsed && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-[#26313B] bg-[#141A20] px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#007A74]/20 font-mono text-[11px] font-semibold text-[#007A74]">
                {userInitials(user.fullName)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                <p className="truncate text-[11px] text-[#94A3B8]">{user.email}</p>
              </div>
            </div>
          )}

          <div
            className={`flex ${collapsed ? "flex-col items-center gap-2" : "items-center gap-1.5"}`}
          >
            <a
              href={`${WEBSITE_URL}/solutions/invoice-po-reconciliation`}
              target="_blank"
              rel="noreferrer"
              title="Help & Documentation"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#94A3B8] transition-colors hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </a>
            <Link
              to="/settings"
              title="Organization Settings"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#94A3B8] transition-colors hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              <Settings className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Log Out"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs font-medium text-[#EF4444] transition-colors hover:border-[#EF4444]/60"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>Log Out</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area (Independent Scroll Pane) */}
      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="ratvic-glass shrink-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#26313B] px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle workspace navigation"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#E8EDF2] lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <OrganizationSwitcher
              organizations={organizations}
              selectedOrgId={selectedOrgId || activeOrg?.id || ""}
              fallbackName={user.organizationName}
              onSelect={(id) => void switchOrganization(id)}
              onCreateNew={() => setCreateOpen(true)}
            />

            <nav
              aria-label="Breadcrumb"
              className="hidden items-center gap-1.5 text-xs text-[#94A3B8] xl:flex"
            >
              <span>{currentNav.group}</span>
              <ChevronRight className="h-3.5 w-3.5 text-[#94A3B8]" />
              <span className="font-medium text-[#E8EDF2]">{currentNav.label}</span>
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-2.5 rounded-full border border-[#26313B] bg-[#141A20] px-3.5 py-1.5 text-xs text-[#94A3B8] transition-colors hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              <Search className="h-3.5 w-3.5 text-[#007A74]" />
              <span className="hidden sm:inline">Search workspace...</span>
              <kbd className="hidden rounded-full border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] md:inline">
                ⌘K
              </kbd>
            </button>

            <ThemeSwitcher compact />

            {/* Notifications */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notification center"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
              >
                <Bell className="h-4 w-4 text-[#94A3B8]" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 font-mono text-[9px] font-bold text-[#0B0F14]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-12 z-50 w-80 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#26313B] px-4 py-3">
                    <span className="text-xs font-semibold text-[#E8EDF2]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setReadNotifIds(notifications.map((n) => n.id))}
                      className="text-[11px] font-medium text-[#007A74] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-[#26313B] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#94A3B8]">
                        You&apos;re all caught up. No pending alerts.
                      </p>
                    ) : (
                      notifications.map((n) => {
                        const unread = !readNotifIds.includes(n.id);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setReadNotifIds((prev) =>
                                prev.includes(n.id) ? prev : [...prev, n.id]
                              );
                              setNotifOpen(false);
                              navigate(n.to);
                            }}
                            className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#1B232B] ${
                              unread ? "border-l-2 border-l-[#007A74]" : ""
                            }`}
                          >
                            <p className="text-xs font-medium text-[#E8EDF2]">{n.title}</p>
                            <p className="mt-0.5 truncate text-[11px] text-[#94A3B8]">{n.detail}</p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Compact User Profile & Logout Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                aria-expanded={profileOpen}
                aria-label="User account menu"
                className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-xs text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#007A74]/20 font-mono text-[10px] font-semibold text-[#007A74]">
                  {userInitials(user.fullName)}
                </span>
                <span className="hidden max-w-[110px] truncate font-medium sm:inline">
                  {user.fullName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-[#94A3B8]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-12 z-50 w-64 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] shadow-2xl">
                  <div className="border-b border-[#26313B] px-4 py-3">
                    <p className="truncate text-xs font-semibold text-[#E8EDF2]">{user.fullName}</p>
                    <p className="truncate text-[11px] text-[#94A3B8]">{user.email}</p>
                    <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#26313B] bg-[#0B0F14] px-2.5 py-0.5 font-mono text-[10px] text-[#007A74]">
                      <Shield className="h-2.5 w-2.5" /> {effectiveOrgRole}
                    </span>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate("/settings");
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#E8EDF2] hover:bg-[#1B232B]"
                    >
                      <Settings className="h-3.5 w-3.5 text-[#94A3B8]" /> Organization Settings
                    </button>
                    <a
                      href={`${WEBSITE_URL}/solutions/invoice-po-reconciliation`}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setProfileOpen(false)}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#E8EDF2] hover:bg-[#1B232B]"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-[#94A3B8]" /> Help & Documentation
                    </a>
                    <div className="my-1 border-t border-[#26313B]" />
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        void handleLogout();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#1B232B]"
                    >
                      <LogOut className="h-3.5 w-3.5" /> Log Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Responsive Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0.25, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-[#26313B] bg-[#10161D] shadow-xl lg:hidden"
            >
              {renderNavContent(false, true)}
              <div className="flex items-center justify-between gap-2 border-t border-[#26313B] px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                  <p className="truncate text-[11px] text-[#94A3B8]">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#26313B] bg-[#141A20] px-3.5 py-1.5 text-xs font-medium text-[#EF4444]"
                >
                  <LogOut className="h-3.5 w-3.5" /> Log Out
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <motion.main
          key={location.pathname}
          initial={{ opacity: 0.4, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8"
        >
          {orgToast && (
            <div className="mb-4">
              <Toast variant="success" title={orgToast} onDismiss={() => setOrgToast(null)} />
            </div>
          )}
          {children}
        </motion.main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <Modal open={createOpen} title="Create Organization Workspace" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Create a separate operational workspace with isolated documents, approvals, AI policies,
            and audit history.
          </p>
          {orgError && <Toast variant="error" title={orgError} onDismiss={() => setOrgError(null)} />}
          <TextInput
            id="ws-name"
            label="Organization Name"
            value={newOrgName}
            onChange={(e) => setNewOrgName(e.target.value)}
            placeholder="e.g. Precision Export Division"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              id="ws-ind"
              label="Industry"
              value={newOrgIndustry}
              onChange={(e) => setNewOrgIndustry(e.target.value)}
            />
            <TextInput
              id="ws-country"
              label="Country"
              value={newOrgCountry}
              onChange={(e) => setNewOrgCountry(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => void handleCreateWorkspace()}>
              Create Workspace
            </PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
