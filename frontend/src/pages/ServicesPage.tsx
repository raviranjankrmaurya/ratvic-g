// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { Breadcrumb, resolveEditorialImagePath } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { CardGridSkeleton } from "../components/ui/Skeleton";
import { api } from "../lib/api";
import { FALLBACK_SERVICES } from "../data/catalogFallback";
import { buildBreadcrumbList, ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function ServicesPage() {
  useSeo({
    title: "Services",
    description:
      "Seven enterprise engineering practices across Artificial Intelligence, AI agents, process automation, integration, software engineering, document intelligence, and governance.",
    path: "/services",
    image: "/assets/images/service-engineering-photo.webp",
    imageAlt: "RATVIC enterprise software and governed AI engineering services",
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/services#webpage`,
        name: "Services | RATVIC",
        description:
          "Seven enterprise engineering practices across Artificial Intelligence, AI agents, process automation, integration, software engineering, document intelligence, and governance.",
        url: `${SITE_URL}/services`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: FALLBACK_SERVICES.map((svc, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: svc.title,
            url: `${SITE_URL}/services/${svc.slug}`,
          })),
        },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "Services" }], "/services"),
    ],
  });

  const { data: apiServices = FALLBACK_SERVICES, isLoading } = useQuery({
    queryKey: ["public", "services"],
    queryFn: api.getServices,
    placeholderData: FALLBACK_SERVICES,
  });

  const apiBySlug = new Map(apiServices.map((s) => [s.slug, s]));
  const services = FALLBACK_SERVICES.map((fb) => apiBySlug.get(fb.slug) ?? fb);

  return (
    <PublicLayout>
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Services" }]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />
          <h1 className="mt-6 max-w-3xl text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
            Seven engineering practices for governed automation
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            Focused engineering sprints or full-platform delivery across ERPs, document pipelines, and policy control planes.
          </p>

          <div className="mt-12">
            {isLoading && services.length === 0 ? (
              <CardGridSkeleton count={6} />
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {services.map((svc, idx) => {
                  const imageSrc = resolveEditorialImagePath(svc.imagePath);
                  return (
                  <Link
                    key={svc.slug}
                    to={`/services/${svc.slug}`}
                    className="group flex h-full flex-col justify-between rounded-md bg-[#141A20] p-6 transition-colors hover:bg-[#1B232B]"
                  >
                    <div>
                      <img
                        src={imageSrc}
                        srcSet={
                          imageSrc.startsWith("/assets/images/") && imageSrc.endsWith(".webp")
                            ? `${imageSrc.replace(/\.webp$/, "-400.webp")} 400w, ${imageSrc} 800w`
                            : undefined
                        }
                        sizes="(max-width: 767px) 92vw, 380px"
                        alt={`${svc.title} engineering capability`}
                        width={800}
                        height={450}
                        loading={idx < 2 ? "eager" : "lazy"}
                        decoding={idx < 2 ? "sync" : "async"}
                        className="mb-5 aspect-video h-auto w-full rounded object-cover"
                      />
                      <p className="text-xs font-medium text-[#94A3B8]">{svc.category}</p>
                      <h2 className="mt-2 line-clamp-1 text-lg font-semibold text-[#E8EDF2] group-hover:text-[#007A74]">
                        {svc.title}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                        {svc.summary}
                      </p>
                    </div>
                    <div className="mt-6 flex items-center justify-between pt-4 text-xs font-medium text-[#007A74]">
                      <span>{svc.deliveryModel}</span>
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </div>
                  </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
