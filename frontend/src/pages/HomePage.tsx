import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ArrowRight, Check } from "lucide-react";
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

export default function HomePage() {
  useSeo({
    title: "RATVIC — Governed AI Operations Infrastructure",
    description:
      "Build. Integrate. Automate. Govern. RATVIC engineers deterministic enterprise automation, ERP integrations, and policy-governed AI workflows.",
    path: "/",
  });

  const { data: services = FALLBACK_SERVICES } = useQuery({
    queryKey: ["public", "services"],
    queryFn: api.getServices,
    placeholderData: FALLBACK_SERVICES,
  });

  const { data: industries = FALLBACK_INDUSTRIES } = useQuery({
    queryKey: ["public", "industries"],
    queryFn: api.getIndustries,
    placeholderData: FALLBACK_INDUSTRIES,
  });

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
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:py-28">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="grid items-center gap-12 lg:grid-cols-12"
          >
            <div className="lg:col-span-7">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#3DDC97]">
                GOVERNED AI OPERATIONS INFRASTRUCTURE
              </p>
              <h1 className="mt-4 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-5xl sm:leading-[1.12]">
                Deterministic engineering for enterprise AI and automated operations.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
                RATVIC builds production software, ERP integrations, and policy-governed AI
                workflows where every automated calculation and approval leaves a verifiable
                audit trail.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/book-consultation"
                  className="inline-flex items-center gap-2 border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/85"
                >
                  Book Architecture Review <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/solutions/invoice-po-reconciliation"
                  className="inline-flex items-center gap-2 border border-[#26313B] bg-[#141A20] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#007A74]"
                >
                  Explore Invoice &amp; PO Reconciliation
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="border border-[#26313B] bg-[#141A20] p-2">
                <img
                  src="/assets/images/hero-architecture.webp"
                  alt="RATVIC control-plane architecture diagram showing ingestion, deterministic Rust verification, and audit logging"
                  className="aspect-video w-full object-cover"
                />
                <div className="flex items-center justify-between border-t border-[#26313B] px-3 py-2 font-mono text-[11px] text-[#94A3B8]">
                  <span>CONTROL_PLANE_V1</span>
                  <span className="text-[#3DDC97]">SHA-256 AUDITED</span>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. Operational Pillars Strip */}
      <section className="border-b border-[#26313B] bg-[#141A20]">
        <div className="mx-auto grid max-w-7xl divide-y divide-[#26313B] px-4 sm:px-6 md:grid-cols-4 md:divide-x md:divide-y-0">
          {[
            { code: "01", label: "BUILD", text: "Production Java, Rust, and TypeScript systems." },
            { code: "02", label: "INTEGRATE", text: "Typed connectors for ERP, EDI, and internal APIs." },
            { code: "03", label: "AUTOMATE", text: "Idempotent workflows with exception queues." },
            { code: "04", label: "GOVERN", text: "Deterministic policy gates and SHA-256 digests." },
          ].map((pillar) => (
            <div key={pillar.code} className="py-5 md:px-6 md:first:pl-0 md:last:pr-0">
              <p className="font-mono text-xs text-[#3DDC97]">
                {pillar.code} // {pillar.label}
              </p>
              <p className="mt-1 text-sm leading-relaxed text-[#94A3B8]">{pillar.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Architectural Principle */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                ARCHITECTURAL THESIS
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                Models propose structure. Deterministic code verifies truth.
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              <div className="border border-[#26313B] bg-[#141A20] p-6">
                <p className="font-mono text-xs text-[#94A3B8]">PROBABILISTIC LAYER</p>
                <h3 className="mt-2 text-base font-medium text-[#E8EDF2]">
                  Extraction &amp; Classification
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Document intelligence and LLM parsers normalize multi-page vendor invoices,
                  packing lists, and emails into strict JSON schemas.
                </p>
              </div>
              <div className="border border-[#007A74] bg-[#141A20] p-6">
                <p className="font-mono text-xs text-[#3DDC97]">DETERMINISTIC LAYER</p>
                <h3 className="mt-2 text-base font-medium text-[#E8EDF2]">
                  Rust Verification &amp; Policy Gate
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Exact fixed-point decimal rules verify every unit price, tax total, and tolerance
                  band before emitting an auditable approval decision.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Six Engineering Services */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="ENGINEERING SERVICES"
            title="Six focused practices for enterprise systems"
            description="Every engagement ships with typed interfaces, database migrations, and operational runbooks."
            rightSlot={
              <Link
                to="/services"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                All Services <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map((svc, idx) => (
              <Link
                key={svc.slug}
                to={`/services/${svc.slug}`}
                className="group flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 transition-colors hover:border-[#007A74]"
              >
                <div>
                  <div className="flex items-center justify-between font-mono text-xs text-[#94A3B8]">
                    <span>0{idx + 1}</span>
                    <span>{svc.category}</span>
                  </div>
                  <h3 className="mt-3 line-clamp-1 text-lg font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">
                    {svc.title}
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {svc.summary}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#E8EDF2]">
                  <span>{svc.deliveryModel}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Interactive Invoice & PO Reconciliation Workflow Preview */}
      <section className="border-b border-[#26313B] bg-[#141A20]/40 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="INTERACTIVE WORKFLOW PREVIEW"
            title="Invoice & PO Reconciliation Engine"
            description="Inspect how RATVIC's Rust decimal engine evaluates SKU line items, tolerances, and unapproved surcharges."
            rightSlot={
              <Link
                to="/solutions/invoice-po-reconciliation"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                Full Solution Spec <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-8">
            <ReconciliationPreview />
          </div>
        </div>
      </section>

      {/* 6. Control-Plane Architecture Overview */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="border border-[#26313B] bg-[#141A20] p-2">
                <img
                  src="/assets/images/about-control-plane.webp"
                  alt="RATVIC isolated verification and PostgreSQL persistence topology"
                  loading="lazy"
                  className="aspect-video w-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                SYSTEM TOPOLOGY
              </p>
              <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
                Strict separation between public portals, transactional APIs, and math engines.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                Spring Boot enforces identity, rate limits, and PostgreSQL transactional state while
                isolated Rust services execute deterministic financial and compliance checks.
              </p>
              <ul className="mt-6 space-y-2.5 text-sm text-[#E8EDF2]">
                {[
                  "BCrypt(12) password hashing and HttpOnly + SameSite cookie sessions",
                  "Rotating refresh token families with reuse detection and revocation",
                  "Flyway-versioned PostgreSQL schema with append-only audit logs",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Sector Focus */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="INDUSTRY ARCHITECTURES"
            title="Engineered for physical operations and global trade"
            rightSlot={
              <Link
                to="/industries"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                Explore Industries <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            }
          />
          <div className="mt-10 grid gap-6 md:grid-cols-2">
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
                  <h3 className="line-clamp-1 text-xl font-medium text-[#E8EDF2]">{ind.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {ind.summary}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#3DDC97]">
                  <span>View Domain Blueprint</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Security & Engineering Matrix */}
      <section className="border-b border-[#26313B] bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="SECURITY & GOVERNANCE"
            title="Production controls built into the foundation"
          />
          <div className="mt-10 grid gap-px border border-[#26313B] bg-[#26313B] sm:grid-cols-2 lg:grid-cols-4">
            {[
              { k: "AUTH SESSION", v: "HttpOnly JWT + Rotating Refresh", d: "Zero tokens stored in browser localStorage." },
              { k: "OTP CHALLENGE", v: "SHA-256 6-Digit Verification", d: "15-minute expiry, 5 max attempts, 30s resend cooldown." },
              { k: "CALCULATION", v: "Rust Fixed-Point Decimal", d: "Zero floating-point rounding drift across invoices." },
              { k: "AUDIT TRAIL", v: "PostgreSQL + SHA-256 Digests", d: "Every decision linked to inputs and policy rules." },
            ].map((cell) => (
              <div key={cell.k} className="bg-[#0B0F14] p-6">
                <p className="font-mono text-[11px] text-[#3DDC97]">{cell.k}</p>
                <p className="mt-2 text-base font-medium text-[#E8EDF2]">{cell.v}</p>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{cell.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Case Studies & Product Demonstrations */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="REFERENCE IMPLEMENTATIONS"
            title="Product Demonstrations & Concept Projects"
            description="Transparent architectural blueprints and runnable demonstrations—never fabricated client metrics."
            rightSlot={
              <Link
                to="/case-studies"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                All Blueprints <ArrowRight className="h-3.5 w-3.5" />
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
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">
                    {cs.classificationLabel}
                  </p>
                  <h3 className="mt-2 line-clamp-1 text-base font-medium text-[#E8EDF2]">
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

      {/* 10. Delivery Cadence */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="ENGAGEMENT MODEL"
            title="Four-stage delivery from audit to governed production"
          />
          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {[
              { step: "01", title: "System Audit", desc: "Map ERP schemas, document formats, and policy thresholds." },
              { step: "02", title: "Contract Design", desc: "Define canonical JSON schemas and deterministic validation rules." },
              { step: "03", title: "Build & Integrate", desc: "Ship Java, Rust, and React services with Testcontainers suites." },
              { step: "04", title: "Govern & Operate", desc: "Enable audit logging, exception queues, and SLA alerts." },
            ].map((phase) => (
              <div key={phase.step} className="border border-[#26313B] bg-[#141A20] p-6">
                <span className="font-mono text-xs text-[#3DDC97]">STAGE {phase.step}</span>
                <h3 className="mt-2 line-clamp-1 text-base font-medium text-[#E8EDF2]">
                  {phase.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{phase.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Technical Insights */}
      <section className="border-b border-[#26313B] bg-[#0B0F14] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeader
            eyebrow="ENGINEERING INSIGHTS"
            title="Technical notes from the RATVIC practice"
            rightSlot={
              <Link
                to="/insights"
                className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline"
              >
                Read Insights <ArrowRight className="h-3.5 w-3.5" />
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

      {/* 12. Closing Consultation CTA */}
      <section className="bg-[#141A20] py-16 sm:py-20">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-center">
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
              ARCHITECTURE CONSULTATION
            </p>
            <h2 className="mt-2 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
              Review your automation workflow with RATVIC engineers.
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#94A3B8]">
              Schedule a 45-minute technical session covering ERP connectors, document pipelines,
              and deterministic governance controls.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/book-consultation"
              className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/85"
            >
              Book Consultation
            </Link>
            <Link
              to="/contact"
              className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Contact Engineering
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
