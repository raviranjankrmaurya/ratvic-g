// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import {
  BellIcon,
  BriefcaseIcon,
  BuildingsIcon,
  ChartBarIcon,
  EnvelopeSimpleIcon,
  ErrorState,
  FileTextIcon,
  KanbanIcon,
  ListChecksIcon,
  LoadingSkeleton,
  MagnifyingGlassIcon,
  PrimaryButton,
  PulseIcon,
  RatvicBrand,
  ShieldCheckIcon,
  SquaresFourIcon,
  TextInput,
  ThemeSwitcher,
  TotpChallengeForm,
  TrayIcon,
  UsersThreeIcon,
  WorkspaceShell,
  XIcon,
  useSystemThemeSync,
} from "../../../packages/ui/src";
import type { WorkspaceNavGroup } from "../../../packages/ui/src";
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
import AccountSecurityPage from "./pages/AccountSecurityPage";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });

const NAV_GROUPS: WorkspaceNavGroup[] = [
  {
    id: "crm",
    items: [
      { to: "/", end: true, label: "Overview", icon: SquaresFourIcon },
      { to: "/leads", label: "Leads", icon: TrayIcon },
      { to: "/contacts", label: "Contacts", icon: UsersThreeIcon },
      { to: "/companies", label: "Companies", icon: BuildingsIcon },
    ],
  },
  {
    id: "revenue",
    label: "Revenue Ops",
    items: [
      { to: "/pipeline", label: "Pipeline", icon: KanbanIcon },
      { to: "/deals", label: "Deals", icon: BriefcaseIcon },
      { to: "/tasks", label: "Tasks", icon: ListChecksIcon },
      { to: "/activities", label: "Activities", icon: PulseIcon },
      { to: "/proposals", label: "Proposals", icon: FileTextIcon },
    ],
  },
  {
    id: "growth",
    label: "Growth & Security",
    items: [
      { to: "/email-campaigns", label: "Email Campaigns", icon: EnvelopeSimpleIcon },
      { to: "/reports", label: "Reports", icon: ChartBarIcon },
      { to: "/account-security", label: "Account & 2FA", icon: ShieldCheckIcon },
    ],
  },
];

function CrmShell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errMsg, setErrMsg] = useState<{ message: string; code?: string } | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);

  const { data: user, isLoading, isError, error: meError, refetch: refetchMe } = useQuery({
    queryKey: ["auth", "me"],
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

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl p-12">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-lg p-12">
        <ErrorState
          title="CRM Authentication Service Unavailable"
          description={meError instanceof Error ? meError.message : "Could not verify CRM session."}
          onRetry={() => void refetchMe()}
        />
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
          <div className="flex items-center justify-between gap-3">
            <RatvicBrand variant="horizontal" portalTag="CRM" />
            <span className="rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 font-mono text-[10px] text-[#007A74]">
              Revenue Ops
            </span>
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#E8EDF2]">Log in to RATVIC CRM</h1>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Commercial pipeline &amp; customer operations workspace.
            </p>
          </div>
          {mfaChallengeToken ? (
            <TotpChallengeForm
              onVerify={async (payload) => {
                setErrMsg(null);
                setLoggingIn(true);
                try {
                  await apiClient.verifyTotpLogin({
                    challengeToken: mfaChallengeToken,
                    code: payload.code,
                    recoveryCode: payload.recoveryCode,
                  });
                  setMfaChallengeToken(null);
                  await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                } catch (err) {
                  setErrMsg({
                    message: err instanceof ApiError ? err.message : "Two-factor verification failed.",
                    code: err instanceof ApiError ? err.code : undefined,
                  });
                } finally {
                  setLoggingIn(false);
                }
              }}
              onCancel={() => {
                setMfaChallengeToken(null);
                setErrMsg(null);
              }}
              busy={loggingIn}
              error={errMsg?.message ?? null}
            />
          ) : (
            <>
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
                    const res = await apiClient.login({ email: trimmedEmail, password });
                    if (res.mfaRequired && res.challengeToken) {
                      setMfaChallengeToken(res.challengeToken);
                      return;
                    }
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
                  {loggingIn ? "Logging in..." : "Log in"}
                </PrimaryButton>
              </form>
              <p className="text-center text-xs text-[#94A3B8]">
                Commercial roles &amp; shared ratvic.in SSO required.
              </p>
            </>
          )}
        </motion.div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="mx-auto max-w-lg p-12">
        <ErrorState
          title="CRM Access Restricted"
          description={`Logged in as ${user.email} (${user.role}). Access requires a commercial role (ADMIN, CRM_MANAGER, SALES_REP, MARKETING_MANAGER, or VIEWER).`}
          onRetry={() => void apiClient.logout().catch(() => undefined).finally(() => qc.setQueryData(["auth", "me"], null))}
        />
      </div>
    );
  }

  const overdueCount = overviewSnap?.kpis.overdueTasksCount ?? 0;
  const pendingProps = overviewSnap?.kpis.pendingProposalsCount ?? 0;
  const alertCount = overdueCount + pendingProps;

  return (
    <>
      <WorkspaceShell
        brandName="RATVIC"
        brandTag="CRM"
        navGroups={NAV_GROUPS}
        navAriaLabel="CRM Navigation"
        accountSettingsPath="/account-security"
        accountSettingsLabel="Account & 2FA Security"
        searchPlaceholder="Search leads, contacts, deals..."
        onSearchButtonClick={() => setCmdOpen(true)}
        searchShortcutHint="⌘K"
        user={{
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          avatarUrl: user.avatarUrl,
        }}
        onLogout={() => void apiClient.logout().catch(() => undefined).finally(() => qc.setQueryData(["auth", "me"], null))}
        footerCredit="RATVIC CRM"
        collapsedStorageKey="ratvic_crm_sidebar"
        rightActions={
          <div className="relative">
            <button
              type="button"
              aria-label="Operational reminders"
              onClick={() => setNotifOpen((v) => !v)}
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#26313B] bg-[#141A20] text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
            >
              <BellIcon size={17} />
              {alertCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#007A74] px-1 font-mono text-[9px] text-white">
                  {alertCount}
                </span>
              )}
            </button>
            {notifOpen && (
              <div className="absolute right-0 z-40 mt-2 w-72 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 shadow-xl text-xs">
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
        }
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
          <Route path="/account-security" element={<AccountSecurityPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </WorkspaceShell>

      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-20"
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
                <MagnifyingGlassIcon size={17} className="text-[#007A74]" />
                <input
                  autoFocus
                  aria-label="Search leads, contacts, companies, deals, and proposals"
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
                  <XIcon size={16} />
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
    </>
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
