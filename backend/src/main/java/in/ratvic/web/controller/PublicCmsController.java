// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.service.PublicCmsService;
import in.ratvic.service.PublicSearchService;
import java.util.List;
import java.util.Map;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/public")
public class PublicCmsController {

    private final PublicCmsService cmsService;
    private final PublicSearchService publicSearchService;

    public PublicCmsController(
            PublicCmsService cmsService,
            PublicSearchService publicSearchService) {
        this.cmsService = cmsService;
        this.publicSearchService = publicSearchService;
    }

    public record PublicSearchRequest(String query) {}

    @PostMapping("/search")
    public ResponseEntity<PublicSearchService.PublicSearchResponse> searchPost(
            @RequestBody(required = false) PublicSearchRequest request) {
        String q = request != null ? request.query() : "";
        return ResponseEntity.ok(publicSearchService.search(q));
    }

    @GetMapping("/search")
    public ResponseEntity<PublicSearchService.PublicSearchResponse> searchGet(
            @RequestParam(name = "q", required = false) String query) {
        return ResponseEntity.ok(publicSearchService.search(query));
    }

    @GetMapping("/pages")
    public ResponseEntity<List<WebsitePageEntity>> pages() {
        return ResponseEntity.ok(cmsService.getPages());
    }

    @GetMapping("/pages/{slug}")
    public ResponseEntity<WebsitePageEntity> page(@PathVariable String slug) {
        return ResponseEntity.ok(cmsService.getPage(slug));
    }

    @GetMapping("/services")
    public ResponseEntity<List<ServiceEntity>> services() {
        return ResponseEntity.ok(cmsService.getServices());
    }

    @GetMapping("/services/{slug}")
    public ResponseEntity<ServiceEntity> service(@PathVariable String slug) {
        return ResponseEntity.ok(cmsService.getService(slug));
    }

    @GetMapping("/solutions")
    public ResponseEntity<List<SolutionEntity>> solutions() {
        return ResponseEntity.ok(cmsService.getSolutions());
    }

    @GetMapping("/solutions/{slug}")
    public ResponseEntity<SolutionEntity> solution(@PathVariable String slug) {
        return ResponseEntity.ok(cmsService.getSolution(slug));
    }

    @GetMapping("/industries")
    public ResponseEntity<List<IndustryEntity>> industries() {
        return ResponseEntity.ok(cmsService.getIndustries());
    }

    @GetMapping("/industries/{slug}")
    public ResponseEntity<IndustryEntity> industry(@PathVariable String slug) {
        return ResponseEntity.ok(cmsService.getIndustry(slug));
    }

    @GetMapping("/case-studies")
    public ResponseEntity<List<CaseStudyEntity>> caseStudies() {
        return ResponseEntity.ok(cmsService.getCaseStudies());
    }

    @GetMapping("/case-studies/{slug}")
    public ResponseEntity<CaseStudyEntity> caseStudy(@PathVariable String slug) {
        return ResponseEntity.ok(cmsService.getCaseStudy(slug));
    }

    @GetMapping("/articles")
    public ResponseEntity<List<ArticleEntity>> articles(@RequestParam(required = false) String category) {
        return ResponseEntity.ok(cmsService.getArticles(category));
    }

    @GetMapping("/articles/{slug}")
    public ResponseEntity<ArticleEntity> article(@PathVariable String slug) {
        return ResponseEntity.ok(cmsService.getArticle(slug));
    }

    @GetMapping("/settings")
    public ResponseEntity<Map<String, Object>> settings() {
        return ResponseEntity.ok(cmsService.getSettings());
    }

    @GetMapping("/faqs")
    public ResponseEntity<List<CmsFaqEntity>> faqs() {
        return ResponseEntity.ok(cmsService.getFaqs());
    }
}
