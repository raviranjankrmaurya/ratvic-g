// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import { GoogleIcon, LinkedInIcon, LoadingSkeleton, PrimaryButton, RatvicBrand, TextInput, ThemeSwitcher, TotpChallengeForm, useSystemThemeSync } from "../../../packages/ui/src";
import { AppShell } from "./components/AppShell";
import OverviewPage from "./pages/OverviewPage";
import DocumentsPage from "./pages/DocumentsPage";
import StructuredDocumentReviewPage from "./pages/StructuredDocumentReviewPage";
import ReconciliationWorkbenchPage from "./pages/ReconciliationWorkbenchPage";
import { AgentsPage, AutomationsPage, IntegrationsPage } from "./pages/OperationsPages";
import {
  AnalyticsPage,
  ApprovalsPage,
  AuditLogsPage,
  OrganizationSettingsPage,
  UserManagementPage,
} from "./pages/GovernancePages";
import { ExceptionsPage, GoodsReceiptsPage, PurchaseOrdersPage } from "./pages/FinancialOperationsPages";
import { BillingPage, NotificationsPage } from "./pages/BillingAndNotificationsPages";
import { apiClient, ApiError, WEBSITE_URL } from "./lib/api";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: false } },
});

function AuthenticatedWorkspace() {
  const qc = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<{ message: string; code?: string } | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);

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
          <div className="flex items-center justify-between gap-3">
            <RatvicBrand variant="horizontal" portalTag="Workspace" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-[#E8EDF2]">Log in to RATVIC Workspace</h1>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">Shared HttpOnly session across ratvic.in.</p>
          </div>
          {mfaChallengeToken ? (
            <TotpChallengeForm
              onVerify={async (payload) => {
                setAuthError(null);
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
                  setAuthError({
                    message: err instanceof ApiError ? err.message : "Two-factor verification failed.",
                    code: err instanceof ApiError ? err.code : undefined,
                  });
                } finally {
                  setLoggingIn(false);
                }
              }}
              onCancel={() => {
                setMfaChallengeToken(null);
                setAuthError(null);
              }}
              busy={loggingIn}
              error={authError?.message ?? null}
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <a
                  href={`${WEBSITE_URL}/oauth2/authorization/google`}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
                >
                  <GoogleIcon />
                  <span>Google</span>
                </a>
                <a
                  href={`${WEBSITE_URL}/oauth2/authorization/linkedin`}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
                >
                  <LinkedInIcon />
                  <span>LinkedIn</span>
                </a>
              </div>
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-[#26313B]" />
                <span className="font-mono text-[10px] text-[#94A3B8]">OR WORK EMAIL</span>
                <div className="h-px flex-1 bg-[#26313B]" />
              </div>
              {authError && (
                <div role="alert" className="space-y-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-3.5 text-xs text-[#EF4444]">
                  <p>{authError.message}</p>
                  {authError.code === "EMAIL_NOT_VERIFIED" && (
                    <a
                      href={`${WEBSITE_URL}/verify-email?email=${encodeURIComponent(email.trim())}`}
                      className="inline-block font-medium text-[#007A74] hover:underline"
                    >
                      Verify email &rarr;
                    </a>
                  )}
                  {authError.code === "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED" && (
                    <a
                      href={`${WEBSITE_URL}/login`}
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
                  setAuthError(null);
                  const trimmedEmail = email.trim();
                  if (!trimmedEmail || !trimmedEmail.includes("@")) {
                    setAuthError({ message: "Enter a valid work email address." });
                    return;
                  }
                  if (!password) {
                    setAuthError({ message: "Enter your password." });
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
                    setAuthError({
                      message: err instanceof ApiError ? err.message : "Invalid credentials",
                      code: err instanceof ApiError ? err.code : undefined,
                    });
                  } finally {
                    setLoggingIn(false);
                  }
                }}
              >
                <TextInput id="ca-email" label="Work Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                <TextInput id="ca-pass" label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
                <PrimaryButton type="submit" disabled={loggingIn} className="w-full">
                  {loggingIn ? "Logging in..." : "Log in"}
                </PrimaryButton>
              </form>
              <div className="flex items-center justify-between text-xs">
                <a href={`${WEBSITE_URL}/forgot-password`} className="text-[#94A3B8] hover:text-[#E8EDF2]">
                  Forgot password?
                </a>
                <a href={`${WEBSITE_URL}/signup`} className="font-medium text-[#007A74] hover:underline">
                  Create account
                </a>
              </div>
            </>
          )}
        </motion.div>
      </div>
    );
  }

  return (
    <AppShell user={user} onLoggedOut={() => qc.setQueryData(["auth", "me"], null)}>
      <Routes>
        <Route path="/" element={<OverviewPage user={user} />} />
        <Route path="/reconciliation" element={<ReconciliationWorkbenchPage />} />
        <Route path="/purchase-orders" element={<PurchaseOrdersPage />} />
        <Route path="/goods-receipts" element={<GoodsReceiptsPage />} />
        <Route path="/exceptions" element={<ExceptionsPage />} />
        <Route path="/approvals" element={<ApprovalsPage />} />
        <Route path="/documents" element={<DocumentsPage />} />
        <Route path="/documents/:id/structured-review" element={<StructuredDocumentReviewPage />} />
        <Route path="/agents" element={<AgentsPage />} />
        <Route path="/automations" element={<AutomationsPage />} />
        <Route path="/integrations" element={<IntegrationsPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/audit-logs" element={<AuditLogsPage />} />
        <Route path="/billing" element={<BillingPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/settings" element={<OrganizationSettingsPage />} />
        <Route path="/members" element={<UserManagementPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export default function App() {
  useSystemThemeSync();
  useEffect(() => {
    document.title = "RATVIC Workspace — Operations Application";
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <AuthenticatedWorkspace />
        </BrowserRouter>
      </QueryClientProvider>
    </MotionConfig>
  );
}
