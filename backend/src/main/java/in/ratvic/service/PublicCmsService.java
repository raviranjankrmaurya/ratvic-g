// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@Transactional(readOnly = true)
public class PublicCmsService {

    private final WebsitePageRepository pageRepository;
    private final ServiceRepository serviceRepository;
    private final SolutionRepository solutionRepository;
    private final IndustryRepository industryRepository;
    private final CaseStudyRepository caseStudyRepository;
    private final ArticleRepository articleRepository;
    private final WebsiteSettingRepository settingRepository;
    private final CmsFaqRepository faqRepository;

    public PublicCmsService(
            WebsitePageRepository pageRepository,
            ServiceRepository serviceRepository,
            SolutionRepository solutionRepository,
            IndustryRepository industryRepository,
            CaseStudyRepository caseStudyRepository,
            ArticleRepository articleRepository,
            WebsiteSettingRepository settingRepository,
            CmsFaqRepository faqRepository) {
        this.pageRepository = pageRepository;
        this.serviceRepository = serviceRepository;
        this.solutionRepository = solutionRepository;
        this.industryRepository = industryRepository;
        this.caseStudyRepository = caseStudyRepository;
        this.articleRepository = articleRepository;
        this.settingRepository = settingRepository;
        this.faqRepository = faqRepository;
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'faqs'")
    public List<CmsFaqEntity> getFaqs() {
        return faqRepository.findByPublishedTrueOrderByDisplayOrderAsc();
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'pages'")
    public List<WebsitePageEntity> getPages() {
        return pageRepository.findByPublishedTrueOrderBySlugAsc();
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'page:' + #slug")
    public WebsitePageEntity getPage(String slug) {
        return pageRepository.findBySlugAndPublishedTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PAGE_NOT_FOUND", "Page not found: " + slug));
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'services'")
    public List<ServiceEntity> getServices() {
        return serviceRepository.findByPublishedTrueOrderByDisplayOrderAsc();
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'service:' + #slug")
    public ServiceEntity getService(String slug) {
        return serviceRepository.findBySlugAndPublishedTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SERVICE_NOT_FOUND", "Service not found: " + slug));
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'solutions'")
    public List<SolutionEntity> getSolutions() {
        return solutionRepository.findByPublishedTrueOrderByDisplayOrderAsc();
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'solution:' + #slug")
    public SolutionEntity getSolution(String slug) {
        return solutionRepository.findBySlugAndPublishedTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SOLUTION_NOT_FOUND", "Solution not found: " + slug));
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'industries'")
    public List<IndustryEntity> getIndustries() {
        return industryRepository.findByPublishedTrueOrderByDisplayOrderAsc();
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'industry:' + #slug")
    public IndustryEntity getIndustry(String slug) {
        return industryRepository.findBySlugAndPublishedTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INDUSTRY_NOT_FOUND", "Industry not found: " + slug));
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'case-studies'")
    public List<CaseStudyEntity> getCaseStudies() {
        return caseStudyRepository.findByPublishedTrueOrderByDisplayOrderAsc();
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'case-study:' + #slug")
    public CaseStudyEntity getCaseStudy(String slug) {
        return caseStudyRepository.findBySlugAndPublishedTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CASE_STUDY_NOT_FOUND", "Case study not found: " + slug));
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'articles:' + (#category == null ? 'all' : #category.trim().toLowerCase())")
    public List<ArticleEntity> getArticles(String category) {
        if (StringUtils.hasText(category) && !"all".equalsIgnoreCase(category)) {
            return articleRepository.findByPublishedTrueAndCategoryIgnoreCaseOrderByPublishedDateDesc(category.trim());
        }
        return articleRepository.findByPublishedTrueOrderByPublishedDateDesc();
    }

    @Cacheable(cacheNames = "cms_catalog", key = "'article:' + #slug")
    public ArticleEntity getArticle(String slug) {
        return articleRepository.findBySlugAndPublishedTrue(slug)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ARTICLE_NOT_FOUND", "Article not found: " + slug));
    }

    @Cacheable(cacheNames = "cms_settings", key = "'all'")
    public Map<String, Object> getSettings() {
        Map<String, Object> result = new LinkedHashMap<>();
        settingRepository.findAll().forEach(s -> result.put(s.getSettingKey(), s.getSettingValue()));
        return result;
    }
}
