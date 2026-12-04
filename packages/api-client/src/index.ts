import type {
  AdminCmsSummary,
  AdminOrganizationSummary,
  AdminProjectItem,
  AdminSystemConfigSummary,
  AgentConfigItem,
  ArticleItem,
  AudienceSegmentItem,
  AuditLogRecord,
  AuthMessageResponse,
  AuthSessionItem,
  AutomationWorkflowItem,
  BillingSubscriptionItem,
  CaseStudyItem,
  CrmActivityItem,
  CrmCompanyItem,
  CrmContactItem,
  CrmDealItem,
  CrmLeadItem,
  CrmProposalItem,
  CrmReportsSummary,
  CrmTaskItem,
  CustomerAnalyticsSummary,
  CustomerOverviewStats,
  DocumentRecordItem,
  EmailCampaignItem,
  EmailDeliveryRecord,
  EmailSuppressionItem,
  EmailTemplateItem,
  IndustryItem,
  IntegrationConnectorItem,
  OnboardingProfile,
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
  UserProfile,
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

export function createRatvicApiClient(apiBaseUrl = "") {
  let activeBase = apiBaseUrl.replace(/\/$/, "");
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

    if (res.status === 401 && retryOn401 && !path.startsWith("/api/v1/auth/")) {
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

  return {
    setOrganizationId: (organizationId: string | null) => {
      activeOrganizationId = organizationId;
    },
    getOAuthUrl: (provider: "google" | "linkedin") => `${activeBase}/oauth2/authorization/${provider}`,
    getMe: () => request<UserProfile>("/api/v1/auth/me"),
    getSessions: () => request<AuthSessionItem[]>("/api/v1/auth/sessions"),
    revokeSession: (sessionId: string) =>
      request<AuthMessageResponse>(`/api/v1/auth/sessions/${sessionId}`, { method: "DELETE" }),
    revokeAllSessions: () =>
      request<{ status: string; revokedCount: number }>("/api/v1/auth/sessions/revoke-all", { method: "POST" }),
    login: (body: { email: string; password: string }) =>
      request<AuthMessageResponse>("/api/v1/auth/login", { method: "POST", body: JSON.stringify(body) }),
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

    // Customer App (/api/v1/app/**)
    app: {
      getOverview: (days?: number) =>
        request<CustomerOverviewStats>(days ? `/api/v1/app/overview?days=${days}` : "/api/v1/app/overview"),
      getAnalytics: () => request<CustomerAnalyticsSummary>("/api/v1/app/analytics"),
      getAgents: () => request<AgentConfigItem[]>("/api/v1/app/agents"),
      createAgent: (body: Record<string, unknown>) =>
        request<AgentConfigItem>("/api/v1/app/agents", { method: "POST", body: JSON.stringify(body) }),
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
      toggleAutomation: (id: string) =>
        request<AutomationWorkflowItem>(`/api/v1/app/automations/${id}/toggle`, { method: "PATCH" }),
      getIntegrations: () => request<IntegrationConnectorItem[]>("/api/v1/app/integrations"),
      createIntegration: (body: Record<string, unknown>) =>
        request<IntegrationConnectorItem>("/api/v1/app/integrations", { method: "POST", body: JSON.stringify(body) }),
      syncIntegration: (id: string) =>
        request<IntegrationConnectorItem>(`/api/v1/app/integrations/${id}/sync`, { method: "POST" }),
      getDocuments: () => request<DocumentRecordItem[]>("/api/v1/app/documents"),
      createDocument: (body: Record<string, unknown>) =>
        request<DocumentRecordItem>("/api/v1/app/documents", { method: "POST", body: JSON.stringify(body) }),
      updateDocument: (id: string, body: Record<string, unknown>) =>
        request<DocumentRecordItem>(`/api/v1/app/documents/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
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
      runReconciliation: (body: ReconcileRequest) =>
        request<ReconciliationRunRecord>("/api/v1/app/reconciliations", {
          method: "POST",
          body: JSON.stringify(body),
        }),
      decideApproval: (id: string, decision: "APPROVED" | "REJECTED", notes: string) =>
        request<ReconciliationRunRecord>(`/api/v1/app/approvals/${id}/decision`, {
          method: "POST",
          body: JSON.stringify({ decision, notes }),
        }),
      getAuditLogs: () => request<AuditLogRecord[]>("/api/v1/app/audit-logs"),
      getOrganizations: () => request<OrganizationSummary[]>("/api/v1/app/organizations"),
      createOrganization: (body: { name: string; industry?: string; companySize?: string; country?: string }) =>
        request<OrganizationSummary>("/api/v1/app/organizations", { method: "POST", body: JSON.stringify(body) }),
      getOrganization: () => request<OrganizationSummary>("/api/v1/app/organization"),
      updateOrganization: (body: { name?: string; industry?: string; companySize?: string; country?: string }) =>
        request<OrganizationSummary>("/api/v1/app/organization", { method: "PATCH", body: JSON.stringify(body) }),
      getMembers: () => request<OrganizationMemberItem[]>("/api/v1/app/members"),
      inviteMember: (body: { email: string; role: string }) =>
        request<OrganizationMemberItem>("/api/v1/app/members/invite", { method: "POST", body: JSON.stringify(body) }),
      updateMemberRole: (userId: string, role: string) =>
        request<OrganizationMemberItem>(`/api/v1/app/members/${userId}/role`, {
          method: "PATCH",
          body: JSON.stringify({ role }),
        }),
      removeMember: (userId: string) =>
        request<{ status: string; userId: string }>(`/api/v1/app/members/${userId}`, { method: "DELETE" }),
    },

    // Admin Console (/api/v1/admin/**)
    admin: {
      getOrganizations: () => request<AdminOrganizationSummary[]>("/api/v1/admin/organizations"),
      createOrganization: (body: { name: string; industry?: string; companySize?: string; country?: string }) =>
        request<AdminOrganizationSummary>("/api/v1/admin/organizations", { method: "POST", body: JSON.stringify(body) }),
      getUsers: () => request<UserProfile[]>("/api/v1/admin/users"),
      updateUserRoleAndStatus: (id: string, body: { role?: string; accountStatus?: string }) =>
        request<UserProfile>(`/api/v1/admin/users/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getProducts: () => request<PlatformProductItem[]>("/api/v1/admin/products"),
      createProduct: (body: { code: string; name: string; category: string; version: string; releaseStatus: string; defaultMonthlyUsd: number }) =>
        request<PlatformProductItem>("/api/v1/admin/products", { method: "POST", body: JSON.stringify(body) }),
      updateProductStatus: (id: string, releaseStatus: string) =>
        request<PlatformProductItem>(`/api/v1/admin/products/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ releaseStatus }),
        }),
      getGlobalAgents: () => request<AgentConfigItem[]>("/api/v1/admin/agents"),
      updateGlobalAgentStatus: (id: string, status: string) =>
        request<AgentConfigItem>(`/api/v1/admin/agents/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),
      disableAgentGlobally: (id: string) =>
        request<AgentConfigItem>(`/api/v1/admin/agents/${id}/emergency-disable`, { method: "POST" }),
      getGlobalIntegrations: () => request<IntegrationConnectorItem[]>("/api/v1/admin/integrations"),
      updateGlobalIntegrationStatus: (id: string, status: string) =>
        request<IntegrationConnectorItem>(`/api/v1/admin/integrations/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),
      getProjects: () => request<AdminProjectItem[]>("/api/v1/admin/projects"),
      createProject: (body: { organizationName: string; name: string; phase: string; status: string; ownerEmail: string }) =>
        request<AdminProjectItem>("/api/v1/admin/projects", { method: "POST", body: JSON.stringify(body) }),
      updateProject: (id: string, body: { status?: string; phase?: string }) =>
        request<AdminProjectItem>(`/api/v1/admin/projects/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getBillingSubscriptions: () => request<BillingSubscriptionItem[]>("/api/v1/admin/billing"),
      createBillingSubscription: (body: { organizationName: string; planTier: string; monthlyUsd: number; seatLimit: number; billingStatus: string }) =>
        request<BillingSubscriptionItem>("/api/v1/admin/billing", { method: "POST", body: JSON.stringify(body) }),
      updateBillingSubscription: (id: string, body: { billingStatus?: string; planTier?: string }) =>
        request<BillingSubscriptionItem>(`/api/v1/admin/billing/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
      getTickets: () => request<SupportTicketItem[]>("/api/v1/admin/tickets"),
      createTicket: (body: { organizationName: string; requesterEmail: string; subject: string; priority: string }) =>
        request<SupportTicketItem>("/api/v1/admin/tickets", { method: "POST", body: JSON.stringify(body) }),
      updateTicketStatus: (id: string, status: string) =>
        request<SupportTicketItem>(`/api/v1/admin/tickets/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),
      getCmsSummary: () => request<AdminCmsSummary>("/api/v1/admin/cms/summary"),
      publishArticle: (body: { title: string; category: string; excerpt: string; bodyMarkdown: string; readTimeMinutes: number }) =>
        request<ArticleItem>("/api/v1/admin/cms/articles", { method: "POST", body: JSON.stringify(body) }),
      getGlobalAuditLogs: () => request<AuditLogRecord[]>("/api/v1/admin/audit-logs"),
      getSystemConfig: () => request<AdminSystemConfigSummary>("/api/v1/admin/system-config"),
      updateSystemConfig: (configKey: string, configValue: string) =>
        request<SystemConfigItem>(`/api/v1/admin/system-config/${encodeURIComponent(configKey)}`, {
          method: "PUT",
          body: JSON.stringify({ configValue }),
        }),
    },

    // CRM & Email Marketing (/api/v1/crm/**)
    crm: {
      getLeads: () => request<CrmLeadItem[]>("/api/v1/crm/leads"),
      convertLead: (id: string) => request<CrmContactItem>(`/api/v1/crm/leads/${id}/convert`, { method: "POST" }),
      getCompanies: () => request<CrmCompanyItem[]>("/api/v1/crm/companies"),
      createCompany: (body: Record<string, unknown>) =>
        request<CrmCompanyItem>("/api/v1/crm/companies", { method: "POST", body: JSON.stringify(body) }),
      getContacts: () => request<CrmContactItem[]>("/api/v1/crm/contacts"),
      createContact: (body: Record<string, unknown>) =>
        request<CrmContactItem>("/api/v1/crm/contacts", { method: "POST", body: JSON.stringify(body) }),
      updateContactConsent: (id: string, marketingConsent: boolean) =>
        request<CrmContactItem>(`/api/v1/crm/contacts/${id}/consent`, {
          method: "PATCH",
          body: JSON.stringify({ marketingConsent }),
        }),
      getDeals: () => request<CrmDealItem[]>("/api/v1/crm/deals"),
      createDeal: (body: Record<string, unknown>) =>
        request<CrmDealItem>("/api/v1/crm/deals", { method: "POST", body: JSON.stringify(body) }),
      updateDealStage: (id: string, stage: string) =>
        request<CrmDealItem>(`/api/v1/crm/deals/${id}/stage`, {
          method: "PATCH",
          body: JSON.stringify({ stage }),
        }),
      getTasks: () => request<CrmTaskItem[]>("/api/v1/crm/tasks"),
      createTask: (body: Record<string, unknown>) =>
        request<CrmTaskItem>("/api/v1/crm/tasks", { method: "POST", body: JSON.stringify(body) }),
      toggleTask: (id: string) => request<CrmTaskItem>(`/api/v1/crm/tasks/${id}/toggle`, { method: "PATCH" }),
      getActivities: () => request<CrmActivityItem[]>("/api/v1/crm/activities"),
      createActivity: (body: { activityType: string; summary: string; relatedId?: string }) =>
        request<CrmActivityItem>("/api/v1/crm/activities", { method: "POST", body: JSON.stringify(body) }),
      getProposals: () => request<CrmProposalItem[]>("/api/v1/crm/proposals"),
      createProposal: (body: { dealId?: string; title: string; totalValueUsd: number; status?: string }) =>
        request<CrmProposalItem>("/api/v1/crm/proposals", { method: "POST", body: JSON.stringify(body) }),
      updateProposalStatus: (id: string, status: string) =>
        request<CrmProposalItem>(`/api/v1/crm/proposals/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        }),
      getReports: () => request<CrmReportsSummary>("/api/v1/crm/reports"),
      getTemplates: () => request<EmailTemplateItem[]>("/api/v1/crm/email/templates"),
      createTemplate: (body: Record<string, unknown>) =>
        request<EmailTemplateItem>("/api/v1/crm/email/templates", { method: "POST", body: JSON.stringify(body) }),
      getSegments: () => request<AudienceSegmentItem[]>("/api/v1/crm/email/segments"),
      createSegment: (body: { name: string; filterDescription: string }) =>
        request<AudienceSegmentItem>("/api/v1/crm/email/segments", { method: "POST", body: JSON.stringify(body) }),
      getCampaigns: () => request<EmailCampaignItem[]>("/api/v1/crm/email/campaigns"),
      createCampaign: (body: Record<string, unknown>) =>
        request<EmailCampaignItem>("/api/v1/crm/email/campaigns", { method: "POST", body: JSON.stringify(body) }),
      scheduleCampaign: (id: string, scheduledFor: string) =>
        request<EmailCampaignItem>(`/api/v1/crm/email/campaigns/${id}/schedule`, {
          method: "POST",
          body: JSON.stringify({ scheduledFor }),
        }),
      sendCampaign: (id: string) =>
        request<EmailCampaignItem>(`/api/v1/crm/email/campaigns/${id}/send`, { method: "POST" }),
      getCampaignDeliveries: (id: string) =>
        request<EmailDeliveryRecord[]>(`/api/v1/crm/email/campaigns/${id}/deliveries`),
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
