// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Breadcrumb, CTASection } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { StatusMessage } from "../components/ui/StatusMessage";
import { ArchitectureDiagram } from "../components/diagrams/ArchitectureDiagram";
import { SOLUTION_DETAILS } from "../data/detailCatalogExtensions";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function SolutionDetailPage({ fixedSlug }: { fixedSlug?: string }) {
  const params = useParams<{ slug: string }>();
  const slug = fixedSlug || params.slug || "";
  const spec = SOLUTION_DETAILS.find((s) => s.slug === slug);

  useSeo({
    title: spec ? spec.title : "Solution Architecture Not Found",
    description: spec?.overview || "RATVIC deterministic enterprise automation solution.",
    path: `/solutions/${slug}`,
    image: "/assets/images/solution-reconciliation-photo.webp",
    imageAlt: spec ? `${spec.title} workflow architecture` : undefined,
    noindex: !spec,
    jsonLd: spec
      ? [
          {
            "@type": "WebPage",
            "@id": `${SITE_URL}/solutions/${spec.slug}#webpage`,
            name: `${spec.title} | RATVIC`,
            description: spec.overview,
            url: `${SITE_URL}/solutions/${spec.slug}`,
            inLanguage: "en",
            isPartOf: { "@id": WEBSITE_ID },
          },
          {
            "@type": "Service",
            name: spec.title,
            description: spec.overview,
            serviceType: spec.category,
            provider: PUBLISHER_ORGANIZATION,
            url: `${SITE_URL}/solutions/${spec.slug}`,
          },
          buildBreadcrumbList(
            [
              { name: "Home", path: "/" },
              { name: "Solutions", path: "/solutions" },
              { name: spec.title },
            ],
            `/solutions/${spec.slug}`
          ),
        ]
      : undefined,
  });

  if (!spec) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16">
          <StatusMessage
            type="error"
            title="Solution architecture not found"
            description="Select one of RATVIC's operational solutions from the overview."
            action={
              <Link to="/solutions" className="font-mono text-xs text-[#3DDC97] hover:underline">
                Return to Solutions
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Solutions", href: "/solutions" },
              { label: spec.title },
            ]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />

          <p className="mt-6 text-xs font-medium text-[#94A3B8]">
            {spec.category} · {spec.implementationStatus}
          </p>

          <h1 className="mt-2 max-w-3xl text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
            {spec.title}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#94A3B8]">{spec.overview}</p>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Business Problem
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">{spec.businessProblem}</p>
            </div>
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Architecture Approach
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">{spec.architectureApproach}</p>
            </div>
          </div>

          <div className="mt-10">
            <ArchitectureDiagram spec={spec.diagram} />
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Core Capabilities
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.coreCapabilities.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Validation &amp; Governance Controls
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.governanceControls.map((ctrl) => (
                  <li key={ctrl} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                    <span>{ctrl}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Integration Requirements
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.integrationRequirements.map((req) => (
                  <li key={req} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Implementation Deliverables
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.deliverables.map((deliv) => (
                  <li key={deliv} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                    <span>{deliv}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 pt-4">
            <h2 className="text-sm font-semibold text-[#E8EDF2]">
              Related Engineering Services
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {spec.relatedServices.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/services/${rel.slug}`}
                  className="group flex flex-col justify-between rounded-md bg-[#141A20] p-5 transition-colors hover:bg-[#1B232B]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">{rel.title}</p>
                    <p className="mt-1.5 text-xs text-[#94A3B8]">{rel.summary}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#007A74]">
                    Inspect Service <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <Link
              to="/solutions"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to All Solutions
            </Link>
          </div>
        </div>
      </section>

      <CTASection
        headline={`Scope ${spec.title} for your operations`}
        description="Review sample documents, validation thresholds, and deployment architecture directly with RATVIC engineers."
        primaryAction={
          <Link
            to="/book-consultation"
            className="rounded bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006863]"
          >
            Book Architecture Review
          </Link>
        }
        secondaryAction={
          <Link
            to="/contact"
            className="rounded bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#1B232B]"
          >
            Contact Engineering Desk
          </Link>
        }
      />
    </PublicLayout>
  );
}
