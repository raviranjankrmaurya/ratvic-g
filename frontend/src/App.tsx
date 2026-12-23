// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Component, Suspense, lazy, useEffect, type ComponentType, type ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ToastContainer } from "./components/ui/ToastContainer";
import { PageDetailSkeleton } from "./components/ui/Skeleton";
import { useSystemThemeSync } from "../../packages/ui/src";
import { DASHBOARD_URL } from "./lib/api";
import HomePage from "./pages/HomePage";

const LoginPage = lazyWithRetry(() => import("./pages/auth/LoginPage"));
const SignUpPage = lazyWithRetry(() => import("./pages/auth/SignUpPage"));
const VerifyEmailPage = lazyWithRetry(() => import("./pages/auth/VerifyEmailPage"));
const VerificationSuccessPage = lazyWithRetry(() => import("./pages/auth/VerificationSuccessPage"));
const ForgotPasswordPage = lazyWithRetry(() => import("./pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazyWithRetry(() => import("./pages/auth/ResetPasswordPage"));
const AccountPendingPage = lazyWithRetry(() => import("./pages/auth/AccountPendingPage"));
const AuthErrorPage = lazyWithRetry(() => import("./pages/auth/AuthErrorPage"));
const OnboardingPage = lazyWithRetry(() => import("./pages/auth/OnboardingPage"));

const CHUNK_RELOAD_KEY = "ratvic_chunk_reloaded";

function lazyWithRetry<P extends object>(importer: () => Promise<{ default: ComponentType<P> }>) {
  return lazy(async () => {
    try {
      const mod = await importer();
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      }
      return mod;
    } catch (err) {
      if (typeof window !== "undefined") {
        const alreadyReloaded = window.sessionStorage.getItem(CHUNK_RELOAD_KEY);
        if (!alreadyReloaded) {
          window.sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
          window.location.reload();
          return new Promise<{ default: ComponentType<P> }>(() => {});
        }
      }
      throw err;
    }
  });
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#0B0F14] px-4 text-[#E8EDF2]">
          <div className="w-full max-w-md space-y-4 border border-[#26313B] bg-[#141A20] p-6">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
              RATVIC RECOVERY
            </p>
            <h1 className="text-lg font-semibold text-[#E8EDF2]">Page update required</h1>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              A newer version of the application was deployed or a view failed to load. Reload to
              continue cleanly.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="flex-1 border border-[#007A74] bg-[#007A74] px-4 py-2 text-xs font-medium text-[#E8EDF2]"
              >
                Reload Page
              </button>
              <a
                href="/"
                className="border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs font-medium text-[#E8EDF2]"
              >
                Home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const CustomerPortalApp = lazyWithRetry(() => import("../../apps/customer-app/src/App"));
const AdminConsoleApp = lazyWithRetry(() => import("../../apps/admin-console/src/App"));
const CrmPortalApp = lazyWithRetry(() => import("../../apps/crm/src/App"));

const AboutPage = lazyWithRetry(() => import("./pages/AboutPage"));
const ServicesPage = lazyWithRetry(() => import("./pages/ServicesPage"));
const ServiceDetailPage = lazyWithRetry(() => import("./pages/ServiceDetailPage"));
const SolutionsPage = lazyWithRetry(() => import("./pages/SolutionsPage"));
const SolutionDetailPage = lazyWithRetry(() => import("./pages/SolutionDetailPage"));
const ReconciliationSolutionPage = lazyWithRetry(() => import("./pages/ReconciliationSolutionPage"));
const IndustriesPage = lazyWithRetry(() => import("./pages/IndustriesPage"));
const IndustryDetailPage = lazyWithRetry(() => import("./pages/IndustryDetailPage"));
const CaseStudiesPage = lazyWithRetry(() => import("./pages/CaseStudiesPage"));
const CaseStudyDetailPage = lazyWithRetry(() => import("./pages/CaseStudyDetailPage"));
const InsightsPage = lazyWithRetry(() => import("./pages/InsightsPage"));
const ArticleDetailPage = lazyWithRetry(() => import("./pages/ArticleDetailPage"));
const ContactPage = lazyWithRetry(() => import("./pages/ContactPage"));
const BookConsultationPage = lazyWithRetry(() => import("./pages/BookConsultationPage"));
const LegalPage = lazyWithRetry(() => import("./pages/LegalPage"));
const NotFoundPage = lazyWithRetry(() => import("./pages/NotFoundPage"));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function RouteFallback() {
  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E8EDF2]">
      <PageDetailSkeleton />
    </div>
  );
}

function DashboardPortalRedirect() {
  useEffect(() => {
    if (typeof window !== "undefined" && !window.location.hostname.toLowerCase().startsWith("app.")) {
      window.location.replace(DASHBOARD_URL);
    }
  }, []);
  return <RouteFallback />;
}

function resolvePortalMode(): "customer" | "admin" | "crm" | "website" {
  if (typeof window === "undefined") {
    return "website";
  }
  const host = window.location.hostname.toLowerCase();
  if (host.startsWith("app.")) return "customer";
  if (host.startsWith("console.")) return "admin";
  if (host.startsWith("crm.")) return "crm";
  return "website";
}

function PortalNoIndexEffect() {
  useEffect(() => {
    const robots = document.querySelector('meta[name="robots"]');
    if (robots) {
      robots.setAttribute("content", "noindex, nofollow");
    }
    document.querySelector('link[rel="canonical"]')?.remove();
  }, []);
  return null;
}

export default function App() {
  useSystemThemeSync();
  const portalMode = resolvePortalMode();

  if (portalMode === "customer") {
    return (
      <AppErrorBoundary>
        <PortalNoIndexEffect />
        <Suspense fallback={<RouteFallback />}>
          <CustomerPortalApp />
        </Suspense>
      </AppErrorBoundary>
    );
  }
  if (portalMode === "admin") {
    return (
      <AppErrorBoundary>
        <PortalNoIndexEffect />
        <Suspense fallback={<RouteFallback />}>
          <AdminConsoleApp />
        </Suspense>
      </AppErrorBoundary>
    );
  }
  if (portalMode === "crm") {
    return (
      <AppErrorBoundary>
        <PortalNoIndexEffect />
        <Suspense fallback={<RouteFallback />}>
          <CrmPortalApp />
        </Suspense>
      </AppErrorBoundary>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AppErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <Suspense fallback={<RouteFallback />}>
                  <Routes>
                  {/* Public Routes (20) */}
                  <Route path="/" element={<HomePage />} />
                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/services" element={<ServicesPage />} />
                  <Route
                    path="/services/artificial-intelligence"
                    element={<ServiceDetailPage fixedSlug="artificial-intelligence" />}
                  />
                  <Route
                    path="/services/ai-agent-development"
                    element={<ServiceDetailPage fixedSlug="ai-agent-development" />}
                  />
                  <Route
                    path="/services/business-process-automation"
                    element={<ServiceDetailPage fixedSlug="business-process-automation" />}
                  />
                  <Route
                    path="/services/ai-integration"
                    element={<ServiceDetailPage fixedSlug="ai-integration" />}
                  />
                  <Route
                    path="/services/software-engineering"
                    element={<ServiceDetailPage fixedSlug="software-engineering" />}
                  />
                  <Route
                    path="/services/document-intelligence"
                    element={<ServiceDetailPage fixedSlug="document-intelligence" />}
                  />
                  <Route
                    path="/services/ai-governance-operations"
                    element={<ServiceDetailPage fixedSlug="ai-governance-operations" />}
                  />
                  <Route path="/services/:slug" element={<ServiceDetailPage />} />

                  <Route path="/solutions" element={<SolutionsPage />} />
                  <Route
                    path="/solutions/invoice-po-reconciliation"
                    element={<ReconciliationSolutionPage />}
                  />
                  <Route
                    path="/solutions/document-processing"
                    element={<SolutionDetailPage fixedSlug="document-processing" />}
                  />
                  <Route
                    path="/solutions/approval-workflows"
                    element={<SolutionDetailPage fixedSlug="approval-workflows" />}
                  />
                  <Route
                    path="/solutions/enterprise-workflow-automation"
                    element={<SolutionDetailPage fixedSlug="enterprise-workflow-automation" />}
                  />
                  <Route path="/solutions/:slug" element={<SolutionDetailPage />} />

                  <Route path="/industries" element={<IndustriesPage />} />
                  <Route
                    path="/industries/manufacturing"
                    element={<IndustryDetailPage fixedSlug="manufacturing" />}
                  />
                  <Route
                    path="/industries/export-supply-chain"
                    element={<IndustryDetailPage fixedSlug="export-supply-chain" />}
                  />
                  <Route
                    path="/industries/financial-operations"
                    element={<IndustryDetailPage fixedSlug="financial-operations" />}
                  />
                  <Route
                    path="/industries/logistics"
                    element={<IndustryDetailPage fixedSlug="logistics" />}
                  />
                  <Route
                    path="/industries/professional-services"
                    element={<IndustryDetailPage fixedSlug="professional-services" />}
                  />
                  <Route path="/industries/:slug" element={<IndustryDetailPage />} />

                  <Route path="/case-studies" element={<CaseStudiesPage />} />
                  <Route path="/case-studies/:slug" element={<CaseStudyDetailPage />} />

                  <Route path="/insights" element={<InsightsPage />} />
                  <Route path="/insights/:slug" element={<ArticleDetailPage />} />

                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/book-consultation" element={<BookConsultationPage />} />

                  {/* Auth & Onboarding Routes (9) */}
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignUpPage />} />
                  <Route path="/verify-email" element={<VerifyEmailPage />} />
                  <Route path="/verification-success" element={<VerificationSuccessPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/account-pending" element={<AccountPendingPage />} />
                  <Route path="/auth-error" element={<AuthErrorPage />} />
                  <Route path="/onboarding" element={<OnboardingPage />} />
                  <Route path="/dashboard/*" element={<DashboardPortalRedirect />} />
                  <Route path="/dashboard" element={<DashboardPortalRedirect />} />

                  {/* Legal Routes (3) */}
                  <Route path="/legal/privacy-policy" element={<LegalPage kind="privacy" />} />
                  <Route path="/legal/terms" element={<LegalPage kind="terms" />} />
                  <Route path="/legal/cookie-policy" element={<LegalPage kind="cookies" />} />

                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </Suspense>
              <ToastContainer />
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </QueryClientProvider>
    </AppErrorBoundary>
    </MotionConfig>
  );
}
