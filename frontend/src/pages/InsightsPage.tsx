// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArticleCard, Breadcrumb, Tabs } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { StatusMessage } from "../components/ui/StatusMessage";
import { api } from "../lib/api";
import { FALLBACK_ARTICLES } from "../data/catalogFallback";
import { buildBreadcrumbList, ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const CATEGORIES = [
  { id: "All", label: "All Topics" },
  { id: "Architecture", label: "Architecture" },
  { id: "Security", label: "Security" },
  { id: "Operations", label: "Operations" },
];

export default function InsightsPage() {
  useSeo({
    title: "Insights & Engineering Guides",
    description:
      "Answer-focused technical guides on deterministic AI verification, invoice and PO reconciliation, three-way matching, manufacturing automation, and HttpOnly security.",
    path: "/insights",
    image: "/assets/images/solution-reconciliation-photo.webp",
    imageAlt: "RATVIC engineering insights and operational automation guides",
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": `${SITE_URL}/insights#webpage`,
        name: "Insights & Engineering Guides | RATVIC",
        description:
          "Answer-focused technical guides on deterministic AI verification, invoice and PO reconciliation, three-way matching, manufacturing automation, and HttpOnly security.",
        url: `${SITE_URL}/insights`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
        mainEntity: {
          "@type": "ItemList",
          itemListElement: FALLBACK_ARTICLES.map((art, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: art.title,
            url: `${SITE_URL}/insights/${art.slug}`,
          })),
        },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "Insights" }], "/insights"),
    ],
  });

  const [searchParams, setSearchParams] = useSearchParams();
  const initialCategory = searchParams.get("category");
  const [category, setCategory] = useState(
    initialCategory && CATEGORIES.some((c) => c.id === initialCategory) ? initialCategory : "All"
  );
  const [query, setQuery] = useState(() => searchParams.get("q") || "");

  const filteredFallback =
    category === "All"
      ? FALLBACK_ARTICLES
      : FALLBACK_ARTICLES.filter((a) => a.category.toLowerCase() === category.toLowerCase());

  const { data: apiArticles = [] } = useQuery({
    queryKey: ["public", "articles", category],
    queryFn: () => api.getArticles(category),
    placeholderData: filteredFallback,
  });

  const mergedBySlug = new Map(filteredFallback.map((a) => [a.slug, a]));
  for (const item of apiArticles) {
    mergedBySlug.set(item.slug, item);
  }
  const qLower = query.trim().toLowerCase();
  const articles = Array.from(mergedBySlug.values())
    .filter(
      (a) =>
        !qLower ||
        a.title.toLowerCase().includes(qLower) ||
        a.excerpt.toLowerCase().includes(qLower) ||
        a.category.toLowerCase().includes(qLower)
    )
    .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));

  return (
    <PublicLayout>
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[{ label: "Home", href: "/" }, { label: "Insights" }]}
            renderLink={(href, label) => <Link to={href} className="hover:text-[#E8EDF2]">{label}</Link>}
          />
          <h1 className="mt-6 max-w-3xl text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
            Technical notes on governed AI and deterministic systems
          </h1>

          <div className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              items={CATEGORIES}
              activeId={category}
              onChange={(next) => {
                setCategory(next);
                const params = new URLSearchParams(searchParams);
                if (next === "All") params.delete("category");
                else params.set("category", next);
                setSearchParams(params, { replace: true });
              }}
            />
            <input
              type="search"
              aria-label="Filter engineering guides"
              value={query}
              onChange={(e) => {
                const nextQ = e.target.value;
                setQuery(nextQ);
                const params = new URLSearchParams(searchParams);
                if (!nextQ.trim()) params.delete("q");
                else params.set("q", nextQ);
                setSearchParams(params, { replace: true });
              }}
              placeholder="Filter topics (e.g. matching, GST, audit)..."
              className="min-h-[40px] w-full rounded-md border border-[#26313B] bg-[#141A20] px-3.5 py-2 text-xs text-[#E8EDF2] placeholder:text-[#94A3B8] focus:border-[#007A74] focus:outline-none sm:w-72"
            />
          </div>

          <div className="mt-10">
            {articles.length === 0 ? (
              <StatusMessage
                title="No articles in this category"
                description="Try selecting a different engineering topic filter."
              />
            ) : (
              <div className="grid gap-6 md:grid-cols-3">
                {articles.map((art, idx) => (
                  <Link key={art.slug} to={`/insights/${art.slug}`} className="block h-full">
                    <ArticleCard
                      category={art.category}
                      readTimeMinutes={art.readTimeMinutes}
                      title={art.title}
                      excerpt={art.excerpt}
                      publishedDate={art.publishedDate}
                      imagePath={art.imagePath}
                      imagePriority={idx < 2}
                    />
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
