import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Breadcrumb, CTASection, Icon3DBadge, ImageReveal, Tabs } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { PageDetailSkeleton } from "../components/ui/Skeleton";
import { StatusMessage } from "../components/ui/StatusMessage";
import { ArchitectureDiagram } from "../components/diagrams/ArchitectureDiagram";
import { SERVICE_DIAGRAMS } from "../data/detailCatalogExtensions";
import { api } from "../lib/api";
import { FALLBACK_SERVICES } from "../data/catalogFallback";
import { buildBreadcrumbList, ORGANIZATION_ID, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function ServiceDetailPage({ fixedSlug }: { fixedSlug?: string }) {
  const params = useParams<{ slug: string }>();
  const slug = fixedSlug || params.slug || "";
  const [activeTab, setActiveTab] = useState("capabilities");

  const fallback = FALLBACK_SERVICES.find((s) => s.slug === slug);

  const { data: fetchedService, isLoading } = useQuery({
    queryKey: ["public", "services", slug],
    queryFn: () => api.getService(slug),
    placeholderData: fallback,
    retry: false,
  });
  const service = fetchedService ?? fallback;
  const diagramSpec = service ? SERVICE_DIAGRAMS[service.slug] : undefined;
  const relatedServices = FALLBACK_SERVICES.filter((s) => s.slug !== slug).slice(0, 3);
  const notFound = !isLoading && !service;

  useSeo({
    title: service ? service.title : notFound ? "Service Not Found" : "Service Architecture",
    description: service?.summary || "RATVIC enterprise engineering service specifications.",
    path: `/services/${slug}`,
    image: service?.imagePath,
    imageAlt: service ? `${service.title} architecture overview` : undefined,
    noindex: notFound,
    jsonLd: service
      ? [
          {
            "@type": "WebPage",
            "@id": `${SITE_URL}/services/${service.slug}#webpage`,
            name: `${service.title} | RATVIC`,
            description: service.summary,
            url: `${SITE_URL}/services/${service.slug}`,
            inLanguage: "en",
            isPartOf: { "@id": WEBSITE_ID },
          },
          {
            "@type": "Service",
            name: service.title,
            description: service.summary,
            serviceType: service.category,
            provider: PUBLISHER_ORGANIZATION,
            url: `${SITE_URL}/services/${service.slug}`,
            image: service.imagePath ? `${SITE_URL}${service.imagePath}` : undefined,
            isRelatedTo: { "@id": ORGANIZATION_ID },
          },
          buildBreadcrumbList(
            [
              { name: "Home", path: "/" },
              { name: "Services", path: "/services" },
              { name: service.title },
            ],
            `/services/${service.slug}`
          ),
        ]
      : undefined,
  });

  if (isLoading && !service) {
    return (
      <PublicLayout>
        <PageDetailSkeleton />
      </PublicLayout>
    );
  }

  if (!service) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16">
          <StatusMessage
            type="error"
            title="Service not found"
            description="The requested engineering practice does not exist."
            action={
              <Link to="/services" className="font-mono text-xs text-[#3DDC97] hover:underline">
                Return to Services
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  const activeItems =
    activeTab === "capabilities"
      ? service.capabilities
      : activeTab === "governance"
        ? service.governanceControls
        : service.deliverables;

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Services", href: "/services" },
              { label: service.title },
            ]}
            renderLink={(href, label) => <Link to={href} className="hover:text-[#E8EDF2]">{label}</Link>}
          />

          <div className="mt-6 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                {service.category} • {service.deliveryModel}
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
                {service.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">{service.summary}</p>
              <div className="ratvic-card-3d mt-6 rounded-xl border border-[#26313B] bg-[#141A20] p-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-xs uppercase text-[#3DDC97]">ARCHITECTURE APPROACH</p>
                  <Icon3DBadge hint={service.title} size="sm" />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#E8EDF2]">
                  {service.architectureNotes}
                </p>
              </div>
            </div>
            <div className="lg:col-span-6">
              {diagramSpec ? (
                <ArchitectureDiagram spec={diagramSpec} />
              ) : (
                <ImageReveal
                  src={service.imagePath}
                  alt={`${service.title} architecture diagram`}
                  className="aspect-video"
                  lazy={false}
                />
              )}
            </div>
          </div>

          <div className="mt-12">
            <Tabs
              items={[
                { id: "capabilities", label: "Engineering Capabilities" },
                { id: "governance", label: "Governance Controls" },
                { id: "deliverables", label: "Production Deliverables" },
              ]}
              activeId={activeTab}
              onChange={setActiveTab}
            />
            <div className="rounded-b-xl border border-t-0 border-[#26313B] bg-[#141A20] p-6">
              <ul className="grid gap-4 text-sm text-[#E8EDF2] sm:grid-cols-2">
                {activeItems.map((item) => (
                  <li key={item} className="ratvic-card-3d group flex items-start gap-2.5 rounded-lg border border-[#26313B] bg-[#0B0F14] p-4">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 border-t border-[#26313B] pt-8">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
              RELATED ENGINEERING PRACTICES
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {relatedServices.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/services/${rel.slug}`}
                  className="ratvic-card-3d group flex flex-col justify-between rounded-xl border border-[#26313B] bg-[#141A20] p-4 hover:border-[#007A74]"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[10px] text-[#94A3B8]">{rel.category}</p>
                      <Icon3DBadge hint={rel.title} size="sm" />
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#E8EDF2]">{rel.title}</p>
                    <p className="mt-1 line-clamp-2 text-xs text-[#94A3B8]">{rel.summary}</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-[#3DDC97]">
                    Inspect Practice <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <Link
              to="/services"
              className="inline-flex items-center gap-1.5 font-mono text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to All Services
            </Link>
          </div>
        </div>
      </section>

      <CTASection
        eyebrow="ENGAGEMENT SCOPING"
        headline={`Scope ${service.title} for your stack`}
        description="Discuss schema boundaries, deployment topology, and delivery timelines with RATVIC engineers."
        primaryAction={
          <Link to="/book-consultation" className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]">
            Book a Consultation
          </Link>
        }
        secondaryAction={
          <Link to="/contact" className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]">
            Contact Team
          </Link>
        }
      />
    </PublicLayout>
  );
}
