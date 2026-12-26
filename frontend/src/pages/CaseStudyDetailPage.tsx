// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { Breadcrumb, CTASection, ImageReveal } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { PageDetailSkeleton } from "../components/ui/Skeleton";
import { StatusMessage } from "../components/ui/StatusMessage";
import { SocialShareBar } from "../components/interactive/SocialShareBar";
import { api } from "../lib/api";
import { FALLBACK_CASE_STUDIES } from "../data/catalogFallback";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

export default function CaseStudyDetailPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const fallback = FALLBACK_CASE_STUDIES.find((c) => c.slug === slug);

  const { data: fetchedCs, isLoading } = useQuery({
    queryKey: ["public", "case-studies", slug],
    queryFn: () => api.getCaseStudy(slug),
    placeholderData: fallback,
    retry: false,
  });
  const cs = fetchedCs ?? fallback;
  const notFound = !isLoading && !cs;

  useSeo({
    title: cs ? cs.title : notFound ? "Case Study Not Found" : "Case Study",
    description: cs?.summary || "RATVIC reference architecture demonstration.",
    path: `/case-studies/${slug}`,
    image: cs?.imagePath,
    imageAlt: cs ? `${cs.title} architecture blueprint` : undefined,
    noindex: notFound,
    jsonLd: cs
      ? [
          {
            "@type": "TechArticle",
            headline: cs.title,
            description: cs.summary,
            articleSection: cs.classificationLabel,
            author: PUBLISHER_ORGANIZATION,
            publisher: PUBLISHER_ORGANIZATION,
            image: `${SITE_URL}${cs.imagePath}`,
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": `${SITE_URL}/case-studies/${cs.slug}#webpage`,
              url: `${SITE_URL}/case-studies/${cs.slug}`,
              isPartOf: { "@id": WEBSITE_ID },
            },
          },
          buildBreadcrumbList(
            [
              { name: "Home", path: "/" },
              { name: "Case Studies", path: "/case-studies" },
              { name: cs.title },
            ],
            `/case-studies/${cs.slug}`
          ),
        ]
      : undefined,
  });

  if (isLoading && !cs) {
    return (
      <PublicLayout>
        <PageDetailSkeleton />
      </PublicLayout>
    );
  }

  if (!cs) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16">
          <StatusMessage
            type="error"
            title="Case study not found"
            description="The requested demonstration or concept project does not exist."
            action={
              <Link to="/case-studies" className="font-mono text-xs text-[#3DDC97] hover:underline">
                Return to Case Studies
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
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Case Studies", href: "/case-studies" },
              { label: cs.title },
            ]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />

          <div className="mt-6">
            <p className="text-xs font-medium text-[#007A74]">
              {cs.classificationLabel}
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
              {cs.title}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">{cs.summary}</p>
            <div className="mt-4">
              <SocialShareBar path={`/case-studies/${cs.slug}`} title={cs.title} />
            </div>
          </div>

          <div className="mt-8">
            <ImageReveal
              src={cs.imagePath}
              alt={`${cs.title} system schematic`}
              className="aspect-video"
            />
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">Problem &amp; Risk</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">{cs.challenge}</p>
            </div>
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">System Architecture</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">{cs.architecture}</p>
            </div>
          </div>

          <div className="mt-6 rounded-md bg-[#141A20] p-6">
            <h2 className="text-sm font-semibold text-[#E8EDF2]">Governance &amp; Controls</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">{cs.governanceNotes}</p>

            <h3 className="mt-6 text-xs font-semibold text-[#94A3B8]">
              Verified Architectural Outcomes
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#E8EDF2]">
              {cs.outcomes.map((o) => (
                <li key={o} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                  <span>{o}</span>
                </li>
              ))}
            </ul>

            <div className="mt-6 flex flex-wrap gap-2 pt-4">
              {cs.stack.map((tech) => (
                <span
                  key={tech}
                  className="rounded bg-[#0B0F14] px-3 py-1 text-xs font-medium text-[#94A3B8]"
                >
                  {tech}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CTASection
        headline="Want to walk through this reference implementation?"
        description="Our architects can benchmark this blueprint against your internal data volume, ERP integrations, and compliance controls."
        primaryAction={
          <Link
            to="/book-consultation"
            className="rounded bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006863]"
          >
            Schedule Technical Walkthrough
          </Link>
        }
        secondaryAction={
          <Link
            to="/case-studies"
            className="rounded bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#1B232B]"
          >
            All Case Studies
          </Link>
        }
      />
    </PublicLayout>
  );
}
