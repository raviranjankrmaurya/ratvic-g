import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "./context/AuthContext";
import { ToastProvider } from "./context/ToastContext";
import { ToastContainer } from "./components/ui/ToastContainer";
import { PageDetailSkeleton } from "./components/ui/Skeleton";
import { DASHBOARD_URL } from "./lib/api";

const CustomerPortalApp = lazy(() => import("../../apps/customer-app/src/App"));
const AdminConsoleApp = lazy(() => import("../../apps/admin-console/src/App"));
const CrmPortalApp = lazy(() => import("../../apps/crm/src/App"));

const HomePage = lazy(() => import("./pages/HomePage"));
const AboutPage = lazy(() => import("./pages/AboutPage"));
const ServicesPage = lazy(() => import("./pages/ServicesPage"));
const ServiceDetailPage = lazy(() => import("./pages/ServiceDetailPage"));
const SolutionsPage = lazy(() => import("./pages/SolutionsPage"));
const ReconciliationSolutionPage = lazy(() => import("./pages/ReconciliationSolutionPage"));
const IndustriesPage = lazy(() => import("./pages/IndustriesPage"));
const IndustryDetailPage = lazy(() => import("./pages/IndustryDetailPage"));
const CaseStudiesPage = lazy(() => import("./pages/CaseStudiesPage"));
const CaseStudyDetailPage = lazy(() => import("./pages/CaseStudyDetailPage"));
const InsightsPage = lazy(() => import("./pages/InsightsPage"));
const ArticleDetailPage = lazy(() => import("./pages/ArticleDetailPage"));
const ContactPage = lazy(() => import("./pages/ContactPage"));
const BookConsultationPage = lazy(() => import("./pages/BookConsultationPage"));
const LegalPage = lazy(() => import("./pages/LegalPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

const LoginPage = lazy(() => import("./pages/auth/LoginPage"));
const SignUpPage = lazy(() => import("./pages/auth/SignUpPage"));
const VerifyEmailPage = lazy(() => import("./pages/auth/VerifyEmailPage"));
const VerificationSuccessPage = lazy(() => import("./pages/auth/VerificationSuccessPage"));
const ForgotPasswordPage = lazy(() => import("./pages/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("./pages/auth/ResetPasswordPage"));
const AccountPendingPage = lazy(() => import("./pages/auth/AccountPendingPage"));
const AuthErrorPage = lazy(() => import("./pages/auth/AuthErrorPage"));
const OnboardingPage = lazy(() => import("./pages/auth/OnboardingPage"));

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

export default function App() {
  const portalMode = resolvePortalMode();

  if (portalMode === "customer") {
    return (
      <Suspense fallback={<RouteFallback />}>
        <CustomerPortalApp />
      </Suspense>
    );
  }
  if (portalMode === "admin") {
    return (
      <Suspense fallback={<RouteFallback />}>
        <AdminConsoleApp />
      </Suspense>
    );
  }
  if (portalMode === "crm") {
    return (
      <Suspense fallback={<RouteFallback />}>
        <CrmPortalApp />
      </Suspense>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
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

                  <Route path="/industries" element={<IndustriesPage />} />
                  <Route
                    path="/industries/manufacturing"
                    element={<IndustryDetailPage fixedSlug="manufacturing" />}
                  />
                  <Route
                    path="/industries/export-supply-chain"
                    element={<IndustryDetailPage fixedSlug="export-supply-chain" />}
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
    </MotionConfig>
  );
}
