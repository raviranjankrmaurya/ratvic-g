import React, { useEffect, useMemo, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  Bell,
  Bot,
  Building2,
  CheckSquare,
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
  Plus,
  Receipt,
  Scale,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { Modal, PrimaryButton, SecondaryButton, TextInput, ThemeToggle, Toast } from "../../../../packages/ui/src";
import type { UserProfile } from "../../../../packages/types/src";
import { apiClient, ApiError, WEBSITE_URL } from "../lib/api";
import { CommandPalette } from "./CommandPalette";

interface NavGroup {
  group: string;
  items: { to: string; label: string; icon: typeof LayoutDashboard }[];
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
    group: "Insights",
    items: [
      { to: "/analytics", label: "Analytics", icon: Activity },
      { to: "/audit-logs", label: "Audit Logs", icon: KeyRound },
    ],
  },
  {
    group: "Administration",
    items: [
      { to: "/members", label: "Team Members", icon: Users },
      { to: "/settings", label: "Organization Settings", icon: Settings },
    ],
  },
];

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
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>(user.organizationId || "");
  const [createOpen, setCreateOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState("");
  const [newOrgIndustry, setNewOrgIndustry] = useState("Manufacturing");
  const [newOrgCountry, setNewOrgCountry] = useState("India");
  const [orgToast, setOrgToast] = useState<string | null>(null);
  const [orgError, setOrgError] = useState<string | null>(null);

  const { data: organizations = [] } = useQuery({
    queryKey: ["app", "organizations"],
    queryFn: apiClient.app.getOrganizations,
  });

  const { data: overview } = useQuery({
    queryKey: ["app", "overview"],
    queryFn: apiClient.app.getOverview,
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
    if (!selectedOrgId && organizations.length > 0) {
      setSelectedOrgId(organizations[0].id);
      apiClient.setOrganizationId(organizations[0].id);
    }
  }, [organizations, selectedOrgId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const activeOrg = organizations.find((o) => o.id === selectedOrgId) || organizations[0];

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
        detail: `${r.purchaseOrderNumber} · Variance ${r.currency} ${r.totalVariance.toFixed(2)}`,
        to: "/approvals",
      }));
    const recentAudits = audits.slice(0, 4).map((a) => ({
      id: `audit-${a.id}`,
      title: a.eventType.replace(/_/g, " "),
      detail: `${a.resourceType || "Workspace"} ${a.resourceId || ""}`.trim(),
      to: "/audit-logs",
    }));
    return [...pendingRuns, ...recentAudits];
  }, [runs, audits]);

  const unreadCount = notifications.filter((n) => !readNotifIds.includes(n.id)).length;

  const switchOrganization = async (orgId: string) => {
    setSelectedOrgId(orgId);
    apiClient.setOrganizationId(orgId || null);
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
      setOrgToast(`Switched to workspace ${created.name}`);
    } catch (err) {
      setOrgError(err instanceof ApiError ? err.message : "Could not create workspace.");
    }
  };

  const handleLogout = async () => {
    apiClient.setOrganizationId(null);
    await apiClient.logout().catch(() => undefined);
    onLoggedOut();
  };

  const renderNavContent = (isCollapsed: boolean) => (
    <nav className="space-y-4 p-3" aria-label="Customer App Navigation">
      {NAV_GROUPS.map((section) => (
        <div key={section.group}>
          {!isCollapsed && (
            <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
              {section.group}
            </p>
          )}
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon;
              const badge =
                item.to === "/approvals" && overview && overview.pendingApprovals > 0
                  ? overview.pendingApprovals
                  : null;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  title={isCollapsed ? item.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center ${isCollapsed ? "justify-center px-2" : "justify-between px-3"} py-2 text-xs font-medium transition-colors ${
                      isActive
                        ? "border border-[#007A74] bg-[#007A74]/20 text-[#E8EDF2]"
                        : "border border-transparent text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    }`
                  }
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0 text-[#3DDC97]" />
                    {!isCollapsed && <span>{item.label}</span>}
                  </span>
                  {!isCollapsed && badge !== null && (
                    <span className="border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                      {badge}
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0F14] text-[#E8EDF2]">
      <aside
        className={`hidden shrink-0 flex-col justify-between border-r border-[#26313B] bg-[#141A20] transition-[width] duration-200 lg:flex ${
          collapsed ? "w-[72px]" : "w-[248px]"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-16 items-center justify-between border-b border-[#26313B] px-3">
            <a
              href={WEBSITE_URL}
              title="Back to ratvic.in"
              className="flex items-center gap-2 font-mono text-xs font-semibold tracking-[0.16em] text-[#E8EDF2]"
            >
              <img src="/ratvic-logo.png" alt="RATVIC" className="h-7 w-7 shrink-0 rounded object-contain" />
              {!collapsed && (
                <span>
                  RATVIC <span className="text-[#3DDC97]">APP</span>
                </span>
              )}
            </a>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="border border-[#26313B] bg-[#0B0F14] p-1 text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              {collapsed ? <PanelLeftOpen className="h-3.5 w-3.5" /> : <PanelLeftClose className="h-3.5 w-3.5" />}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{renderNavContent(collapsed)}</div>
        </div>

        <div className="border-t border-[#26313B] p-3">
          {!collapsed && (
            <div className="mb-2.5">
              <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
              <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
            </div>
          )}
          <div className={`flex ${collapsed ? "flex-col items-center gap-2" : "items-center gap-2"}`}>
            <a
              href={`${WEBSITE_URL}/solutions/invoice-po-reconciliation`}
              target="_blank"
              rel="noreferrer"
              title="Documentation & Architecture"
              className="flex items-center justify-center gap-1 border border-[#26313B] bg-[#0B0F14] p-1.5 text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => void handleLogout()}
              title="Log Out"
              className={`flex flex-1 items-center justify-center gap-1.5 border border-[#26313B] bg-[#0B0F14] py-1.5 px-2 text-xs text-[#EF4444] hover:border-[#EF4444]/60`}
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>Log Out</span>}
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-[#26313B] bg-[#0B0F14]/90 px-4 py-2 backdrop-blur-md lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle workspace navigation"
              className="border border-[#26313B] bg-[#141A20] p-2 lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>

            <div className="hidden items-center gap-1.5 font-mono text-[11px] text-[#94A3B8] xl:flex">
              <span>{currentNav.group}</span>
              <ChevronRight className="h-3 w-3" />
              <span className="text-[#E8EDF2]">{currentNav.label}</span>
            </div>

            <div className="flex items-center gap-2">
              <Building2 className="hidden h-4 w-4 text-[#3DDC97] sm:block" />
              {organizations.length > 0 ? (
                <select
                  aria-label="Active Organization Workspace"
                  value={selectedOrgId || activeOrg?.id || ""}
                  onChange={(e) => void switchOrganization(e.target.value)}
                  className="border border-[#26313B] bg-[#141A20] px-2.5 py-1 font-mono text-xs text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name} ({org.memberRole})
                    </option>
                  ))}
                </select>
              ) : (
                <span className="font-mono text-xs text-[#94A3B8]">
                  WORKSPACE // <strong className="text-[#E8EDF2]">{user.organizationName || "Active Organization"}</strong>
                </span>
              )}
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                title="Create new workspace"
                className="inline-flex items-center gap-1 border border-[#26313B] bg-[#141A20] px-2 py-1 font-mono text-[11px] text-[#3DDC97] hover:border-[#007A74]"
              >
                <Plus className="h-3 w-3" /> New
              </button>
            </div>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              <Search className="h-3.5 w-3.5 text-[#3DDC97]" />
              <span className="hidden sm:inline">Search</span>
              <kbd className="hidden border border-[#26313B] bg-[#0B0F14] px-1 py-0.5 text-[10px] md:inline">
                ⌘K
              </kbd>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notification center"
                className="relative border border-[#26313B] bg-[#141A20] p-1.5 text-[#E8EDF2] hover:border-[#007A74]"
              >
                <Bell className="h-4 w-4 text-[#94A3B8]" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center bg-[#F59E0B] px-1 font-mono text-[9px] font-bold text-[#0B0F14]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-10 z-50 w-80 border border-[#26313B] bg-[#141A20] shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#26313B] px-3 py-2.5">
                    <span className="font-mono text-xs font-medium text-[#E8EDF2]">Notifications</span>
                    <button
                      type="button"
                      onClick={() => setReadNotifIds(notifications.map((n) => n.id))}
                      className="font-mono text-[10px] text-[#3DDC97] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-[#26313B] overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#94A3B8]">No pending operational alerts.</p>
                    ) : (
                      notifications.map((n) => {
                        const unread = !readNotifIds.includes(n.id);
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setReadNotifIds((prev) => (prev.includes(n.id) ? prev : [...prev, n.id]));
                              setNotifOpen(false);
                              navigate(n.to);
                            }}
                            className={`block w-full px-3 py-2.5 text-left hover:bg-[#1B232B] ${
                              unread ? "border-l-2 border-l-[#3DDC97]" : ""
                            }`}
                          >
                            <p className="text-xs font-medium text-[#E8EDF2]">{n.title}</p>
                            <p className="mt-0.5 truncate font-mono text-[11px] text-[#94A3B8]">{n.detail}</p>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>

            <ThemeToggle />

            <span className="hidden border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs text-[#E8EDF2] sm:inline-flex sm:items-center sm:gap-2">
              <span className="max-w-[110px] truncate font-medium">{user.fullName}</span>
              <span className="hidden font-mono text-[11px] text-[#3DDC97] xl:inline">{user.role}</span>
            </span>

            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-xs font-medium text-[#EF4444] hover:border-[#EF4444]/60"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Log Out</span>
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-[#26313B] bg-[#141A20] lg:hidden">
            {renderNavContent(false)}
            <div className="flex items-center justify-between gap-2 border-t border-[#26313B] px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex shrink-0 items-center gap-1.5 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#EF4444]"
              >
                <LogOut className="h-3.5 w-3.5" /> Log Out
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {orgToast && (
            <div className="mb-4">
              <Toast variant="success" title={orgToast} onDismiss={() => setOrgToast(null)} />
            </div>
          )}
          {children}
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      <Modal open={createOpen} title="Create Organization Workspace" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Each workspace provisions isolated PostgreSQL Row-Level Security policies, a default reconciliation agent, and dedicated audit logs.
          </p>
          {orgError && <Toast variant="error" title={orgError} onDismiss={() => setOrgError(null)} />}
          <TextInput
            id="ws-name"
            label="Workspace Name"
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
              Provision Workspace
            </PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}
