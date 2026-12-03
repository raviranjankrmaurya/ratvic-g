import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { StatusMessage } from "../components/ui/StatusMessage";
import { api } from "../lib/api";
import { FALLBACK_ARTICLES } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

const CATEGORIES = ["All", "Architecture", "Security", "Operations"];

export default function InsightsPage() {
  useSeo({
    title: "Insights & Engineering Blog",
    description: "Technical architecture notes on deterministic AI verification, HttpOnly security, and manufacturing ERP automation.",
    path: "/insights",
  });

  const [category, setCategory] = useState("All");

  const filteredFallback =
    category === "All"
      ? FALLBACK_ARTICLES
      : FALLBACK_ARTICLES.filter((a) => a.category.toLowerCase() === category.toLowerCase());

  const { data: articles = filteredFallback } = useQuery({
    queryKey: ["public", "articles", category],
    queryFn: () => api.getArticles(category),
    placeholderData: filteredFallback,
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            ENGINEERING INSIGHTS
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Technical notes on governed AI and deterministic systems.
          </h1>

          <div className="mt-8 flex flex-wrap gap-2 border-b border-[#26313B] pb-6">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`border px-3.5 py-1.5 font-mono text-xs transition-colors ${
                  category === cat
                    ? "border-[#007A74] bg-[#007A74]/25 text-[#E8EDF2]"
                    : "border-[#26313B] bg-[#141A20] text-[#94A3B8] hover:text-[#E8EDF2]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-10">
            {articles.length === 0 ? (
              <StatusMessage
                title="No articles in this category"
                description="Try selecting a different engineering topic filter."
              />
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {articles.map((art) => (
                  <Link
                    key={art.slug}
                    to={`/insights/${art.slug}`}
                    className="flex h-full flex-col justify-between border border-[#26313B] bg-[#141A20] p-6 hover:border-[#007A74]"
                  >
                    <div>
                      <img
                        src={art.imagePath}
                        alt={`${art.title} editorial header`}
                        loading="lazy"
                        className="mb-5 aspect-video w-full border border-[#26313B] object-cover"
                      />
                      <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                        <span className="text-[#3DDC97]">{art.category}</span>
                        <span>{art.readTimeMinutes} MIN READ</span>
                      </div>
                      <h2 className="mt-2 line-clamp-1 text-lg font-medium text-[#E8EDF2]">
                        {art.title}
                      </h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#94A3B8]">
                        {art.excerpt}
                      </p>
                    </div>
                    <div className="mt-6 flex items-center justify-between border-t border-[#26313B] pt-4 font-mono text-xs text-[#94A3B8]">
                      <span>{art.publishedDate}</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#3DDC97]" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
