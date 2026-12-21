import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumb, CaseStudyCard, Tabs } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api } from "../lib/api";
import { FALLBACK_CASE_STUDIES } from "../data/catalogFallback";
import { buildBreadcrumbList, ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function CaseStudiesPage() {
  useSeo({
    title: "Case Studies & Demonstrations",
    description:
      "Transparent RATVIC Concept Projects and Product Demonstrations across reconciliation, customs parity, and governed procurement.",
    path: "/case-studies",
    image: "/assets/images/solution-reconciliation-photo.webp",
    imageAlt: "RATVIC engineering demonstrations and reference concept projects",
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/case-studies#webpage`,
        name: "Case Studies & Demonstrations | RATVIC",
        description:
          "Transparent RATVIC Concept Projects and Product Demonstrations across reconciliation, customs parity, and governed procurement.",
        url: `${SITE_URL}/case-studies`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: FALLBACK_CASE_STUDIES.map((cs, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: cs.title,
            url: `${SITE_URL}/case-studies/${cs.slug}`,
          })),
        },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "Case Studies" }], "/case-studies"),
    ],
  });

  const [filter, setFilter] = useState("All");

  const { data: caseStudies = FALLBACK_CASE_STUDIES } = useQuery({
    queryKey: ["public", "case-studies"],
    queryFn: api.getCaseStudies,
    placeholderData: FALLBACK_CASE_STUDIES,
  });

  const filtered =
    filter === "All"
      ? caseStudies
      : caseStudies.filter((c) => c.classificationLabel.toLowerCase() === filter.toLowerCase());

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Case Studies" }]}
            renderLink={(href, label) => <Link to={href} className="hover:text-[#E8EDF2]">{label}</Link>}
          />
          <p className="mt-6 font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            CASE STUDIES &amp; DEMONSTRATIONS
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Product Demonstrations and Reference Concept Projects.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            Every entry below is explicitly labeled as a runnable Product Demonstration or
            architectural Concept Project—never disguised as inflated customer claims.
          </p>

          <div className="mt-8">
            <Tabs
              items={[
                { id: "All", label: "All Blueprints" },
                { id: "Product Demonstration", label: "Product Demonstrations" },
                { id: "Concept Project", label: "Concept Projects" },
              ]}
              activeId={filter}
              onChange={setFilter}
            />
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {filtered.map((cs) => (
              <Link key={cs.slug} to={`/case-studies/${cs.slug}`} className="block h-full">
                <CaseStudyCard
                  classificationLabel={cs.classificationLabel}
                  industrySlug={cs.industrySlug}
                  title={cs.title}
                  summary={cs.summary}
                  stack={cs.stack}
                  imagePath={cs.imagePath}
                />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
