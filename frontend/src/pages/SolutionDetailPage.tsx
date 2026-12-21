import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Breadcrumb, CTASection, Icon3DBadge } from "../../../packages/ui/src";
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
      <section className="border-b border-[#26313B] py-14 sm:py-20">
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

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
              {spec.category}
            </p>
            <span className="border border-[#007A74] bg-[#141A20] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#3DDC97]">
              {spec.implementationStatus}
            </span>
          </div>

          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            {spec.title}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#94A3B8]">{spec.overview}</p>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#F59E0B]">
                  BUSINESS PROBLEM
                </p>
                <Icon3DBadge variant="documents" size="sm" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#E8EDF2]">{spec.businessProblem}</p>
            </div>
            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                  ARCHITECTURE APPROACH
                </p>
                <Icon3DBadge hint={spec.title} size="sm" />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-[#E8EDF2]">{spec.architectureApproach}</p>
            </div>
          </div>

          <div className="mt-10">
            <ArchitectureDiagram spec={spec.diagram} />
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                  Core Capabilities
                </h2>
                <Icon3DBadge variant="automation" size="sm" />
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.coreCapabilities.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                  Validation &amp; Governance Controls
                </h2>
                <Icon3DBadge variant="governance" size="sm" />
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.governanceControls.map((ctrl) => (
                  <li key={ctrl} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{ctrl}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                  Integration Requirements
                </h2>
                <Icon3DBadge variant="integration" size="sm" />
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.integrationRequirements.map((req) => (
                  <li key={req} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                  Implementation Deliverables
                </h2>
                <Icon3DBadge variant="engineering" size="sm" />
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.deliverables.map((deliv) => (
                  <li key={deliv} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{deliv}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-[#26313B] pt-8">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
              RELATED ENGINEERING SERVICES
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {spec.relatedServices.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/services/${rel.slug}`}
                  className="ratvic-card-3d group flex flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-4 hover:border-[#007A74]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-[#E8EDF2] group-hover:text-[#3DDC97]">{rel.title}</p>
                      <Icon3DBadge hint={rel.title} size="sm" />
                    </div>
                    <p className="mt-1 text-xs text-[#94A3B8]">{rel.summary}</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-[#3DDC97]">
                    Inspect Service <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <Link
              to="/solutions"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to All Solutions
            </Link>
          </div>
        </div>
      </section>

      <CTASection
        eyebrow="SOLUTION SCOPING"
        headline={`Scope ${spec.title} for your operations`}
        description="Review sample documents, validation thresholds, and deployment architecture directly with RATVIC engineers."
        primaryAction={
          <Link
            to="/book-consultation"
            className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#00645f]"
          >
            Book Architecture Review
          </Link>
        }
        secondaryAction={
          <Link
            to="/contact"
            className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#3DDC97]"
          >
            Contact Engineering Desk
          </Link>
        }
      />
    </PublicLayout>
  );
}
