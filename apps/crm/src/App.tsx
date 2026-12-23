// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  Activity,
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Command,
  FileSignature,
  Inbox,
  Kanban,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Search,
  Users,
  X,
} from "lucide-react";
import { ErrorState, LoadingSkeleton, PrimaryButton, TextInput, ThemeSwitcher, useSystemThemeSync } from "../../../packages/ui/src";
import { apiClient, ApiError } from "./lib/api";
import { CRM_ROLES, StatusPill } from "./components/CrmPrimitives";
import OverviewDashboard from "./pages/OverviewDashboard";
import LeadsPage from "./pages/LeadsPage";
import ContactsPage from "./pages/ContactsPage";
import CompaniesPage from "./pages/CompaniesPage";
import CompanyDetailPage from "./pages/CompanyDetailPage";
import { DealsPage, PipelinePage } from "./pages/DealsAndPipelinePages";
import { ActivitiesPage, TasksPage } from "./pages/TasksAndActivitiesPages";
import ProposalsPage from "./pages/ProposalsPage";
import ReportsPage from "./pages/ReportsPage";
import EmailMarketingView from "./pages/EmailMarketingView";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });

const NAV_GROUPS = [
  {
    group: "CRM",
    items: [
      { to: "/", label: "Overview", icon: LayoutDashboard },
      { to: "/leads", label: "Leads", icon: Inbox },
      { to: "/contacts", label: "Contacts", icon: Users },
      { to: "/companies", label: "Companies", icon: Building2 },
    ],
  },
  {
    group: "REVENUE OPS",
    items: [
      { to: "/pipeline", label: "Pipeline", icon: Kanban },
      { to: "/deals", label: "Deals", icon: Briefcase },
      { to: "/tasks", label: "Tasks", icon: CheckSquare },
      { to: "/activities", label: "Activities", icon: Activity },
      { to: "/proposals", label: "Proposals", icon: FileSignature },
    ],
  },
  {
    group: "GROWTH & ANALYTICS",
    items: [
      { to: "/email-campaigns", label: "Email Campaigns", icon: Mail },
      { to: "/reports", label: "Reports", icon: BarChart3 },
    ],
  },
] as const;

const ROUTE_LABELS: Record<string, string> = {
  "/": "Overview",
  "/leads": "Leads Management",
  "/contacts": "Contacts & Consent",
  "/companies": "Companies",
  "/pipeline": "Sales Pipeline",
  "/deals": "Deals",
  "/tasks": "Tasks",
  "/activities": "Activities Timeline",
  "/proposals": "Proposals & SOW",
  "/email-campaigns": "Email Campaigns",
  "/reports": "Analytics & Reports",
};

function CrmShell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errMsg, setErrMsg] = useState<{ message: string; code?: string } | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem("ratvic_crm_sidebar") === "collapsed";
    } catch {
      return false;
    }
  });
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: user, isLoading } = useQuery({
    queryKey: ["auth", "me"],
    queryFn: async () => {
      try {
        return await apiClient.getMe();
      } catch {
        return null;
      }
    },
  });

  const isAuthorized = Boolean(user && CRM_ROLES.has(user.role));

  const { data: overviewSnap } = useQuery({
    queryKey: ["crm", "overview", 30, ""],
    queryFn: () => apiClient.crm.getOverview({ rangeDays: 30 }),
    enabled: isAuthorized,
  });

  const { data: searchHits = [] } = useQuery({
    queryKey: ["crm", "search", cmdQuery],
    queryFn: () => apiClient.crm.search(cmdQuery),
    enabled: isAuthorized && cmdOpen && cmdQuery.trim().length >= 2,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentTitle = useMemo(() => {
    if (location.pathname.startsWith("/companies/")) return "Account Workspace";
    return ROUTE_LABELS[location.pathname] ?? "RATVIC CRM";
  }, [location.pathname]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl p-12">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="relative flex min-h-screen items-center justify-center ratvic-portal-bg p-4 sm:p-6">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <ThemeSwitcher compact />
        </div>
        <motion.div
          initial={{ opacity: 0.3, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[440px] space-y-5 rounded-3xl ratvic-glass-card p-7 sm:p-9"
        >
          <div className="flex items-center gap-3">
            <img src="/ratvic-logo.png" alt="RATVIC" width={36} height={36} className="h-9 w-9 rounded-xl object-contain" />
            <div>
              <p className="text-xs font-medium text-[#007A74]">RATVIC CRM</p>
              <h1 className="mt-0.5 text-2xl font-semibold text-[#E8EDF2]">Sign in to crm.ratvic.in</h1>
            </div>
          </div>
          {errMsg && (
            <div role="alert" className="space-y-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-xs text-[#EF4444]">
              <p>{errMsg.message}</p>
              {errMsg.code === "EMAIL_NOT_VERIFIED" && (
                <a
                  href={`https://ratvic.in/verify-email?email=${encodeURIComponent(email.trim())}`}
                  className="inline-block font-medium text-[#007A74] hover:underline"
                >
                  Verify email address &rarr;
                </a>
              )}
              {errMsg.code === "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED" && (
                <a
                  href="https://ratvic.in/login"
                  className="inline-block font-medium text-[#007A74] hover:underline"
                >
                  Replace disposable email on ratvic.in &rarr;
                </a>
              )}
            </div>
          )}
          <form
            className="space-y-4"
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              setErrMsg(null);
              const trimmedEmail = email.trim();
              if (!trimmedEmail || !trimmedEmail.includes("@")) {
                setErrMsg({ message: "Enter a valid work email address." });
                return;
              }
              if (!password) {
                setErrMsg({ message: "Enter your password." });
                return;
              }
              setLoggingIn(true);
              try {
                await apiClient.login({ email: trimmedEmail, password });
                await qc.invalidateQueries({ queryKey: ["auth", "me"] });
              } catch (err) {
                setErrMsg({
                  message: err instanceof ApiError ? err.message : "Invalid credentials",
                  code: err instanceof ApiError ? err.code : undefined,
                });
              } finally {
                setLoggingIn(false);
              }
            }}
          >
            <TextInput
              id="crm-email"
              label="Work Email *"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <TextInput
              id="crm-pass"
              label="Password *"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <PrimaryButton type="submit" disabled={loggingIn} className="min-h-[44px] w-full">
              {loggingIn ? "Signing in..." : "Sign In"}
            </PrimaryButton>
          </form>
          <p className="text-center text-xs text-[#94A3B8]">
            Commercial roles &amp; shared ratvic.in SSO required.
          </p>
        </motion.div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-lg p-12">
        <ErrorState
          title="CRM Access Restricted"
          description={`Signed in as ${user.email} (${user.role}). Access to RATVIC CRM requires an authorized commercial or executive role.`}
          onRetry={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
        />
      </div>
    );
  }

  const overdueCount = overviewSnap?.kpis?.overdueTasksCount ?? 0;
  const pendingProps = overviewSnap?.kpis?.pendingProposalsCount ?? 0;
  const alertCount = overdueCount + pendingProps;

  const renderNav = (compact: boolean, mobileSheet = false) => (
    <nav
      className={mobileSheet ? "grid gap-4 p-3 sm:grid-cols-3" : "space-y-5 p-3"}
      aria-label="CRM Navigation"
    >
      {NAV_GROUPS.map((grp) => (
        <div key={grp.group}>
          {!compact && (
            <p className="mb-1.5 px-3 text-[11px] font-medium text-[#94A3B8]">
              {grp.group}
            </p>
          )}
          <div className={mobileSheet ? "grid grid-cols-2 gap-1 sm:grid-cols-1" : "space-y-1"}>
            {grp.items.map((l) => {
              const Icon = l.icon;
              return (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === "/"}
                  title={compact ? l.label : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `relative flex items-center rounded-full ${compact ? "justify-center px-2.5" : "gap-2.5 px-3.5"} py-2.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-[#007A74]/14 text-[#E8EDF2]"
                        : "text-[#94A3B8] hover:bg-[#1B232B]/70 hover:text-[#E8EDF2]"
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && !compact && (
                        <motion.span
                          layoutId={mobileSheet ? "crm-mobile-pill" : "crm-nav-pill"}
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          aria-hidden="true"
                          className="absolute inset-0 -z-0 rounded-full border border-[#007A74]/30 bg-[#007A74]/12"
                        />
                      )}
                      <Icon className={`relative z-10 h-4 w-4 shrink-0 ${isActive ? "text-[#007A74]" : "text-[#94A3B8]"}`} />
                      {!compact && <span className="relative z-10 truncate">{l.label}</span>}
                    </>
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
    <div className="flex h-dvh overflow-hidden ratvic-portal-bg text-[#E8EDF2]">
      <aside
        className={`hidden h-full shrink-0 overflow-hidden border-r border-[#26313B] bg-[#10161D]/90 backdrop-blur-xl transition-[width] duration-200 lg:flex lg:flex-col lg:justify-between ${
          collapsed ? "w-[72px]" : "w-[248px]"
        }`}
      >
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-[#26313B] px-3.5">
            <div className="flex items-center gap-2.5 overflow-hidden text-sm font-semibold text-[#E8EDF2]">
              <img src="/ratvic-logo.png" alt="RATVIC" className="h-7 w-7 shrink-0 rounded-lg object-contain" />
              {!collapsed && (
                <span className="truncate">
                  RATVIC <span className="font-mono text-xs text-[#007A74]">CRM</span>
                </span>
              )}
            </div>
            <button
              type="button"
              aria-label="Toggle sidebar width"
              onClick={() => {
                const next = !collapsed;
                setCollapsed(next);
                try {
                  window.sessionStorage.setItem("ratvic_crm_sidebar", next ? "collapsed" : "expanded");
                } catch {
                  // Ignore session storage quota/sandbox denial
                }
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#94A3B8] transition-colors hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">{renderNav(collapsed)}</div>
        </div>

        <div className="shrink-0 border-t border-[#26313B] p-3 space-y-2.5">
          {!collapsed && (
            <div className="rounded-2xl border border-[#26313B] bg-[#141A20] px-3 py-2.5">
              <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
              <p className="truncate text-[11px] text-[#94A3B8]">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            title="Log Out"
            onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
            className="flex w-full items-center justify-center gap-1.5 rounded-full border border-[#26313B] bg-[#141A20] py-2 text-xs font-medium text-[#EF4444] transition-colors hover:border-[#EF4444]/60"
          >
            <LogOut className="h-3.5 w-3.5" />
            {!collapsed && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      <div className="flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        <header className="ratvic-glass shrink-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#26313B] px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle CRM navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#E8EDF2] lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="hidden items-center gap-2 text-xs text-[#94A3B8] sm:flex">
              <span>RATVIC CRM</span>
              <span>/</span>
              <span className="font-medium text-[#007A74]">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-2.5 rounded-full border border-[#26313B] bg-[#141A20] px-3.5 py-1.5 text-xs text-[#94A3B8] transition-colors hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              <Search className="h-3.5 w-3.5 text-[#007A74]" />
              <span className="hidden sm:inline">Search CRM...</span>
              <span className="hidden items-center gap-0.5 rounded-full border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] md:inline-flex">
                <Command className="h-2.5 w-2.5" />K
              </span>
            </button>

            <ThemeSwitcher compact />

            <div className="relative">
              <button
                type="button"
                aria-label="Operational reminders"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#94A3B8] transition-colors hover:border-[#007A74] hover:text-[#E8EDF2]"
              >
                <Bell className="h-4 w-4" />
                {alertCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#007A74] px-1 font-mono text-[9px] text-white">
                    {alertCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 shadow-2xl text-xs">
                  <p className="text-xs font-semibold text-[#007A74]">Attention Queue</p>
                  <div className="mt-2.5 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/tasks");
                      }}
                      className="block w-full rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-left transition-colors hover:border-[#007A74]"
                    >
                      <p className="font-medium text-[#E8EDF2]">{overdueCount} overdue follow-up task(s)</p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">Open Tasks workspace →</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/proposals");
                      }}
                      className="block w-full rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-left transition-colors hover:border-[#007A74]"
                    >
                      <p className="font-medium text-[#E8EDF2]">{pendingProps} active proposal(s) awaiting decision</p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">Review Proposals →</p>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <span className="hidden rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1 font-mono text-[11px] text-[#007A74] md:inline-block">
              {user.role}
            </span>
          </div>
        </header>

        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0.25, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-[#26313B] bg-[#141A20] shadow-xl lg:hidden"
            >
              {renderNav(false, true)}
              <div className="flex items-center justify-between gap-2 border-t border-[#26313B] px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                  <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#26313B] bg-[#0B0F14] px-3.5 py-1.5 text-xs font-medium text-[#EF4444]"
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
          className="flex-1 overflow-y-auto p-5 lg:p-8"
        >
          <Routes>
            <Route path="/" element={<OverviewDashboard />} />
            <Route path="/leads" element={<LeadsPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/companies/:id" element={<CompanyDetailPage />} />
            <Route path="/pipeline" element={<PipelinePage />} />
            <Route path="/deals" element={<DealsPage />} />
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/activities" element={<ActivitiesPage />} />
            <Route path="/proposals" element={<ProposalsPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/email-campaigns" element={<EmailMarketingView />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </motion.main>
      </div>

      {/* Global Search (⌘K) Modal */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-4 pt-20 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={{ opacity: 0.4, scale: 0.98, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#26313B] bg-[#141A20] shadow-2xl"
            >
              <div className="flex items-center gap-2.5 border-b border-[#26313B] px-5 py-3.5">
                <Search className="h-4 w-4 text-[#007A74]" />
                <input
                  autoFocus
                  value={cmdQuery}
                  onChange={(e) => setCmdQuery(e.target.value)}
                  placeholder="Search leads, contacts, companies, deals, proposals..."
                  className="flex-1 bg-transparent text-sm text-[#E8EDF2] outline-none"
                />
                <button
                  type="button"
                  onClick={() => setCmdOpen(false)}
                  aria-label="Close CRM search"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#26313B]">
                {cmdQuery.trim().length < 2 ? (
                  <p className="p-5 text-xs text-[#94A3B8]">Type at least 2 characters to search across RATVIC CRM.</p>
                ) : searchHits.length === 0 ? (
                  <p className="p-5 text-xs text-[#94A3B8]">No matching records found for “{cmdQuery}”.</p>
                ) : (
                  searchHits.map((hit) => (
                    <button
                      key={`${hit.category}-${hit.id}`}
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        setCmdQuery("");
                        navigate(hit.route);
                      }}
                      className="flex w-full items-center justify-between px-5 py-3 text-left text-xs transition-colors hover:bg-[#1B232B]"
                    >
                      <div>
                        <p className="font-medium text-[#E8EDF2]">{hit.title}</p>
                        <p className="font-mono text-[11px] text-[#94A3B8]">{hit.category} • {hit.subtitle}</p>
                      </div>
                      <StatusPill status={hit.status} />
                    </button>
                  ))
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function App() {
  useSystemThemeSync();
  useEffect(() => {
    document.title = "RATVIC CRM — Revenue & Growth";
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <CrmShell />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
}
