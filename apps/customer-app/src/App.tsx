// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { LoadingSkeleton, PrimaryButton, TextInput, useSystemThemeSync } from "../../../packages/ui/src";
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
      <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] p-4">
        <div className="w-full max-w-md border border-[#26313B] bg-[#141A20] p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <img src="/ratvic-logo.png" alt="RATVIC" width={32} height={32} className="h-8 w-8 rounded-md object-contain" />
            <div>
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">RATVIC CUSTOMER APP</p>
              <h1 className="mt-1 text-2xl font-semibold text-[#E8EDF2]">Sign in to app.ratvic.in</h1>
            </div>
          </div>
          <p className="text-xs text-[#94A3B8]">Uses HttpOnly session cookies shared across ratvic.in.</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <a
              href={`${WEBSITE_URL}/oauth2/authorization/google`}
              className="flex min-h-[44px] items-center justify-center border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Continue with Google
            </a>
            <a
              href={`${WEBSITE_URL}/oauth2/authorization/linkedin`}
              className="flex min-h-[44px] items-center justify-center border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Continue with LinkedIn
            </a>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-[#26313B]" />
            <span className="font-mono text-[10px] text-[#94A3B8]">OR WORK EMAIL</span>
            <div className="h-px flex-1 bg-[#26313B]" />
          </div>
          {authError && (
            <div role="alert" className="space-y-2 border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]">
              <p>{authError.message}</p>
              {authError.code === "EMAIL_NOT_VERIFIED" && (
                <a
                  href={`${WEBSITE_URL}/verify-email?email=${encodeURIComponent(email.trim())}`}
                  className="inline-block font-medium text-[#3DDC97] hover:underline"
                >
                  Verify email address &rarr;
                </a>
              )}
              {authError.code === "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED" && (
                <a
                  href={`${WEBSITE_URL}/login`}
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
            <a href={`${WEBSITE_URL}/signup`} className="text-[#3DDC97] hover:underline">
              Create an account on ratvic.in
            </a>
          </div>
        </div>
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
