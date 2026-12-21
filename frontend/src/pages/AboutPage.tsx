import { Link } from "react-router-dom";
import { Breadcrumb, CTASection, Icon3DBadge, ImageReveal, SectionHeading, TestimonialCard } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function AboutPage() {
  useSeo({
    title: "About RATVIC",
    description: "RATVIC builds governed AI operations infrastructure with deterministic verification and enterprise software engineering.",
    path: "/about",
    image: "/assets/images/hero-operations-facility.webp",
    imageAlt: "RATVIC governed operations facility and robotics automation",
    jsonLd: [
      {
        "@type": "AboutPage",
        "@id": `${SITE_URL}/about#webpage`,
        name: "About RATVIC",
        description:
          "RATVIC builds governed AI operations infrastructure with deterministic verification and enterprise software engineering.",
        url: `${SITE_URL}/about`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": PUBLISHER_ORGANIZATION["@id"] },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "About RATVIC" }], "/about"),
    ],
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "About RATVIC" }]}
            renderLink={(href, label) => <Link to={href} className="hover:text-[#E8EDF2]">{label}</Link>}
          />
          <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">ABOUT RATVIC</p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Inspectable, deterministic software built for enterprise operations.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            Probabilistic AI handles messy inputs. Fixed-point code and human approval gates govern financial execution.
          </p>

          <div className="mt-12 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ImageReveal
                src="/assets/images/hero-operations-facility.webp"
                alt="RATVIC governed operations facility and robotics automation"
                className="aspect-video"
                lazy={false}
              />
            </div>
            <div className="space-y-6 lg:col-span-6">
              <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-xs text-[#3DDC97]">01 // DETERMINISM FIRST</p>
                  <Icon3DBadge variant="reconciliation" size="sm" />
                </div>
                <h2 className="mt-2 text-lg font-medium text-[#E8EDF2]">
                  No probabilistic guesswork in financial math
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  AI models handle unstructured parsing and routing proposals. Financial arithmetic,
                  tolerance enforcement, and approval gates execute in deterministic Rust code.
                </p>
              </div>
              <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-xs text-[#3DDC97]">02 // ZERO-TRUST SESSIONS</p>
                  <Icon3DBadge variant="security" size="sm" />
                </div>
                <h2 className="mt-2 text-lg font-medium text-[#E8EDF2]">
                  Enterprise security without friction
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  Every operational portal uses HttpOnly cookie authentication, rotating refresh
                  token families, BCrypt(12) hashing, PostgreSQL Row-Level Security, and immutable audit logs.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            eyebrow="OPERATING PRINCIPLES"
            title="Build. Integrate. Automate. Govern."
          />
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { t: "Typed Contracts", d: "Every service boundary enforces explicit JSON schemas and database constraints." },
              { t: "Human Escalation", d: "Exceptions above tolerance pause automatically with line-level variance explanations." },
              { t: "Maintainable Handoff", d: "Containerized deployments, Flyway migrations, and Testcontainers coverage included." },
            ].map((item) => (
              <div key={item.t} className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-base font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">{item.t}</h3>
                  <Icon3DBadge hint={item.t} size="sm" />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{item.d}</p>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <TestimonialCard
              label="Engineering Standard"
              quote="Probabilistic extraction never touches final ledger math—every unit price and tax delta passes through fixed-point Rust verification with a SHA-256 fingerprint."
              author="RATVIC Systems Practice"
              role="Deterministic Engineering"
            />
            <TestimonialCard
              label="Governance Standard"
              quote="Every autonomous workflow ships with tool allowlists, spend budgets, PostgreSQL tenant isolation, and an emergency kill-switch accessible to operations leads."
              author="RATVIC Security Architecture"
              role="Platform Governance"
            />
          </div>
        </div>
      </section>

      <CTASection
        eyebrow="START AN ENGAGEMENT"
        headline="Let's build something intelligent."
        description="Speak with RATVIC architects about ERP integration, deterministic automation, or governed AI deployment."
        primaryAction={
          <Link to="/book-consultation" className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]">
            Book a Consultation
          </Link>
        }
        secondaryAction={
          <Link to="/contact" className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]">
            Start a Conversation
          </Link>
        }
      />
    </PublicLayout>
  );
}
