import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Breadcrumb,
  CTASection,
  SolutionCard,
} from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api } from "../lib/api";
import { FALLBACK_SOLUTIONS } from "../data/catalogFallback";
import { SOLUTION_DETAILS } from "../data/detailCatalogExtensions";
import { buildBreadcrumbList, ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const DETAIL_SLUGS = new Set(SOLUTION_DETAILS.map((s) => s.slug));

export default function SolutionsPage() {
  useSeo({
    title: "Solutions",
    description:
      "Applied enterprise automation solutions including deterministic Invoice & PO Reconciliation, Document Processing, Approval Workflows, and Enterprise Workflow Automation.",
    path: "/solutions",
    image: "/assets/images/solution-reconciliation-photo.webp",
    imageAlt: "RATVIC deterministic operational workflow solutions",
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/solutions#webpage`,
        name: "Solutions | RATVIC",
        description:
          "Applied enterprise automation solutions including deterministic Invoice & PO Reconciliation, Document Processing, Approval Workflows, and Enterprise Workflow Automation.",
        url: `${SITE_URL}/solutions`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: SOLUTION_DETAILS.map((sol, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: sol.title,
            url: `${SITE_URL}/solutions/${sol.slug}`,
          })),
        },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "Solutions" }], "/solutions"),
    ],
  });

  const { data: apiSolutions = FALLBACK_SOLUTIONS } = useQuery({
    queryKey: ["public", "solutions"],
    queryFn: api.getSolutions,
    placeholderData: FALLBACK_SOLUTIONS,
  });

  const apiBySlug = new Map(apiSolutions.map((s) => [s.slug, s]));
  const solutions = FALLBACK_SOLUTIONS.map((fb) => apiBySlug.get(fb.slug) ?? fb);

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Solutions" }]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />

          <div className="mt-6 max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
              APPLIED SOLUTIONS
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
              Operational workflows built around strict reconciliation rules.
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
              Each solution pairs structured document extraction with deterministic rule execution and human approval gates.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {solutions.map((sol) => {
              const hasDetailRoute = DETAIL_SLUGS.has(sol.slug);
              return (
                <Link
                  key={sol.slug}
                  to={hasDetailRoute ? `/solutions/${sol.slug}` : "/book-consultation"}
                >
                  <SolutionCard
                    domain={sol.domain}
                    title={sol.title}
                    summary={sol.summary}
                    imagePath={sol.imagePath}
                    ctaLabel={
                      sol.slug === "invoice-po-reconciliation"
                        ? "Inspect Interactive Workflow"
                        : hasDetailRoute
                          ? "Explore Solution Architecture"
                          : "Request Architecture Walkthrough"
                    }
                  />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <CTASection
        eyebrow="SOLUTION ARCHITECTURE"
        headline="Need deterministic verification tailored to your ERP stack?"
        description="Schedule a technical scoping review with RATVIC engineers to map document schemas, approval thresholds, and exception routing."
        primaryAction={
          <Link
            to="/book-consultation"
            className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#00645f]"
          >
            Book a Consultation
          </Link>
        }
        secondaryAction={
          <Link
            to="/services"
            className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#3DDC97]"
          >
            Explore Engineering Services
          </Link>
        }
      />
    </PublicLayout>
  );
}
