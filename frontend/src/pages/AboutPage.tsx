// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { Breadcrumb, CTASection, ImageReveal, SectionHeading } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { ProtectedEmail } from "../components/interactive/ProtectedEmail";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function AboutPage() {
  useSeo({
    title: "About Us | RATVIC",
    description:
      "About RATVIC: founded by Raviranjan Kumar in Greater Noida, Uttar Pradesh, India, building governed AI agents and verifiable enterprise workflow systems for India and global markets.",
    path: "/about",
    image: "/assets/images/hero-operations-facility.webp",
    imageAlt: "RATVIC governed operations facility and robotics automation",
    jsonLd: [
      {
        "@type": "AboutPage",
        "@id": `${SITE_URL}/about#webpage`,
        name: "About Us | RATVIC",
        description:
          "About RATVIC: founded by Raviranjan Kumar in Greater Noida, Uttar Pradesh, India, building governed AI agents and verifiable enterprise workflow systems for India and global markets.",
        url: `${SITE_URL}/about`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": PUBLISHER_ORGANIZATION["@id"] },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "About Us" }], "/about"),
    ],
  });

  return (
    <PublicLayout>
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "About Us" }]}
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
            <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6">
              <p className="text-xs font-semibold text-[#007A74]">Engineering Standard</p>
              <p className="mt-3 text-sm leading-relaxed text-[#E8EDF2]">
                Probabilistic extraction never touches final ledger math—every unit price and tax delta passes through fixed-point Rust verification with a SHA-256 fingerprint.
              </p>
              <p className="mt-4 text-xs text-[#94A3B8]">
                RATVIC Systems Practice · Deterministic Engineering
              </p>
            </div>
            <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6">
              <p className="text-xs font-semibold text-[#007A74]">Governance Standard</p>
              <p className="mt-3 text-sm leading-relaxed text-[#E8EDF2]">
                Every autonomous workflow ships with tool allowlists, spend budgets, PostgreSQL tenant isolation, and an emergency kill-switch accessible to operations leads.
              </p>
              <p className="mt-4 text-xs text-[#94A3B8]">
                RATVIC Security Architecture · Platform Governance
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="py-16 sm:py-20" aria-labelledby="founder-company-heading">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading title="Leadership, team, and location" />
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center gap-3">
                <img
                  src="/ratvic-icon.svg"
                  alt="RATVIC emblem"
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-lg"
                />
                <div>
                  <p className="text-xs font-medium text-[#007A74]">Founder</p>
                  <h3 id="founder-company-heading" className="text-base font-semibold text-[#E8EDF2]">
                    Raviranjan Kumar
                  </h3>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-[#94A3B8]">
                Founder of RATVIC, building governed AI agents and verifiable enterprise workflow systems.
              </p>
            </div>

            <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6">
              <p className="text-xs font-medium text-[#007A74]">Engineering &amp; Operations</p>
              <h3 className="mt-1 text-base font-semibold text-[#E8EDF2]">RATVIC Team</h3>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                Delivering AI workflow automation, invoice and PO reconciliation, and deterministic financial controls for finance, manufacturing, and supply-chain operations across India and global markets.
              </p>
            </div>

            <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6">
              <p className="text-xs font-medium text-[#007A74]">Location &amp; Direct Contact</p>
              <h3 className="mt-1 text-base font-semibold text-[#E8EDF2]">Greater Noida, Uttar Pradesh, India</h3>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                Serving enterprise engineering engagements in India and internationally. Reach our systems team via the{" "}
                <Link to="/contact" className="text-[#3DDC97] hover:underline">
                  engineering contact form
                </Link>{" "}
                or reveal our direct engineering email:
              </p>
              <div className="mt-2">
                <ProtectedEmail local="operations" domain="ratvic.in" />
              </div>
              <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium">
                <Link to="/solutions/invoice-po-reconciliation" className="text-[#007A74] hover:underline">
                  Explore Invoice &amp; PO Reconciliation →
                </Link>
                <Link to="/insights" className="text-[#3DDC97] hover:underline">
                  Read Engineering Guides →
                </Link>
              </div>
            </div>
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
