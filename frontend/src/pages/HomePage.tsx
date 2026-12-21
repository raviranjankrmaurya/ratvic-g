import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, ChevronDown } from "lucide-react";
import { Accordion, Icon3DBadge } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { trackPublicEvent } from "../lib/analytics";
import { ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const OperationsHero3D = lazy(() =>
  import("../components/interactive/OperationsHero3D").then((m) => ({
    default: m.OperationsHero3D,
  }))
);

function HeroStaticFallback() {
  return (
    <div
      aria-hidden="true"
      className="ratvic-glass-card min-h-[312px] min-w-0 rounded-xl border border-[#26313B] p-5"
    >
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3DDC97]">
        RATVIC · Operations Control Plane
      </p>
      <div className="mt-3.5 grid gap-2.5 text-xs text-[#E8EDF2]">
        <div className="flex items-center justify-between rounded-lg border border-[#26313B] bg-[#0B0F14]/60 px-3.5 py-3">
          <span>01 · Document Extraction</span>
          <span className="font-mono text-[11px] text-[#3DDC97]">JSON Schema</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[#007A74]/45 bg-[#0B0F14]/70 px-3.5 py-3">
          <span>02 · Deterministic Matching Kernel</span>
          <span className="font-mono text-[11px] text-[#3DDC97]">Rust Core</span>
        </div>
        <div className="flex items-center justify-between rounded-lg border border-[#26313B] bg-[#0B0F14]/60 px-3.5 py-3">
          <span>03 · Human Policy Gate</span>
          <span className="font-mono text-[11px] text-[#F59E0B]">Exception Routed</span>
        </div>
      </div>
    </div>
  );
}

interface ServiceVisualCard {
  index: string;
  tag: string;
  title: string;
  summary: string;
  to: string;
  image: string;
  image400: string;
  alt: string;
}

const VISUAL_SERVICES: ServiceVisualCard[] = [
  {
    index: "01",
    tag: "AUTONOMOUS SYSTEMS",
    title: "AI Agent Development",
    summary: "Task-bounded agents operating within typed tool schemas, spend caps, and human sign-off gates.",
    to: "/services/ai-agent-development",
    image: "/assets/images/service-agents-photo.webp",
    image400: "/assets/images/service-agents-photo-400.webp",
    alt: "Optical prism and converging beams representing deterministic AI agent orchestration",
  },
  {
    index: "02",
    tag: "WORKFLOW ENGINES",
    title: "Business Process Automation",
    summary: "Transactional state machines replacing fragile spreadsheets across finance and procurement.",
    to: "/services/business-process-automation",
    image: "/assets/images/service-bpa-photo.webp",
    image400: "/assets/images/service-bpa-photo-400.webp",
    alt: "Precision-machined stainless steel conveyor rollers representing industrial process automation",
  },
  {
    index: "03",
    tag: "ERP & API BRIDGES",
    title: "AI Integration",
    summary: "Resilient adapters connecting model inference directly into SAP, NetSuite, and core ledgers.",
    to: "/services/ai-integration",
    image: "/assets/images/service-integration-photo.webp",
    image400: "/assets/images/service-integration-photo-400.webp",
    alt: "Minimalist dark enterprise server corridor and steel fiber conduits representing AI integration",
  },
  {
    index: "04",
    tag: "EXTRACTION PIPELINES",
    title: "Document Intelligence",
    summary: "Layout-aware parsing and line-item verification for commercial invoices, POs, and manifests.",
    to: "/services/document-intelligence",
    image: "/assets/images/service-documents-photo.webp",
    image400: "/assets/images/service-documents-photo-400.webp",
    alt: "Precision caliper and laser verification line over dark technical grid for document intelligence",
  },
  {
    index: "05",
    tag: "CORE PLATFORMS",
    title: "Enterprise Software Engineering",
    summary: "High-reliability APIs and operational portals engineered in Java 21, Rust, and TypeScript.",
    to: "/services/software-engineering",
    image: "/assets/images/service-engineering-photo.webp",
    image400: "/assets/images/service-engineering-photo-400.webp",
    alt: "Dark architectural concrete and glass software engineering studio",
  },
  {
    index: "06",
    tag: "CONTROL PLANE",
    title: "AI Governance & Operations",
    summary: "Policy enforcement, SHA-256 execution digests, tenant RLS, and continuous accuracy telemetry.",
    to: "/services/ai-governance-operations",
    image: "/assets/images/service-governance-photo.webp",
    image400: "/assets/images/service-governance-photo-400.webp",
    alt: "Milled matte titanium lock mechanism and inspection prism symbolizing AI governance",
  },
];

const RECONCILIATION_STAGES = [
  { step: "01", title: "Document Extraction", detail: "Normalize vendor invoices and packing lists into typed JSON." },
  { step: "02", title: "Deterministic Matching", detail: "Fixed-point decimal checks in Rust eliminate rounding drift." },
  { step: "03", title: "Exception Detection", detail: "Surface SKU, unit-price, quantity, and tax deltas instantly." },
  { step: "04", title: "Human Approval", detail: "Variances route exclusively to authorized controllers." },
  { step: "05", title: "Audit Trail", detail: "Every verdict carries an immutable SHA-256 digest." },
];

const VISUAL_INDUSTRIES = [
  {
    slug: "manufacturing",
    title: "Manufacturing",
    summary: "Automated three-way procurement matching, supplier test certificates, and plant QA visibility.",
    image: "/assets/images/industry-manufacturing-photo.webp",
    image400: "/assets/images/industry-manufacturing-photo-400.webp",
    alt: "5-axis CNC heavy precision manufacturing plant floor at twilight",
    featured: true,
  },
  {
    slug: "export-supply-chain",
    title: "Export & Supply Chain",
    summary: "Pre-customs commercial invoice parity and cross-document weight checks before port filing.",
    image: "/assets/images/industry-supply-chain-photo.webp",
    image400: "/assets/images/industry-supply-chain-photo-400.webp",
    alt: "Twilight maritime container port terminal representing export and supply chain operations",
    featured: true,
  },
  {
    slug: "financial-operations",
    title: "Financial Operations",
    summary: "Accounts payable tolerance gates, GST checks, and dual-control release ledgers.",
    image: "/assets/images/industry-financial-operations-photo.webp",
    image400: "/assets/images/industry-financial-operations-photo-400.webp",
    alt: "Dark architectural financial tower exterior at dusk",
    featured: false,
  },
  {
    slug: "logistics",
    title: "Logistics",
    summary: "Automated freight bill auditing against contracted lane rate tables and accessorial rules.",
    image: "/assets/images/industry-logistics-photo.webp",
    image400: "/assets/images/industry-logistics-photo-400.webp",
    alt: "Modern concrete freight logistics loading bay at night with subtle light trails",
    featured: false,
  },
  {
    slug: "professional-services",
    title: "Professional Services",
    summary: "Vendor SOW rate verification, milestone sign-offs, and audit-ready delivery governance.",
    image: "/assets/images/industry-professional-services-photo.webp",
    image400: "/assets/images/industry-professional-services-photo-400.webp",
    alt: "Minimalist dark concrete and glass advisory boardroom",
    featured: false,
  },
];

const ARCHITECTURE_PILLARS = [
  "Fixed-point financial verification executed in Rust",
  "Organization-scoped PostgreSQL Row-Level Security",
  "Zero localStorage tokens — HttpOnly rotating cookies",
  "Mandatory human sign-off on tolerance exceptions",
];

const RUNTIME_STACK = [
  { name: "Java 21 / Spring Boot", role: "Transactional Core" },
  { name: "Rust / Axum", role: "Decimal Verification" },
  { name: "PostgreSQL + RLS", role: "Tenant Isolation" },
  { name: "React / TypeScript", role: "Operations Control UI" },
  { name: "ERP & API Adapters", role: "SAP · NetSuite · REST" },
  { name: "Resend API", role: "Verified Notifications" },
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

function RevealSection({
  children,
  className = "",
  id,
}: {
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "0px 0px -60px 0px", threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id={id}
      ref={ref}
      data-visible={visible ? "true" : "false"}
      className={`ratvic-reveal-section ${className}`}
    >
      {children}
    </section>
  );
}

export default function HomePage() {
  useSeo({
    title: "RATVIC — Intelligence. Engineered for Operations.",
    description:
      "We design, integrate, and operate deterministic AI systems that connect enterprise workflows—verified at every step.",
    path: "/",
    image: "/assets/images/hero-operations-facility.webp",
    imageAlt: "RATVIC governed AI operations control plane and robotics facility",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        name: "RATVIC — Intelligence. Engineered for Operations.",
        description:
          "We design, integrate, and operate deterministic AI systems that connect enterprise workflows—verified at every step.",
        url: `${SITE_URL}/`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
      },
      {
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
    ],
  });

  const [heroParallaxY, setHeroParallaxY] = useState(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, 800);
        setHeroParallaxY(Math.round(y * 0.14));
        rafId = 0;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <PublicLayout>
      {/* 1. Cinematic Full-Viewport Hero */}
      <section className="ratvic-media-surface relative flex min-h-[580px] items-end overflow-hidden border-b border-[#26313B] bg-[#16222E] md:min-h-[calc(100svh-4rem)] md:items-center">
        {/* Background industrial photography + GPU parallax */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            transform: `translate3d(0, ${heroParallaxY}px, 0) scale(1.04)`,
            willChange: "transform",
          }}
        >
          <img
            src="/assets/images/hero-operations-facility.webp"
            srcSet="/assets/images/hero-operations-facility-400.webp 400w, /assets/images/hero-operations-facility-800.webp 800w, /assets/images/hero-operations-facility.webp 1440w"
            sizes="100vw"
            alt="Architectural daylight-lit industrial robotics and logistics operations gallery with slate-blue steelwork and glass skylights"
            width={1440}
            height={810}
            loading="eager"
            decoding="sync"
            fetchPriority="high"
            className="h-full w-full object-cover object-[78%_68%] opacity-95 md:object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#111820]/88 via-[#111820]/70 to-[#111820]/24 md:bg-gradient-to-r md:from-[#111820]/76 md:via-[#111820]/34 md:to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111820]/84 via-transparent to-[#111820]/35" />
        </div>

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-14 sm:px-6 md:py-20 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="min-w-0 lg:col-span-7">
              <div className="ratvic-hero-enter inline-flex max-w-full items-center gap-2 rounded-md border border-[#26313B] bg-[#141A20]/85 px-3 py-1.5 backdrop-blur-sm sm:gap-2.5 sm:px-3.5">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#3DDC97]" aria-hidden="true" />
                <span className="font-mono text-[10px] uppercase leading-snug tracking-[0.08em] text-[#3DDC97] sm:text-[11px] sm:tracking-[0.16em]">
                  Applied Artificial Intelligence · Enterprise Systems
                </span>
              </div>

              <h1 className="ratvic-hero-enter mt-6 max-w-[18ch] text-[2rem] font-medium leading-[1.08] tracking-[-0.025em] text-[#E8EDF2] sm:text-[2.75rem] sm:leading-[1.06] lg:text-[3.35rem] lg:leading-[1.05]">
                Intelligence.
                <span className="block text-[#CBD5E1]">Engineered for Operations.</span>
              </h1>

              <p className="ratvic-hero-enter-delay mt-5 max-w-xl text-base leading-relaxed text-[#CBD5E1] sm:text-lg sm:leading-relaxed">
                AI systems that make complex operations more reliable, connected and verifiable.
              </p>

              <div className="ratvic-hero-enter-delay mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/solutions"
                  className="inline-flex min-h-[48px] items-center gap-2.5 rounded-md border border-[#007A74] bg-[#007A74] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                >
                  Explore Platform <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/book-consultation"
                  onClick={() => trackPublicEvent("book_consultation_click", { cta_location: "hero" })}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-md border border-[#334155] bg-[#141A20]/80 px-6 py-3 text-sm font-medium text-[#E8EDF2] backdrop-blur-sm transition-colors hover:border-[#3DDC97] hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                >
                  Book a Demo
                </Link>
              </div>
            </div>

            <div className="min-w-0 lg:col-span-5">
              <Suspense fallback={<HeroStaticFallback />}>
                <OperationsHero3D />
              </Suspense>
            </div>
          </div>

          {/* Quiet architectural baseline strip on tablet/desktop */}
          <div className="mt-14 hidden items-center justify-between rounded-xl border border-white/10 bg-[#111820]/72 px-5 py-3 backdrop-blur-md md:flex">
            <div className="flex flex-wrap items-center gap-x-8 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#CBD5E1]">
              <span>01 Deterministic Verification</span>
              <span>02 ERP &amp; Ledger Adapters</span>
              <span>03 Human Approval Gates</span>
            </div>
            <a
              href="#services-showcase"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#3DDC97] transition-opacity hover:opacity-80"
            >
              Scroll <ChevronDown className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>

      {/* 2. Core Services — 6 Visual Photographic Cards */}
      <RevealSection
        id="services-showcase"
        className="border-b border-[#26313B] bg-[#0B0F14] py-20 sm:py-28"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3DDC97]">
                CAPABILITIES
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
                Six engineering practices built for production reliability.
              </h2>
            </div>
            <Link
              to="/services"
              className="inline-flex min-h-[44px] items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97] hover:underline"
            >
              All Practices &amp; Architectures <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {VISUAL_SERVICES.map((svc) => (
              <Link
                key={svc.title}
                to={svc.to}
                className="ratvic-card-3d group flex h-full flex-col overflow-hidden rounded-xl border border-[#26313B] bg-[#141A20] transition-colors duration-300 hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#0B0F14]">
                  <img
                    src={svc.image}
                    srcSet={`${svc.image400} 400w, ${svc.image} 800w`}
                    sizes="(max-width: 767px) 92vw, (max-width: 1023px) 46vw, 31vw"
                    alt={svc.alt}
                    width={800}
                    height={450}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transform-none"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 opacity-90"
                    style={{ background: "linear-gradient(to top, var(--ratvic-surface), transparent 55%)" }}
                  />
                  <span className="ratvic-media-chip absolute left-4 top-4 border border-white/15 bg-[#0B0F14]/80 px-2.5 py-1 font-mono text-[10px] tracking-[0.16em] text-[#94A3B8] backdrop-blur-sm">
                    {svc.index} · {svc.tag}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-6 pt-3">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-xl font-medium tracking-tight text-[#E8EDF2] transition-colors group-hover:text-[#3DDC97]">
                        {svc.title}
                      </h3>
                      <Icon3DBadge hint={svc.title} size="sm" />
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8]">{svc.summary}</p>
                  </div>
                  <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#3DDC97]">
                    <span>Inspect Practice</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transform-none" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* 3. Featured Solution — Invoice & Purchase Order Reconciliation */}
      <RevealSection className="border-b border-[#26313B] bg-[#141A20]/35 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            {/* Editorial Visual */}
            <div className="min-w-0 lg:col-span-6">
              <div className="ratvic-media-surface overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14]">
                <div className="relative overflow-hidden">
                  <img
                    src="/assets/images/solution-reconciliation-photo.webp"
                    srcSet="/assets/images/solution-reconciliation-photo-400.webp 400w, /assets/images/solution-reconciliation-photo-800.webp 800w, /assets/images/solution-reconciliation-photo.webp 1200w"
                    sizes="(max-width: 1023px) 92vw, 48vw"
                    alt="Dark marble financial reconciliation desk with indexed purchase order and invoice ledgers"
                    width={1200}
                    height={675}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[16/10] h-auto w-full object-cover"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(17, 24, 32, 0.85), rgba(17, 24, 32, 0.15) 55%, transparent)",
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#26313B] bg-[#0B0F14] px-5 py-3.5 font-mono text-[11px]">
                  <span className="text-[#3DDC97]">THREE-WAY DETERMINISTIC MATCH</span>
                  <span className="text-[#CBD5E1]">RUST FIXED-POINT DECIMAL</span>
                </div>
              </div>
            </div>

            {/* Minimal Narrative + 5 Visual Stages */}
            <div className="lg:col-span-6">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3DDC97]">
                FEATURED SOLUTION
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
                Invoice &amp; Purchase Order Reconciliation
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                Probabilistic models normalize unstructured vendor documents into schemas. Every
                line check, tax verification, and tolerance rule runs deterministically before human
                approval.
              </p>

              <div className="mt-8 space-y-3">
                {RECONCILIATION_STAGES.map((item) => (
                  <div
                    key={item.step}
                    className="ratvic-card-3d group flex items-start gap-3.5 rounded-xl border border-[#26313B] bg-[#0B0F14]/90 px-4 py-3.5 transition-colors hover:border-[#007A74]"
                  >
                    <Icon3DBadge hint={item.title} size="sm" />
                    <div className="min-w-0 flex-1 sm:flex sm:items-baseline sm:justify-between sm:gap-4">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-[11px] font-medium text-[#3DDC97]">
                          {item.step}
                        </span>
                        <h3 className="text-sm font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">
                          {item.title}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-[#94A3B8] sm:mt-0 sm:text-right">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-7 flex flex-wrap items-center gap-4">
                <Link
                  to="/solutions/invoice-po-reconciliation"
                  className="inline-flex min-h-[44px] items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97] hover:underline"
                >
                  Inspect Full Architecture <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>

          {/* Interactive Real Rust Engine Verification Sandbox */}
          <div className="mt-14">
            <ReconciliationPreview />
          </div>
        </div>
      </RevealSection>

      {/* 4. Industries — 5 Large Photographic Visual Cards */}
      <RevealSection className="border-b border-[#26313B] bg-[#0B0F14] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3DDC97]">
                INDUSTRIES
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
                Designed for physical supply chains and financial control.
              </h2>
            </div>
            <Link
              to="/industries"
              className="inline-flex min-h-[44px] items-center gap-2 font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97] hover:underline"
            >
              All Industry Blueprints <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-6">
            {VISUAL_INDUSTRIES.map((ind) => (
              <Link
                key={ind.slug}
                to={`/industries/${ind.slug}`}
                className={`ratvic-media-surface ratvic-card-3d group relative flex min-h-[300px] flex-col justify-end overflow-hidden rounded-xl border border-[#26313B] bg-[#141A20] transition-colors duration-300 hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] ${
                  ind.featured ? "lg:col-span-3 lg:min-h-[360px]" : "lg:col-span-2 lg:min-h-[320px]"
                }`}
              >
                <img
                  src={ind.image}
                  srcSet={`${ind.image400} 400w, ${ind.image} 800w`}
                  sizes={
                    ind.featured
                      ? "(max-width: 1023px) 92vw, 48vw"
                      : "(max-width: 1023px) 92vw, 31vw"
                  }
                  alt={ind.alt}
                  width={800}
                  height={450}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.05] motion-reduce:transform-none"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(11, 15, 20, 0.92), rgba(11, 15, 20, 0.45) 55%, rgba(11, 15, 20, 0.08))",
                  }}
                />

                <div className="relative z-10 p-6 sm:p-7">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Icon3DBadge hint={ind.title} size="sm" />
                      <h3 className="text-xl font-medium tracking-tight text-[#E8EDF2] transition-colors group-hover:text-[#3DDC97] sm:text-2xl">
                        {ind.title}
                      </h3>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-[#3DDC97] transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 motion-reduce:transform-none" />
                  </div>
                  <p className="mt-2 max-w-md text-sm leading-relaxed text-[#CBD5E1]">
                    {ind.summary}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* 5. Technology, Architectural Trust & Verification FAQ */}
      <RevealSection className="border-b border-[#26313B] bg-[#141A20]/30 py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3DDC97]">
                TECHNOLOGY &amp; TRUST
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2]">
                Disciplined systems engineering. Zero shortcuts.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#94A3B8]">
                Built for controllers and engineering leaders who require mathematical precision,
                strict tenant isolation, and complete auditability.
              </p>

              <ul className="mt-6 space-y-2.5">
                {ARCHITECTURE_PILLARS.map((pillar) => (
                  <li key={pillar} className="flex items-center gap-2.5 text-sm text-[#E8EDF2]">
                    <Check className="h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{pillar}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 grid grid-cols-2 gap-px border border-[#26313B] bg-[#26313B] sm:grid-cols-3">
                {RUNTIME_STACK.map((item) => (
                  <div key={item.name} className="bg-[#0B0F14] p-3.5">
                    <p className="font-mono text-xs font-medium text-[#E8EDF2]">{item.name}</p>
                    <p className="mt-1 font-mono text-[10px] text-[#94A3B8]">{item.role}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7">
              <p className="mb-4 font-mono text-xs uppercase tracking-[0.2em] text-[#94A3B8]">
                VERIFICATION &amp; SECURITY QUESTIONS
              </p>
              <Accordion items={GOVERNANCE_FAQ} />

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <Link
                  to="/case-studies"
                  className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#0B0F14] p-5 transition-colors hover:border-[#007A74]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#3DDC97]">
                      REFERENCE BLUEPRINTS
                    </p>
                    <Icon3DBadge variant="engineering" size="sm" />
                  </div>
                  <p className="mt-2 flex items-center justify-between text-sm font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">
                    <span>View Case Studies</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </p>
                </Link>
                <Link
                  to="/insights"
                  className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#0B0F14] p-5 transition-colors hover:border-[#007A74]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#3DDC97]">
                      ARCHITECTURE NOTES
                    </p>
                    <Icon3DBadge variant="documents" size="sm" />
                  </div>
                  <p className="mt-2 flex items-center justify-between text-sm font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">
                    <span>Read Engineering Insights</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </p>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </RevealSection>

      {/* 6. Final Minimal Cinematic CTA */}
      <section className="relative overflow-hidden bg-[#0B0F14] py-20 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 70% 60% at 50% 100%, rgba(0, 122, 116, 0.18), transparent 70%)",
          }}
        />
        <div className="relative z-10 mx-auto max-w-4xl px-4 text-center sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#3DDC97]">
            START AN ENGAGEMENT
          </p>
          <h2 className="mt-4 text-2xl font-medium tracking-tight text-[#E8EDF2] sm:text-4xl">
            Build intelligence your operations can verify.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#94A3B8]">
            Partner with RATVIC engineers to deploy task-bounded AI agents, ERP integrations, or
            deterministic financial workflows.
          </p>
          <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
            <Link
              to="/book-consultation"
              onClick={() => trackPublicEvent("book_consultation_click", { cta_location: "final_cta" })}
              className="inline-flex min-h-[48px] items-center gap-2 border border-[#007A74] bg-[#007A74] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
            >
              Book a Demo <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-[48px] items-center border border-[#26313B] bg-[#141A20] px-6 py-3 text-sm font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
            >
              Start a Conversation
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
