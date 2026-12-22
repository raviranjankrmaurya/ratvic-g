// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import {
  Activity,
  Bot,
  Building2,
  Cpu,
  CreditCard,
  FileEdit,
  FolderKanban,
  Headphones,
  LayoutDashboard,
  Link2,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldAlert,
  Sliders,
  Users,
} from "lucide-react";
import {
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  TextInput,
  ThemeSwitcher,
  useSystemThemeSync,
} from "../../../packages/ui/src";
import { apiClient, ApiError } from "./lib/api";
import { OverviewPage } from "./pages/OverviewPage";
import { OrganizationsPage } from "./pages/OrganizationsPage";
import { UsersPage } from "./pages/UsersPage";
import { ProductsPage } from "./pages/ProductsPage";
import { AgentsPage } from "./pages/AgentsPage";
import { IntegrationsPage } from "./pages/IntegrationsPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { BillingPage } from "./pages/BillingPage";
import { SupportPage } from "./pages/SupportPage";
import { CmsPage } from "./pages/CmsPage";
import { AuditSecurityPage } from "./pages/AuditSecurityPage";
import { SystemConfigPage } from "./pages/SystemConfigPage";

const NAV_GROUPS = [
  {
    section: "Control Plane",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard },
      { to: "/organizations", label: "Organizations", icon: Building2 },
      { to: "/users", label: "User Management", icon: Users },
      { to: "/products", label: "Products", icon: Package },
    ],
  },
  {
    section: "Operations & AI",
    items: [
      { to: "/agents", label: "AI Agents", icon: Bot },
      { to: "/integrations", label: "Integrations", icon: Link2 },
      { to: "/projects", label: "Delivery Projects", icon: FolderKanban },
      { to: "/billing", label: "Billing & Revenue", icon: CreditCard },
      { to: "/tickets", label: "Support Queue", icon: Headphones },
    ],
  },
  {
    section: "Platform & Security",
    items: [
      { to: "/cms", label: "CMS & Catalog", icon: FileEdit },
      { to: "/audit-security", label: "Audit & Security", icon: ShieldAlert },
      { to: "/system-config", label: "System & Health", icon: Sliders },
    ],
  },
];

function BrandLogo({ subtitle }: { subtitle: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-7 w-7 items-center justify-center border border-[#007A74] bg-[#007A74]/20 font-mono text-xs font-bold text-[#3DDC97]">
        R
      </div>
      <div className="flex items-baseline gap-1.5">
        <span className="text-sm font-semibold tracking-[0.14em] text-[#E8EDF2]">RATVIC</span>
        <span className="font-mono text-[10px] tracking-[0.12em] text-[#3DDC97]">{subtitle}</span>
      </div>
    </div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: false } },
});

const FLAT_ROUTES = NAV_GROUPS.flatMap((g) => g.items);

function ConsoleShell() {
  const qc = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [quickJump, setQuickJump] = useState("");

  const meQuery = useQuery({
    queryKey: ["admin-me"],
    queryFn: async () => {
      try {
        return await apiClient.getMe();
      } catch {
        return null;
      }
    },
    retry: false,
  });

  const overviewBadgeQuery = useQuery({
    queryKey: ["admin-overview"],
    queryFn: apiClient.admin.getOverview,
    enabled: Boolean(meQuery.data && meQuery.data.role === "ADMIN"),
  });

  const activeNav = useMemo(
    () => FLAT_ROUTES.find((l) => l.to === location.pathname) || FLAT_ROUTES[0],
    [location.pathname],
  );

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setLoginError("Enter a valid work email address.");
      return;
    }
    if (!password) {
      setLoginError("Enter your password.");
      return;
    }
    setLoggingIn(true);
    try {
      await apiClient.login({ email: trimmedEmail, password });
      await qc.invalidateQueries({ queryKey: ["admin-me"] });
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : "Authentication failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    await apiClient.logout();
    qc.clear();
  }

  if (meQuery.isLoading) {
    return (
      <div className="min-h-screen bg-[#0B0F14] p-10 text-[#E8EDF2]">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  const user = meQuery.data;
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] p-6 text-[#E8EDF2]">
        <form onSubmit={handleLogin} noValidate className="w-full max-w-md space-y-5 border border-[#26313B] bg-[#141A20] p-8">
          <div className="flex items-center justify-between">
            <BrandLogo subtitle="CONSOLE" />
            <span className="border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#3DDC97]">
              INTERNAL CONTROL PLANE
            </span>
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#E8EDF2]">RATVIC Console Authentication</h1>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Governed AI Operations Infrastructure · Administrator Role Required.
            </p>
          </div>
          {loginError && (
            <div role="alert" className="border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]">{loginError}</div>
          )}
          <TextInput id="ad-email" label="Administrator Email *" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <TextInput id="ad-pw" label="Password *" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <PrimaryButton type="submit" disabled={loggingIn} className="min-h-[44px] w-full">
            {loggingIn ? "Verifying session..." : "Sign in to RATVIC Console"}
          </PrimaryButton>
          <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
            <span>Build. Integrate. Automate. Govern.</span>
            <a href="https://app.ratvic.in/" className="text-[#3DDC97] hover:underline">
              Customer Portal &rarr;
            </a>
          </div>
        </form>
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] p-6 text-[#E8EDF2]">
        <div className="max-w-md space-y-4 border border-[#EF4444]/40 bg-[#141A20] p-8">
          <div className="flex items-center gap-2 text-[#EF4444]">
            <ShieldAlert className="h-5 w-5" />
            <span className="font-mono text-xs uppercase tracking-wider">403 · PERMISSION DENIED</span>
          </div>
          <h1 className="text-lg font-semibold">Administrator Privileges Required</h1>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Signed in as <span className="font-mono text-[#E8EDF2]">{user.email}</span> with role{" "}
            <span className="font-mono text-[#F59E0B]">{user.role}</span>. Only authorized RATVIC platform administrators can access the Internal Control Plane.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href="https://app.ratvic.in/"
              className="inline-flex min-h-[44px] items-center border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs text-[#E8EDF2] hover:border-[#007A74]"
            >
              Open Customer Workspace
            </a>
            <SecondaryButton onClick={handleLogout} className="min-h-[44px] px-4 py-2 text-xs">
              Sign Out
            </SecondaryButton>
          </div>
        </div>
      </div>
    );
  }

  const openAlerts = overviewBadgeQuery.data?.openSecurityAlerts ?? 0;

  return (
    <div className="flex min-h-screen bg-[#0B0F14] text-[#E8EDF2]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-[#26313B] bg-[#10161D] transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="border-b border-[#26313B] p-4">
          <BrandLogo subtitle="CONSOLE" />
          <p className="mt-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
            Internal Control Plane
          </p>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto p-3">
          {NAV_GROUPS.map((group) => (
            <div key={group.section}>
              <p className="mb-1.5 px-2.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#94A3B8]">
                {group.section}
              </p>
              <div className="space-y-0.5">
                {group.items.map((l) => {
                  const Icon = l.icon;
                  const active = location.pathname === l.to;
                  return (
                    <Link
                      key={l.to}
                      to={l.to}
                      onClick={() => setSidebarOpen(false)}
                      className={`flex items-center justify-between px-3 py-2 text-xs transition-colors ${
                        active
                          ? "border-l-2 border-[#3DDC97] bg-[#141A20] font-medium text-[#E8EDF2]"
                          : "border-l-2 border-transparent text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className={`h-4 w-4 ${active ? "text-[#3DDC97]" : "text-[#94A3B8]"}`} />
                        {l.label}
                      </span>
                      {l.to === "/audit-security" && openAlerts > 0 && (
                        <span className="bg-[#EF4444]/20 px-1.5 py-0.5 font-mono text-[10px] text-[#EF4444]">
                          {openAlerts}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#26313B] p-3">
          <div className="mb-2 border border-[#26313B] bg-[#0B0F14] p-2.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="truncate font-medium text-[#E8EDF2]">{user.fullName}</span>
              <span className="border border-[#3DDC97]/40 bg-[#3DDC97]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#3DDC97]">
                {user.role}
              </span>
            </div>
            <p className="mt-0.5 truncate font-mono text-[10px] text-[#94A3B8]">{user.email}</p>
          </div>
          <SecondaryButton onClick={handleLogout} className="w-full justify-start py-1.5 text-xs">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </SecondaryButton>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="ratvic-glass sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#26313B] px-5 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              aria-expanded={sidebarOpen}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#26313B] text-[#E8EDF2] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div>
              <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#94A3B8]">
                <span>ratvic.console</span>
                <span>/</span>
                <span className="text-[#3DDC97]">{activeNav.label.toLowerCase().replace(/\s+/g, "-")}</span>
              </div>
              <h1 className="text-base font-semibold text-[#E8EDF2]">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <ThemeSwitcher compact />
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                list="console-module-jump"
                value={quickJump}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuickJump(val);
                  const match = FLAT_ROUTES.find((r) => r.label.toLowerCase() === val.toLowerCase());
                  if (match) {
                    navigate(match.to);
                    setQuickJump("");
                  }
                }}
                placeholder="Jump to module..."
                className="w-48 border border-[#26313B] bg-[#0B0F14] py-1.5 pl-8 pr-3 text-xs text-[#E8EDF2] placeholder:text-[#94A3B8]/60 focus:border-[#007A74] focus:outline-none"
              />
              <datalist id="console-module-jump">
                {FLAT_ROUTES.map((r) => (
                  <option key={r.to} value={r.label} />
                ))}
              </datalist>
            </div>

            <button
              type="button"
              onClick={() => navigate("/system-config")}
              className="hidden sm:inline-flex items-center gap-1.5 border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-[11px] text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              <Activity className="h-3.5 w-3.5 text-[#3DDC97]" />
              <span>Runtime Health</span>
            </button>

            <button
              type="button"
              onClick={() => navigate("/audit-security")}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] ${
                openAlerts > 0
                  ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]"
                  : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8]"
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              <span>{openAlerts} Open Alerts</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-5 lg:p-6">
          <Routes>
            <Route path="/" element={<OverviewPage />} />
            <Route path="/organizations" element={<OrganizationsPage />} />
            <Route path="/users" element={<UsersPage currentUserEmail={user.email} />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/integrations" element={<IntegrationsPage />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/billing" element={<BillingPage />} />
            <Route path="/tickets" element={<SupportPage />} />
            <Route path="/cms" element={<CmsPage />} />
            <Route path="/audit-security" element={<AuditSecurityPage />} />
            <Route path="/audit" element={<Navigate to="/audit-security" replace />} />
            <Route path="/system-config" element={<SystemConfigPage />} />
            <Route path="/system" element={<Navigate to="/system-config" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  useSystemThemeSync();
  useEffect(() => {
    document.title = "RATVIC Console — Enterprise Control Plane";
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ConsoleShell />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
}
