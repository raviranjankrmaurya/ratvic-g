import React, { useState } from "react";
import { NavLink } from "react-router-dom";
import {
  Activity,
  Bot,
  CheckSquare,
  FileText,
  GitBranch,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  Plug,
  Scale,
  Settings,
  Users,
  X,
} from "lucide-react";
import type { UserProfile } from "../../../../packages/types/src";
import { apiClient, WEBSITE_URL } from "../lib/api";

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
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await apiClient.logout().catch(() => undefined);
    onLoggedOut();
  };

  const navContent = (
    <nav className="space-y-1 p-3" aria-label="Customer App Navigation">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            onClick={() => setMobileOpen(false)}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 text-xs font-medium transition-colors ${
                isActive
                  ? "border border-[#007A74] bg-[#007A74]/20 text-[#E8EDF2]"
                  : "border border-transparent text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0 text-[#3DDC97]" />
            <span>{item.label}</span>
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
            <span className="font-mono text-xs font-semibold tracking-[0.16em] text-[#E8EDF2]">
              RATVIC <span className="text-[#3DDC97]">APP</span>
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
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-[#26313B] bg-[#0B0F14] px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle workspace navigation"
              className="border border-[#26313B] bg-[#141A20] p-2 lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <span className="font-mono text-xs text-[#94A3B8]">
              WORKSPACE // <strong className="text-[#E8EDF2]">{user.organizationName || "Active Organization"}</strong>
            </span>
          </div>
          <span className="border border-[#26313B] bg-[#141A20] px-2.5 py-1 font-mono text-[11px] text-[#3DDC97]">
            ROLE: {user.role}
          </span>
        </header>

        {mobileOpen && (
          <div className="border-b border-[#26313B] bg-[#141A20] lg:hidden">{navContent}</div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
