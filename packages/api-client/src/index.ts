// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type {
  AdminAgentItem,
  AdminAgentWorkflowsResponse,
  AdminCmsArticleItem,
  AdminCmsSummary,
  AdminIntegrationItem,
  AdminOrganizationDetail,
  AdminOrganizationSummary,
  AdminOverviewSummary,
  AdminProjectItem,
  AdminProjectMilestoneItem,
  AdminSystemConfigSummary,
  AdminUserDetail,
  AgentConfigItem,
  AgentVersionItem,
  AgentWorkflowRunItem,
  ArticleItem,
  AudienceSegmentItem,
  AuditLedgerExportResponse,
  AuditLedgerResponse,
  AuditLogRecord,
  AuthMessageResponse,
  AuthSessionItem,
  AutomationExecutionItem,
  AutomationWorkflowItem,
  BatchReconcileRequest,
  BatchReconcileResponse,
  BillingInvoiceItem,
  BillingSubscriptionItem,
  BillingWorkspaceResponse,
  CaseStudyItem,
  CmsContentRevisionItem,
  CmsFaqItem,
  CmsMediaAssetItem,
  ConfigurationChangeHistoryItem,
  DisposableEmailAuditReport,
  InfrastructureHealthCheckItem,
  SecurityAlertItem,
  CrmActivityItem,
  CrmCompanyItem,
  CrmContactConsentRecordItem,
  CrmContactItem,
  CrmDealItem,
  CrmDealStageHistoryItem,
  CrmDuplicatesResponse,
  CrmEmailDiagnosticsResponse,
  CrmLeadItem,
  CrmLeadStatusHistoryItem,
  CrmOverviewResponse,
  CrmPipelineBoardResponse,
  CrmProposalItem,
  CrmProposalVersionItem,
  CrmReportsSummary,
  CrmSearchHit,
  CrmTaskItem,
  CustomerAnalyticsSummary,
  CustomerBillingSummary,
  CustomerOverviewStats,
  DocumentChecksumRequest,
  DocumentChecksumResponse,
  DocumentRecordItem,
  EmailCampaignItem,
  EmailDeliveryEventItem,
  EmailDeliveryRecord,
  EmailSuppressionItem,
  EmailTemplateItem,
  IndustryItem,
  IntegrationConnectorItem,
  IntegrationSyncLogItem,
  MfaChallengeStatusResponse,
  OnboardingProfile,
  OrganizationInvitationItem,
  OrganizationMemberItem,
  OrganizationSummary,
  PlatformProductItem,
  ReconcileRequest,
  ReconcileResponse,
  ReconciliationRunRecord,
  ServiceItem,
  SolutionItem,
  SupportTicketItem,
  SystemConfigItem,
  TotpEnableResponse,
  TotpRecoveryCodesResponse,
  TotpSetupResponse,
  TotpStatusResponse,
  UserProfile,
  WorkspaceNotificationItem,
  WorkspaceNotificationPreferences,
} from "../../types/src";

export class ApiError extends Error {
  status: number;
  code: string;
  fieldErrors?: Record<string, string>;

  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

const RENDER_FALLBACK_URL = "https://ratvic-g.onrender.com";

export function resolveBrowserApiBaseUrl(configuredUrl = ""): string {
  const configured = configuredUrl.trim().replace(/\/$/, "");
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    // On ratvic.in and *.ratvic.in portals, Vercel rewrites /api/* -> backend cleanly on same-origin.
    // Ignore stale/unresolvable api.ratvic.in or cross-origin onrender URLs so HttpOnly cookies remain first-party.
    if (
      (host === "ratvic.in" || host.endsWith(".ratvic.in")) &&
      (!configured || configured.includes("api.ratvic.in") || configured.includes("onrender.com"))
    ) {
      return "";
    }
  }
  return configured;
}

export function createRatvicApiClient(apiBaseUrl = "") {
  let activeBase = resolveBrowserApiBaseUrl(apiBaseUrl);
  let refreshPromise: Promise<boolean> | null = null;
  let activeOrganizationId: string | null = null;

  const canFallbackToRender =
    typeof window !== "undefined" &&
    activeBase.length > 0 &&
    activeBase !== RENDER_FALLBACK_URL &&
    !activeBase.includes("localhost") &&
    !activeBase.includes("127.0.0.1");

  async function fetchWithFallback(path: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(`${activeBase}${path}`, init);
    } catch (networkErr) {
      if (canFallbackToRender && activeBase !== RENDER_FALLBACK_URL) {
        const res = await fetch(`${RENDER_FALLBACK_URL}${path}`, init);
        activeBase = RENDER_FALLBACK_URL;
        return res;
      }
      throw networkErr;
    }
  }

  async function attemptRefresh(): Promise<boolean> {
    if (!refreshPromise) {
      refreshPromise = fetchWithFallback("/api/v1/auth/refresh", {
        method: "POST",
        credentials: "include",
      })
        .then((r) => r.ok)
        .catch(() => false)
        .finally(() => {
          refreshPromise = null;
        });
    }
    return refreshPromise;
  }

  async function request<T>(path: string, options: RequestInit = {}, retryOn401 = true): Promise<T> {
    const headers = new Headers(options.headers || {});
    if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    if (activeOrganizationId && path.startsWith("/api/v1/app") && !headers.has("X-Organization-Id")) {
      headers.set("X-Organization-Id", activeOrganizationId);
    }

    const res = await fetchWithFallback(path, {
      ...options,
      headers,
      credentials: "include",
    });

    if (
      res.status === 401 &&
      retryOn401 &&
      (!path.startsWith("/api/v1/auth/") || path === "/api/v1/auth/me")
    ) {
      const ok = await attemptRefresh();
      if (ok) return request<T>(path, options, false);
    }

    const text = await res.text();
    let payload: any = null;
    if (text) {
      try {
        payload = JSON.parse(text);
      } catch {
        payload = null;
      }
    }

    if (!res.ok) {
      throw new ApiError(
        res.status,
        payload?.code || "REQUEST_FAILED",
        payload?.message || (res.status >= 500 ? "Backend service temporarily unavailable. Please retry in a few seconds." : "Request failed."),
        payload?.fieldErrors
      );
    }
    return payload as T;
  }

  async function downloadFileWithHeaders(path: string, fallbackFilename: string): Promise<{ headers: Headers }> {
    const normalized = path.startsWith("http")
      ? new URL(path).pathname + new URL(path).search
      : path;
    const execute = async () => {
      const headers = new Headers();
      if (activeOrganizationId && normalized.startsWith("/api/v1/app")) {
        headers.set("X-Organization-Id", activeOrganizationId);
      }
      return fetchWithFallback(normalized, {
        method: "GET",
        headers,
        credentials: "include",
      });
    };
    let res = await execute();
    if (res.status === 401) {
      const refreshed = await attemptRefresh();
      if (refreshed) {
        res = await execute();
      }
    }
    if (!res.ok) {
      throw new ApiError(res.status, "DOWNLOAD_FAILED", `Download failed with HTTP ${res.status}`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = fallbackFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    return { headers: res.headers };
  }

  async function downloadFile(path: string, fallbackFilename: string): Promise<void> {
    await downloadFileWithHeaders(path, fallbackFilename);
  }

  return {
    setOrganizationId: (organizationId: string | null) => {
      activeOrganizationId = organizationId;
    },
    downloadFile,
    downloadFileWithHeaders,
    getOAuthUrl: (provider: "google" | "linkedin") => `${activeBase}/oauth2/authorization/${provider}`,
    getMe: () => request<UserProfile>("/api/v1/auth/me"),
    updateMe: (body: { fullName: string; jobTitle?: string; avatarUrl?: string }) =>
      request<UserProfile>("/api/v1/auth/me", { method: "PATCH", body: JSON.stringify(body) }),
    uploadAvatar: (file: File) => {
      const form = new FormData();
      form.append("file", file);
      return request<UserProfile>("/api/v1/auth/me/avatar", { method: "POST", body: form });
    },
    deleteAvatar: () => request<UserProfile>("/api/v1/auth/me/avatar", { method: "DELETE" }),

    getSessions: () => request<AuthSessionItem[]>("/api/v1/auth/sessions"),
    getSessionsSummary: () =>
      request<{ activeSessionCount: number; distinctIpCount: number; distinctDeviceCount: number; reviewRecommended: boolean; advisory: string }>(
        "/api/v1/auth/sessions/summary"
      ),
    revokeSession: (sessionId: string) =>
      request<AuthMessageResponse>(`/api/v1/auth/sessions/${sessionId}`, { method: "DELETE" }),
    revokeOtherSessions: () =>
      request<{ status: string; revokedCount: number }>("/api/v1/auth/sessions/revoke-others", { method: "POST" }),
    revokeAllSessions: () =>
      request<{ status: string; revokedCount: number }>("/api/v1/auth/sessions/revoke-all", { method: "POST" }),
    login: (body: { email: string; password: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/login", { method: "POST", body: JSON.stringify(body) }),
    getMfaChallengeStatus: () =>
      request<MfaChallengeStatusResponse>("/api/v1/auth/mfa-challenge"),
    cancelMfaChallenge: () =>
      request<AuthMessageResponse>("/api/v1/auth/mfa-challenge/cancel", { method: "POST" }),
    verifyTotpLogin: (body: { challengeToken?: string; code?: string; recoveryCode?: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/verify-totp", { method: "POST", body: JSON.stringify(body) }),
    getTotpStatus: () => request<TotpStatusResponse>("/api/v1/auth/totp/status"),
    setupTotp: () => request<TotpSetupResponse>("/api/v1/auth/totp/setup", { method: "POST" }),
    confirmTotp: (code: string) =>
      request<TotpEnableResponse>("/api/v1/auth/totp/confirm", { method: "POST", body: JSON.stringify({ code }) }),
    regenerateRecoveryCodes: (body: { currentPassword?: string; code?: string; recoveryCode?: string }) =>
      request<TotpRecoveryCodesResponse>("/api/v1/auth/totp/recovery-codes/regenerate", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    disableTotp: (body: { currentPassword?: string; code?: string; recoveryCode?: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/totp/disable", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    signup: (body: { fullName: string; email: string; password: string; companyName?: string; jobTitle?: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/signup", { method: "POST", body: JSON.stringify(body) }),
    verifyOtp: (body: { email: string; otpCode: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/verify-otp", { method: "POST", body: JSON.stringify(body) }),
    verifyEmailToken: (token: string) =>
      request<AuthMessageResponse>("/api/v1/auth/verify-email", { method: "POST", body: JSON.stringify({ token }) }),
    resendOtp: (email: string) =>
      request<AuthMessageResponse>("/api/v1/auth/resend-otp", { method: "POST", body: JSON.stringify({ email }) }),
    forgotPassword: (email: string) =>
      request<AuthMessageResponse>("/api/v1/auth/forgot-password", { method: "POST", body: JSON.stringify({ email }) }),
    resetPassword: (body: { token?: string; email?: string; otpCode?: string; newPassword: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/reset-password", { method: "POST", body: JSON.stringify(body) }),
    requestEmailChange: (newEmail: string) =>
      request<AuthMessageResponse>("/api/v1/auth/change-email", { method: "POST", body: JSON.stringify({ newEmail }) }),
    confirmEmailChange: (body: { token?: string; otpCode?: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/confirm-email-change", { method: "POST", body: JSON.stringify(body) }),
    requestDisposableEmailRemediation: (body: { currentEmail: string; password: string; newEmail: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/remediate-disposable-email/request", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    confirmDisposableEmailRemediation: (body: { currentEmail: string; newEmail: string; otpCode: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/remediate-disposable-email/confirm", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    logout: () => request<AuthMessageResponse>("/api/v1/auth/logout", { method: "POST" }),

    // Onboarding
    getOnboarding: () => request<OnboardingProfile>("/api/v1/onboarding"),
    saveOnboarding: (body: Record<string, unknown>) =>
      request<OnboardingProfile>("/api/v1/onboarding", { method: "POST", body: JSON.stringify(body) }),

    // Public Website CMS & Leads
    getServices: () => request<ServiceItem[]>("/api/v1/public/services"),
    getService: (slug: string) => request<ServiceItem>(`/api/v1/public/services/${slug}`),
    getSolutions: () => request<SolutionItem[]>("/api/v1/public/solutions"),
    getSolution: (slug: string) => request<SolutionItem>(`/api/v1/public/solutions/${slug}`),
    getIndustries: () => request<IndustryItem[]>("/api/v1/public/industries"),
    getIndustry: (slug: string) => request<IndustryItem>(`/api/v1/public/industries/${slug}`),
    getCaseStudies: () => request<CaseStudyItem[]>("/api/v1/public/case-studies"),
    getCaseStudy: (slug: string) => request<CaseStudyItem>(`/api/v1/public/case-studies/${slug}`),
    getArticles: (category?: string) =>
      request<ArticleItem[]>(
        category && category !== "All"
          ? `/api/v1/public/articles?category=${encodeURIComponent(category)}`
          : "/api/v1/public/articles"
      ),
    getArticle: (slug: string) => request<ArticleItem>(`/api/v1/public/articles/${slug}`),
    submitContact: (body: Record<string, unknown>) =>
      request<{ id: string; status: string; message: string; submittedAt: string }>("/api/v1/public/contact", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    submitConsultation: (body: Record<string, unknown>) =>
      request<{ id: string; status: string; message: string; submittedAt: string }>("/api/v1/public/consultations", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    reconcilePreview: (body: ReconcileRequest) =>
      request<ReconcileResponse>("/api/v1/public/reconcile-preview", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    reconcileBatchPreview: (body: BatchReconcileRequest) =>
      request<BatchReconcileResponse>("/api/v1/public/batch-reconcile-preview", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    verifyDocumentChecksumPreview: (body: DocumentChecksumRequest) =>
      request<DocumentChecksumResponse>("/api/v1/public/document-checksum", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    reconcileBatch: (body: BatchReconcileRequest) =>
      request<BatchReconcileResponse>("/api/v1/reconcile/batch", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    verifyDocumentChecksum: (body: DocumentChecksumRequest) =>
      request<DocumentChecksumResponse>("/api/v1/reconcile/document-checksum", {
        method: "POST",
        body: JSON.stringify(body),
      }),

    // Customer App (/api/v1/app/**)
    app: {
      getAiSettings: () => request<Record<string, unknown>>("/api/v1/app/ai-settings"),
      verifyAiSettings: () => request<Record<string, unknown> & { provider: string; model: string; status: string; verified: boolean }>("/api/v1/app/ai-settings/verify", { method: "POST" }),
      getAiUsage: (params?: { from?: string; to?: string; page?: number; size?: number }) => {
        const sp = new URLSearchParams();
        if (params?.from) sp.set("from", params.from);
        if (params?.to) sp.set("to", params.to);
        if (params?.page !== undefined) sp.set("page", String(params.page));
        if (params?.size !== undefined) sp.set("size", String(params.size));
        const qs = sp.toString();
        return request<{
          totals: Record<string, number>;
          byProvider: Array<Record<string, string | number>>;
          events?: Array<Record<string, unknown>>;
          totalEvents?: number;
          page?: number;
          size?: number;
        }>(`/api/v1/app/ai-settings/usage${qs ? `?${qs}` : ""}`);
      },
      saveByok: (body: {
        provider: "OPENAI" | "GEMINI" | "ANTHROPIC" | "OPENAI_COMPATIBLE";
        model?: string;
        apiKey?: string;
        customEndpoint?: string;
        allowedFallbackProviders?: string[];
        isDefault?: boolean;
      }) =>
        request<Record<string, unknown>>("/api/v1/app/ai-settings/byok", { method: "PUT", body: JSON.stringify(body) }),
      completeAi: (body: { prompt: string; maxOutputTokens?: number; requestId?: string }) =>
        request<Record<string, unknown>>("/api/v1/app/ai-settings/complete", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      deleteAiSettings: () =>
        request<Record<string, unknown>>("/api/v1/app/ai-settings", { method: "DELETE" }),
      getOverview: (days?: number) =>
        request<CustomerOverviewStats>(days ? `/api/v1/app/overview?days=${days}` : "/api/v1/app/overview"),
      getAnalytics: (params?: { days?: number; from?: string; to?: string }) => {
        const sp = new URLSearchParams();
        if (params?.days && params.days > 0) sp.set("days", String(params.days));
        if (params?.from) sp.set("from", params.from);
        if (params?.to) sp.set("to", params.to);
        const qs = sp.toString();
        return request<CustomerAnalyticsSummary>(`/api/v1/app/analytics${qs ? `?${qs}` : ""}`);
      },
      exportAnalyticsCsvUrl: (params?: { days?: number; from?: string; to?: string }) => {
        const sp = new URLSearchParams();
        if (params?.days && params.days > 0) sp.set("days", String(params.days));
        if (params?.from) sp.set("from", params.from);
        if (params?.to) sp.set("to", params.to);
        const qs = sp.toString();
        return `${activeBase}/api/v1/app/analytics/export${qs ? `?${qs}` : ""}`;
      },
      exportPurchaseOrdersCsvUrl: () => `${activeBase}/api/v1/app/purchase-orders/export`,
      getAgents: () => request<AgentConfigItem[]>("/api/v1/app/agents"),
      createAgent: (body: Record<string, unknown>) =>
        request<AgentConfigItem>("/api/v1/app/agents", { method: "POST", body: JSON.stringify(body) }),
      updateAgent: (id: string, body: Record<string, unknown>) =>
        request<AgentConfigItem>(`/api/v1/app/agents/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getAgentVersions: (id: string) => request<AgentVersionItem[]>(`/api/v1/app/agents/${id}/versions`),
      rollbackAgent: (id: string, version: number) =>
        request<AgentConfigItem>(`/api/v1/app/agents/${id}/rollback/${version}`, { method: "POST" }),
      toggleAgentStatus: (id: string, status: string) =>
        request<AgentConfigItem>(`/api/v1/app/agents/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),
      emergencyDisableAllAgents: () =>
        request<{ disabledCount: number }>("/api/v1/app/agents/emergency-disable-all", { method: "POST" }),
      evaluateAgentPolicy: (
        id: string,
        body: { requestedTool: string; estimatedSpendUsd: number; promptText: string }
      ) =>
        request<{ verdict: string; reasons: string[]; executionMode?: string }>(
          `/api/v1/app/agents/${id}/evaluate-policy`,
          { method: "POST", body: JSON.stringify(body) }
        ),
      getAutomations: () => request<AutomationWorkflowItem[]>("/api/v1/app/automations"),
      createAutomation: (body: Record<string, unknown>) =>
        request<AutomationWorkflowItem>("/api/v1/app/automations", { method: "POST", body: JSON.stringify(body) }),
      updateAutomation: (id: string, body: Record<string, unknown>) =>
        request<AutomationWorkflowItem>(`/api/v1/app/automations/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      toggleAutomation: (id: string) =>
        request<AutomationWorkflowItem>(`/api/v1/app/automations/${id}/toggle`, { method: "PATCH" }),
      executeAutomation: (id: string, body?: { triggerEvent?: string; idempotencyKey?: string; payload?: Record<string, unknown> }) =>
        request<AutomationExecutionItem>(`/api/v1/app/automations/${id}/execute`, {
          method: "POST",
          body: JSON.stringify(body || {}),
        }),
      getAutomationExecutions: (automationId?: string) =>
        request<AutomationExecutionItem[]>(
          automationId ? `/api/v1/app/automations/executions?automationId=${automationId}` : "/api/v1/app/automations/executions"
        ),
      retryAutomationExecution: (executionId: string) =>
        request<AutomationExecutionItem>(`/api/v1/app/automations/executions/${executionId}/retry`, { method: "POST" }),
      getIntegrations: () => request<IntegrationConnectorItem[]>("/api/v1/app/integrations"),
      createIntegration: (body: Record<string, unknown>) =>
        request<IntegrationConnectorItem>("/api/v1/app/integrations", { method: "POST", body: JSON.stringify(body) }),
      updateIntegrationCredentials: (id: string, body: { authType?: string; secret?: string; endpointUrl?: string }) =>
        request<IntegrationConnectorItem>(`/api/v1/app/integrations/${id}/credentials`, {
          method: "PUT",
          body: JSON.stringify(body),
        }),
      verifyIntegration: (id: string, liveProbe = false) =>
        request<IntegrationConnectorItem>(`/api/v1/app/integrations/${id}/verify?liveProbe=${liveProbe}`, {
          method: "POST",
        }),
      getIntegrationLogs: (id: string) =>
        request<IntegrationSyncLogItem[]>(`/api/v1/app/integrations/${id}/logs`),
      syncIntegration: (id: string) =>
        request<IntegrationConnectorItem>(`/api/v1/app/integrations/${id}/sync`, { method: "POST" }),
      getDocuments: () => request<DocumentRecordItem[]>("/api/v1/app/documents"),
      getStructuredCandidate: (id: string) =>
        request<{ documentId: string; candidateId: string; reviewStatus: string; document: Record<string, unknown>; candidate: Record<string, any>; sourceAvailable: boolean }>(`/api/v1/app/documents/${id}/structured-candidate`),
      approveStructuredCandidate: (id: string, fields: Record<string, unknown>) =>
        request<{ status: string; documentId: string; candidateId: string }>(`/api/v1/app/documents/${id}/structured-candidate/approve`, {
          method: "POST",
          body: JSON.stringify({ fields }),
        }),
      createDocument: (body: Record<string, unknown>) =>
        request<DocumentRecordItem>("/api/v1/app/documents", { method: "POST", body: JSON.stringify(body) }),
      updateDocument: (id: string, body: Record<string, unknown>) =>
        request<DocumentRecordItem>(`/api/v1/app/documents/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      verifyDocument: (id: string) =>
        request<DocumentRecordItem>(`/api/v1/app/documents/${id}/verify`, { method: "POST" }),
      deleteDocument: (id: string) =>
        request<{ status: string; documentId: string }>(`/api/v1/app/documents/${id}`, { method: "DELETE" }),
      getArchivedDocuments: () => request<DocumentRecordItem[]>("/api/v1/app/documents/archived"),
      restoreDocument: (id: string) =>
        request<{ status: string; documentId: string }>(`/api/v1/app/documents/${id}/restore`, { method: "POST" }),
      uploadDocument: (
        file: File,
        opts?: {
          documentType?: string;
          documentNumber?: string;
          vendorName?: string;
          currency?: string;
          replaceDuplicate?: boolean;
        }
      ) => {
        const form = new FormData();
        form.append("file", file);
        if (opts?.documentType) form.append("documentType", opts.documentType);
        if (opts?.documentNumber) form.append("documentNumber", opts.documentNumber);
        if (opts?.vendorName) form.append("vendorName", opts.vendorName);
        if (opts?.currency) form.append("currency", opts.currency);
        if (opts?.replaceDuplicate) form.append("replaceDuplicate", "true");
        return request<DocumentRecordItem>("/api/v1/app/documents/upload", {
          method: "POST",
          body: form,
        });
      },
      fetchDocumentFileBlob: async (docId: string, retryOn401 = true): Promise<{ blobUrl: string; mime: string }> => {
        const headers = new Headers();
        if (activeOrganizationId) {
          headers.set("X-Organization-Id", activeOrganizationId);
        }
        const res = await fetchWithFallback(`/api/v1/app/documents/${docId}/file`, {
          method: "GET",
          headers,
          credentials: "include",
        });
        if (res.status === 401 && retryOn401) {
          const ok = await attemptRefresh();
          if (ok) {
            return fetchWithFallback(`/api/v1/app/documents/${docId}/file`, {
              method: "GET",
              headers,
              credentials: "include",
            }).then(async (r2) => {
              if (!r2.ok) throw new ApiError(r2.status, "FILE_FETCH_FAILED", "Could not load document preview.");
              const b = await r2.blob();
              return { blobUrl: URL.createObjectURL(b), mime: b.type || "application/pdf" };
            });
          }
        }
        if (!res.ok) {
          throw new ApiError(res.status, "FILE_FETCH_FAILED", "Could not load attached document scan.");
        }
        const blob = await res.blob();
        return { blobUrl: URL.createObjectURL(blob), mime: blob.type || "application/pdf" };
      },
      getReconciliations: () => request<ReconciliationRunRecord[]>("/api/v1/app/reconciliations"),
      runDocumentBackedReconciliation: (body: { purchaseOrderDocumentId: string; invoiceDocumentId: string; goodsReceiptDocumentId?: string; idempotencyKey?: string; unitPriceTolerancePct?: number; quantityTolerancePct?: number; taxToleranceAbs?: number }) =>
        request<ReconciliationRunRecord>("/api/v1/app/reconciliations/from-documents", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      runReconciliation: (body: ReconcileRequest) =>
        request<ReconciliationRunRecord>("/api/v1/app/reconciliations", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      decideApproval: (id: string, decision: "APPROVED" | "REJECTED" | "REQUEST_CHANGES", notes: string) =>
        request<ReconciliationRunRecord>(`/api/v1/app/approvals/${id}/decision`, {
          method: "POST",
          body: JSON.stringify({ decision, notes }),
        }),
      getAuditLogs: () => request<AuditLogRecord[]>("/api/v1/app/audit-logs"),
      getAgentWorkflows: () => request<AgentWorkflowRunItem[]>("/api/v1/app/agent-workflows"),
      getAgentWorkflow: (id: string) => request<AgentWorkflowRunItem>(`/api/v1/app/agent-workflows/${id}`),
      startReconciliationWorkflow: (body: {
        agentId: string;
        purchaseOrderDocumentId: string;
        invoiceDocumentId: string;
        idempotencyKey?: string;
        unitPriceTolerancePct?: number;
        quantityTolerancePct?: number;
        taxToleranceAbs?: number;
      }) =>
        request<AgentWorkflowRunItem>("/api/v1/app/agent-workflows/reconciliation", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      retryAgentWorkflowResume: (id: string) =>
        request<AgentWorkflowRunItem>(`/api/v1/app/agent-workflows/${id}/retry-resume`, {
          method: "POST",
        }),
      getAiGatewayPolicy: () => request<Record<string, unknown>>("/api/v1/app/ai-settings/policy"),
      updateAiGatewayPolicy: (body: Record<string, unknown>) =>
        request<Record<string, unknown>>("/api/v1/app/ai-settings/policy", {
          method: "PUT",
          body: JSON.stringify(body),
        }),
      getOrganizations: () => request<OrganizationSummary[]>("/api/v1/app/organizations"),
      createOrganization: (body: { name: string; industry?: string; companySize?: string; country?: string }) =>
        request<OrganizationSummary>("/api/v1/app/organizations", { method: "POST", body: JSON.stringify(body) }),
      getOrganization: () => request<OrganizationSummary>("/api/v1/app/organization"),
      archiveOrganization: (confirmationName: string) => request<{ id: string; status: string; message: string }>("/api/v1/app/organization/archive", { method: "POST", body: JSON.stringify({ confirmationName }) }),
      updateOrganization: (body: { name?: string; industry?: string; companySize?: string; country?: string; website?: string; primaryContact?: string; businessEmail?: string; gstin?: string; billingAddress?: string; defaultCurrency?: string; timezone?: string }) =>
        request<OrganizationSummary>("/api/v1/app/organization", { method: "PATCH", body: JSON.stringify(body) }),
      getMembers: () => request<OrganizationMemberItem[]>("/api/v1/app/members"),
      inviteMember: (body: { email: string; role: string }) =>
        request<OrganizationMemberItem>("/api/v1/app/members/invite", { method: "POST", body: JSON.stringify(body) }),
      updateMemberRole: (userId: string, role: string) =>
        request<OrganizationMemberItem>(`/api/v1/app/members/${userId}/role`, {
          method: "PATCH",
          body: JSON.stringify({ role }),
        }),
      updateMemberStatus: (userId: string, status: "ACTIVE" | "DEACTIVATED") =>
        request<{ userId: string; memberStatus: string }>(`/api/v1/app/members/${userId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),
      removeMember: (userId: string) =>
        request<{ status: string; userId: string }>(`/api/v1/app/members/${userId}`, { method: "DELETE" }),
      getInvitations: () => request<OrganizationInvitationItem[]>("/api/v1/app/members/invitations"),
      createInvitation: (body: { email: string; role: string }) =>
        request<{ invitation: OrganizationInvitationItem; acceptToken: string }>("/api/v1/app/members/invitations", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      revokeInvitation: (id: string) =>
        request<OrganizationInvitationItem>(`/api/v1/app/members/invitations/${id}/revoke`, { method: "POST" }),
      acceptInvitation: (token: string) =>
        request<{ status: string; organizationId: string; role: string }>("/api/v1/app/members/invitations/accept", {
          method: "POST",
          body: JSON.stringify({ token }),
        }),
      getBilling: () => request<CustomerBillingSummary>("/api/v1/app/billing"),
      requestBillingUpgrade: (body: { planTier: string; billingInterval: "MONTHLY" | "ANNUAL" }) =>
        request<CustomerBillingSummary>("/api/v1/app/billing/upgrade", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      getNotifications: () =>
        request<{ unreadCount: number; items: WorkspaceNotificationItem[]; preferences: WorkspaceNotificationPreferences }>(
          "/api/v1/app/notifications"
        ),
      markNotificationRead: (id: string) =>
        request<WorkspaceNotificationItem>(`/api/v1/app/notifications/${id}/read`, { method: "POST" }),
      markAllNotificationsRead: () =>
        request<{ markedRead: number; unreadCount: number }>("/api/v1/app/notifications/read-all", { method: "POST" }),
      updateNotificationPreferences: (body: Partial<WorkspaceNotificationPreferences>) =>
        request<WorkspaceNotificationPreferences>("/api/v1/app/notifications/preferences", {
          method: "PUT",
          body: JSON.stringify(body),
        }),
    },

    // Admin Console (/api/v1/admin/**)
    admin: {
      getOverview: () => request<AdminOverviewSummary>("/api/v1/admin/overview"),
      getOrganizations: () => request<AdminOrganizationSummary[]>("/api/v1/admin/organizations"),
      getDuplicateOrganizations: () =>
        request<{
          totalOrganizationsScanned: number;
          duplicateClusterCount: number;
          clusters: Array<{ matchType: string; matchKey: string; count: number; organizations: AdminOrganizationSummary[] }>;
          policyNote: string;
        }>("/api/v1/admin/organizations/duplicates"),
      getOrganizationDetail: (id: string) => request<AdminOrganizationDetail>(`/api/v1/admin/organizations/${id}`),
      createOrganization: (body: Record<string, unknown>) =>
        request<AdminOrganizationSummary>("/api/v1/admin/organizations", { method: "POST", body: JSON.stringify(body) }),
      updateOrganization: (id: string, body: Record<string, unknown>) =>
        request<AdminOrganizationSummary>(`/api/v1/admin/organizations/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getUsers: () => request<Array<UserProfile & { createdAt?: string }>>("/api/v1/admin/users"),
      createUser: (body: {
        fullName: string;
        email: string;
        password?: string;
        role?: string;
        accountStatus?: string;
        jobTitle?: string;
      }) => request<UserProfile & { createdAt?: string }>("/api/v1/admin/users", { method: "POST", body: JSON.stringify(body) }),
      getUserDetail: (id: string) => request<AdminUserDetail>(`/api/v1/admin/users/${id}`),
      updateUserRoleAndStatus: (
        id: string,
        body: { role?: string; accountStatus?: string; fullName?: string; jobTitle?: string; email?: string; reason?: string }
      ) =>
        request<UserProfile>(`/api/v1/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getProducts: () => request<PlatformProductItem[]>("/api/v1/admin/products"),
      createProduct: (body: Record<string, unknown>) =>
        request<PlatformProductItem>("/api/v1/admin/products", { method: "POST", body: JSON.stringify(body) }),
      updateProduct: (id: string, body: Record<string, unknown>) =>
        request<PlatformProductItem>(`/api/v1/admin/products/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      updateProductStatus: (id: string, releaseStatus: string) =>
        request<PlatformProductItem>(`/api/v1/admin/products/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ releaseStatus }),
        }),
      getGlobalAgents: () => request<AdminAgentItem[]>("/api/v1/admin/agents"),
      updateGlobalAgentStatus: (id: string, status: string, reason?: string) =>
        request<AdminAgentItem>(`/api/v1/admin/agents/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status, ...(reason ? { reason } : {}) }),
        }),
      updateAgentGovernance: (id: string, body: Record<string, unknown>) =>
        request<AdminAgentItem>(`/api/v1/admin/agents/${id}/governance`, {
          method: "PATCH",
          body: JSON.stringify(body),
        }),
      disableAgentGlobally: (id: string, reason?: string) =>
        request<AdminAgentItem>(`/api/v1/admin/agents/${id}/emergency-disable`, {
          method: "POST",
          body: reason ? JSON.stringify({ reason }) : undefined,
        }),
      getGlobalIntegrations: () => request<AdminIntegrationItem[]>("/api/v1/admin/integrations"),
      updateGlobalIntegrationStatus: (id: string, status: string) =>
        request<AdminIntegrationItem>(`/api/v1/admin/integrations/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),
      verifyGlobalIntegration: (id: string, liveProbe = true) =>
        request<AdminIntegrationItem>(`/api/v1/admin/integrations/${id}/verify?liveProbe=${liveProbe}`, {
          method: "POST",
        }),
      getProjects: () => request<AdminProjectItem[]>("/api/v1/admin/projects"),
      createProject: (body: Record<string, unknown>) =>
        request<AdminProjectItem>("/api/v1/admin/projects", { method: "POST", body: JSON.stringify(body) }),
      updateProject: (id: string, body: Record<string, unknown>) =>
        request<AdminProjectItem>(`/api/v1/admin/projects/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      addProjectMilestone: (projectId: string, body: Record<string, unknown>) =>
        request<AdminProjectMilestoneItem>(`/api/v1/admin/projects/${projectId}/milestones`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      updateMilestoneStatus: (milestoneId: string, status?: string) =>
        request<AdminProjectMilestoneItem>(`/api/v1/admin/milestones/${milestoneId}`, {
          method: "PATCH",
          body: JSON.stringify(status ? { status } : {}),
        }),
      getBillingSubscriptions: () => request<BillingSubscriptionItem[]>("/api/v1/admin/billing"),
      getBillingWorkspace: () => request<BillingWorkspaceResponse>("/api/v1/admin/billing/workspace"),
      createBillingSubscription: (body: Record<string, unknown>) =>
        request<BillingSubscriptionItem>("/api/v1/admin/billing", { method: "POST", body: JSON.stringify(body) }),
      updateBillingSubscription: (id: string, body: Record<string, unknown>) =>
        request<BillingSubscriptionItem>(`/api/v1/admin/billing/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      invoiceAction: (invoiceId: string, body: { action: "MARK_PAID" | "CREDIT"; amount?: number; reason?: string }) =>
        request<BillingInvoiceItem>(`/api/v1/admin/billing/invoices/${invoiceId}/action`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      getTickets: () => request<SupportTicketItem[]>("/api/v1/admin/tickets"),
      createTicket: (body: Record<string, unknown>) =>
        request<SupportTicketItem>("/api/v1/admin/tickets", { method: "POST", body: JSON.stringify(body) }),
      updateTicketStatus: (id: string, bodyOrStatus: string | Record<string, unknown>) =>
        request<SupportTicketItem>(`/api/v1/admin/tickets/${id}`, {
          method: "PATCH",
          body: JSON.stringify(typeof bodyOrStatus === "string" ? { status: bodyOrStatus } : bodyOrStatus),
        }),
      addTicketMessage: (ticketId: string, body: { body: string; internalNote?: boolean }) =>
        request<Record<string, unknown>>(`/api/v1/admin/tickets/${ticketId}/messages`, {
          method: "POST",
          body: JSON.stringify(body),
        }),
      getCmsSummary: () => request<AdminCmsSummary>("/api/v1/admin/cms/summary"),
      publishArticle: (body: Record<string, unknown>) =>
        request<AdminCmsArticleItem>("/api/v1/admin/cms/articles", { method: "POST", body: JSON.stringify(body) }),
      updateArticle: (id: string, body: Record<string, unknown>) =>
        request<AdminCmsArticleItem>(`/api/v1/admin/cms/articles/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      transitionArticleStatus: (id: string, status: string, scheduledFor?: string) =>
        request<AdminCmsArticleItem>(`/api/v1/admin/cms/articles/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status, ...(scheduledFor ? { scheduledFor } : {}) }),
        }),
      previewMarkdown: (bodyMarkdown: string) =>
        request<{ sanitizedHtml: string; wordCount: number }>("/api/v1/admin/cms/preview", {
          method: "POST",
          body: JSON.stringify({ bodyMarkdown }),
        }),
      updateCmsService: (id: string, body: Record<string, unknown>) =>
        request<ServiceItem>(`/api/v1/admin/cms/services/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      updateCmsSolution: (id: string, body: Record<string, unknown>) =>
        request<SolutionItem>(`/api/v1/admin/cms/solutions/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      updateCmsIndustry: (id: string, body: Record<string, unknown>) =>
        request<IndustryItem>(`/api/v1/admin/cms/industries/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      updateCmsCaseStudy: (id: string, body: Record<string, unknown>) =>
        request<CaseStudyItem>(`/api/v1/admin/cms/case-studies/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      createFaq: (body: Record<string, unknown>) =>
        request<CmsFaqItem>("/api/v1/admin/cms/faqs", { method: "POST", body: JSON.stringify(body) }),
      updateFaq: (id: string, body: Record<string, unknown>) =>
        request<CmsFaqItem>(`/api/v1/admin/cms/faqs/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      registerCmsMedia: (body: Record<string, unknown>) =>
        request<CmsMediaAssetItem>("/api/v1/admin/cms/media", { method: "POST", body: JSON.stringify(body) }),
      getCmsRevisions: (entityType: string, entityId: string) =>
        request<CmsContentRevisionItem[]>(`/api/v1/admin/cms/revisions/${entityType}/${entityId}`),
      getGlobalAuditLogs: () => request<AuditLogRecord[]>("/api/v1/admin/audit-logs"),
      getGlobalAgentWorkflows: () => request<AdminAgentWorkflowsResponse>("/api/v1/admin/agent-workflows"),
      queryAuditLedger: (params?: {
        q?: string;
        eventType?: string;
        outcome?: string;
        severity?: string;
        organizationId?: string;
        actorEmail?: string;
        fromDate?: string;
        toDate?: string;
        page?: number;
        size?: number;
        alertPage?: number;
        alertSize?: number;
        alertStatus?: string;
      }) => {
        const sp = new URLSearchParams();
        if (params?.q) sp.set("q", params.q);
        if (params?.eventType) sp.set("eventType", params.eventType);
        if (params?.outcome) sp.set("outcome", params.outcome);
        if (params?.severity) sp.set("severity", params.severity);
        if (params?.organizationId) sp.set("organizationId", params.organizationId);
        if (params?.actorEmail) sp.set("actorEmail", params.actorEmail);
        if (params?.fromDate) sp.set("fromDate", params.fromDate);
        if (params?.toDate) sp.set("toDate", params.toDate);
        if (params?.page !== undefined) sp.set("page", String(params.page));
        if (params?.size !== undefined) sp.set("size", String(params.size));
        if (params?.alertPage !== undefined) sp.set("alertPage", String(params.alertPage));
        if (params?.alertSize !== undefined) sp.set("alertSize", String(params.alertSize));
        if (params?.alertStatus) sp.set("alertStatus", params.alertStatus);
        const qs = sp.toString();
        return request<AuditLedgerResponse>(`/api/v1/admin/audit-ledger${qs ? `?${qs}` : ""}`);
      },
      exportAuditLedgerJson: (params?: {
        q?: string;
        eventType?: string;
        outcome?: string;
        severity?: string;
        organizationId?: string;
        actorEmail?: string;
        fromDate?: string;
        toDate?: string;
      }) => {
        const sp = new URLSearchParams({ format: "json" });
        if (params?.q) sp.set("q", params.q);
        if (params?.eventType) sp.set("eventType", params.eventType);
        if (params?.outcome) sp.set("outcome", params.outcome);
        if (params?.severity) sp.set("severity", params.severity);
        if (params?.organizationId) sp.set("organizationId", params.organizationId);
        if (params?.actorEmail) sp.set("actorEmail", params.actorEmail);
        if (params?.fromDate) sp.set("fromDate", params.fromDate);
        if (params?.toDate) sp.set("toDate", params.toDate);
        return request<AuditLedgerExportResponse>(`/api/v1/admin/audit-ledger/export?${sp.toString()}`);
      },
      updateSecurityAlert: (id: string, status: string, resolutionNote?: string) =>
        request<SecurityAlertItem>(`/api/v1/admin/security-alerts/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status, ...(resolutionNote ? { resolutionNote } : {}) }),
        }),
      getDisposableEmailAudit: () => request<DisposableEmailAuditReport>("/api/v1/admin/security/disposable-email-audit"),
      refreshDisposableBlocklist: () =>
        request<DisposableEmailAuditReport["blocklistStatus"] & { refreshUpdated: boolean; refreshStatus: string }>(
          "/api/v1/admin/security/disposable-email-blocklist/refresh",
          { method: "POST" }
        ),
      getSystemConfig: () => request<AdminSystemConfigSummary>("/api/v1/admin/system-config"),
      refreshHealthProbes: () =>
        request<InfrastructureHealthCheckItem[]>("/api/v1/admin/system-config/health-refresh", { method: "POST" }),
      refreshSingleHealthProbe: (serviceName: string) =>
        request<InfrastructureHealthCheckItem>(
          `/api/v1/admin/system-config/health-refresh/${encodeURIComponent(serviceName)}`,
          { method: "POST" }
        ),
      getAdminAiSettings: (organizationId: string) =>
        request<Record<string, unknown>>(`/api/v1/admin/ai-settings?organizationId=${encodeURIComponent(organizationId)}`),
      saveAdminAiSettings: (body: {
        organizationId: string;
        provider: "OPENAI" | "GEMINI" | "ANTHROPIC" | "OPENAI_COMPATIBLE";
        model?: string;
        apiKey?: string;
        customEndpoint?: string;
        allowedFallbackProviders?: string[];
        isDefault?: boolean;
      }) =>
        request<Record<string, unknown>>("/api/v1/admin/ai-settings/byok", {
          method: "PUT",
          body: JSON.stringify(body),
        }),
      verifyAdminAiSettings: (organizationId: string) =>
        request<Record<string, unknown>>("/api/v1/admin/ai-settings/verify", {
          method: "POST",
          body: JSON.stringify({ organizationId }),
        }),
      deleteAdminAiSettings: (organizationId: string) =>
        request<Record<string, unknown>>(`/api/v1/admin/ai-settings?organizationId=${encodeURIComponent(organizationId)}`, {
          method: "DELETE",
        }),
      getAdminAiPolicy: (organizationId: string) =>
        request<Record<string, unknown>>(`/api/v1/admin/ai-settings/policy?organizationId=${encodeURIComponent(organizationId)}`),
      updateAdminAiPolicy: (body: Record<string, unknown> & { organizationId: string }) =>
        request<Record<string, unknown>>("/api/v1/admin/ai-settings/policy", {
          method: "PUT",
          body: JSON.stringify(body),
        }),
      getAdminAiUsage: (params?: { organizationId?: string; from?: string; to?: string; page?: number; size?: number }) => {
        const sp = new URLSearchParams();
        if (params?.organizationId) sp.set("organizationId", params.organizationId);
        if (params?.from) sp.set("from", params.from);
        if (params?.to) sp.set("to", params.to);
        if (params?.page !== undefined) sp.set("page", String(params.page));
        if (params?.size !== undefined) sp.set("size", String(params.size));
        const qs = sp.toString();
        return request<{
          totals: Record<string, number>;
          byProvider: Array<Record<string, string | number>>;
          events?: Array<Record<string, unknown>>;
          totalEvents?: number;
          page?: number;
          size?: number;
        }>(`/api/v1/admin/ai-usage${qs ? `?${qs}` : ""}`);
      },
      updateSystemConfig: (configKey: string, configValue: string, reason?: string) =>
        request<SystemConfigItem>(`/api/v1/admin/system-config/${encodeURIComponent(configKey)}`, {
          method: "PUT",
          body: JSON.stringify({ configValue, ...(reason ? { reason } : {}) }),
        }),
      rollbackSystemConfig: (configKey: string, historyId?: string, reason?: string) =>
        request<SystemConfigItem>(`/api/v1/admin/system-config/${encodeURIComponent(configKey)}/rollback`, {
          method: "POST",
          body: JSON.stringify({ ...(historyId ? { historyId } : {}), ...(reason ? { reason } : {}) }),
        }),
      getConfigHistory: (configKey?: string) =>
        request<ConfigurationChangeHistoryItem[]>(
          `/api/v1/admin/system-config/history${configKey ? `?configKey=${encodeURIComponent(configKey)}` : ""}`,
        ),
    },

    // CRM & Email Marketing (/api/v1/crm/**)
    crm: {
      getOverview: (params?: { rangeDays?: number; ownerEmail?: string }) => {
        const sp = new URLSearchParams();
        if (params?.rangeDays) sp.set("rangeDays", String(params.rangeDays));
        if (params?.ownerEmail) sp.set("ownerEmail", params.ownerEmail);
        const qs = sp.toString();
        return request<CrmOverviewResponse>(`/api/v1/crm/overview${qs ? `?${qs}` : ""}`);
      },
      search: (q: string) =>
        request<CrmSearchHit[]>(`/api/v1/crm/search?q=${encodeURIComponent(q)}`),
      getLeads: (params?: { q?: string; stage?: string; source?: string; priority?: string; owner?: string }) => {
        const sp = new URLSearchParams();
        if (params?.q) sp.set("q", params.q);
        if (params?.stage) sp.set("stage", params.stage);
        if (params?.source) sp.set("source", params.source);
        if (params?.priority) sp.set("priority", params.priority);
        if (params?.owner) sp.set("owner", params.owner);
        const qs = sp.toString();
        return request<CrmLeadItem[]>(`/api/v1/crm/leads${qs ? `?${qs}` : ""}`);
      },
      createLead: (body: Record<string, unknown>) =>
        request<CrmLeadItem>("/api/v1/crm/leads", { method: "POST", body: JSON.stringify(body) }),
      getLeadDetail: (id: string) =>
        request<{
          lead: CrmLeadItem;
          history: CrmLeadStatusHistoryItem[];
          activities: CrmActivityItem[];
          tasks: CrmTaskItem[];
          duplicateContact?: CrmContactItem | null;
          matchingCompany?: CrmCompanyItem | null;
        }>(`/api/v1/crm/leads/${id}`),
      updateLead: (id: string, body: Record<string, unknown>) =>
        request<CrmLeadItem>(`/api/v1/crm/leads/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      bulkUpdateLeads: (ids: string[], action: "STAGE" | "OWNER", value: string) =>
        request<{ updated: number }>("/api/v1/crm/leads/bulk", {
          method: "POST",
          body: JSON.stringify({ ids, action, value }),
        }),
      convertLead: (id: string, body?: Record<string, unknown>) =>
        request<CrmContactItem | { lead: CrmLeadItem; contact: CrmContactItem; company?: CrmCompanyItem | null; deal?: CrmDealItem | null }>(
          `/api/v1/crm/leads/${id}/convert`,
          body ? { method: "POST", body: JSON.stringify(body) } : { method: "POST" },
        ),
      importLeadsCsv: (csv: string) =>
        request<{ created: number; skippedDuplicates: number }>("/api/v1/crm/leads/import", {
          method: "POST",
          body: JSON.stringify({ csv }),
        }),
      exportLeadsCsvUrl: (params?: { q?: string; stage?: string; source?: string; priority?: string; owner?: string }) => {
        const sp = new URLSearchParams();
        if (params?.q) sp.set("q", params.q);
        if (params?.stage) sp.set("stage", params.stage);
        if (params?.source) sp.set("source", params.source);
        if (params?.priority) sp.set("priority", params.priority);
        if (params?.owner) sp.set("owner", params.owner);
        const qs = sp.toString();
        return `${activeBase}/api/v1/crm/leads/export${qs ? `?${qs}` : ""}`;
      },
      getDuplicates: () => request<CrmDuplicatesResponse>("/api/v1/crm/duplicates"),
      mergeCompanies: (primaryCompanyId: string, duplicateCompanyId: string) =>
        request<{ primaryCompany: CrmCompanyItem; archivedDuplicate: CrmCompanyItem; movedContacts: number; movedDeals: number; movedProposals: number }>(
          "/api/v1/crm/companies/merge",
          { method: "POST", body: JSON.stringify({ primaryCompanyId, duplicateCompanyId }) },
        ),
      getCompanies: (params?: { q?: string; industry?: string; relationshipStatus?: string; country?: string }) => {
        const sp = new URLSearchParams();
        if (params?.q) sp.set("q", params.q);
        if (params?.industry) sp.set("industry", params.industry);
        if (params?.relationshipStatus) sp.set("relationshipStatus", params.relationshipStatus);
        if (params?.country) sp.set("country", params.country);
        const qs = sp.toString();
        return request<CrmCompanyItem[]>(`/api/v1/crm/companies${qs ? `?${qs}` : ""}`);
      },
      getCompanyDetail: (id: string) =>
        request<{
          company: CrmCompanyItem;
          contacts: CrmContactItem[];
          leads: CrmLeadItem[];
          deals: CrmDealItem[];
          proposals: CrmProposalItem[];
          activities: CrmActivityItem[];
          tasks: CrmTaskItem[];
          auditLogs: AuditLogRecord[];
          stats: { contactsCount: number; dealsCount: number; openPipelineUsd: number; closedWonUsd: number };
        }>(`/api/v1/crm/companies/${id}`),
      createCompany: (body: Record<string, unknown>) =>
        request<CrmCompanyItem>("/api/v1/crm/companies", { method: "POST", body: JSON.stringify(body) }),
      updateCompany: (id: string, body: Record<string, unknown>) =>
        request<CrmCompanyItem>(`/api/v1/crm/companies/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getContacts: (params?: { q?: string; consentStatus?: string; suppressed?: boolean; lifecycleStage?: string; companyId?: string }) => {
        const sp = new URLSearchParams();
        if (params?.q) sp.set("q", params.q);
        if (params?.consentStatus) sp.set("consentStatus", params.consentStatus);
        if (params?.suppressed !== undefined) sp.set("suppressed", String(params.suppressed));
        if (params?.lifecycleStage) sp.set("lifecycleStage", params.lifecycleStage);
        if (params?.companyId) sp.set("companyId", params.companyId);
        const qs = sp.toString();
        return request<CrmContactItem[]>(`/api/v1/crm/contacts${qs ? `?${qs}` : ""}`);
      },
      getContactDetail: (id: string) =>
        request<{
          contact: CrmContactItem;
          company?: CrmCompanyItem | null;
          consentHistory: CrmContactConsentRecordItem[];
          activities: CrmActivityItem[];
          tasks: CrmTaskItem[];
          deals: CrmDealItem[];
        }>(`/api/v1/crm/contacts/${id}`),
      createContact: (body: Record<string, unknown>) =>
        request<CrmContactItem>("/api/v1/crm/contacts", { method: "POST", body: JSON.stringify(body) }),
      updateContact: (id: string, body: Record<string, unknown>) =>
        request<CrmContactItem>(`/api/v1/crm/contacts/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      updateContactConsent: (id: string, marketingConsent: boolean, details?: { consentSource?: string; policyVersion?: string; notes?: string }) =>
        request<CrmContactItem>(`/api/v1/crm/contacts/${id}/consent`, {
          method: "PATCH",
          body: JSON.stringify({ marketingConsent, ...(details || {}) }),
        }),
      importContactsCsv: (csv: string) =>
        request<{ created: number; skippedDuplicates: number }>("/api/v1/crm/contacts/import", {
          method: "POST",
          body: JSON.stringify({ csv }),
        }),
      exportContactsCsvUrl: (params?: { q?: string; consentStatus?: string; suppressed?: boolean; lifecycleStage?: string; companyId?: string }) => {
        const sp = new URLSearchParams();
        if (params?.q) sp.set("q", params.q);
        if (params?.consentStatus) sp.set("consentStatus", params.consentStatus);
        if (params?.suppressed !== undefined) sp.set("suppressed", String(params.suppressed));
        if (params?.lifecycleStage) sp.set("lifecycleStage", params.lifecycleStage);
        if (params?.companyId) sp.set("companyId", params.companyId);
        const qs = sp.toString();
        return `${activeBase}/api/v1/crm/contacts/export${qs ? `?${qs}` : ""}`;
      },
      getDeals: (params?: { q?: string; stage?: string; owner?: string; includeArchived?: boolean }) => {
        const sp = new URLSearchParams();
        if (params?.q) sp.set("q", params.q);
        if (params?.stage) sp.set("stage", params.stage);
        if (params?.owner) sp.set("owner", params.owner);
        if (params?.includeArchived) sp.set("includeArchived", "true");
        const qs = sp.toString();
        return request<CrmDealItem[]>(`/api/v1/crm/deals${qs ? `?${qs}` : ""}`);
      },
      getPipelineBoard: (owner?: string) =>
        request<CrmPipelineBoardResponse>(`/api/v1/crm/pipeline${owner ? `?owner=${encodeURIComponent(owner)}` : ""}`),
      getDealDetail: (id: string) =>
        request<{
          deal: CrmDealItem;
          stageHistory: CrmDealStageHistoryItem[];
          proposals: CrmProposalItem[];
          tasks: CrmTaskItem[];
          activities: CrmActivityItem[];
        }>(`/api/v1/crm/deals/${id}`),
      createDeal: (body: Record<string, unknown>) =>
        request<CrmDealItem>("/api/v1/crm/deals", { method: "POST", body: JSON.stringify(body) }),
      updateDeal: (id: string, body: Record<string, unknown>) =>
        request<CrmDealItem>(`/api/v1/crm/deals/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      updateDealStage: (id: string, stage: string, lostReason?: string) =>
        request<CrmDealItem>(`/api/v1/crm/deals/${id}/stage`, {
          method: "PATCH",
          body: JSON.stringify(lostReason ? { stage, lostReason } : { stage }),
        }),
      getTasks: (params?: { status?: string; priority?: string; assignee?: string; overdueOnly?: boolean }) => {
        const sp = new URLSearchParams();
        if (params?.status) sp.set("status", params.status);
        if (params?.priority) sp.set("priority", params.priority);
        if (params?.assignee) sp.set("assignee", params.assignee);
        if (params?.overdueOnly) sp.set("overdueOnly", "true");
        const qs = sp.toString();
        return request<CrmTaskItem[]>(`/api/v1/crm/tasks${qs ? `?${qs}` : ""}`);
      },
      createTask: (body: Record<string, unknown>) =>
        request<CrmTaskItem>("/api/v1/crm/tasks", { method: "POST", body: JSON.stringify(body) }),
      updateTask: (id: string, body: Record<string, unknown>) =>
        request<CrmTaskItem>(`/api/v1/crm/tasks/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      toggleTask: (id: string) => request<CrmTaskItem>(`/api/v1/crm/tasks/${id}/toggle`, { method: "PATCH" }),
      getTaskReminders: () => request<CrmTaskItem[]>("/api/v1/crm/tasks/reminders"),
      triggerTaskReminder: (id: string) =>
        request<CrmTaskItem>(`/api/v1/crm/tasks/${id}/remind`, { method: "POST" }),
      getActivities: (params?: { relatedType?: string; relatedId?: string; activityType?: string }) => {
        const sp = new URLSearchParams();
        if (params?.relatedType) sp.set("relatedType", params.relatedType);
        if (params?.relatedId) sp.set("relatedId", params.relatedId);
        if (params?.activityType) sp.set("activityType", params.activityType);
        const qs = sp.toString();
        return request<CrmActivityItem[]>(`/api/v1/crm/activities${qs ? `?${qs}` : ""}`);
      },
      createActivity: (body: { activityType: string; summary: string; relatedType?: string; relatedId?: string; relatedLabel?: string; notes?: string; outcome?: string }) =>
        request<CrmActivityItem>("/api/v1/crm/activities", { method: "POST", body: JSON.stringify(body) }),
      getProposals: (params?: { status?: string; dealId?: string; companyId?: string }) => {
        const sp = new URLSearchParams();
        if (params?.status) sp.set("status", params.status);
        if (params?.dealId) sp.set("dealId", params.dealId);
        if (params?.companyId) sp.set("companyId", params.companyId);
        const qs = sp.toString();
        return request<CrmProposalItem[]>(`/api/v1/crm/proposals${qs ? `?${qs}` : ""}`);
      },
      getProposalDetail: (id: string) =>
        request<{
          proposal: CrmProposalItem;
          versions: CrmProposalVersionItem[];
          deal?: CrmDealItem | null;
          company?: CrmCompanyItem | null;
          contact?: CrmContactItem | null;
        }>(`/api/v1/crm/proposals/${id}`),
      createProposal: (body: Record<string, unknown>) =>
        request<CrmProposalItem>("/api/v1/crm/proposals", { method: "POST", body: JSON.stringify(body) }),
      createProposalRevision: (id: string, body: Record<string, unknown>) =>
        request<CrmProposalItem>(`/api/v1/crm/proposals/${id}/revisions`, { method: "POST", body: JSON.stringify(body) }),
      updateProposalStatus: (id: string, status: string, rejectedReason?: string) =>
        request<CrmProposalItem>(`/api/v1/crm/proposals/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify(rejectedReason ? { status, rejectedReason } : { status }),
        }),
      approveProposal: (id: string) =>
        request<CrmProposalItem>(`/api/v1/crm/proposals/${id}/approve`, { method: "POST" }),
      generateProposalShareLink: (id: string) =>
        request<{ proposalId: string; shareToken: string; shareUrl: string }>(`/api/v1/crm/proposals/${id}/share-link`, {
          method: "POST",
        }),
      getProposalPdfUrl: (id: string) => `${activeBase}/api/v1/crm/proposals/${id}/pdf`,
      getReports: (params?: { rangeDays?: number; ownerEmail?: string }) => {
        const sp = new URLSearchParams();
        if (params?.rangeDays) sp.set("rangeDays", String(params.rangeDays));
        if (params?.ownerEmail) sp.set("ownerEmail", params.ownerEmail);
        const qs = sp.toString();
        return request<CrmReportsSummary>(`/api/v1/crm/reports${qs ? `?${qs}` : ""}`);
      },
      exportReportsCsvUrl: (params?: { rangeDays?: number; ownerEmail?: string }) => {
        const sp = new URLSearchParams();
        if (params?.rangeDays) sp.set("rangeDays", String(params.rangeDays));
        if (params?.ownerEmail) sp.set("ownerEmail", params.ownerEmail);
        const qs = sp.toString();
        return `${activeBase}/api/v1/crm/reports/export${qs ? `?${qs}` : ""}`;
      },
      getTemplates: () => request<EmailTemplateItem[]>("/api/v1/crm/email/templates"),
      createTemplate: (body: Record<string, unknown>) =>
        request<EmailTemplateItem>("/api/v1/crm/email/templates", { method: "POST", body: JSON.stringify(body) }),
      updateTemplate: (id: string, body: Record<string, unknown>) =>
        request<EmailTemplateItem>(`/api/v1/crm/email/templates/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getSegments: () => request<AudienceSegmentItem[]>("/api/v1/crm/email/segments"),
      createSegment: (body: Record<string, unknown>) =>
        request<AudienceSegmentItem>("/api/v1/crm/email/segments", { method: "POST", body: JSON.stringify(body) }),
      getSegmentRecipients: (id: string) =>
        request<CrmContactItem[]>(`/api/v1/crm/email/segments/${id}/recipients`),
      getCampaigns: () => request<EmailCampaignItem[]>("/api/v1/crm/email/campaigns"),
      createCampaign: (body: Record<string, unknown>) =>
        request<EmailCampaignItem>("/api/v1/crm/email/campaigns", { method: "POST", body: JSON.stringify(body) }),
      scheduleCampaign: (id: string, scheduledFor: string) =>
        request<EmailCampaignItem>(`/api/v1/crm/email/campaigns/${id}/schedule`, {
          method: "POST",
          body: JSON.stringify({ scheduledFor }),
        }),
      pauseCampaign: (id: string) =>
        request<EmailCampaignItem>(`/api/v1/crm/email/campaigns/${id}/pause`, { method: "POST" }),
      sendTestCampaign: (id: string, email: string) =>
        request<{ status: string; providerMessageId: string }>(`/api/v1/crm/email/campaigns/${id}/test`, {
          method: "POST",
          body: JSON.stringify({ email }),
        }),
      sendCampaign: (id: string) =>
        request<EmailCampaignItem>(`/api/v1/crm/email/campaigns/${id}/send`, { method: "POST" }),
      getCampaignDeliveries: (id: string) =>
        request<EmailDeliveryRecord[]>(`/api/v1/crm/email/campaigns/${id}/deliveries`),
      getDeliveryTimeline: (deliveryId: string) =>
        request<{ delivery: EmailDeliveryRecord; events: EmailDeliveryEventItem[] }>(
          `/api/v1/crm/email/deliveries/${deliveryId}/events`,
        ),
      getEmailDiagnostics: () =>
        request<CrmEmailDiagnosticsResponse>("/api/v1/crm/email/diagnostics"),
      retryFailedDeliveries: (id: string) =>
        request<EmailCampaignItem>(`/api/v1/crm/email/campaigns/${id}/retry-failed`, { method: "POST" }),
      recordBounce: (deliveryId: string, reason: string, complaint = false) =>
        request<EmailDeliveryRecord>(`/api/v1/crm/email/deliveries/${deliveryId}/bounce`, {
          method: "POST",
          body: JSON.stringify({ reason, complaint }),
        }),
      getSuppressions: () => request<EmailSuppressionItem[]>("/api/v1/crm/email/suppressions"),
      addSuppression: (email: string, reason: string) =>
        request<EmailSuppressionItem>("/api/v1/crm/email/suppressions", {
          method: "POST",
          body: JSON.stringify({ email, reason }),
        }),
    },
  };
}
