import React, { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Bot,
  Building2,
  CheckSquare,
  FileText,
  GitBranch,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plug,
  Plus,
  Scale,
  Settings,
  Users,
  X,
} from "lucide-react";
import { Modal, PrimaryButton, SecondaryButton, TextInput, ThemeToggle, Toast } from "../../../../packages/ui/src";
import type { UserProfile } from "../../../../packages/types/src";
import { apiClient, ApiError, WEBSITE_URL } from "../lib/api";

const NAV_ITEMS = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/reconciliation", label: "Invoice Reconciliation", icon: Scale },
  { to: "/approvals", label: "Approvals", icon: CheckSquare },
  { to: "/documents", label: "Documents", icon: FileText },
  { to: "/agents", label: "AI Agents", icon: Bot },
  { to: "/automations", label: "Automations", icon: GitBranch },
  { to: "/integrations", label: "Integrations", icon: Plug },
  { to: "/analytics", label: "Analytics", icon: Activity },
  { to: "/audit-logs", label: "Audit Logs", icon: KeyRound },
  { to: "/settings", label: "Organization Settings", icon: Settings },
  { to: "/members", label: "User Management", icon: Users },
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
  const [mobileOpen, setMobileOpen] = useState(false);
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

  useEffect(() => {
    if (!selectedOrgId && organizations.length > 0) {
      setSelectedOrgId(organizations[0].id);
      apiClient.setOrganizationId(organizations[0].id);
    }
  }, [organizations, selectedOrgId]);

  const activeOrg = organizations.find((o) => o.id === selectedOrgId) || organizations[0];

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

  const navContent = (
    <nav className="space-y-1 p-3" aria-label="Customer App Navigation">
      {NAV_ITEMS.map((item) => {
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
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? "border border-[#007A74] bg-[#007A74]/20 text-[#E8EDF2]"
                  : "border border-transparent text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
              }`
            }
          >
            <span className="flex items-center gap-2.5">
              <Icon className="h-4 w-4 shrink-0 text-[#3DDC97]" />
              <span>{item.label}</span>
            </span>
            {badge !== null && (
              <span className="border border-[#F59E0B]/60 bg-[#F59E0B]/15 px-1.5 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                {badge}
              </span>
            )}
          </NavLink>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[#0B0F14] text-[#E8EDF2]">
      <aside className="hidden w-64 shrink-0 flex-col justify-between border-r border-[#26313B] bg-[#141A20] lg:flex">
        <div>
          <div className="flex h-16 items-center justify-between border-b border-[#26313B] px-4">
            <span className="flex items-center gap-2 font-mono text-xs font-semibold tracking-[0.16em] text-[#E8EDF2]">
              <img src="/ratvic-logo.png" alt="RATVIC" className="h-6 w-6 rounded object-contain" />
              <span>RATVIC <span className="text-[#3DDC97]">APP</span></span>
            </span>
            <a href={WEBSITE_URL} className="font-mono text-[10px] text-[#94A3B8] hover:text-[#E8EDF2]">
              ratvic.in
            </a>
          </div>
          {navContent}
        </div>
        <div className="border-t border-[#26313B] p-4">
          <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
          <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="mt-3 flex w-full items-center justify-center gap-1.5 border border-[#26313B] bg-[#0B0F14] py-1.5 text-xs text-[#EF4444] hover:border-[#EF4444]/60"
          >
            <LogOut className="h-3.5 w-3.5" /> Log Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 flex-wrap items-center justify-between gap-3 border-b border-[#26313B] bg-[#0B0F14] px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle workspace navigation"
              className="border border-[#26313B] bg-[#141A20] p-2 lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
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
                <Plus className="h-3 w-3" /> New Workspace
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {activeOrg && (
              <span className="hidden border border-[#26313B] bg-[#141A20] px-2.5 py-1 font-mono text-[11px] text-[#94A3B8] sm:inline-block">
                ORG ROLE: <span className="text-[#E8EDF2]">{activeOrg.memberRole}</span>
              </span>
            )}
            <span className="hidden border border-[#26313B] bg-[#141A20] px-2.5 py-1 font-mono text-[11px] text-[#3DDC97] md:inline-block">
              ROLE: {user.role}
            </span>
            <span className="hidden border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs text-[#E8EDF2] sm:inline-flex sm:items-center sm:gap-2">
              <span className="max-w-[120px] truncate font-medium">{user.fullName}</span>
              <span className="font-mono text-[11px] text-[#94A3B8] hidden xl:inline">{user.email}</span>
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="inline-flex items-center gap-1.5 border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs font-medium text-[#EF4444] hover:border-[#EF4444]/60"
            >
              <LogOut className="h-3.5 w-3.5" /> Log Out
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-[#26313B] bg-[#141A20] lg:hidden">
            {navContent}
            <div className="border-t border-[#26313B] px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="shrink-0 inline-flex items-center gap-1.5 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#EF4444]"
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
