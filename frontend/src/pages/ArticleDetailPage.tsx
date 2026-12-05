import React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Breadcrumb, ImageReveal } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { PageDetailSkeleton } from "../components/ui/Skeleton";
import { StatusMessage } from "../components/ui/StatusMessage";
import { api } from "../lib/api";
import { FALLBACK_ARTICLES } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="border border-[#26313B] bg-[#141A20] px-1.5 py-0.5 font-mono text-xs text-[#3DDC97]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#E8EDF2]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function ArticleDetailPage() {
  const { slug = "" } = useParams<{ slug: string }>();
  const fallback = FALLBACK_ARTICLES.find((a) => a.slug === slug);

  const { data: fetchedArticle, isLoading } = useQuery({
    queryKey: ["public", "articles", slug],
    queryFn: () => api.getArticle(slug),
    placeholderData: fallback,
    retry: false,
  });
  const article = fetchedArticle ?? fallback;

  const { data: allArticles = FALLBACK_ARTICLES } = useQuery({
    queryKey: ["public", "articles"],
    queryFn: () => api.getArticles(),
    placeholderData: FALLBACK_ARTICLES,
  });

  useSeo({
    title: article ? article.title : "Insight Article",
    description: article?.excerpt || "RATVIC engineering insights.",
    path: `/insights/${slug}`,
    type: "article",
    image: article?.imagePath,
    jsonLd: article
      ? [
          {
            "@type": "Article",
            headline: article.title,
            description: article.excerpt,
            datePublished: article.publishedDate,
            author: { "@type": "Person", name: article.authorName },
            publisher: { "@type": "Organization", name: "RATVIC", url: "https://ratvic.in" },
            image: `https://ratvic.in${article.imagePath}`,
            mainEntityOfPage: `https://ratvic.in/insights/${article.slug}`,
          },
          {
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Home", item: "https://ratvic.in/" },
              { "@type": "ListItem", position: 2, name: "Insights", item: "https://ratvic.in/insights" },
              { "@type": "ListItem", position: 3, name: article.title, item: `https://ratvic.in/insights/${article.slug}` },
            ],
          },
        ]
      : undefined,
  });

  if (isLoading && !article) {
    return (
      <PublicLayout>
        <PageDetailSkeleton />
      </PublicLayout>
    );
  }

  if (!article) {
    return (
      <PublicLayout>
        <div className="mx-auto max-w-4xl px-4 py-16">
          <StatusMessage
            type="error"
            title="Article not found"
            description="The requested technical note could not be located."
            action={
              <Link to="/insights" className="font-mono text-xs text-[#3DDC97] hover:underline">
                Back to Insights
              </Link>
            }
          />
        </div>
      </PublicLayout>
    );
  }

  const blocks = article.bodyMarkdown.split("\n\n");
  const idx = allArticles.findIndex((a) => a.slug === article.slug);
  const prevArticle = idx > 0 ? allArticles[idx - 1] : null;
  const nextArticle = idx >= 0 && idx < allArticles.length - 1 ? allArticles[idx + 1] : null;

  return (
    <PublicLayout>
      <article className="border-b border-[#26313B] py-14 sm:py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Insights", href: "/insights" },
              { label: article.category },
            ]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />

          <div className="mt-6 flex items-center gap-4 font-mono text-xs text-[#94A3B8]">
            <span className="text-[#3DDC97]">{article.category}</span>
            <span>{article.publishedDate}</span>
            <span>{article.readTimeMinutes} min read</span>
          </div>

          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            {article.title}
          </h1>
          <p className="mt-3 text-sm text-[#94A3B8]">
            By {article.authorName} — {article.authorRole}
          </p>

          <div className="mt-8">
            <ImageReveal
              src={article.imagePath}
              alt={`${article.title} visual`}
              className="aspect-video"
              lazy={false}
            />
          </div>

          <div className="mt-10 space-y-5 text-base leading-relaxed text-[#E8EDF2]">
            {blocks.map((block, i) => {
              if (block.startsWith("## ")) {
                return (
                  <h2 key={i} className="pt-4 text-xl font-semibold text-[#E8EDF2]">
                    {block.replace("## ", "")}
                  </h2>
                );
              }
              const lines = block.split("\n");
              if (lines.every((l) => /^(-|\d+\.)\s/.test(l.trim()))) {
                return (
                  <ul key={i} className="space-y-2 border-l-2 border-[#007A74] pl-4 text-sm text-[#94A3B8]">
                    {lines.map((l, liIdx) => (
                      <li key={liIdx}>{renderInlineMarkdown(l.trim())}</li>
                    ))}
                  </ul>
                );
              }
              return (
                <p key={i} className="whitespace-pre-line text-[#94A3B8]">
                  {renderInlineMarkdown(block)}
                </p>
              );
            })}
          </div>

          <div className="mt-14 grid gap-4 border-t border-[#26313B] pt-8 sm:grid-cols-2">
            {prevArticle ? (
              <Link
                to={`/insights/${prevArticle.slug}`}
                className="border border-[#26313B] bg-[#141A20] p-4 hover:border-[#007A74]"
              >
                <p className="flex items-center gap-1.5 font-mono text-[11px] text-[#94A3B8]">
                  <ArrowLeft className="h-3 w-3" /> PREVIOUS ARTICLE
                </p>
                <p className="mt-1.5 line-clamp-1 text-sm font-medium text-[#E8EDF2]">
                  {prevArticle.title}
                </p>
              </Link>
            ) : (
              <div />
            )}
            {nextArticle && (
              <Link
                to={`/insights/${nextArticle.slug}`}
                className="border border-[#26313B] bg-[#141A20] p-4 text-right hover:border-[#007A74]"
              >
                <p className="flex items-center justify-end gap-1.5 font-mono text-[11px] text-[#94A3B8]">
                  NEXT ARTICLE <ArrowRight className="h-3 w-3" />
                </p>
                <p className="mt-1.5 line-clamp-1 text-sm font-medium text-[#E8EDF2]">
                  {nextArticle.title}
                </p>
              </Link>
            )}
          </div>
        </div>
      </article>
    </PublicLayout>
  );
}
