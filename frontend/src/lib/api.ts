import type {
  ArticleItem,
  AuthMessageResponse,
  CaseStudyItem,
  IndustryItem,
  OnboardingProfile,
  ReconcileRequest,
  ReconcileResponse,
  ServiceItem,
  SolutionItem,
  UserProfile,
} from "../types/api";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
export const DASHBOARD_URL = import.meta.env.VITE_DASHBOARD_URL || "https://app.ratvic.in";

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

let refreshPromise: Promise<boolean> | null = null;

async function attemptSessionRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/api/v1/auth/refresh`, {
      method: "POST",
      credentials: "include",
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });

  if (response.status === 401 && retryOn401 && !path.startsWith("/api/v1/auth/")) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      return apiRequest<T>(path, options, false);
    }
  }

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.code || "REQUEST_FAILED",
      payload?.message || "Request failed.",
      payload?.fieldErrors
    );
  }

  return payload as T;
}

export const api = {
  getOAuthUrl: (provider: "google" | "linkedin") => `${API_BASE}/oauth2/authorization/${provider}`,

  getMe: () => apiRequest<UserProfile>("/api/v1/auth/me", { method: "GET" }),

  signup: (body: {
    fullName: string;
    email: string;
    password: string;
    companyName?: string;
    jobTitle?: string;
  }) =>
    apiRequest<AuthMessageResponse>("/api/v1/auth/signup", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    apiRequest<AuthMessageResponse>("/api/v1/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  verifyOtp: (body: { email: string; otpCode: string }) =>
    apiRequest<AuthMessageResponse>("/api/v1/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  verifyEmailToken: (token: string) =>
    apiRequest<AuthMessageResponse>("/api/v1/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    }),

  resendOtp: (email: string) =>
    apiRequest<AuthMessageResponse>("/api/v1/auth/resend-otp", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  forgotPassword: (email: string) =>
    apiRequest<AuthMessageResponse>("/api/v1/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  resetPassword: (body: { token: string; newPassword: string }) =>
    apiRequest<AuthMessageResponse>("/api/v1/auth/reset-password", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  logout: () => apiRequest<AuthMessageResponse>("/api/v1/auth/logout", { method: "POST" }),

  getOnboarding: () => apiRequest<OnboardingProfile>("/api/v1/onboarding", { method: "GET" }),

  saveOnboarding: (body: {
    companyName?: string;
    industry?: string;
    teamSize?: string;
    primaryUseCase?: string;
    erpSystems?: string[];
    deploymentPreference?: string;
    complianceRequirements?: string[];
    skip: boolean;
  }) =>
    apiRequest<OnboardingProfile>("/api/v1/onboarding", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getServices: () => apiRequest<ServiceItem[]>("/api/v1/public/services"),
  getService: (slug: string) => apiRequest<ServiceItem>(`/api/v1/public/services/${slug}`),
  getSolutions: () => apiRequest<SolutionItem[]>("/api/v1/public/solutions"),
  getSolution: (slug: string) => apiRequest<SolutionItem>(`/api/v1/public/solutions/${slug}`),
  getIndustries: () => apiRequest<IndustryItem[]>("/api/v1/public/industries"),
  getIndustry: (slug: string) => apiRequest<IndustryItem>(`/api/v1/public/industries/${slug}`),
  getCaseStudies: () => apiRequest<CaseStudyItem[]>("/api/v1/public/case-studies"),
  getCaseStudy: (slug: string) => apiRequest<CaseStudyItem>(`/api/v1/public/case-studies/${slug}`),
  getArticles: (category?: string) =>
    apiRequest<ArticleItem[]>(
      category && category !== "All"
        ? `/api/v1/public/articles?category=${encodeURIComponent(category)}`
        : "/api/v1/public/articles"
    ),
  getArticle: (slug: string) => apiRequest<ArticleItem>(`/api/v1/public/articles/${slug}`),

  submitContact: (body: {
    fullName: string;
    workEmail: string;
    companyName: string;
    phone?: string;
    topic: string;
    message: string;
    sourcePage?: string;
  }) =>
    apiRequest<{ id: string; status: string; message: string; submittedAt: string }>(
      "/api/v1/public/contact",
      { method: "POST", body: JSON.stringify(body) }
    ),

  submitConsultation: (body: {
    fullName: string;
    workEmail: string;
    companyName: string;
    roleTitle?: string;
    industry: string;
    preferredDate: string;
    preferredTimeSlot: string;
    timezone: string;
    focusArea: string;
    erpStack?: string;
    notes?: string;
  }) =>
    apiRequest<{ id: string; status: string; message: string; submittedAt: string }>(
      "/api/v1/public/consultations",
      { method: "POST", body: JSON.stringify(body) }
    ),

  reconcilePreview: (body: ReconcileRequest) =>
    apiRequest<ReconcileResponse>("/api/v1/public/reconcile-preview", {
      method: "POST",
      body: JSON.stringify(body),
    }),
};
