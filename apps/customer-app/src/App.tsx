// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig, motion } from "framer-motion";
import { LoadingSkeleton, PrimaryButton, TextInput, ThemeSwitcher, useSystemThemeSync } from "../../../packages/ui/src";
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
      <div className="relative flex min-h-screen items-center justify-center bg-[#0B0F14] p-4 sm:p-6">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <ThemeSwitcher compact />
        </div>
        <motion.div
          initial={{ opacity: 0.3, y: 14, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
          className="w-full max-w-[440px] space-y-5 rounded-3xl border border-[#26313B] bg-[#141A20] p-7 shadow-xl sm:p-9"
        >
          <div className="flex items-center gap-3">
            <img src="/ratvic-logo.png" alt="RATVIC" width={36} height={36} className="h-9 w-9 rounded-xl object-contain" />
            <div>
              <p className="text-xs font-medium text-[#007A74]">RATVIC Workspace</p>
              <h1 className="mt-0.5 text-2xl font-semibold text-[#E8EDF2]">Sign in to app.ratvic.in</h1>
            </div>
          </div>
          <p className="text-xs leading-relaxed text-[#94A3B8]">Uses HttpOnly session cookies shared securely across ratvic.in.</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <a
              href={`${WEBSITE_URL}/oauth2/authorization/google`}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 shrink-0">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
              <span>Google</span>
            </a>
            <a
              href={`${WEBSITE_URL}/oauth2/authorization/linkedin`}
              className="flex min-h-[44px] items-center justify-center rounded-full border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
            >
              LinkedIn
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
                  Verify email address &rarr;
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
                await apiClient.login({ email: trimmedEmail, password });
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
              {loggingIn ? "Signing in..." : "Sign In"}
            </PrimaryButton>
          </form>
          <div className="flex items-center justify-between text-xs">
            <a href={`${WEBSITE_URL}/forgot-password`} className="text-[#94A3B8] hover:text-[#E8EDF2]">
              Forgot password?
            </a>
            <a href={`${WEBSITE_URL}/signup`} className="font-medium text-[#007A74] hover:underline">
              Create account on ratvic.in
            </a>
          </div>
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
