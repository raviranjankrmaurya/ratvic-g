// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useState } from "react";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { MotionConfig, motion } from "framer-motion";
import {
  BuildingsIcon,
  CreditCardIcon,
  FileTextIcon,
  GearSixIcon,
  KanbanIcon,
  LoadingSkeleton,
  PackageIcon,
  PlugsConnectedIcon,
  PrimaryButton,
  PulseIcon,
  RatvicBrand,
  RobotIcon,
  SecondaryButton,
  ShieldCheckIcon,
  ShieldWarningIcon,
  SquaresFourIcon,
  TextInput,
  ThemeSwitcher,
  TicketIcon,
  TotpChallengeForm,
  UsersThreeIcon,
  WorkspaceShell,
  useSystemThemeSync,
} from "../../../packages/ui/src";
import type { WorkspaceNavGroup } from "../../../packages/ui/src";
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
import { AccountSecurityPage } from "./pages/AccountSecurityPage";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: false } },
});

function ConsoleShell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [quickJump, setQuickJump] = useState("");

  const meQuery = useQuery({
    queryKey: ["admin-me"],
    queryFn: async () => {
      try {
        return await apiClient.getMe();
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          return null;
        }
        throw err;
      }
    },
    retry: false,
  });

  const overviewBadgeQuery = useQuery({
    queryKey: ["admin-overview"],
    queryFn: apiClient.admin.getOverview,
    enabled: Boolean(meQuery.data && meQuery.data.role === "ADMIN"),
  });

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
      const res = await apiClient.login({ email: trimmedEmail, password });
      if (res.mfaRequired && res.challengeToken) {
        setMfaChallengeToken(res.challengeToken);
        return;
      }
      await qc.invalidateQueries({ queryKey: ["admin-me"] });
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : "Authentication failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleTotpVerify(payload: { code?: string; recoveryCode?: string }) {
    if (!mfaChallengeToken) return;
    setLoginError(null);
    setLoggingIn(true);
    try {
      await apiClient.verifyTotpLogin({
        challengeToken: mfaChallengeToken,
        code: payload.code,
        recoveryCode: payload.recoveryCode,
      });
      setMfaChallengeToken(null);
      await qc.invalidateQueries({ queryKey: ["admin-me"] });
    } catch (err) {
      setLoginError(err instanceof ApiError ? err.message : "Two-factor verification failed.");
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    try {
      await apiClient.logout();
    } finally {
      qc.clear();
    }
  }

  const openAlerts = overviewBadgeQuery.data?.openSecurityAlerts ?? 0;

  const navGroups: WorkspaceNavGroup[] = useMemo(
    () => [
      {
        id: "control-plane",
        items: [
          { to: "/", end: true, label: "Overview", icon: SquaresFourIcon },
          { to: "/organizations", label: "Organizations", icon: BuildingsIcon },
          { to: "/users", label: "User Management", icon: UsersThreeIcon },
          { to: "/products", label: "Products", icon: PackageIcon },
        ],
      },
      {
        id: "operations",
        label: "Operations & AI",
        items: [
          { to: "/agents", label: "AI Agents", icon: RobotIcon },
          { to: "/integrations", label: "Integrations", icon: PlugsConnectedIcon },
          { to: "/projects", label: "Delivery Projects", icon: KanbanIcon },
          { to: "/billing", label: "Billing & Revenue", icon: CreditCardIcon },
          { to: "/tickets", label: "Support Queue", icon: TicketIcon },
        ],
      },
      {
        id: "platform",
        label: "Platform & Security",
        items: [
          { to: "/cms", label: "CMS & Catalog", icon: FileTextIcon },
          {
            to: "/audit-security",
            label: "Audit & Security",
            icon: ShieldCheckIcon,
            badge: openAlerts || null,
            badgeTone: "red",
          },
          { to: "/system-config", label: "System & Health", icon: GearSixIcon },
          { to: "/account-security", label: "Account & 2FA", icon: ShieldCheckIcon },
        ],
      },
    ],
    [openAlerts]
  );

  const flatRoutes = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);

  useEffect(() => {
    const q = quickJump.trim().toLowerCase();
    if (!q) return;
    const exact = flatRoutes.find(
      (r) => r.label.toLowerCase() === q || r.to.replace(/^\//, "").toLowerCase() === q
    );
    if (exact) {
      navigate(exact.to);
      setQuickJump("");
    }
  }, [quickJump, flatRoutes, navigate]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Enter" || !quickJump.trim()) return;
      const q = quickJump.trim().toLowerCase();
      const partial = flatRoutes.find(
        (r) => r.label.toLowerCase().includes(q) || r.to.toLowerCase().includes(q)
      );
      if (partial) {
        navigate(partial.to);
        setQuickJump("");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [quickJump, flatRoutes, navigate]);

  if (meQuery.isLoading) {
    return (
      <div className="min-h-screen ratvic-portal-bg p-10 text-[#E8EDF2]">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (meQuery.isError) {
    return (
      <div className="flex min-h-screen items-center justify-center ratvic-portal-bg p-6 text-[#E8EDF2]">
        <div className="max-w-md space-y-4 rounded-3xl border border-[#EF4444]/40 bg-[#141A20] p-8 shadow-xl">
          <div className="flex items-center gap-2 text-[#EF4444]">
            <ShieldWarningIcon size={20} weight="duotone" />
            <span className="font-mono text-xs uppercase tracking-wider">CONTROL PLANE ERROR</span>
          </div>
          <h1 className="text-lg font-semibold">Unable to Reach Authentication Service</h1>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            {meQuery.error instanceof Error
              ? meQuery.error.message
              : "The backend control plane returned an unexpected error while checking your session."}
          </p>
          <PrimaryButton onClick={() => void meQuery.refetch()} className="min-h-[40px] px-5 text-xs">
            Retry Session Check
          </PrimaryButton>
        </div>
      </div>
    );
  }

  const user = meQuery.data;
  if (!user) {
    return (
      <div className="relative flex min-h-screen items-center justify-center ratvic-portal-bg p-6 text-[#E8EDF2]">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <ThemeSwitcher compact />
        </div>
        <motion.div
          initial={{ opacity: 0.3, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[440px] space-y-5 rounded-3xl ratvic-glass-card p-7 sm:p-9"
        >
          <div className="flex items-center justify-between gap-3">
            <RatvicBrand variant="horizontal" portalTag="Console" />
            <span className="rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 font-mono text-[10px] text-[#007A74]">
              Control Plane
            </span>
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#E8EDF2]">Log in to RATVIC Console</h1>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Internal Control Plane · Administrator access.
            </p>
          </div>
          {mfaChallengeToken ? (
            <TotpChallengeForm
              onVerify={handleTotpVerify}
              onCancel={() => {
                setMfaChallengeToken(null);
                setLoginError(null);
              }}
              busy={loggingIn}
              error={loginError}
            />
          ) : (
            <form onSubmit={handleLogin} noValidate className="space-y-4">
              {loginError && (
                <div role="alert" className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]">{loginError}</div>
              )}
              <TextInput id="ad-email" label="Administrator Email *" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <TextInput id="ad-pw" label="Password *" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <PrimaryButton type="submit" disabled={loggingIn} className="min-h-[44px] w-full">
                {loggingIn ? "Logging in..." : "Log in"}
              </PrimaryButton>
            </form>
          )}
          <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
            <span>Build. Integrate. Automate. Govern.</span>
            <a href="https://app.ratvic.in/" className="text-[#007A74] hover:underline">
              Customer Workspace &rarr;
            </a>
          </div>
        </motion.div>
      </div>
    );
  }

  if (user.role !== "ADMIN") {
    return (
      <div className="flex min-h-screen items-center justify-center ratvic-portal-bg p-6 text-[#E8EDF2]">
        <div className="max-w-md space-y-4 rounded-3xl border border-[#EF4444]/40 bg-[#141A20] p-8 shadow-xl">
          <div className="flex items-center gap-2 text-[#EF4444]">
            <ShieldWarningIcon size={20} weight="duotone" />
            <span className="font-mono text-xs uppercase tracking-wider">403 · PERMISSION DENIED</span>
          </div>
          <h1 className="text-lg font-semibold">Administrator Privileges Required</h1>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Logged in as <span className="font-mono text-[#E8EDF2]">{user.email}</span> with role{" "}
            <span className="font-mono text-[#F59E0B]">{user.role}</span>. Only authorized RATVIC platform administrators can access the Internal Control Plane.
          </p>
          <div className="flex flex-wrap gap-2">
            <a
              href="https://app.ratvic.in/"
              className="inline-flex min-h-[44px] items-center rounded-full border border-[#26313B] bg-[#0B0F14] px-5 py-2 text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
            >
              Open Customer Workspace
            </a>
            <SecondaryButton onClick={handleLogout} className="min-h-[44px] px-5 py-2 text-xs">
              Log out
            </SecondaryButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <WorkspaceShell
      brandName="RATVIC"
      brandTag="CONSOLE"
      navGroups={navGroups}
      navAriaLabel="Admin Console Navigation"
      accountSettingsPath="/account-security"
      accountSettingsLabel="Account & 2FA Security"
      searchValue={quickJump}
      onSearchChange={(val) => {
        setQuickJump(val);
      }}
      searchPlaceholder="Jump to module (e.g. Organizations, Billing, Audit)..."
      user={{
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
      }}
      onLogout={handleLogout}
      footerCredit="RATVIC Control Plane"
      collapsedStorageKey="ratvic_admin_sidebar"
      rightActions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Runtime Health"
            onClick={() => navigate("/system-config")}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs font-medium text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
          >
            <PulseIcon size={15} className="text-[#007A74]" />
            <span>Runtime Health</span>
          </button>

          <button
            type="button"
            aria-label={`${openAlerts} Security Alerts`}
            onClick={() => navigate("/audit-security")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
              openAlerts > 0
                ? "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]"
                : "border-[#26313B] bg-[#141A20] text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
            }`}
          >
            <ShieldWarningIcon size={15} />
            <span className="hidden sm:inline">{openAlerts} Alerts</span>
          </button>
        </div>
      }
    >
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
        <Route path="/account-security" element={<AccountSecurityPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </WorkspaceShell>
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
