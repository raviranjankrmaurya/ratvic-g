import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api } from "../lib/api";
import { FALLBACK_CASE_STUDIES } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

export default function CaseStudiesPage() {
  useSeo({
    title: "Case Studies & Demonstrations",
    description:
      "Transparent RATVIC Concept Projects and Product Demonstrations across reconciliation, customs parity, and governed procurement.",
    path: "/case-studies",
  });

  const { data: caseStudies = FALLBACK_CASE_STUDIES } = useQuery({
    queryKey: ["public", "case-studies"],
    queryFn: api.getCaseStudies,
    placeholderData: FALLBACK_CASE_STUDIES,
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            CASE STUDIES &amp; DEMONSTRATIONS
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Product Demonstrations and Reference Concept Projects.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            Every entry below is explicitly labeled as a runnable Product Demonstration or
            architectural Concept Project—never disguised as inflated customer claims.
          </p>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            {caseStudies.map((cs) => (
              <Link
                key={cs.slug}
                to={`/case-studies/${cs.slug}`}
                className="flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]"
              >
                <div>
                  <img
                    src={cs.imagePath}
                    alt={`${cs.title} blueprint`}
                    loading="lazy"
                    className="mb-5 aspect-video w-full border border-[#26313B] object-cover"
                  />
                  <span className="inline-block border border-[#007A74]/60 bg-[#0B0F14] px-2.5 py-0.5 font-mono text-[11px] uppercase text-[#3DDC97]">
                    {cs.classificationLabel}
                  </span>
                  <h2 className="mt-3 line-clamp-1 text-lg font-medium text-[#E8EDF2]">
                    {cs.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {cs.summary}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#94A3B8]">
                  <span>{cs.stack.slice(0, 3).join(" · ")}</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
