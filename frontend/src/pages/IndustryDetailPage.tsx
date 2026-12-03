import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { PageDetailSkeleton } from "../components/ui/Skeleton";
import { StatusMessage } from "../components/ui/StatusMessage";
import { api } from "../lib/api";
import { FALLBACK_INDUSTRIES } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

export default function IndustryDetailPage({ fixedSlug }: { fixedSlug?: string }) {
  const params = useParams<{ slug: string }>();
  const slug = fixedSlug || params.slug || "";
  const fallback = FALLBACK_INDUSTRIES.find((i) => i.slug === slug);

  const { data: industry, isLoading } = useQuery({
    queryKey: ["public", "industries", slug],
    queryFn: () => api.getIndustry(slug),
    placeholderData: fallback,
    retry: false,
  });

  useSeo({
    title: industry ? industry.title : "Industry Architecture",
    description: industry?.summary || "Sector-specific enterprise AI and automation blueprint.",
    path: `/industries/${slug}`,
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
            description="Select Manufacturing or Export & Supply Chain."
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
          <Link
            to="/industries"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Industries
          </Link>

          <div className="mt-6 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                SECTOR BLUEPRINT
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
                {industry.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                {industry.operationalContext}
              </p>
            </div>
            <div className="lg:col-span-5">
              <div className="border border-[#26313B] bg-[#141A20] p-2">
                <img
                  src={industry.imagePath}
                  alt={`${industry.title} architecture visual`}
                  className="aspect-video w-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#F59E0B]">
                Operational Bottlenecks
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {industry.painPoints.map((p) => (
                  <li key={p}>• {p}</li>
                ))}
              </ul>
            </div>

            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                RATVIC Automations
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {industry.automations.map((a) => (
                  <li key={a} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{a}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                Compliance &amp; Auditability
              </h2>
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

          <div className="mt-10 flex flex-wrap gap-3">
            <Link
              to="/book-consultation"
              className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]"
            >
              Book Sector Architecture Review
            </Link>
            <Link
              to="/solutions/invoice-po-reconciliation"
              className="border border-[#26313B] bg-[#141A20] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]"
            >
              Try Reconciliation Preview
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
