// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Clock, Search, Sparkles, X } from "lucide-react";
import {
  FALLBACK_ARTICLES,
  FALLBACK_CASE_STUDIES,
  FALLBACK_INDUSTRIES,
  FALLBACK_SERVICES,
  FALLBACK_SOLUTIONS,
} from "../../data/catalogFallback";
import { resolveBrowserApiBaseUrl } from "../../../../packages/api-client/src";

export interface PublicSearchCitation {
  type: string;
  title: string;
  snippet: string;
  url: string;
}

export interface PublicSearchResult {
  query: string;
  answer: string;
  sourceMode: "BACKEND_GROUNDED" | "LOCAL_CATALOG";
  citations: PublicSearchCitation[];
}

const SUGGESTED_QUESTIONS = [
  "How does RATVIC automate invoice reconciliation?",
  "What does RATVIC offer for manufacturing?",
  "How do human approval workflows work?",
  "Which integrations are supported?",
];

const RECENT_SEARCHES_KEY = "ratvic_public_recent_searches";

function readRecentSearches(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string").slice(0, 4) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(q: string) {
  if (typeof window === "undefined") return;
  try {
    const prev = readRecentSearches().filter((x) => x.toLowerCase() !== q.toLowerCase());
    window.sessionStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify([q, ...prev].slice(0, 4)));
  } catch {
    // Ignore storage restriction
  }
}

function runLocalCatalogSearch(query: string): PublicSearchResult {
  const q = query.trim().toLowerCase();
  const tokens = q.split(/\s+/).filter((t) => t.length > 1);

  interface IndexedDoc extends PublicSearchCitation {
    searchable: string;
  }

  const docs: IndexedDoc[] = [
    ...FALLBACK_SOLUTIONS.map((s) => ({
      type: "Solution",
      title: s.title,
      snippet: `${s.summary} ${s.architectureOverview}`,
      url: `/solutions/${s.slug}`,
      searchable: `${s.title} ${s.domain} ${s.summary} ${s.architectureOverview} ${s.integrations.join(" ")} ${s.controls.join(" ")}`.toLowerCase(),
    })),
    ...FALLBACK_SERVICES.map((s) => ({
      type: "Service",
      title: s.title,
      snippet: `${s.summary} ${s.architectureNotes}`,
      url: `/services/${s.slug}`,
      searchable: `${s.title} ${s.category} ${s.summary} ${s.architectureNotes} ${s.capabilities.join(" ")}`.toLowerCase(),
    })),
    ...FALLBACK_INDUSTRIES.map((i) => ({
      type: "Industry",
      title: i.title,
      snippet: `${i.summary} ${i.operationalContext}`,
      url: `/industries/${i.slug}`,
      searchable: `${i.title} ${i.summary} ${i.operationalContext} ${i.automations.join(" ")}`.toLowerCase(),
    })),
    ...FALLBACK_CASE_STUDIES.map((c) => ({
      type: c.classificationLabel,
      title: c.title,
      snippet: c.summary,
      url: `/case-studies/${c.slug}`,
      searchable: `${c.title} ${c.summary} ${c.architecture} ${c.stack.join(" ")}`.toLowerCase(),
    })),
    ...FALLBACK_ARTICLES.map((a) => ({
      type: "Insight",
      title: a.title,
      snippet: a.excerpt,
      url: `/insights/${a.slug}`,
      searchable: `${a.title} ${a.category} ${a.excerpt} ${a.bodyMarkdown}`.toLowerCase(),
    })),
  ];

  const scored = docs
    .map((doc) => {
      let score = 0;
      if (doc.title.toLowerCase().includes(q)) score += 12;
      if (doc.searchable.includes(q)) score += 6;
      for (const t of tokens) {
        if (doc.title.toLowerCase().includes(t)) score += 4;
        if (doc.searchable.includes(t)) score += 2;
      }
      return { doc, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((item) => ({
      type: item.doc.type,
      title: item.doc.title,
      snippet: item.doc.snippet,
      url: item.doc.url,
    }));

  const answer =
    scored.length > 0
      ? `Based on RATVIC public architecture documentation: ${scored
          .slice(0, 2)
          .map((c) => `${c.title} — ${c.snippet}`)
          .join(" ")}`
      : "No exact match was found in RATVIC's public documentation. Try searching for reconciliation, approval workflows, manufacturing, or ERP integrations.";

  return {
    query,
    answer,
    sourceMode: "LOCAL_CATALOG",
    citations: scored,
  };
}

export function AiSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PublicSearchResult | null>(null);
  const [recent, setRecent] = useState<string[]>(() => readRecentSearches());

  const apiBase = useMemo(
    () => resolveBrowserApiBaseUrl(import.meta.env.VITE_API_BASE_URL || ""),
    [],
  );

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const executeSearch = async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) return;
    setQuery(trimmed);
    setLoading(true);
    setErrorMsg(null);
    saveRecentSearch(trimmed);
    setRecent(readRecentSearches());

    const localFallback = runLocalCatalogSearch(trimmed);

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch(`${apiBase}/api/v1/public/search`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (res.ok) {
        const data = (await res.json()) as {
          query: string;
          answer: string;
          citations: PublicSearchCitation[];
        };
        setResult({
          query: data.query || trimmed,
          answer: data.answer || localFallback.answer,
          citations: data.citations?.length ? data.citations : localFallback.citations,
          sourceMode: "BACKEND_GROUNDED",
        });
      } else if (res.status === 429) {
        setErrorMsg("Search rate limit reached. Showing local public catalog summary instead.");
        setResult(localFallback);
      } else {
        setErrorMsg("Live AI search is temporarily unavailable. Showing verified local catalog results.");
        setResult(localFallback);
      }
    } catch {
      setResult(localFallback);
    } finally {
      setLoading(false);
    }
  };

  const resetSearch = () => {
    setQuery("");
    setResult(null);
    setErrorMsg(null);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="RATVIC AI Search"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-16 sm:pt-24"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-md border border-[#26313B] bg-[#141A20] shadow-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeSearch(query);
          }}
          className="flex items-center gap-3 border-b border-[#26313B] px-4 py-3.5 sm:px-5"
        >
          <Sparkles className="h-4 w-4 shrink-0 text-[#3DDC97]" strokeWidth={1.75} />
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask a question or search RATVIC solutions, services, and industries..."
            aria-label="Search RATVIC documentation and answers"
            className="w-full bg-transparent text-sm text-[#E8EDF2] placeholder:text-[#94A3B8] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-md bg-[#007A74] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#006863] disabled:opacity-50"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span className="hidden sm:inline">{loading ? "Searching..." : "Ask AI"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI search"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#26313B] text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <X className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </form>

        {/* Body */}
        <div className="max-h-[70vh] overflow-y-auto p-4 sm:p-5 space-y-5">
          {errorMsg && (
            <div role="alert" className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]">
              {errorMsg}
            </div>
          )}

          {!result && !loading && (
            <div className="space-y-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3DDC97]">
                  SUGGESTED QUESTIONS
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void executeSearch(q)}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#26313B] bg-[#0B0F14]/80 px-3.5 py-2.5 text-left text-xs text-[#E8EDF2] transition-colors hover:border-[#007A74]"
                    >
                      <span>{q}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#3DDC97]" strokeWidth={1.75} />
                    </button>
                  ))}
                </div>
              </div>

              {recent.length > 0 && (
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">
                    RECENT SEARCHES
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {recent.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => void executeSearch(item)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
                      >
                        <Clock className="h-3 w-3 text-[#3DDC97]" strokeWidth={1.75} />
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {loading && (
            <div className="space-y-3 py-4" aria-live="polite">
              <div className="h-4 w-1/3 animate-pulse rounded bg-[#26313B]" />
              <div className="h-16 w-full animate-pulse rounded-lg bg-[#141A20]" />
              <div className="h-12 w-full animate-pulse rounded-lg bg-[#141A20]" />
            </div>
          )}

          {result && !loading && (
            <div className="space-y-4">
              <div className="rounded-lg border border-[#007A74]/40 bg-[#0B0F14]/80 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#3DDC97]">
                    <Sparkles className="h-3 w-3" strokeWidth={1.75} />
                    {result.sourceMode === "BACKEND_GROUNDED"
                      ? "Verified Public Knowledge Answer"
                      : "Grounded Public Catalog Summary"}
                  </span>
                    <span className="font-mono text-[10px] text-[#94A3B8]">
                      Public docs only · Zero private data
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#E8EDF2]">{result.answer}</p>
                  <button
                    type="button"
                    onClick={resetSearch}
                    className="mt-3 font-mono text-[11px] text-[#3DDC97] hover:underline"
                  >
                    Clear search &amp; ask another question
                  </button>
                </div>

                {result.citations.length === 0 ? (
                  <div className="rounded-lg border border-[#26313B] bg-[#141A20]/80 p-4 text-xs text-[#94A3B8]">
                    No direct matches found for <span className="text-[#E8EDF2]">&ldquo;{result.query}&rdquo;</span> in published public RATVIC docs. Try asking about invoice reconciliation, manufacturing, or ERP integration.
                  </div>
                ) : (
                <div className="space-y-2">
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">
                    SOURCE PAGES ({result.citations.length})
                  </p>
                  <div className="space-y-2">
                    {result.citations.map((cite) => (
                      <Link
                        key={cite.url + cite.title}
                        to={cite.url}
                        onClick={onClose}
                        className="group flex items-start justify-between gap-3 rounded-lg border border-[#26313B] bg-[#141A20]/80 p-3.5 transition-colors hover:border-[#007A74]"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] uppercase text-[#3DDC97]">
                              {cite.type}
                            </span>
                            <p className="truncate text-xs font-semibold text-[#E8EDF2] group-hover:text-[#3DDC97]">
                              {cite.title}
                            </p>
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-xs text-[#94A3B8]">{cite.snippet}</p>
                        </div>
                        <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-[#3DDC97]" strokeWidth={1.75} />
                      </Link>
                    ))}
                  </div>
                </div>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
