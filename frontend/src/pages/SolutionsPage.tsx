import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api } from "../lib/api";
import { FALLBACK_SOLUTIONS } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

export default function SolutionsPage() {
  useSeo({
    title: "Solutions",
    description: "Applied enterprise automation solutions including deterministic Invoice & PO Reconciliation and Export Compliance Gates.",
    path: "/solutions",
  });

  const { data: solutions = FALLBACK_SOLUTIONS } = useQuery({
    queryKey: ["public", "solutions"],
    queryFn: api.getSolutions,
    placeholderData: FALLBACK_SOLUTIONS,
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            APPLIED SOLUTIONS
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Operational workflows built around strict reconciliation rules.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            Each solution pairs structured document extraction with deterministic rule execution and
            human approval gates.
          </p>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {solutions.map((sol) => (
              <Link
                key={sol.slug}
                to={
                  sol.slug === "invoice-po-reconciliation"
                    ? "/solutions/invoice-po-reconciliation"
                    : "/book-consultation"
                }
                className="flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]"
              >
                <div>
                  <img
                    src={sol.imagePath}
                    alt={`${sol.title} architecture diagram`}
                    loading="lazy"
                    className="mb-5 aspect-video w-full border border-[#26313B] object-cover"
                  />
                  <p className="font-mono text-xs text-[#3DDC97]">{sol.domain}</p>
                  <h2 className="mt-2 line-clamp-1 text-xl font-medium text-[#E8EDF2]">
                    {sol.title}
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {sol.summary}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#3DDC97]">
                  <span>
                    {sol.slug === "invoice-po-reconciliation"
                      ? "Inspect Interactive Workflow"
                      : "Request Architecture Walkthrough"}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
