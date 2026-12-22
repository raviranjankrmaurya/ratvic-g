// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Grounded search service over strictly published public RATVIC catalog content.
 * Never queries tenant, CRM, user, or console records.
 */
@Service
@Transactional(readOnly = true)
public class PublicSearchService {

    private static final Set<String> STOP_WORDS = Set.of(
            "the", "and", "for", "with", "how", "does", "what", "which", "are",
            "can", "you", "your", "our", "from", "into", "that", "this", "work", "works");

    private final PublicCmsService cmsService;

    public PublicSearchService(PublicCmsService cmsService) {
        this.cmsService = cmsService;
    }

    public record SearchCitation(String type, String title, String snippet, String url) {}

    public record PublicSearchResponse(
            String query,
            String answer,
            String sourceMode,
            List<SearchCitation> citations) {}

    private record IndexedDocument(
            String type,
            String title,
            String snippet,
            String url,
            String bodyText) {}

    public PublicSearchResponse search(String rawQuery) {
        String query = rawQuery == null ? "" : rawQuery.trim();
        if (query.length() > 240) {
            query = query.substring(0, 240);
        }

        List<IndexedDocument> corpus = buildPublicCorpus();
        if (!StringUtils.hasText(query)) {
            List<SearchCitation> defaults = corpus.stream()
                    .limit(4)
                    .map(d -> new SearchCitation(d.type(), d.title(), truncate(d.snippet(), 180), d.url()))
                    .toList();
            return new PublicSearchResponse(
                    "",
                    "Ask about RATVIC services, two-way or three-way invoice & PO reconciliation, document pipelines, supported ERP connectors, or industry workflows.",
                    "BACKEND_GROUNDED",
                    defaults);
        }

        String normalizedQuery = query.toLowerCase(Locale.ROOT);
        List<String> tokens = tokenize(normalizedQuery);

        List<Map.Entry<IndexedDocument, Integer>> ranked = corpus.stream()
                .map(doc -> Map.entry(doc, score(doc, normalizedQuery, tokens)))
                .filter(entry -> entry.getValue() > 0)
                .sorted((a, b) -> Integer.compare(b.getValue(), a.getValue()))
                .limit(5)
                .toList();

        if (ranked.isEmpty()) {
            List<SearchCitation> fallback = corpus.stream()
                    .limit(3)
                    .map(d -> new SearchCitation(d.type(), d.title(), truncate(d.snippet(), 180), d.url()))
                    .toList();
            return new PublicSearchResponse(
                    query,
                    "No direct public documentation match was found for \"" + query + "\". Explore our core reconciliation platform, engineering services, or book an engineering consultation.",
                    "BACKEND_GROUNDED",
                    fallback);
        }

        List<SearchCitation> citations = ranked.stream()
                .map(e -> {
                    IndexedDocument d = e.getKey();
                    return new SearchCitation(d.type(), d.title(), truncate(d.snippet(), 200), d.url());
                })
                .toList();

        IndexedDocument top = ranked.get(0).getKey();
        StringBuilder answer = new StringBuilder();
        answer.append(top.title()).append(": ").append(truncate(top.snippet(), 220));
        if (ranked.size() > 1) {
            IndexedDocument second = ranked.get(1).getKey();
            answer.append(" Related documentation: ").append(second.title())
                    .append(" — ").append(truncate(second.snippet(), 150));
        }

        return new PublicSearchResponse(query, answer.toString(), "BACKEND_GROUNDED", citations);
    }

    private List<IndexedDocument> buildPublicCorpus() {
        List<IndexedDocument> docs = new ArrayList<>();

        for (SolutionEntity s : cmsService.getSolutions()) {
            docs.add(new IndexedDocument(
                    "Solution",
                    s.getTitle(),
                    firstNonBlank(s.getSummary(), s.getArchitectureOverview()),
                    "/solutions/" + s.getSlug(),
                    join(s.getDomain(), s.getSummary(), s.getArchitectureOverview())));
        }
        for (ServiceEntity s : cmsService.getServices()) {
            docs.add(new IndexedDocument(
                    "Service",
                    s.getTitle(),
                    firstNonBlank(s.getSummary(), s.getArchitectureNotes()),
                    "/services/" + s.getSlug(),
                    join(s.getCategory(), s.getDeliveryModel(), s.getSummary(), s.getArchitectureNotes())));
        }
        for (IndustryEntity i : cmsService.getIndustries()) {
            docs.add(new IndexedDocument(
                    "Industry",
                    i.getTitle(),
                    firstNonBlank(i.getSummary(), i.getOperationalContext()),
                    "/industries/" + i.getSlug(),
                    join(i.getSummary(), i.getOperationalContext())));
        }
        for (CaseStudyEntity c : cmsService.getCaseStudies()) {
            docs.add(new IndexedDocument(
                    firstNonBlank(c.getClassificationLabel(), "Reference Architecture"),
                    c.getTitle(),
                    firstNonBlank(c.getSummary(), c.getArchitecture()),
                    "/case-studies/" + c.getSlug(),
                    join(c.getIndustrySlug(), c.getSummary(), c.getChallenge(), c.getArchitecture(), c.getGovernanceNotes())));
        }
        for (ArticleEntity a : cmsService.getArticles(null)) {
            docs.add(new IndexedDocument(
                    firstNonBlank(a.getCategory(), "Insight"),
                    a.getTitle(),
                    firstNonBlank(a.getExcerpt(), a.getSeoDescription()),
                    "/insights/" + a.getSlug(),
                    join(a.getCategory(), a.getExcerpt(), a.getBodyMarkdown())));
        }
        for (CmsFaqEntity f : cmsService.getFaqs()) {
            docs.add(new IndexedDocument(
                    "FAQ",
                    f.getQuestion(),
                    f.getAnswer(),
                    "/#faq",
                    join(f.getCategory(), f.getQuestion(), f.getAnswer())));
        }

        docs.add(new IndexedDocument(
                "Platform",
                "Book an Architecture Consultation & Demo",
                "Schedule an engineering scoping session at operations@ratvic.in to review ERP adapters, approval workflows, and reconciliation deployments.",
                "/book-consultation",
                "book demo consultation integrations sap oracle netsuite erp webhook api"));
        docs.add(new IndexedDocument(
                "Company",
                "About RATVIC Engineering",
                "RATVIC builds governed AI operations software combining probabilistic parsing with fixed-point Rust calculation and human approval gates.",
                "/about",
                "about ratvic deterministic rust java security governance"));

        return docs;
    }

    private static List<String> tokenize(String normalized) {
        String cleaned = normalized.replaceAll("[^a-z0-9\\s-]", " ");
        String[] parts = cleaned.split("\\s+");
        List<String> out = new ArrayList<>();
        for (String p : parts) {
            if (p.length() >= 2 && !STOP_WORDS.contains(p)) {
                out.add(p);
            }
        }
        if (out.isEmpty()) {
            for (String p : parts) {
                if (p.length() >= 2) {
                    out.add(p);
                }
            }
        }
        return out;
    }

    private static int score(IndexedDocument doc, String fullQuery, List<String> tokens) {
        String title = lower(doc.title());
        String snippet = lower(doc.snippet());
        String body = lower(doc.bodyText());
        String type = lower(doc.type());

        int total = 0;
        if (title.contains(fullQuery)) {
            total += 12;
        }
        if (body.contains(fullQuery)) {
            total += 6;
        }
        for (String t : tokens) {
            if (title.contains(t)) {
                total += 6;
            }
            if (type.contains(t)) {
                total += 3;
            }
            if (snippet.contains(t)) {
                total += 3;
            }
            if (body.contains(t)) {
                total += 2;
            }
        }
        return total;
    }

    private static String firstNonBlank(String a, String b) {
        if (StringUtils.hasText(a)) return a.trim();
        if (StringUtils.hasText(b)) return b.trim();
        return "";
    }

    private static String join(String... parts) {
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (StringUtils.hasText(p)) {
                if (!sb.isEmpty()) sb.append(' ');
                sb.append(p.trim());
            }
        }
        return sb.toString();
    }

    private static String lower(String v) {
        return v == null ? "" : v.toLowerCase(Locale.ROOT);
    }

    private static String truncate(String s, int max) {
        if (!StringUtils.hasText(s)) return "";
        String t = s.trim().replaceAll("\\s+", " ");
        return t.length() <= max ? t : t.substring(0, max - 1) + "…";
    }
}
