import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { PageDetailSkeleton } from "../components/ui/Skeleton";
import { StatusMessage } from "../components/ui/StatusMessage";
import { api } from "../lib/api";
import { FALLBACK_SERVICES } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

export default function ServiceDetailPage({ fixedSlug }: { fixedSlug?: string }) {
  const params = useParams<{ slug: string }>();
  const slug = fixedSlug || params.slug || "";

  const fallback = FALLBACK_SERVICES.find((s) => s.slug === slug);

  const { data: service, isLoading } = useQuery({
    queryKey: ["public", "services", slug],
    queryFn: () => api.getService(slug),
    placeholderData: fallback,
    retry: false,
  });

  useSeo({
    title: service ? service.title : "Service Architecture",
    description: service?.summary || "RATVIC enterprise engineering service specifications.",
    path: `/services/${slug}`,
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

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-14 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 font-mono text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> All Services
          </Link>

          <div className="mt-6 grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                {service.category} • {service.deliveryModel}
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
                {service.title}
              </h1>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">{service.summary}</p>
              <div className="mt-6 border border-[#26313B] bg-[#141A20] p-5">
                <p className="font-mono text-xs uppercase text-[#3DDC97]">ARCHITECTURE APPROACH</p>
                <p className="mt-2 text-sm leading-relaxed text-[#E8EDF2]">
                  {service.architectureNotes}
                </p>
              </div>
            </div>
            <div className="lg:col-span-5">
              <div className="border border-[#26313B] bg-[#141A20] p-2">
                <img
                  src={service.imagePath}
                  alt={`${service.title} architecture diagram`}
                  className="aspect-video w-full object-cover"
                />
              </div>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                Engineering Capabilities
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {service.capabilities.map((c) => (
                  <li key={c} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                Governance Controls
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {service.governanceControls.map((g) => (
                  <li key={g} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{g}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                Production Deliverables
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {service.deliverables.map((d) => (
                  <li key={d} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{d}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border border-[#26313B] bg-[#141A20] p-6">
            <div>
              <h3 className="text-lg font-medium text-[#E8EDF2]">
                Scope {service.title} for your stack
              </h3>
              <p className="mt-1 text-sm text-[#94A3B8]">
                Discuss schema boundaries, deployment topology, and delivery timelines.
              </p>
            </div>
            <Link
              to="/book-consultation"
              className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]"
            >
              Book Consultation
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
