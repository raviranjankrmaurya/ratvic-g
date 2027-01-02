// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AdminCmsService {

    private static final Set<String> ALLOWED_STATUSES = Set.of("DRAFT", "IN_REVIEW", "PUBLISHED", "ARCHIVED", "SCHEDULED");
    private static final Set<String> ALLOWED_MEDIA_TYPES = Set.of("image/png", "image/jpeg", "image/webp", "application/pdf");

    private final ServiceRepository serviceRepo;
    private final SolutionRepository solutionRepo;
    private final IndustryRepository industryRepo;
    private final CaseStudyRepository caseStudyRepo;
    private final ArticleRepository articleRepo;
    private final CmsFaqRepository faqRepo;
    private final CmsMediaAssetRepository mediaRepo;
    private final CmsContentRevisionRepository revisionRepo;
    private final AuditService auditService;

    public AdminCmsService(
            ServiceRepository serviceRepo,
            SolutionRepository solutionRepo,
            IndustryRepository industryRepo,
            CaseStudyRepository caseStudyRepo,
            ArticleRepository articleRepo,
            CmsFaqRepository faqRepo,
            CmsMediaAssetRepository mediaRepo,
            CmsContentRevisionRepository revisionRepo,
            AuditService auditService) {
        this.serviceRepo = serviceRepo;
        this.solutionRepo = solutionRepo;
        this.industryRepo = industryRepo;
        this.caseStudyRepo = caseStudyRepo;
        this.articleRepo = articleRepo;
        this.faqRepo = faqRepo;
        this.mediaRepo = mediaRepo;
        this.revisionRepo = revisionRepo;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getCmsSummary() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("services", serviceRepo.findAllByOrderByDisplayOrderAsc());
        out.put("solutions", solutionRepo.findAllByOrderByDisplayOrderAsc());
        out.put("industries", industryRepo.findAllByOrderByDisplayOrderAsc());
        out.put("caseStudies", caseStudyRepo.findAllByOrderByDisplayOrderAsc());
        out.put("articles", articleRepo.findAllByOrderByUpdatedAtDesc());
        out.put("faqs", faqRepo.findAllByOrderByDisplayOrderAscUpdatedAtDesc());
        out.put("mediaAssets", mediaRepo.findAllByOrderByCreatedAtDesc());
        out.put("recentRevisions", revisionRepo.findTop50ByOrderByCreatedAtDesc());
        return out;
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public ArticleEntity createArticle(UUID actorUserId, String actorEmail, Map<String, Object> body, String ip) {
        String title = String.valueOf(body.getOrDefault("title", "RATVIC Technical Note")).trim();
        if (!StringUtils.hasText(title)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ARTICLE_TITLE", "Article title is required.");
        }

        String requestedSlug = body.get("slug") != null ? String.valueOf(body.get("slug")).trim() : null;
        String baseSlug = slugify(StringUtils.hasText(requestedSlug) ? requestedSlug : title);
        String uniqueSlug = articleRepo.findBySlug(baseSlug).isPresent()
                ? baseSlug + "-" + UUID.randomUUID().toString().substring(0, 6)
                : baseSlug;

        String status = normalizeStatus(body.get("status") != null ? String.valueOf(body.get("status")) : null,
                body.containsKey("published") ? Boolean.parseBoolean(String.valueOf(body.get("published"))) : true);

        ArticleEntity article = new ArticleEntity();
        article.setTitle(title);
        article.setSlug(uniqueSlug);
        article.setCategory(String.valueOf(body.getOrDefault("category", "Architecture")).trim());
        article.setExcerpt(String.valueOf(body.getOrDefault("excerpt", "Published from RATVIC Control Plane CMS.")).trim());
        article.setBodyMarkdown(String.valueOf(body.getOrDefault("bodyMarkdown", "## Overview\n\nTechnical brief authored via RATVIC Admin CMS.")));
        article.setAuthorName(String.valueOf(body.getOrDefault("authorName", "RATVIC Engineering Team")));
        article.setAuthorRole(String.valueOf(body.getOrDefault("authorRole", "Architecture & Governance")));
        article.setReadTimeMinutes(parsePositiveInt(body.get("readTimeMinutes"), 5));
        article.setPublishedDate(LocalDate.now());
        article.setImagePath(validateSafeImagePath(String.valueOf(body.getOrDefault("imagePath", "/images/insights/default-architecture.png"))));
        article.setSeoTitle(body.get("seoTitle") != null ? String.valueOf(body.get("seoTitle")).trim() : null);
        article.setSeoDescription(body.get("seoDescription") != null ? String.valueOf(body.get("seoDescription")).trim() : null);
        article.setOgImage(body.get("ogImage") != null ? validateSafeImagePath(String.valueOf(body.get("ogImage"))) : null);
        if (body.get("scheduledFor") != null && StringUtils.hasText(String.valueOf(body.get("scheduledFor")))) {
            article.setScheduledFor(Instant.parse(String.valueOf(body.get("scheduledFor"))));
        }
        applyArticleLifecycle(article, status);
        article.setUpdatedAt(Instant.now());

        article = articleRepo.save(article);
        saveRevision("ARTICLE", article.getId(), article.getSlug(), article.getStatus(), actorEmail,
                "Article created (" + article.getStatus() + ")",
                Map.of("title", article.getTitle(), "category", article.getCategory(), "status", article.getStatus(), "excerpt", article.getExcerpt()));

        auditService.record(actorUserId, "CMS_ARTICLE_CREATED", "ARTICLE", article.getId().toString(),
                article.getStatus(), ip, Map.of("slug", article.getSlug(), "status", article.getStatus()));
        return article;
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public ArticleEntity updateArticle(UUID actorUserId, String actorEmail, UUID id, Map<String, Object> body, String ip) {
        ArticleEntity article = articleRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ARTICLE_NOT_FOUND", "Article not found."));

        if (body.get("title") != null && StringUtils.hasText(String.valueOf(body.get("title")))) {
            article.setTitle(String.valueOf(body.get("title")).trim());
        }
        if (body.get("category") != null && StringUtils.hasText(String.valueOf(body.get("category")))) {
            article.setCategory(String.valueOf(body.get("category")).trim());
        }
        if (body.get("excerpt") != null) {
            article.setExcerpt(String.valueOf(body.get("excerpt")).trim());
        }
        if (body.get("bodyMarkdown") != null) {
            article.setBodyMarkdown(String.valueOf(body.get("bodyMarkdown")));
        }
        if (body.get("authorName") != null && StringUtils.hasText(String.valueOf(body.get("authorName")))) {
            article.setAuthorName(String.valueOf(body.get("authorName")).trim());
        }
        if (body.get("authorRole") != null && StringUtils.hasText(String.valueOf(body.get("authorRole")))) {
            article.setAuthorRole(String.valueOf(body.get("authorRole")).trim());
        }
        if (body.get("readTimeMinutes") != null) {
            article.setReadTimeMinutes(parsePositiveInt(body.get("readTimeMinutes"), article.getReadTimeMinutes()));
        }
        if (body.get("imagePath") != null && StringUtils.hasText(String.valueOf(body.get("imagePath")))) {
            article.setImagePath(validateSafeImagePath(String.valueOf(body.get("imagePath"))));
        }
        if (body.containsKey("seoTitle")) {
            article.setSeoTitle(body.get("seoTitle") != null ? String.valueOf(body.get("seoTitle")).trim() : null);
        }
        if (body.containsKey("seoDescription")) {
            article.setSeoDescription(body.get("seoDescription") != null ? String.valueOf(body.get("seoDescription")).trim() : null);
        }
        if (body.containsKey("status") || body.containsKey("published")) {
            String nextStatus = normalizeStatus(
                    body.get("status") != null ? String.valueOf(body.get("status")) : null,
                    body.containsKey("published") ? Boolean.parseBoolean(String.valueOf(body.get("published"))) : article.isPublished());
            applyArticleLifecycle(article, nextStatus);
        }
        article.setUpdatedAt(Instant.now());
        article = articleRepo.save(article);

        String note = body.get("changeNote") != null ? String.valueOf(body.get("changeNote")) : "Updated via Admin CMS";
        saveRevision("ARTICLE", article.getId(), article.getSlug(), article.getStatus(), actorEmail, note,
                Map.of("title", article.getTitle(), "status", article.getStatus(), "excerpt", article.getExcerpt()));

        auditService.record(actorUserId, "CMS_ARTICLE_UPDATED", "ARTICLE", article.getId().toString(),
                article.getStatus(), ip, Map.of("slug", article.getSlug(), "status", article.getStatus()));
        return article;
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public ArticleEntity transitionArticleStatus(UUID actorUserId, String actorEmail, UUID id, String status, String scheduledFor, String ip) {
        ArticleEntity article = articleRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ARTICLE_NOT_FOUND", "Article not found."));
        String nextStatus = normalizeStatus(status, "PUBLISHED".equalsIgnoreCase(status));
        if ("SCHEDULED".equals(nextStatus) && StringUtils.hasText(scheduledFor)) {
            article.setScheduledFor(Instant.parse(scheduledFor));
        }
        applyArticleLifecycle(article, nextStatus);
        article.setUpdatedAt(Instant.now());
        article = articleRepo.save(article);

        saveRevision("ARTICLE", article.getId(), article.getSlug(), article.getStatus(), actorEmail,
                "Status transitioned to " + nextStatus,
                Map.of("title", article.getTitle(), "status", nextStatus));
        auditService.record(actorUserId, "CMS_ARTICLE_STATUS_CHANGED", "ARTICLE", id.toString(),
                nextStatus, ip, Map.of("slug", article.getSlug(), "status", nextStatus));
        return article;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> renderSanitizedMarkdownPreview(String markdown) {
        String safeHtml = renderSafeMarkdown(markdown == null ? "" : markdown);
        return Map.of("sanitizedHtml", safeHtml, "wordCount", markdown == null || markdown.isBlank() ? 0 : markdown.trim().split("\\s+").length);
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public ServiceEntity updateServiceCatalogItem(UUID actorUserId, String actorEmail, UUID id, Map<String, Object> body, String ip) {
        ServiceEntity svc = serviceRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SERVICE_NOT_FOUND", "Service not found."));
        if (body.get("title") != null && StringUtils.hasText(String.valueOf(body.get("title")))) {
            svc.setTitle(String.valueOf(body.get("title")).trim());
        }
        if (body.get("summary") != null) {
            svc.setSummary(String.valueOf(body.get("summary")).trim());
        }
        if (body.get("deliveryModel") != null) {
            svc.setDeliveryModel(String.valueOf(body.get("deliveryModel")).trim());
        }
        if (body.get("architectureNotes") != null) {
            svc.setArchitectureNotes(String.valueOf(body.get("architectureNotes")));
        }
        if (body.containsKey("seoTitle")) {
            svc.setSeoTitle(body.get("seoTitle") != null ? String.valueOf(body.get("seoTitle")).trim() : null);
        }
        if (body.containsKey("seoDescription")) {
            svc.setSeoDescription(body.get("seoDescription") != null ? String.valueOf(body.get("seoDescription")).trim() : null);
        }
        if (body.containsKey("status") || body.containsKey("published")) {
            String nextStatus = normalizeStatus(
                    body.get("status") != null ? String.valueOf(body.get("status")) : null,
                    body.containsKey("published") ? Boolean.parseBoolean(String.valueOf(body.get("published"))) : svc.isPublished());
            svc.setStatus(nextStatus);
            svc.setPublished("PUBLISHED".equals(nextStatus));
        }
        svc.setUpdatedAt(Instant.now());
        svc = serviceRepo.save(svc);
        saveRevision("SERVICE", svc.getId(), svc.getSlug(), svc.getStatus(), actorEmail, "Updated service metadata",
                Map.of("title", svc.getTitle(), "status", svc.getStatus()));
        auditService.record(actorUserId, "CMS_SERVICE_UPDATED", "SERVICE", svc.getId().toString(), svc.getStatus(), ip, Map.of("slug", svc.getSlug()));
        return svc;
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public SolutionEntity updateSolutionCatalogItem(UUID actorUserId, String actorEmail, UUID id, Map<String, Object> body, String ip) {
        SolutionEntity sol = solutionRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SOLUTION_NOT_FOUND", "Solution not found."));
        if (body.get("title") != null && StringUtils.hasText(String.valueOf(body.get("title")))) {
            sol.setTitle(String.valueOf(body.get("title")).trim());
        }
        if (body.get("summary") != null) {
            sol.setSummary(String.valueOf(body.get("summary")).trim());
        }
        if (body.get("architectureOverview") != null) {
            sol.setArchitectureOverview(String.valueOf(body.get("architectureOverview")));
        }
        if (body.containsKey("seoTitle")) {
            sol.setSeoTitle(body.get("seoTitle") != null ? String.valueOf(body.get("seoTitle")).trim() : null);
        }
        if (body.containsKey("seoDescription")) {
            sol.setSeoDescription(body.get("seoDescription") != null ? String.valueOf(body.get("seoDescription")).trim() : null);
        }
        if (body.containsKey("status") || body.containsKey("published")) {
            String nextStatus = normalizeStatus(
                    body.get("status") != null ? String.valueOf(body.get("status")) : null,
                    body.containsKey("published") ? Boolean.parseBoolean(String.valueOf(body.get("published"))) : sol.isPublished());
            sol.setStatus(nextStatus);
            sol.setPublished("PUBLISHED".equals(nextStatus));
        }
        sol.setUpdatedAt(Instant.now());
        sol = solutionRepo.save(sol);
        saveRevision("SOLUTION", sol.getId(), sol.getSlug(), sol.getStatus(), actorEmail, "Updated solution catalog entry",
                Map.of("title", sol.getTitle(), "status", sol.getStatus()));
        auditService.record(actorUserId, "CMS_SOLUTION_UPDATED", "SOLUTION", sol.getId().toString(), sol.getStatus(), ip, Map.of("slug", sol.getSlug()));
        return sol;
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public IndustryEntity updateIndustryCatalogItem(UUID actorUserId, String actorEmail, UUID id, Map<String, Object> body, String ip) {
        IndustryEntity ind = industryRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INDUSTRY_NOT_FOUND", "Industry not found."));
        if (body.get("title") != null && StringUtils.hasText(String.valueOf(body.get("title")))) {
            ind.setTitle(String.valueOf(body.get("title")).trim());
        }
        if (body.get("summary") != null) {
            ind.setSummary(String.valueOf(body.get("summary")).trim());
        }
        if (body.get("operationalContext") != null) {
            ind.setOperationalContext(String.valueOf(body.get("operationalContext")));
        }
        if (body.containsKey("seoTitle")) {
            ind.setSeoTitle(body.get("seoTitle") != null ? String.valueOf(body.get("seoTitle")).trim() : null);
        }
        if (body.containsKey("seoDescription")) {
            ind.setSeoDescription(body.get("seoDescription") != null ? String.valueOf(body.get("seoDescription")).trim() : null);
        }
        if (body.containsKey("status") || body.containsKey("published")) {
            String nextStatus = normalizeStatus(
                    body.get("status") != null ? String.valueOf(body.get("status")) : null,
                    body.containsKey("published") ? Boolean.parseBoolean(String.valueOf(body.get("published"))) : ind.isPublished());
            ind.setStatus(nextStatus);
            ind.setPublished("PUBLISHED".equals(nextStatus));
        }
        ind.setUpdatedAt(Instant.now());
        ind = industryRepo.save(ind);
        saveRevision("INDUSTRY", ind.getId(), ind.getSlug(), ind.getStatus(), actorEmail, "Updated industry page metadata",
                Map.of("title", ind.getTitle(), "status", ind.getStatus()));
        auditService.record(actorUserId, "CMS_INDUSTRY_UPDATED", "INDUSTRY", ind.getId().toString(), ind.getStatus(), ip, Map.of("slug", ind.getSlug()));
        return ind;
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public CaseStudyEntity updateCaseStudyCatalogItem(UUID actorUserId, String actorEmail, UUID id, Map<String, Object> body, String ip) {
        CaseStudyEntity cs = caseStudyRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CASE_STUDY_NOT_FOUND", "Case study not found."));
        if (body.get("title") != null && StringUtils.hasText(String.valueOf(body.get("title")))) {
            cs.setTitle(String.valueOf(body.get("title")).trim());
        }
        if (body.get("classificationLabel") != null && StringUtils.hasText(String.valueOf(body.get("classificationLabel")))) {
            cs.setClassificationLabel(String.valueOf(body.get("classificationLabel")).trim());
        }
        if (body.get("summary") != null) {
            cs.setSummary(String.valueOf(body.get("summary")).trim());
        }
        if (body.containsKey("seoTitle")) {
            cs.setSeoTitle(body.get("seoTitle") != null ? String.valueOf(body.get("seoTitle")).trim() : null);
        }
        if (body.containsKey("seoDescription")) {
            cs.setSeoDescription(body.get("seoDescription") != null ? String.valueOf(body.get("seoDescription")).trim() : null);
        }
        if (body.containsKey("status") || body.containsKey("published")) {
            String nextStatus = normalizeStatus(
                    body.get("status") != null ? String.valueOf(body.get("status")) : null,
                    body.containsKey("published") ? Boolean.parseBoolean(String.valueOf(body.get("published"))) : cs.isPublished());
            cs.setStatus(nextStatus);
            cs.setPublished("PUBLISHED".equals(nextStatus));
        }
        cs.setUpdatedAt(Instant.now());
        cs = caseStudyRepo.save(cs);
        saveRevision("CASE_STUDY", cs.getId(), cs.getSlug(), cs.getStatus(), actorEmail, "Updated case study record",
                Map.of("title", cs.getTitle(), "classification", cs.getClassificationLabel(), "status", cs.getStatus()));
        auditService.record(actorUserId, "CMS_CASE_STUDY_UPDATED", "CASE_STUDY", cs.getId().toString(), cs.getStatus(), ip, Map.of("slug", cs.getSlug()));
        return cs;
    }

    @CacheEvict(cacheNames = "cms_catalog", allEntries = true)
    @Transactional
    public CmsFaqEntity upsertFaq(UUID actorUserId, UUID id, Map<String, Object> body, String ip) {
        CmsFaqEntity faq = id != null
                ? faqRepo.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FAQ_NOT_FOUND", "FAQ not found."))
                : new CmsFaqEntity();
        String question = String.valueOf(body.getOrDefault("question", faq.getQuestion() == null ? "" : faq.getQuestion())).trim();
        String answer = String.valueOf(body.getOrDefault("answer", faq.getAnswer() == null ? "" : faq.getAnswer())).trim();
        if (!StringUtils.hasText(question) || !StringUtils.hasText(answer)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FAQ", "FAQ question and answer are required.");
        }
        faq.setQuestion(question);
        faq.setAnswer(answer);
        faq.setCategory(String.valueOf(body.getOrDefault("category", faq.getCategory())).toUpperCase(Locale.ROOT));
        faq.setDisplayOrder(parsePositiveInt(body.get("displayOrder"), faq.getDisplayOrder()));
        String status = normalizeStatus(body.get("status") != null ? String.valueOf(body.get("status")) : null,
                body.containsKey("published") ? Boolean.parseBoolean(String.valueOf(body.get("published"))) : true);
        faq.setStatus(status);
        faq.setPublished("PUBLISHED".equals(status));
        faq.setUpdatedAt(Instant.now());
        faq = faqRepo.save(faq);
        auditService.record(actorUserId, "CMS_FAQ_UPSERTED", "CMS_FAQ", faq.getId().toString(), status, ip, Map.of("category", faq.getCategory()));
        return faq;
    }

    @Transactional
    public CmsMediaAssetEntity registerMediaAsset(UUID actorUserId, String actorEmail, Map<String, Object> body, String ip) {
        String title = String.valueOf(body.getOrDefault("title", "CMS Media Asset")).trim();
        String fileName = String.valueOf(body.getOrDefault("fileName", "asset.png")).trim();
        String contentType = String.valueOf(body.getOrDefault("contentType", "image/png")).trim().toLowerCase(Locale.ROOT);
        String storageUrl = validateSafeImagePath(String.valueOf(body.getOrDefault("storageUrl", "")));

        if (!ALLOWED_MEDIA_TYPES.contains(contentType)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_MEDIA_TYPE",
                    "Only safe raster image types (png, jpeg, webp) and application/pdf metadata entries are allowed.");
        }

        CmsMediaAssetEntity asset = new CmsMediaAssetEntity();
        asset.setTitle(title);
        asset.setFileName(fileName);
        asset.setContentType(contentType);
        asset.setStorageUrl(storageUrl);
        asset.setAltText(body.get("altText") != null ? String.valueOf(body.get("altText")).trim() : title);
        asset.setFileSizeBytes(body.get("fileSizeBytes") != null ? Long.parseLong(String.valueOf(body.get("fileSizeBytes"))) : 0L);
        asset.setUploadedByEmail(actorEmail);
        asset = mediaRepo.save(asset);

        auditService.record(actorUserId, "CMS_MEDIA_REGISTERED", "CMS_MEDIA", asset.getId().toString(), "SUCCESS", ip,
                Map.of("fileName", fileName, "contentType", contentType));
        return asset;
    }

    @Transactional(readOnly = true)
    public List<CmsContentRevisionEntity> getRevisions(String entityType, UUID entityId) {
        return revisionRepo.findByEntityTypeAndEntityIdOrderByVersionNumberDesc(entityType.toUpperCase(Locale.ROOT), entityId);
    }

    private void applyArticleLifecycle(ArticleEntity article, String status) {
        article.setStatus(status);
        article.setPublished("PUBLISHED".equals(status));
        if ("PUBLISHED".equals(status) && article.getPublishedDate() == null) {
            article.setPublishedDate(LocalDate.now());
        }
    }

    private void saveRevision(
            String entityType, UUID entityId, String slug, String status, String actorEmail, String note, Map<String, Object> snapshot) {
        int nextVer = revisionRepo.findByEntityTypeAndEntityIdOrderByVersionNumberDesc(entityType, entityId).size() + 1;
        CmsContentRevisionEntity rev = new CmsContentRevisionEntity();
        rev.setEntityType(entityType);
        rev.setEntityId(entityId);
        rev.setSlug(slug);
        rev.setVersionNumber(nextVer);
        rev.setStatus(status);
        rev.setSnapshotJson(snapshot);
        rev.setChangedByEmail(actorEmail);
        rev.setChangeNote(note);
        revisionRepo.save(rev);
    }

    private String normalizeStatus(String requestedStatus, boolean publishedFallback) {
        if (!StringUtils.hasText(requestedStatus)) {
            return publishedFallback ? "PUBLISHED" : "DRAFT";
        }
        String upper = requestedStatus.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_STATUSES.contains(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CMS_STATUS",
                    "Status must be one of DRAFT, IN_REVIEW, PUBLISHED, SCHEDULED, or ARCHIVED.");
        }
        return upper;
    }

    private String validateSafeImagePath(String path) {
        String trimmed = path == null ? "" : path.trim();
        String lower = trimmed.toLowerCase(Locale.ROOT);
        if (lower.startsWith("javascript:") || lower.startsWith("data:text/html") || lower.contains("<script")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSAFE_MEDIA_URL", "Rejected potentially unsafe media reference.");
        }
        if (!StringUtils.hasText(trimmed)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "MISSING_MEDIA_URL", "Storage URL is required.");
        }
        return trimmed;
    }

    private String slugify(String raw) {
        String slug = raw.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        return slug.isEmpty() ? "entry" : slug;
    }

    private int parsePositiveInt(Object val, int fallback) {
        if (val == null) return fallback;
        try {
            int n = Integer.parseInt(String.valueOf(val));
            return n > 0 ? n : fallback;
        } catch (Exception ex) {
            return fallback;
        }
    }

    private String renderSafeMarkdown(String markdown) {
        String escaped = markdown
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
        StringBuilder html = new StringBuilder();
        for (String line : escaped.split("\n")) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) continue;
            if (trimmed.startsWith("### ")) {
                html.append("<h3>").append(trimmed.substring(4)).append("</h3>\n");
            } else if (trimmed.startsWith("## ")) {
                html.append("<h2>").append(trimmed.substring(3)).append("</h2>\n");
            } else if (trimmed.startsWith("# ")) {
                html.append("<h1>").append(trimmed.substring(2)).append("</h1>\n");
            } else if (trimmed.startsWith("- ")) {
                html.append("<li>").append(trimmed.substring(2)).append("</li>\n");
            } else {
                html.append("<p>").append(trimmed).append("</p>\n");
            }
        }
        return html.toString();
    }
}
