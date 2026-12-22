// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { Breadcrumb, CTASection, ImageReveal, SectionHeading, TestimonialCard } from "../../../packages/ui/src";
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
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "About RATVIC" }]}
            renderLink={(href, label) => <Link to={href} className="hover:text-[#E8EDF2]">{label}</Link>}
          />
          <h1 className="mt-6 max-w-3xl text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
            Inspectable, deterministic software built for enterprise operations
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
              <div className="rounded-md bg-[#141A20] p-6">
                <h2 className="text-lg font-semibold text-[#E8EDF2]">
                  No probabilistic guesswork in financial math
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                  AI models handle unstructured parsing and routing proposals. Financial arithmetic,
                  tolerance enforcement, and approval gates execute in deterministic Rust code.
                </p>
              </div>
              <div className="rounded-md bg-[#141A20] p-6">
                <h2 className="text-lg font-semibold text-[#E8EDF2]">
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

      <section className="bg-[#141A20]/50 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading
            title="Build, integrate, automate, and govern"
          />
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { t: "Typed Contracts", d: "Every service boundary enforces explicit JSON schemas and database constraints." },
              { t: "Human Escalation", d: "Exceptions above tolerance pause automatically with line-level variance explanations." },
              { t: "Maintainable Handoff", d: "Containerized deployments, Flyway migrations, and Testcontainers coverage included." },
            ].map((item) => (
              <div key={item.t} className="rounded-md bg-[#141A20] p-6">
                <h3 className="text-base font-semibold text-[#E8EDF2]">{item.t}</h3>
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
        headline="Build reliable operational systems"
        description="Speak with RATVIC architects about ERP integration, deterministic automation, or governed AI deployment."
        primaryAction={
          <Link to="/book-consultation" className="rounded bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006863]">
            Book a Consultation
          </Link>
        }
        secondaryAction={
          <Link to="/contact" className="rounded bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#1B232B]">
            Start a Conversation
          </Link>
        }
      />
    </PublicLayout>
  );
}
