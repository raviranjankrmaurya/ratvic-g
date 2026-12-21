import React from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Accordion, Breadcrumb, CTASection, ImageReveal } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { PageDetailSkeleton } from "../components/ui/Skeleton";
import { StatusMessage } from "../components/ui/StatusMessage";
import { api } from "../lib/api";
import { ARTICLE_AEO_GUIDES } from "../data/aeoArticles";
import { FALLBACK_ARTICLES } from "../data/catalogFallback";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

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
  const guide = article ? ARTICLE_AEO_GUIDES[article.slug] : undefined;
  const notFound = !isLoading && !article;

  const { data: apiArticles = [] } = useQuery({
    queryKey: ["public", "articles"],
    queryFn: () => api.getArticles(),
    placeholderData: FALLBACK_ARTICLES,
  });
  const mergedArticlesMap = new Map(FALLBACK_ARTICLES.map((a) => [a.slug, a]));
  for (const item of apiArticles) mergedArticlesMap.set(item.slug, item);
  const allArticles = Array.from(mergedArticlesMap.values()).sort((a, b) =>
    b.publishedDate.localeCompare(a.publishedDate)
  );

  useSeo({
    title: article ? article.title : notFound ? "Article Not Found" : "Insight Article",
    description: article?.excerpt || "RATVIC engineering insights.",
    path: `/insights/${slug}`,
    type: article ? "article" : "website",
    image: article?.imagePath,
    imageAlt: article ? `${article.title} editorial visual` : undefined,
    publishedTime: article?.publishedDate,
    modifiedTime: article?.publishedDate,
    noindex: notFound,
    jsonLd: article
      ? [
          {
            "@type": "BlogPosting",
            headline: article.title,
            description: guide?.directAnswer || article.excerpt,
            articleSection: article.category,
            datePublished: article.publishedDate,
            dateModified: article.publishedDate,
            author: {
              "@type": "Organization",
              name: article.authorName,
              url: SITE_URL,
            },
            publisher: PUBLISHER_ORGANIZATION,
            image: `${SITE_URL}${article.imagePath}`,
            mainEntityOfPage: {
              "@type": "WebPage",
              "@id": `${SITE_URL}/insights/${article.slug}#webpage`,
              url: `${SITE_URL}/insights/${article.slug}`,
              isPartOf: { "@id": WEBSITE_ID },
            },
          },
          ...(guide && guide.faqs.length > 0
            ? [
                {
                  "@type": "FAQPage",
                  mainEntity: guide.faqs.map((faq) => ({
                    "@type": "Question",
                    name: faq.title,
                    acceptedAnswer: {
                      "@type": "Answer",
                      text: faq.content,
                    },
                  })),
                },
              ]
            : []),
          buildBreadcrumbList(
            [
              { name: "Home", path: "/" },
              { name: "Insights", path: "/insights" },
              { name: article.title },
            ],
            `/insights/${article.slug}`
          ),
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

          {guide && (
            <section
              aria-labelledby="direct-answer-heading"
              className="mt-8 rounded-xl border border-[#007A74]/60 bg-[#141A20] p-6"
            >
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#3DDC97]">
                DIRECT ENGINEERING ANSWER
              </p>
              <h2 id="direct-answer-heading" className="mt-2 text-lg font-medium text-[#E8EDF2]">
                {guide.question}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">{guide.directAnswer}</p>
            </section>
          )}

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

          {guide && (
            <div className="mt-12 space-y-10 border-t border-[#26313B] pt-10">
              <section aria-labelledby="workflow-example-heading">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                  WORKFLOW EXAMPLE
                </p>
                <h2 id="workflow-example-heading" className="mt-2 text-xl font-semibold text-[#E8EDF2]">
                  {guide.workflowTitle}
                </h2>
                <p className="mt-2 text-sm text-[#94A3B8]">{guide.workflowScenario}</p>
                <ol className="mt-5 grid gap-3 sm:grid-cols-2">
                  {guide.workflowSteps.map((step) => (
                    <li
                      key={step.stage}
                      className="rounded-lg border border-[#26313B] bg-[#141A20] p-4"
                    >
                      <p className="font-mono text-xs font-medium text-[#3DDC97]">{step.stage}</p>
                      <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8]">
                        {renderInlineMarkdown(step.detail)}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="grid gap-6 sm:grid-cols-2" aria-label="Benefits and Limitations">
                <div className="rounded-xl border border-[#26313B] bg-[#141A20] p-5">
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                    BENEFITS
                  </p>
                  <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                    {guide.benefits.map((b) => (
                      <li key={b} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl border border-[#26313B] bg-[#141A20] p-5">
                  <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#F59E0B]">
                    OPERATIONAL LIMITATIONS
                  </p>
                  <ul className="mt-4 space-y-2.5 text-sm text-[#CBD5E1]">
                    {guide.limitations.map((lim) => (
                      <li key={lim} className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                        <span>{lim}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </section>

              {guide.faqs.length > 0 && (
                <section aria-labelledby="article-faq-heading">
                  <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
                    FREQUENTLY ASKED QUESTIONS
                  </p>
                  <h2 id="article-faq-heading" className="mt-2 mb-4 text-xl font-semibold text-[#E8EDF2]">
                    Technical Q&amp;A
                  </h2>
                  <Accordion items={guide.faqs} />
                </section>
              )}

              {guide.relatedLinks.length > 0 && (
                <section aria-labelledby="related-services-heading">
                  <h2 id="related-services-heading" className="font-mono text-xs uppercase tracking-[0.16em] text-[#94A3B8]">
                    RELATED SERVICES &amp; SOLUTIONS
                  </h2>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    {guide.relatedLinks.map((rel) => (
                      <Link
                        key={rel.to}
                        to={rel.to}
                        className="rounded-lg border border-[#26313B] bg-[#141A20] p-4 transition-colors hover:border-[#007A74]"
                      >
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#3DDC97]">
                          {rel.tag}
                        </p>
                        <p className="mt-1.5 text-sm font-medium text-[#E8EDF2]">{rel.label}</p>
                      </Link>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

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
      {guide && (
        <CTASection
          eyebrow="NEXT STEP"
          headline="Put governed deterministic workflows into production."
          description="Scope your ERP adapters, tolerance rules, or extraction pipeline directly with RATVIC engineers."
          primaryAction={
            <Link
              to={guide.ctaTo}
              className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#00645f]"
            >
              {guide.ctaLabel}
            </Link>
          }
          secondaryAction={
            <Link
              to="/contact"
              className="border border-[#26313B] bg-[#141A20] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Contact Engineers
            </Link>
          }
        />
      )}
    </PublicLayout>
  );
}
