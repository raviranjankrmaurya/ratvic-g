// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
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
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] p-4">
        <div className="w-full max-w-md space-y-5 border border-[#26313B] bg-[#141A20] p-8">
          <div className="flex items-center gap-2.5">
            <img src="/ratvic-logo.png" alt="RATVIC" width={32} height={32} className="h-8 w-8 rounded-md object-contain" />
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">RATVIC CRM</p>
              <h1 className="mt-1 text-2xl font-semibold text-[#E8EDF2]">Sign in to crm.ratvic.in</h1>
            </div>
          </div>
          {errMsg && (
            <div role="alert" className="space-y-2 border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]">
              <p>{errMsg.message}</p>
              {errMsg.code === "EMAIL_NOT_VERIFIED" && (
                <a
                  href={`https://ratvic.in/verify-email?email=${encodeURIComponent(email.trim())}`}
                  className="inline-block font-medium text-[#3DDC97] hover:underline"
                >
                  Verify email address &rarr;
                </a>
              )}
              {errMsg.code === "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED" && (
                <a
                  href="https://ratvic.in/login"
                  className="inline-block font-medium text-[#3DDC97] hover:underline"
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
          <p className="text-center font-mono text-[11px] text-[#94A3B8]">
            Internal commercial roles required · Authorized SSO cookies from ratvic.in apply automatically.
          </p>
        </div>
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
      className={mobileSheet ? "grid gap-4 p-3 sm:grid-cols-3" : "space-y-4 p-3"}
      aria-label="CRM Navigation"
    >
      {NAV_GROUPS.map((grp) => (
        <div key={grp.group}>
          {!compact && (
            <p className="mb-1.5 px-2.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
              {grp.group}
            </p>
          )}
          <div className={mobileSheet ? "grid grid-cols-2 gap-1 sm:grid-cols-1" : "space-y-0.5"}>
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
                    `flex items-center ${compact ? "justify-center px-2" : "gap-2.5 px-2.5"} py-2 text-xs transition-colors ${
                      isActive
                        ? "border border-[#007A74] bg-[#007A74]/20 font-medium text-[#E8EDF2]"
                        : "border border-transparent text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0 text-[#3DDC97]" />
                  {!compact && <span>{l.label}</span>}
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
        className={`hidden shrink-0 border-r border-[#26313B] bg-[#10161D] transition-all lg:flex lg:flex-col lg:justify-between ${
          collapsed ? "w-[72px]" : "w-[244px]"
        }`}
      >
        <div>
          <div className="flex h-14 items-center justify-between border-b border-[#26313B] px-3.5">
            <div className="flex items-center gap-2 overflow-hidden font-mono text-xs font-semibold tracking-[0.16em]">
              <img src="/ratvic-logo.png" alt="RATVIC" className="h-6 w-6 shrink-0 rounded object-contain" />
              {!collapsed && (
                <span className="truncate">
                  RATVIC <span className="text-[#3DDC97]">CRM</span>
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
              className="border border-[#26313B] p-1 text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              {collapsed ? <ChevronRight className="h-3.5 w-3.5" /> : <ChevronLeft className="h-3.5 w-3.5" />}
            </button>
          </div>
          {renderNav(collapsed)}
        </div>

        <div className="border-t border-[#26313B] p-3">
          {!collapsed && (
            <div className="mb-2">
              <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
              <p className="truncate font-mono text-[10px] text-[#94A3B8]">{user.email}</p>
            </div>
          )}
          <button
            type="button"
            title="Log Out"
            onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
            className="flex w-full items-center justify-center gap-1.5 border border-[#26313B] py-1.5 text-xs text-[#EF4444] hover:border-[#EF4444]/60"
          >
            <LogOut className="h-3.5 w-3.5" />
            {!collapsed && <span>Log Out</span>}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="ratvic-glass sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-[#26313B] px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle CRM navigation"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#26313B] bg-[#141A20] lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="hidden items-center gap-2 font-mono text-xs text-[#94A3B8] sm:flex">
              <span>RATVIC CRM</span>
              <span>/</span>
              <span className="text-[#3DDC97]">{currentTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeSwitcher compact />
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="inline-flex items-center gap-2 rounded-md border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              <Search className="h-3.5 w-3.5 text-[#3DDC97]" />
              <span className="hidden sm:inline">Search CRM...</span>
              <span className="hidden items-center gap-0.5 border border-[#26313B] px-1 font-mono text-[10px] md:inline-flex">
                <Command className="h-2.5 w-2.5" />K
              </span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-label="Operational reminders"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative border border-[#26313B] bg-[#141A20] p-2 text-[#94A3B8] hover:text-[#E8EDF2]"
              >
                <Bell className="h-3.5 w-3.5" />
                {alertCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center bg-[#007A74] px-1 font-mono text-[9px] text-[#E8EDF2]">
                    {alertCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-40 mt-2 w-72 border border-[#26313B] bg-[#141A20] p-4 shadow-xl text-xs">
                  <p className="font-mono text-[10px] uppercase text-[#3DDC97]">Attention Queue</p>
                  <div className="mt-2 space-y-2">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/tasks");
                      }}
                      className="block w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-left hover:border-[#007A74]"
                    >
                      <p className="font-medium text-[#E8EDF2]">{overdueCount} overdue follow-up task(s)</p>
                      <p className="text-[11px] text-[#94A3B8]">Open Tasks workspace →</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setNotifOpen(false);
                        navigate("/proposals");
                      }}
                      className="block w-full border border-[#26313B] bg-[#0B0F14] p-2.5 text-left hover:border-[#007A74]"
                    >
                      <p className="font-medium text-[#E8EDF2]">{pendingProps} active proposal(s) awaiting decision</p>
                      <p className="text-[11px] text-[#94A3B8]">Review Proposals →</p>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <span className="hidden border border-[#26313B] bg-[#141A20] px-2.5 py-1 font-mono text-[11px] text-[#3DDC97] md:inline-block">
              {user.role}
            </span>
          </div>
        </header>

        {mobileOpen && (
          <div className="max-h-[calc(100dvh-3.5rem)] overflow-y-auto border-b border-[#26313B] bg-[#141A20] shadow-xl lg:hidden">
            {renderNav(false, true)}
            <div className="flex items-center justify-between gap-2 border-t border-[#26313B] px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#E8EDF2]">{user.fullName}</p>
                <p className="truncate font-mono text-[11px] text-[#94A3B8]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void apiClient.logout().then(() => qc.setQueryData(["auth", "me"], null))}
                className="inline-flex shrink-0 items-center gap-1.5 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#EF4444]"
              >
                <LogOut className="h-3.5 w-3.5" /> Log Out
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 p-5 lg:p-8">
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
        </main>
      </div>

      {/* Global Search (⌘K) Modal */}
      {cmdOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 p-4 pt-20" role="dialog" aria-modal="true">
          <div className="w-full max-w-xl border border-[#26313B] bg-[#141A20] shadow-2xl">
            <div className="flex items-center gap-2 border-b border-[#26313B] px-4 py-3">
              <Search className="h-4 w-4 text-[#3DDC97]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Search leads, contacts, companies, deals, proposals..."
                className="flex-1 bg-transparent text-sm text-[#E8EDF2] outline-none"
              />
              <button type="button" onClick={() => setCmdOpen(false)} className="text-[#94A3B8] hover:text-[#E8EDF2]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-[#26313B]">
              {cmdQuery.trim().length < 2 ? (
                <p className="p-4 text-xs text-[#94A3B8]">Type at least 2 characters to search across RATVIC CRM.</p>
              ) : searchHits.length === 0 ? (
                <p className="p-4 text-xs text-[#94A3B8]">No matching records found for “{cmdQuery}”.</p>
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
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs hover:bg-[#1B232B]"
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
          </div>
        </div>
      )}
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
