import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Check, ShieldCheck } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { SectionHeader } from "../components/ui/SectionHeader";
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
    to: "/services/ai-agent-development",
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
  { step: "01", title: "Purchase Order", detail: "Canonical PO lines fetched from ERP." },
  { step: "02", title: "Invoice", detail: "Vendor invoice ingested securely." },
  { step: "03", title: "AI Extraction", detail: "SKUs & taxes normalized to JSON." },
  { step: "04", title: "Matching Engine", detail: "Rust fixed-point decimal check." },
  { step: "05", title: "Exception Detection", detail: "Price, qty & tax delta flagged." },
  { step: "06", title: "Human Approval", detail: "Signed release with SHA-256 digest." },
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
  { name: "SAP & NetSuite Adapters", category: "ERP Connectors" },
  { name: "Resend API", category: "Verified Delivery" },
];

export default function HomePage() {
  useSeo({
    title: "RATVIC — Intelligence that moves business forward",
    description:
      "We design, integrate, and operate intelligent systems that help businesses automate operations, connect workflows, and scale with confidence.",
    path: "/",
  });

  useQuery({
    queryKey: ["public", "services"],
    queryFn: api.getServices,
    placeholderData: FALLBACK_SERVICES,
  });

  const { data: apiIndustries } = useQuery({
    queryKey: ["public", "industries"],
    queryFn: api.getIndustries,
    placeholderData: FALLBACK_INDUSTRIES,
  });

  const industries =
    apiIndustries && apiIndustries.length >= 5 ? apiIndustries : FALLBACK_INDUSTRIES;

  const { data: caseStudies = FALLBACK_CASE_STUDIES } = useQuery({
    queryKey: ["public", "case-studies"],
    queryFn: api.getCaseStudies,
    placeholderData: FALLBACK_CASE_STUDIES,
  });

  const { data: articles = FALLBACK_ARTICLES } = useQuery({
    queryKey: ["public", "articles"],
    queryFn: () => api.getArticles(),
    placeholderData: FALLBACK_ARTICLES,
  });

  return (
    <PublicLayout>
      {/* 1. Hero Section */}
      <section className="hairline-grid border-b border-[#26313B] bg-[#0B0F14]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:py-24">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="grid items-center gap-12 lg:grid-cols-12"
          >
            <div className="lg:col-span-6">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3DDC97]">
                GOVERNED AI OPERATIONS INFRASTRUCTURE
              </p>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-5xl sm:leading-[1.1]">
                Intelligence that moves business forward.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-[#94A3B8]">
                We design, integrate, and operate intelligent systems that help businesses automate
                operations, connect workflows, and scale with confidence.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/solutions"
                  className="inline-flex items-center gap-2 border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/85"
                >
                  Explore Solutions <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/book-consultation"
                  className="inline-flex items-center gap-2 border border-[#26313B] bg-[#141A20] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#007A74]"
                >
                  Book a Consultation
                </Link>
              </div>
              <p className="mt-6 font-mono text-xs text-[#94A3B8]">
                Build. Integrate. Automate. Govern.
              </p>
            </div>

            {/* AI Operations Dashboard Composition */}
            <div className="lg:col-span-6">
              <div className="border border-[#26313B] bg-[#141A20]">
                <div className="flex items-center justify-between border-b border-[#26313B] px-4 py-3">
                  <div className="flex items-center gap-2 font-mono text-[11px] text-[#3DDC97]">
                    <ShieldCheck className="h-4 w-4" />
                    <span>RATVIC OPERATIONS CONTROL PLANE</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#94A3B8]">RUST + JAVA 21</span>
                </div>
                <div className="p-3">
                  <img
                    src="/assets/images/hero-enterprise-technology.webp"
                    alt="RATVIC enterprise AI operations dashboard and deterministic workflow pipeline"
                    className="aspect-video w-full border border-[#26313B] object-cover"
                  />
                  <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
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
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Capabilities Section (All 7) */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="CAPABILITIES"
            title="Full-spectrum AI and enterprise software engineering"
            description="Technology should not just generate outputs—it should improve business operations through intelligent, integrated, measurable, and governed execution."
            rightSlot={
              <Link
                to="/services"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                Explore All Services <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {CAPABILITIES.map((cap) => (
              <Link
                key={cap.title}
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
            ))}
          </div>
        </div>
      </section>

      {/* 3. Solutions Section: Invoice & PO Reconciliation */}
      <section className="border-b border-[#26313B] bg-[#141A20]/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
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

          <div className="mt-8 grid gap-3 md:grid-cols-3 lg:grid-cols-6">
            {RECONCILIATION_FLOW.map((item, idx) => (
              <div key={item.step} className="border border-[#26313B] bg-[#141A20] p-4">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#3DDC97]">
                  <span>STEP {item.step}</span>
                  {idx < RECONCILIATION_FLOW.length - 1 && <span className="text-[#94A3B8]">&rarr;</span>}
                </div>
                <h3 className="mt-2 text-xs font-semibold text-[#E8EDF2]">{item.title}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">{item.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-8">
            <ReconciliationPreview />
          </div>
        </div>
      </section>

      {/* 4. Industries Section (All 5) */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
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
              <Link
                key={ind.slug}
                to={`/industries/${ind.slug}`}
                className="flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]"
              >
                <div>
                  <img
                    src={ind.imagePath}
                    alt={`${ind.title} operational automation schematic`}
                    loading="lazy"
                    className="mb-5 aspect-video w-full border border-[#26313B] object-cover"
                  />
                  <h3 className="line-clamp-1 text-lg font-medium text-[#E8EDF2]">{ind.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {ind.summary}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#3DDC97]">
                  <span>View Sector Blueprint</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Featured Work / Case Studies */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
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
              <Link
                key={cs.slug}
                to={`/case-studies/${cs.slug}`}
                className="flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]"
              >
                <div>
                  <img
                    src={cs.imagePath}
                    alt={`${cs.title} blueprint`}
                    loading="lazy"
                    className="mb-5 aspect-video w-full border border-[#26313B] object-cover"
                  />
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="border border-[#007A74]/60 bg-[#0B0F14] px-2 py-0.5 uppercase text-[#3DDC97]">
                      {cs.classificationLabel}
                    </span>
                    <span className="uppercase text-[#94A3B8]">{cs.industrySlug}</span>
                  </div>
                  <h3 className="mt-3 line-clamp-1 text-base font-medium text-[#E8EDF2]">
                    {cs.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {cs.summary}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#94A3B8]">
                  <span>{cs.stack.slice(0, 3).join(" · ")}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Why RATVIC */}
      <section className="border-b border-[#26313B] bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="WHY RATVIC"
            title="Disciplined engineering over hype"
          />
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
        </div>
      </section>

      {/* 7. Technology & Integrations */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            TECHNOLOGY &amp; INTEGRATIONS
          </p>
          <p className="mt-2 text-sm text-[#94A3B8]">
            Production runtime stack and independent adapter targets (no implied vendor partnerships).
          </p>
          <div className="mt-6 grid grid-cols-2 gap-px border border-[#26313B] bg-[#26313B] sm:grid-cols-3 lg:grid-cols-6">
            {TECH_STACK.map((t) => (
              <div key={t.name} className="bg-[#141A20] p-4">
                <p className="font-mono text-xs font-medium text-[#E8EDF2]">{t.name}</p>
                <p className="mt-1 font-mono text-[10px] text-[#94A3B8]">{t.category}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Insights */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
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
              <Link
                key={art.slug}
                to={`/insights/${art.slug}`}
                className="flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]"
              >
                <div>
                  <img
                    src={art.imagePath}
                    alt={`${art.title} editorial cover`}
                    loading="lazy"
                    className="mb-5 aspect-video w-full border border-[#26313B] object-cover"
                  />
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                    <span className="text-[#3DDC97]">{art.category}</span>
                    <span>{art.readTimeMinutes} MIN READ</span>
                  </div>
                  <h3 className="mt-2 line-clamp-1 text-base font-medium text-[#E8EDF2]">
                    {art.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {art.excerpt}
                  </p>
                </div>
                <div className="mt-6 border-t border-[#26313B] pt-4 font-mono text-xs text-[#94A3B8]">
                  {art.publishedDate}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Final CTA */}
      <section className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
              START AN ENGAGEMENT
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
              Let&apos;s build something intelligent.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#94A3B8]">
              Connect with RATVIC engineers to scope AI agents, ERP integrations, or deterministic
              reconciliation workflows.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/contact"
              className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/85"
            >
              Start a Conversation
            </Link>
            <Link
              to="/book-consultation"
              className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Book Consultation
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
