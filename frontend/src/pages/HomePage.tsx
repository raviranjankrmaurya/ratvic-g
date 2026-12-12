import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import {
  Accordion,
  ArticleCard,
  CTASection,
  CaseStudyCard,
  DashboardPreview,
  Hero,
  IndustryCard,
  LogoCloud,
  SectionHeading,
  StaggerGroup,
  StaggerItem,
  WorkflowVisualization,
} from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { api } from "../lib/api";
import { useSeo } from "../lib/seo";
import {
  FALLBACK_ARTICLES,
  FALLBACK_CASE_STUDIES,
  FALLBACK_INDUSTRIES,
  FALLBACK_SERVICES,
} from "../data/catalogFallback";

const CAPABILITIES = [
  {
    code: "01",
    title: "Artificial Intelligence",
    category: "Core Intelligence",
    summary: "Structured extraction, classification, and reasoning integrated cleanly with deterministic verification.",
    to: "/services/artificial-intelligence",
  },
  {
    code: "02",
    title: "AI Agent Development",
    category: "Autonomous Systems",
    summary: "Task-bounded agents with typed tool allowlists, spend caps, and mandatory human approval gates.",
    to: "/services/ai-agent-development",
  },
  {
    code: "03",
    title: "Business Process Automation",
    category: "Workflow Engines",
    summary: "Event-driven workflows replacing fragile spreadsheets across finance, procurement, and operations.",
    to: "/services/business-process-automation",
  },
  {
    code: "04",
    title: "Enterprise Integrations",
    category: "ERP & API Adapters",
    summary: "Resilient connectors bridging LLMs, OCR pipelines, SAP, Oracle NetSuite, and internal ledgers.",
    to: "/services/ai-integration",
  },
  {
    code: "05",
    title: "Document Intelligence",
    category: "Extraction Pipelines",
    summary: "Layout-aware parsing and line-item verification for commercial invoices, POs, and packing lists.",
    to: "/services/document-intelligence",
  },
  {
    code: "06",
    title: "Software Engineering",
    category: "Systems Engineering",
    summary: "Production platforms engineered in Java 21 Spring Boot, Rust, PostgreSQL, and TypeScript.",
    to: "/services/software-engineering",
  },
  {
    code: "07",
    title: "AI Governance",
    category: "Control Plane",
    summary: "Policy-as-code guardrails, SHA-256 audit digests, RBAC isolation, and emergency kill-switches.",
    to: "/services/ai-governance-operations",
  },
];

const RECONCILIATION_FLOW = [
  { id: "po", label: "Purchase Order", detail: "Canonical PO lines fetched from ERP." },
  { id: "inv", label: "Invoice", detail: "Vendor invoice ingested securely." },
  { id: "ext", label: "AI Extraction", detail: "SKUs & taxes normalized to JSON." },
  { id: "mat", label: "Matching Engine", detail: "Rust fixed-point decimal check." },
  { id: "exc", label: "Exception Detection", detail: "Price, qty & tax delta flagged." },
  { id: "app", label: "Human Approval", detail: "Signed release with SHA-256 digest." },
];

const WHY_RATVIC = [
  { title: "Engineering-led execution", desc: "Built by systems engineers in Java, Rust, and TypeScript—never fragile no-code glue." },
  { title: "Business-first problem solving", desc: "Focused on measurable cycle-time reduction and error elimination in real operations." },
  { title: "Secure AI implementation", desc: "Organization-scoped RLS, HttpOnly cookie auth, prompt guards, and tool allowlists." },
  { title: "Human-controlled automation", desc: "Financial commitments and high-impact exceptions always route to human approvers." },
  { title: "Measurable operational outcomes", desc: "Every workflow emits structured telemetry, exception rates, and audit transcripts." },
  { title: "Continuous improvement", desc: "Evaluation regression harnesses and policy updates keep accuracy aligned over time." },
];

const TECH_STACK = [
  { name: "Java 21 / Spring Boot", category: "Transactional API" },
  { name: "Rust / Axum", category: "Deterministic Engine" },
  { name: "PostgreSQL + RLS", category: "Tenant Isolation" },
  { name: "React / TypeScript", category: "Operations UI" },
  { name: "Custom ERP Adapters", category: "REST & Webhook Bridges" },
  { name: "Resend API", category: "Verified Delivery" },
];

const GOVERNANCE_FAQ = [
  {
    id: "g1",
    title: "How does RATVIC prevent LLM hallucination in financial calculations?",
    content:
      "AI models only normalize unstructured invoice text into JSON. All line-item multiplication, tax checks, and tolerance decisions execute inside our Rust fixed-point decimal engine using rust_decimal.",
  },
  {
    id: "g2",
    title: "Are customer workspaces isolated in PostgreSQL?",
    content:
      "Yes. Every customer query resolves the authenticated user's organization membership and binds app.current_org_id on PostgreSQL transactions enforced by Row-Level Security policies.",
  },
  {
    id: "g3",
    title: "Can automated workflows release vendor payments autonomously?",
    content:
      "Never. Variance exceptions route to HOLD_FOR_HUMAN_APPROVAL, and even exact matches are recorded with SHA-256 audit digests requiring authorized human sign-off before ERP posting.",
  },
];

export default function HomePage() {
  useSeo({
    title: "RATVIC — Intelligence that moves business forward",
    description:
      "We design, integrate, and operate intelligent systems that help businesses automate operations, connect workflows, and scale with confidence.",
    path: "/",
    jsonLd: {
      "@type": "FAQPage",
      mainEntity: GOVERNANCE_FAQ.map((faq) => ({
        "@type": "Question",
        name: faq.title,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.content,
        },
      })),
    },
  });

  // Defer optional background CMS revalidation after initial LCP paint so initial homepage load makes zero API calls
  const [cmsSyncReady, setCmsSyncReady] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setCmsSyncReady(true), 1800);
    return () => window.clearTimeout(timer);
  }, []);

  useQuery({
    queryKey: ["public", "services"],
    queryFn: api.getServices,
    enabled: cmsSyncReady,
    placeholderData: FALLBACK_SERVICES,
    staleTime: 300_000,
  });

  const { data: apiIndustries } = useQuery({
    queryKey: ["public", "industries"],
    queryFn: api.getIndustries,
    enabled: cmsSyncReady,
    placeholderData: FALLBACK_INDUSTRIES,
    staleTime: 300_000,
  });

  const industries =
    apiIndustries && apiIndustries.length >= 5 ? apiIndustries : FALLBACK_INDUSTRIES;

  const { data: caseStudies = FALLBACK_CASE_STUDIES } = useQuery({
    queryKey: ["public", "case-studies"],
    queryFn: api.getCaseStudies,
    enabled: cmsSyncReady,
    placeholderData: FALLBACK_CASE_STUDIES,
    staleTime: 300_000,
  });

  const { data: articles = FALLBACK_ARTICLES } = useQuery({
    queryKey: ["public", "articles"],
    queryFn: () => api.getArticles(),
    enabled: cmsSyncReady,
    placeholderData: FALLBACK_ARTICLES,
    staleTime: 300_000,
  });

  return (
    <PublicLayout>
      {/* 1. Hero Section */}
      <Hero
        eyebrow="GOVERNED AI OPERATIONS INFRASTRUCTURE"
        headline="Intelligence that moves business forward."
        supportingText="We design, integrate, and operate intelligent systems that help businesses automate operations, connect workflows, and scale with confidence."
        primaryAction={
          <Link
            to="/solutions"
            className="inline-flex min-h-[44px] items-center gap-2 border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
          >
            Explore Solutions <ArrowRight className="h-4 w-4" />
          </Link>
        }
        secondaryAction={
          <Link
            to="/book-consultation"
            className="inline-flex min-h-[44px] items-center gap-2 border border-[#26313B] bg-[#141A20] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
          >
            Book a Consultation
          </Link>
        }
        visualSlot={
          <DashboardPreview
            title="RATVIC OPERATIONS CONTROL PLANE"
            subtitle="Build. Integrate. Automate. Govern."
          >
            <img
              src="/assets/images/hero-enterprise-technology.webp"
              srcSet="/assets/images/hero-enterprise-technology-400.webp 400w, /assets/images/hero-enterprise-technology.webp 800w"
              sizes="(max-width: 1023px) 92vw, 560px"
              alt="RATVIC enterprise AI operations dashboard and deterministic workflow pipeline"
              width={800}
              height={450}
              loading="eager"
              decoding="sync"
              fetchPriority="high"
              className="aspect-video h-auto w-full border border-[#26313B] object-cover"
            />
            <div className="mt-3 grid grid-cols-1 gap-2 font-mono text-[11px] sm:grid-cols-3">
              <div className="border border-[#26313B] bg-[#0B0F14] p-2.5">
                <span className="text-[#94A3B8]">POLICY GATE</span>
                <p className="mt-1 text-[#3DDC97]">ALLOWLIST ACTIVE</p>
              </div>
              <div className="border border-[#26313B] bg-[#0B0F14] p-2.5">
                <span className="text-[#94A3B8]">MATCH ENGINE</span>
                <p className="mt-1 text-[#E8EDF2]">FIXED-POINT DEC</p>
              </div>
              <div className="border border-[#26313B] bg-[#0B0F14] p-2.5">
                <span className="text-[#94A3B8]">AUTHORITY</span>
                <p className="mt-1 text-[#E8EDF2]">HUMAN APPROVAL</p>
              </div>
            </div>
          </DashboardPreview>
        }
      />

      {/* 2. Capabilities Section (All 7) */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="CAPABILITIES"
            title="Full-spectrum AI and enterprise software engineering"
            description="Technology should not just generate outputs—it should improve business operations through intelligent, integrated, measurable, and governed execution."
            rightSlot={
              <Link
                to="/services"
                className="inline-flex min-h-[44px] items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline sm:min-h-0"
              >
                Explore All Services <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          <StaggerGroup className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => (
              <StaggerItem key={cap.title} className="h-full">
                <Link
                  to={cap.to}
                  className="group flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-5 transition-colors hover:border-[#007A74]"
                >
                  <div>
                    <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                      <span>{cap.code}</span>
                      <span>{cap.category}</span>
                    </div>
                    <h3 className="mt-3 line-clamp-1 text-base font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">
                      {cap.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                      {cap.summary}
                    </p>
                  </div>
                  <div className="mt-5 flex items-center justify-between border-t border-[#26313B] pt-3 font-mono text-xs text-[#3DDC97]">
                    <span>Inspect Practice</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </section>

      {/* 3. Solutions Section */}
      <section className="border-b border-[#26313B] bg-[#141A20]/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="FEATURED SOLUTION"
            title="Invoice & Purchase Order Reconciliation"
            description="Deterministic three-way verification backed by Rust fixed-point arithmetic and human exception approval."
            rightSlot={
              <Link
                to="/solutions/invoice-po-reconciliation"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                Full Solution Architecture <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-8">
            <WorkflowVisualization steps={RECONCILIATION_FLOW} />
          </div>
          <div className="mt-8">
            <ReconciliationPreview />
          </div>
        </div>
      </section>

      {/* 4. Industries Section (All 5) */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="INDUSTRIES"
            title="Domain-specific systems built for operational reality"
            rightSlot={
              <Link
                to="/industries"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                All Industries <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {industries.map((ind) => (
              <Link key={ind.slug} to={`/industries/${ind.slug}`} className="block h-full">
                <IndustryCard
                  title={ind.title}
                  summary={ind.summary}
                  imagePath={ind.imagePath}
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Featured Work / Case Studies */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="FEATURED WORK"
            title="Product Demonstrations & Concept Projects"
            description="Every implementation blueprint is clearly labeled as a Product Demonstration or Concept Project—zero fabricated client logos or unverified metrics."
            rightSlot={
              <Link
                to="/case-studies"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                All Case Studies <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {caseStudies.map((cs) => (
              <Link key={cs.slug} to={`/case-studies/${cs.slug}`} className="block h-full">
                <CaseStudyCard
                  classificationLabel={cs.classificationLabel}
                  industrySlug={cs.industrySlug}
                  title={cs.title}
                  summary={cs.summary}
                  stack={cs.stack}
                  imagePath={cs.imagePath}
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Why RATVIC & Architecture Guarantees */}
      <section className="border-b border-[#26313B] bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading eyebrow="WHY RATVIC" title="Disciplined engineering over hype" />
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {WHY_RATVIC.map((item) => (
              <div key={item.title} className="border border-[#26313B] bg-[#0B0F14] p-6">
                <div className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 text-[#3DDC97] shrink-0" />
                  <h3 className="text-base font-medium text-[#E8EDF2]">{item.title}</h3>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{item.desc}</p>
              </div>
            ))}
          </div>

          <div className="mt-12">
            <Accordion items={GOVERNANCE_FAQ} />
          </div>
        </div>
      </section>

      {/* 7. Technology & Integrations */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <LogoCloud
            title="TECHNOLOGY & INTEGRATIONS"
            subtitle="Production runtime stack and independent adapter targets (no implied vendor partnerships)."
            items={TECH_STACK}
          />
        </div>
      </section>

      {/* 8. Insights */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="INSIGHTS"
            title="Engineering notes from the RATVIC practice"
            rightSlot={
              <Link
                to="/insights"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                All Articles <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {articles.map((art) => (
              <Link key={art.slug} to={`/insights/${art.slug}`} className="block h-full">
                <ArticleCard
                  category={art.category}
                  readTimeMinutes={art.readTimeMinutes}
                  title={art.title}
                  excerpt={art.excerpt}
                  publishedDate={art.publishedDate}
                  imagePath={art.imagePath}
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Final CTA */}
      <CTASection
        eyebrow="START AN ENGAGEMENT"
        headline="Let's build something intelligent."
        description="Connect with RATVIC engineers to scope AI agents, ERP integrations, or deterministic reconciliation workflows."
        primaryAction={
          <Link
            to="/contact"
            className="inline-flex min-h-[44px] items-center border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#006863]"
          >
            Start a Conversation
          </Link>
        }
        secondaryAction={
          <Link
            to="/book-consultation"
            className="inline-flex min-h-[44px] items-center border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#007A74]"
          >
            Book Consultation
          </Link>
        }
      />
    </PublicLayout>
  );
}
