import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api } from "../lib/api";
import { FALLBACK_INDUSTRIES } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

export default function IndustriesPage() {
  useSeo({
    title: "Industries",
    description: "Automation architectures engineered for Manufacturing and Export & Supply Chain operations.",
    path: "/industries",
  });

  const { data: industries = FALLBACK_INDUSTRIES } = useQuery({
    queryKey: ["public", "industries"],
    queryFn: api.getIndustries,
    placeholderData: FALLBACK_INDUSTRIES,
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            SECTOR ARCHITECTURE
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Automation engineered for physical goods, customs, and plant operations.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            Built around multi-tier supplier documents, ERP ledgers, and compliance checkpoints.
          </p>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            {industries.map((ind) => (
              <Link
                key={ind.slug}
                to={`/industries/${ind.slug}`}
                className="flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]"
              >
                <div>
                  <img
                    src={ind.imagePath}
                    alt={`${ind.title} operational schematic`}
                    loading="lazy"
                    className="mb-5 aspect-video w-full border border-[#26313B] object-cover"
                  />
                  <h2 className="line-clamp-1 text-xl font-medium text-[#E8EDF2]">{ind.title}</h2>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                    {ind.summary}
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#3DDC97]">
                  <span>Inspect Sector Architecture</span>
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
