import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumb, IndustryCard } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api } from "../lib/api";
import { FALLBACK_INDUSTRIES } from "../data/catalogFallback";
import { buildBreadcrumbList, ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function IndustriesPage() {
  useSeo({
    title: "Industries",
    description:
      "Automation architectures engineered for Manufacturing, Export & Supply Chain, Financial Operations, Logistics, and Professional Services.",
    path: "/industries",
    image: "/assets/images/industry-manufacturing-photo.webp",
    imageAlt: "RATVIC industry automation blueprints",
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/industries#webpage`,
        name: "Industries | RATVIC",
        description:
          "Automation architectures engineered for Manufacturing, Export & Supply Chain, Financial Operations, Logistics, and Professional Services.",
        url: `${SITE_URL}/industries`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: FALLBACK_INDUSTRIES.map((ind, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: ind.title,
            url: `${SITE_URL}/industries/${ind.slug}`,
          })),
        },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "Industries" }], "/industries"),
    ],
  });

  const { data: apiIndustries } = useQuery({
    queryKey: ["public", "industries"],
    queryFn: api.getIndustries,
    placeholderData: FALLBACK_INDUSTRIES,
  });

  const industries =
    apiIndustries && apiIndustries.length >= 5 ? apiIndustries : FALLBACK_INDUSTRIES;

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Industries" }]}
            renderLink={(href, label) => <Link to={href} className="hover:text-[#E8EDF2]">{label}</Link>}
          />
          <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            SECTOR ARCHITECTURE
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Automation engineered for physical goods, finance, logistics, and client operations.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            Built around multi-tier supplier documents, ERP ledgers, and compliance checkpoints.
          </p>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {industries.map((ind) => (
              <Link key={ind.slug} to={`/industries/${ind.slug}`} className="block h-full">
                <IndustryCard
                  title={ind.title}
                  summary={ind.summary}
                  imagePath={ind.imagePath}
                />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
