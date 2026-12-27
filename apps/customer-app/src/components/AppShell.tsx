// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BellIcon,
  ChartBarIcon,
  CheckCircleIcon,
  FileTextIcon,
  GearSixIcon,
  GitBranchIcon,
  KeyIcon,
  Modal,
  PackageIcon,
  PlugsConnectedIcon,
  PrimaryButton,
  ReceiptIcon,
  RobotIcon,
  ScalesIcon,
  SecondaryButton,
  SquaresFourIcon,
  TextInput,
  Toast,
  UsersThreeIcon,
  WarningCircleIcon,
  WorkspaceShell,
} from "../../../../packages/ui/src";
import type { WorkspaceNavGroup } from "../../../../packages/ui/src";
import { CreditCardIcon } from "../../../../packages/ui/src/design-system/icons";
import type { UserProfile } from "../../../../packages/types/src";
import { apiClient, ApiError, WEBSITE_URL } from "../lib/api";
import { CommandPalette } from "./CommandPalette";
import { OrganizationSwitcher } from "./OrganizationSwitcher";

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
  const navigate = useNavigate();

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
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
  const [creatingOrg, setCreatingOrg] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);

  const { data: organizations = [] } = useQuery({
    queryKey: ["app", "organizations"],
    queryFn: apiClient.app.getOrganizations,
  });

  const { data: overview } = useQuery({
    queryKey: ["app", "overview"],
    queryFn: () => apiClient.app.getOverview(),
  });

  const { data: persistedNotifications } = useQuery({
    queryKey: ["workspace-notifications"],
    queryFn: apiClient.app.getNotifications,
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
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
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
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

  const pendingApprovalsBadge =
    overview && overview.pendingApprovals > 0 ? overview.pendingApprovals : null;
  const exceptionsBadge = runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length || null;

  const navGroups: WorkspaceNavGroup[] = useMemo(
    () => [
      {
        id: "workspace",
        items: [
          { to: "/", end: true, label: "Overview", icon: SquaresFourIcon },
          { to: "/agents", label: "AI Agents", icon: RobotIcon },
          { to: "/automations", label: "Automations", icon: GitBranchIcon },
          { to: "/documents", label: "Documents", icon: FileTextIcon },
          { to: "/integrations", label: "Integrations", icon: PlugsConnectedIcon },
        ],
      },
      {
        id: "finance",
        label: "Financial Operations",
        items: [
          { to: "/reconciliation", label: "Invoice Reconciliation", icon: ScalesIcon },
          { to: "/purchase-orders", label: "Purchase Orders", icon: ReceiptIcon },
          { to: "/goods-receipts", label: "Goods Receipts", icon: PackageIcon },
          {
            to: "/exceptions",
            label: "Exceptions",
            icon: WarningCircleIcon,
            badge: exceptionsBadge,
            badgeTone: "amber",
          },
          {
            to: "/approvals",
            label: "Approvals",
            icon: CheckCircleIcon,
            badge: pendingApprovalsBadge,
            badgeTone: "blue",
          },
        ],
      },
      {
        id: "management",
        label: "Management",
        items: [
          { to: "/analytics", label: "Analytics", icon: ChartBarIcon },
          { to: "/audit-logs", label: "Audit Logs", icon: KeyIcon },
          {
            to: "/notifications",
            label: "Notifications",
            icon: BellIcon,
            badge: persistedNotifications?.unreadCount || null,
            badgeTone: "amber",
          },
          ...(!isViewerOnly
            ? [
                { to: "/members", label: "Team Members", icon: UsersThreeIcon },
                { to: "/billing", label: "Billing & Plan", icon: CreditCardIcon },
              ]
            : []),
          { to: "/settings", label: "Organization Settings", icon: GearSixIcon },
        ],
      },
    ],
    [exceptionsBadge, pendingApprovalsBadge, isViewerOnly, persistedNotifications?.unreadCount]
  );

  const notifications = useMemo(() => {
    const persisted = persistedNotifications?.items || [];
    if (persisted.length > 0) {
      return persisted.slice(0, 8).map((n) => ({
        id: n.id,
        persisted: true,
        unread: !n.readAt && !readNotifIds.includes(n.id),
        title: n.title,
        detail: n.message,
        to: n.actionRoute || "/notifications",
      }));
    }
    return runs
      .filter((r) => r.approvalStatus === "PENDING_APPROVAL")
      .slice(0, 5)
      .map((r) => ({
        id: `pending-${r.id}`,
        persisted: false,
        unread: !readNotifIds.includes(`pending-${r.id}`),
        title: `Approval needed: ${r.invoiceNumber}`,
        detail: `${r.purchaseOrderNumber} · Variance ${r.currency} ${Math.abs(r.totalVariance).toFixed(2)}`,
        to: "/approvals",
      }));
  }, [persistedNotifications, runs, readNotifIds]);

  const unreadCount = persistedNotifications
    ? persistedNotifications.unreadCount
    : notifications.filter((n) => n.unread).length;

  const switchOrganization = async (orgId: string) => {
    setSelectedOrgId(orgId);
    apiClient.setOrganizationId(orgId || null);
    if (typeof window !== "undefined") {
      if (orgId) window.sessionStorage.setItem(ACTIVE_ORG_SESSION_KEY, orgId);
      else window.sessionStorage.removeItem(ACTIVE_ORG_SESSION_KEY);
    }
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["app"] }),
      qc.invalidateQueries({ queryKey: ["customer-billing"] }),
      qc.invalidateQueries({ queryKey: ["workspace-notifications"] }),
    ]);
  };

  const handleCreateWorkspace = async () => {
    if (creatingOrg) return;
    if (!newOrgName.trim()) {
      setOrgError("Workspace name is required.");
      return;
    }
    setOrgError(null);
    setCreatingOrg(true);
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
    } finally {
      setCreatingOrg(false);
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

  return (
    <>
      <WorkspaceShell
        brandName="RATVIC"
        brandHref={WEBSITE_URL}
        navGroups={navGroups}
        navAriaLabel="Customer App Navigation"
        headerLeftExtra={
          <OrganizationSwitcher
            organizations={organizations}
            selectedOrgId={selectedOrgId || activeOrg?.id || ""}
            fallbackName={user.organizationName}
            onSelect={(id) => void switchOrganization(id)}
            onCreateNew={() => setCreateOpen(true)}
          />
        }
        searchPlaceholder="Search workspace..."
        onSearchButtonClick={() => setPaletteOpen(true)}
        searchShortcutHint="⌘K"
        user={{
          fullName: user.fullName,
          email: user.email,
          role: effectiveOrgRole,
          avatarUrl: user.avatarUrl,
        }}
        onLogout={() => void handleLogout()}
        accountSettingsPath="/settings"
        helpHref={`${WEBSITE_URL}/solutions/invoice-po-reconciliation`}
        footerCredit="RATVIC Workspace"
        collapsedStorageKey="ratvic_app_sidebar"
        rightActions={
          <div ref={notifRef} className="relative">
            <button
              type="button"
              onClick={() => setNotifOpen((v) => !v)}
              aria-label="Notification center"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
            >
              <BellIcon size={17} />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F59E0B] px-1 font-mono text-[9px] font-bold text-[#1B1C1F]">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80">
                <div className="flex items-center justify-between border-b border-[#26313B] px-4 py-3">
                  <span className="text-xs font-semibold text-[#E8EDF2]">Notifications</span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setReadNotifIds(notifications.map((n) => n.id));
                        void apiClient.app.markAllNotificationsRead().then(() =>
                          qc.invalidateQueries({ queryKey: ["workspace-notifications"] })
                        );
                      }}
                      className="text-[11px] font-medium text-[#007A74] hover:underline"
                    >
                      Mark all read
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/notifications");
                      }}
                      className="text-[11px] font-medium text-[#94A3B8] hover:text-[#E8EDF2]"
                    >
                      View all
                    </button>
                  </div>
                </div>
                <div className="max-h-72 divide-y divide-[#26313B] overflow-y-auto">
                  {notifications.length === 0 ? (
                    <p className="p-4 text-xs text-[#94A3B8]">
                      All caught up. No pending alerts.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setReadNotifIds((prev) =>
                            prev.includes(n.id) ? prev : [...prev, n.id]
                          );
                          if (n.persisted) {
                            void apiClient.app.markNotificationRead(n.id).then(() =>
                              qc.invalidateQueries({ queryKey: ["workspace-notifications"] })
                            );
                          }
                          setNotifOpen(false);
                          navigate(n.to);
                        }}
                        className={`block w-full px-4 py-3 text-left transition-colors hover:bg-[#1B232B] ${
                          n.unread ? "border-l-2 border-l-[#007A74]" : ""
                        }`}
                      >
                        <p className="text-xs font-medium text-[#E8EDF2]">{n.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-[#94A3B8]">{n.detail}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        }
      >
        {orgToast && (
          <Toast variant="success" title={orgToast} onDismiss={() => setOrgToast(null)} />
        )}
        {children}
      </WorkspaceShell>

      <CommandPalette open={paletteOpen} isViewerOnly={isViewerOnly} onClose={() => setPaletteOpen(false)} />

      <Modal open={createOpen} title="Create Organization Workspace" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Provision a workspace with isolated documents, approvals, AI policies, and audit logs.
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
            <SecondaryButton type="button" disabled={creatingOrg} onClick={() => setCreateOpen(false)}>
              Cancel
            </SecondaryButton>
            <PrimaryButton type="button" disabled={creatingOrg} onClick={() => void handleCreateWorkspace()}>
              {creatingOrg ? "Creating..." : "Create Workspace"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>
    </>
  );
}
