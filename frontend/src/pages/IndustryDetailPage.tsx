import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Breadcrumb, CTASection, Icon3DBadge, ImageReveal } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { PageDetailSkeleton } from "../components/ui/Skeleton";
import { StatusMessage } from "../components/ui/StatusMessage";
import { ArchitectureDiagram } from "../components/diagrams/ArchitectureDiagram";
import { INDUSTRY_EXTENSIONS } from "../data/detailCatalogExtensions";
import { api } from "../lib/api";
import { FALLBACK_INDUSTRIES } from "../data/catalogFallback";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function IndustryDetailPage({ fixedSlug }: { fixedSlug?: string }) {
  const params = useParams<{ slug: string }>();
  const slug = fixedSlug || params.slug || "";
  const fallback = FALLBACK_INDUSTRIES.find((i) => i.slug === slug);

  const { data: fetchedIndustry, isLoading } = useQuery({
    queryKey: ["public", "industries", slug],
    queryFn: () => api.getIndustry(slug),
    placeholderData: fallback,
    retry: false,
  });
  const industry = fetchedIndustry ?? fallback;
  const ext = industry ? INDUSTRY_EXTENSIONS[industry.slug] : undefined;
  const notFound = !isLoading && !industry;

  useSeo({
    title: industry ? industry.title : notFound ? "Industry Not Found" : "Industry Architecture",
    description: industry?.summary || "Sector-specific enterprise AI and automation blueprint.",
    path: `/industries/${slug}`,
    image: industry?.imagePath,
    imageAlt: industry ? `${industry.title} automation architecture` : undefined,
    noindex: notFound,
    jsonLd: industry
      ? [
          {
            "@type": "WebPage",
            "@id": `${SITE_URL}/industries/${industry.slug}#webpage`,
            name: `${industry.title} Automation | RATVIC`,
            description: industry.summary,
            url: `${SITE_URL}/industries/${industry.slug}`,
            inLanguage: "en",
            isPartOf: { "@id": WEBSITE_ID },
          },
          {
            "@type": "Service",
            name: `${industry.title} Operations Automation`,
            description: industry.summary,
            serviceType: ext?.label || "Sector Automation Architecture",
            provider: PUBLISHER_ORGANIZATION,
            url: `${SITE_URL}/industries/${industry.slug}`,
          },
          buildBreadcrumbList(
            [
              { name: "Home", path: "/" },
              { name: "Industries", path: "/industries" },
              { name: industry.title },
            ],
            `/industries/${industry.slug}`
          ),
        ]
      : undefined,
  });

  if (isLoading && !industry) {
    return (
      <PublicLayout>
        <PageDetailSkeleton />
      </PublicLayout>
    );
  }

  if (!industry) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16">
          <StatusMessage
            type="error"
            title="Industry blueprint not found"
            description="Select one of RATVIC's core industry practices from the overview."
            action={
              <Link to="/industries" className="font-mono text-xs text-[#3DDC97] hover:underline">
                View All Industries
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
              { label: "Industries", href: "/industries" },
              { label: industry.title },
            ]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />

          <div className="mt-6 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                {ext?.label || "SECTOR BLUEPRINT"}
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
                {industry.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                {industry.operationalContext}
              </p>
              {ext && (
                <div className="ratvic-card-3d mt-6 rounded-xl border border-[#26313B] bg-[#141A20] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono text-xs uppercase text-[#3DDC97]">ARCHITECTURE APPROACH</p>
                    <Icon3DBadge hint={industry.title} size="sm" />
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[#E8EDF2]">
                    {ext.architectureApproach}
                  </p>
                </div>
              )}
            </div>
            <div className="lg:col-span-6">
              {ext ? (
                <ArchitectureDiagram spec={ext.diagram} />
              ) : (
                <div className="border border-[#26313B] bg-[#141A20] p-2">
                  <ImageReveal
                    src={industry.imagePath}
                    alt={`${industry.title} architecture visual`}
                    className="aspect-video"
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#F59E0B]">
                  Operational Challenges
                </h2>
                <Icon3DBadge variant="documents" size="sm" />
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {industry.painPoints.map((p) => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
            </div>

            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                  Automation Opportunities
                </h2>
                <Icon3DBadge variant="automation" size="sm" />
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {industry.automations.map((a) => (
                  <li key={a} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                  Governance &amp; Controls
                </h2>
                <Icon3DBadge variant="governance" size="sm" />
              </div>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {industry.compliance.map((c) => (
                  <li key={c} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {ext && (
            <>
              <div className="mt-6 grid gap-6 md:grid-cols-2">
                <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                      Relevant RATVIC Capabilities
                    </h2>
                    <Icon3DBadge hint={industry.title} size="sm" />
                  </div>
                  <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                    {ext.relevantCapabilities.map((cap) => (
                      <li key={cap} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="ratvic-card-3d group rounded-xl border border-[#26313B] bg-[#141A20] p-6">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                      Potential Deliverables
                    </h2>
                    <Icon3DBadge variant="engineering" size="sm" />
                  </div>
                  <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                    {ext.deliverables.map((deliv) => (
                      <li key={deliv} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                        <span>{deliv}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-12 grid gap-6 border-t border-[#26313B] pt-8 md:grid-cols-2">
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                    RELATED SERVICES
                  </p>
                  <div className="mt-3 grid gap-3">
                    {ext.relatedServices.map((rel) => (
                      <Link
                        key={rel.slug}
                        to={`/services/${rel.slug}`}
                        className="flex items-center justify-between border border-[#26313B] bg-[#141A20] px-4 py-3 text-sm text-[#E8EDF2] hover:border-[#007A74]"
                      >
                        <span>{rel.title}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                    RELATED SOLUTIONS
                  </p>
                  <div className="mt-3 grid gap-3">
                    {ext.relatedSolutions.map((sol) => (
                      <Link
                        key={sol.slug}
                        to={`/solutions/${sol.slug}`}
                        className="flex items-center justify-between border border-[#26313B] bg-[#141A20] px-4 py-3 text-sm text-[#E8EDF2] hover:border-[#007A74]"
                      >
                        <span>{sol.title}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}

          <div className="mt-8">
            <Link
              to="/industries"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to All Industries
            </Link>
          </div>
        </div>
      </section>

      <CTASection
        eyebrow="SECTOR ARCHITECTURE REVIEW"
        headline={`Modernize ${industry.title.toLowerCase()} workflows with deterministic control.`}
        description="Speak with RATVIC's engineering architects to scope ERP adapters, document pipelines, and exception governance."
        primaryAction={
          <Link
            to="/book-consultation"
            className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#00645f]"
          >
            Book Sector Architecture Review
          </Link>
        }
        secondaryAction={
          <Link
            to="/solutions/invoice-po-reconciliation"
            className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#3DDC97]"
          >
            Try Reconciliation Preview
          </Link>
        }
      />
    </PublicLayout>
  );
}
