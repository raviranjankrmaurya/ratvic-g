package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AuditService;
import in.ratvic.service.RustEngineClient;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminConsoleController {

    private static final Set<String> PLATFORM_ROLES = Set.of("MEMBER", "CRM_MANAGER", "ADMIN");
    private static final Set<String> ACCOUNT_STATUSES = Set.of("ACTIVE", "PENDING_VERIFICATION", "SUSPENDED");

    private final OrganizationRepository orgRepo;
    private final OrganizationMemberRepository memberRepo;
    private final UserRepository userRepo;
    private final SupportTicketRepository ticketRepo;
    private final AdminProjectRepository projectRepo;
    private final AuditLogRepository auditRepo;
    private final AiAgentRepository agentRepo;
    private final IntegrationRepository integrationRepo;
    private final PlatformProductRepository productRepo;
    private final OrganizationSubscriptionRepository subscriptionRepo;
    private final SystemConfigurationRepository systemConfigRepo;
    private final ServiceRepository serviceRepo;
    private final SolutionRepository solutionRepo;
    private final IndustryRepository industryRepo;
    private final CaseStudyRepository caseStudyRepo;
    private final ArticleRepository articleRepo;
    private final RustEngineClient rustEngineClient;
    private final AuditService auditService;

    public AdminConsoleController(
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            UserRepository userRepo,
            SupportTicketRepository ticketRepo,
            AdminProjectRepository projectRepo,
            AuditLogRepository auditRepo,
            AiAgentRepository agentRepo,
            IntegrationRepository integrationRepo,
            PlatformProductRepository productRepo,
            OrganizationSubscriptionRepository subscriptionRepo,
            SystemConfigurationRepository systemConfigRepo,
            ServiceRepository serviceRepo,
            SolutionRepository solutionRepo,
            IndustryRepository industryRepo,
            CaseStudyRepository caseStudyRepo,
            ArticleRepository articleRepo,
            RustEngineClient rustEngineClient,
            AuditService auditService) {
        this.orgRepo = orgRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
        this.ticketRepo = ticketRepo;
        this.projectRepo = projectRepo;
        this.auditRepo = auditRepo;
        this.agentRepo = agentRepo;
        this.integrationRepo = integrationRepo;
        this.productRepo = productRepo;
        this.subscriptionRepo = subscriptionRepo;
        this.systemConfigRepo = systemConfigRepo;
        this.serviceRepo = serviceRepo;
        this.solutionRepo = solutionRepo;
        this.industryRepo = industryRepo;
        this.caseStudyRepo = caseStudyRepo;
        this.articleRepo = articleRepo;
        this.rustEngineClient = rustEngineClient;
        this.auditService = auditService;
    }

    // 1. Organization Management
    @GetMapping("/organizations")
    public ResponseEntity<List<Map<String, Object>>> organizations() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (OrganizationEntity o : orgRepo.findAll()) {
            out.add(toOrgSummary(o));
        }
        return ResponseEntity.ok(out);
    }

    @PostMapping("/organizations")
    public ResponseEntity<Map<String, Object>> createOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        String name = body.getOrDefault("name", "").trim();
        if (name.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORG_NAME", "Organization name is required.");
        }
        String baseSlug = name.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        if (baseSlug.isEmpty()) {
            baseSlug = "org";
        }
        OrganizationEntity org = new OrganizationEntity();
        org.setName(name);
        org.setSlug(baseSlug + "-" + UUID.randomUUID().toString().substring(0, 6));
        org.setIndustry(body.get("industry"));
        org.setCompanySize(body.get("companySize"));
        org.setCountry(body.get("country"));
        org = orgRepo.save(org);

        auditService.record(principal.getUserId(), "ADMIN_ORG_CREATED", "ORGANIZATION", org.getId().toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("name", org.getName()));
        return ResponseEntity.status(HttpStatus.CREATED).body(toOrgSummary(org));
    }

    private Map<String, Object> toOrgSummary(OrganizationEntity o) {
        return Map.of(
                "id", o.getId(),
                "name", o.getName(),
                "slug", o.getSlug(),
                "industry", o.getIndustry() == null ? "" : o.getIndustry(),
                "companySize", o.getCompanySize() == null ? "" : o.getCompanySize(),
                "country", o.getCountry() == null ? "" : o.getCountry(),
                "memberCount", memberRepo.countByOrganizationId(o.getId()),
                "createdAt", o.getCreatedAt()
        );
    }

    // 2. User Management & RBAC
    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> users() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (UserEntity u : userRepo.findAll()) {
            out.add(Map.of(
                    "id", u.getId(),
                    "email", u.getEmail(),
                    "fullName", u.getFullName(),
                    "role", u.getRole(),
                    "accountStatus", u.getAccountStatus(),
                    "emailVerified", u.isEmailVerified(),
                    "onboardingCompleted", u.isOnboardingCompleted()
            ));
        }
        return ResponseEntity.ok(out);
    }

    @PatchMapping("/users/{id}")
    public ResponseEntity<Map<String, Object>> updateUser(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        UserEntity u = userRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        if (body.containsKey("role")) {
            String role = body.get("role");
            if (!PLATFORM_ROLES.contains(role)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLE", "Unsupported platform role.");
            }
            u.setRole(role);
        }
        if (body.containsKey("accountStatus")) {
            String status = body.get("accountStatus");
            if (!ACCOUNT_STATUSES.contains(status)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_STATUS", "Unsupported account status.");
            }
            u.setAccountStatus(status);
        }
        u = userRepo.save(u);
        auditService.record(principal.getUserId(), "ADMIN_USER_UPDATED", "USER", id.toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("role", u.getRole(), "status", u.getAccountStatus()));
        return ResponseEntity.ok(Map.of(
                "id", u.getId(),
                "email", u.getEmail(),
                "fullName", u.getFullName(),
                "role", u.getRole(),
                "accountStatus", u.getAccountStatus(),
                "emailVerified", u.isEmailVerified(),
                "onboardingCompleted", u.isOnboardingCompleted()
        ));
    }

    // 3. Product Management
    @GetMapping("/products")
    public ResponseEntity<List<PlatformProductEntity>> products() {
        return ResponseEntity.ok(productRepo.findAllByOrderByCreatedAtDesc());
    }

    @PostMapping("/products")
    public ResponseEntity<PlatformProductEntity> createProduct(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String code = String.valueOf(body.getOrDefault("code", "")).trim();
        String name = String.valueOf(body.getOrDefault("name", "")).trim();
        if (code.isEmpty() || name.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PRODUCT", "Product code and name are required.");
        }
        if (productRepo.findByCode(code).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_PRODUCT_CODE", "Product code already exists.");
        }
        PlatformProductEntity p = new PlatformProductEntity();
        p.setCode(code);
        p.setName(name);
        p.setCategory(String.valueOf(body.getOrDefault("category", "Platform Module")));
        p.setVersion(String.valueOf(body.getOrDefault("version", "1.0.0")));
        p.setReleaseStatus(String.valueOf(body.getOrDefault("releaseStatus", "BETA")));
        p.setDefaultMonthlyUsd(new BigDecimal(String.valueOf(body.getOrDefault("defaultMonthlyUsd", "1000.00"))));
        p = productRepo.save(p);
        auditService.record(principal.getUserId(), "ADMIN_PRODUCT_CREATED", "PLATFORM_PRODUCT", p.getId().toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("code", p.getCode()));
        return ResponseEntity.status(HttpStatus.CREATED).body(p);
    }

    @PatchMapping("/products/{id}/status")
    public ResponseEntity<PlatformProductEntity> updateProductStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        PlatformProductEntity p = productRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PRODUCT_NOT_FOUND", "Product not found."));
        p.setReleaseStatus(body.getOrDefault("releaseStatus", "GA"));
        p = productRepo.save(p);
        auditService.record(principal.getUserId(), "ADMIN_PRODUCT_STATUS_UPDATED", "PLATFORM_PRODUCT",
                id.toString(), p.getReleaseStatus(), req.getRemoteAddr(), Map.of());
        return ResponseEntity.ok(p);
    }

    // 4. Global Agent Management
    @GetMapping("/agents")
    public ResponseEntity<List<AiAgentEntity>> globalAgents() {
        return ResponseEntity.ok(agentRepo.findAll());
    }

    @PatchMapping("/agents/{id}/status")
    public ResponseEntity<AiAgentEntity> updateGlobalAgentStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        AiAgentEntity a = agentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        String status = body.getOrDefault("status", "PAUSED");
        a.setStatus(status);
        a = agentRepo.save(a);
        auditService.record(a.getOrganizationId(), principal.getUserId(), "ADMIN_AGENT_STATUS_UPDATED",
                "AI_AGENT", id.toString(), status, req.getRemoteAddr(), Map.of());
        return ResponseEntity.ok(a);
    }

    @PostMapping("/agents/{id}/emergency-disable")
    public ResponseEntity<AiAgentEntity> disableAgent(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        AiAgentEntity a = agentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        a.setStatus("DISABLED_EMERGENCY");
        a = agentRepo.save(a);
        auditService.record(a.getOrganizationId(), principal.getUserId(), "ADMIN_EMERGENCY_DISABLE_AGENT",
                "AI_AGENT", id.toString(), "SUCCESS", req.getRemoteAddr(), Map.of());
        return ResponseEntity.ok(a);
    }

    // 5. Global Integration Management
    @GetMapping("/integrations")
    public ResponseEntity<List<IntegrationEntity>> globalIntegrations() {
        return ResponseEntity.ok(integrationRepo.findAll());
    }

    @PatchMapping("/integrations/{id}/status")
    public ResponseEntity<IntegrationEntity> updateGlobalIntegrationStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        IntegrationEntity conn = integrationRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
        String status = body.getOrDefault("status", "CONNECTED");
        conn.setStatus(status);
        conn = integrationRepo.save(conn);
        auditService.record(conn.getOrganizationId(), principal.getUserId(), "ADMIN_INTEGRATION_UPDATED",
                "INTEGRATION", id.toString(), status, req.getRemoteAddr(), Map.of());
        return ResponseEntity.ok(conn);
    }

    // 6. Client Implementation Projects
    @GetMapping("/projects")
    public ResponseEntity<List<AdminProjectEntity>> projects() {
        return ResponseEntity.ok(projectRepo.findAllByOrderByUpdatedAtDesc());
    }

    @PostMapping("/projects")
    public ResponseEntity<AdminProjectEntity> createProject(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        AdminProjectEntity p = new AdminProjectEntity();
        p.setOrganizationName(body.getOrDefault("organizationName", "Enterprise Customer"));
        p.setName(body.getOrDefault("name", "ERP Integration Delivery"));
        p.setPhase(body.getOrDefault("phase", "Discovery"));
        p.setStatus(body.getOrDefault("status", "ON_TRACK"));
        p.setOwnerEmail(body.getOrDefault("ownerEmail", principal.getEmail()));
        p.setUpdatedAt(Instant.now());
        p = projectRepo.save(p);
        auditService.record(principal.getUserId(), "ADMIN_PROJECT_CREATED", "ADMIN_PROJECT", p.getId().toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("name", p.getName()));
        return ResponseEntity.status(HttpStatus.CREATED).body(p);
    }

    @PatchMapping("/projects/{id}")
    public ResponseEntity<AdminProjectEntity> updateProject(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        AdminProjectEntity p = projectRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROJECT_NOT_FOUND", "Project not found."));
        if (body.containsKey("status")) p.setStatus(body.get("status"));
        if (body.containsKey("phase")) p.setPhase(body.get("phase"));
        p.setUpdatedAt(Instant.now());
        p = projectRepo.save(p);
        auditService.record(principal.getUserId(), "ADMIN_PROJECT_UPDATED", "ADMIN_PROJECT", id.toString(),
                p.getStatus(), req.getRemoteAddr(), Map.of("phase", p.getPhase()));
        return ResponseEntity.ok(p);
    }

    // 7. Billing & Subscriptions
    @GetMapping("/billing")
    public ResponseEntity<List<OrganizationSubscriptionEntity>> billingSubscriptions() {
        return ResponseEntity.ok(subscriptionRepo.findAllByOrderByUpdatedAtDesc());
    }

    @PostMapping("/billing")
    public ResponseEntity<OrganizationSubscriptionEntity> createBillingSubscription(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        OrganizationSubscriptionEntity sub = new OrganizationSubscriptionEntity();
        sub.setOrganizationName(String.valueOf(body.getOrDefault("organizationName", "Customer Organization")));
        sub.setPlanTier(String.valueOf(body.getOrDefault("planTier", "ENTERPRISE_VPC")));
        sub.setMonthlyUsd(new BigDecimal(String.valueOf(body.getOrDefault("monthlyUsd", "2500.00"))));
        sub.setSeatLimit(Integer.parseInt(String.valueOf(body.getOrDefault("seatLimit", "25"))));
        sub.setBillingStatus(String.valueOf(body.getOrDefault("billingStatus", "ACTIVE")));
        sub.setNextRenewalDate(LocalDate.now().plusDays(30));
        sub.setUpdatedAt(Instant.now());
        sub = subscriptionRepo.save(sub);
        auditService.record(principal.getUserId(), "ADMIN_SUBSCRIPTION_CREATED", "BILLING", sub.getId().toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("org", sub.getOrganizationName()));
        return ResponseEntity.status(HttpStatus.CREATED).body(sub);
    }

    @PatchMapping("/billing/{id}")
    public ResponseEntity<OrganizationSubscriptionEntity> updateBillingStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        OrganizationSubscriptionEntity sub = subscriptionRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBSCRIPTION_NOT_FOUND", "Subscription not found."));
        if (body.containsKey("billingStatus")) sub.setBillingStatus(body.get("billingStatus"));
        if (body.containsKey("planTier")) sub.setPlanTier(body.get("planTier"));
        sub.setUpdatedAt(Instant.now());
        sub = subscriptionRepo.save(sub);
        auditService.record(principal.getUserId(), "ADMIN_SUBSCRIPTION_UPDATED", "BILLING", id.toString(),
                sub.getBillingStatus(), req.getRemoteAddr(), Map.of());
        return ResponseEntity.ok(sub);
    }

    // 8. Support Tickets
    @GetMapping("/tickets")
    public ResponseEntity<List<SupportTicketEntity>> tickets() {
        return ResponseEntity.ok(ticketRepo.findAllByOrderByCreatedAtDesc());
    }

    @PostMapping("/tickets")
    public ResponseEntity<SupportTicketEntity> createTicket(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        SupportTicketEntity t = new SupportTicketEntity();
        t.setOrganizationName(body.getOrDefault("organizationName", "Customer Organization"));
        t.setRequesterEmail(body.getOrDefault("requesterEmail", principal.getEmail()));
        t.setSubject(body.getOrDefault("subject", "Operational Support Request"));
        t.setPriority(body.getOrDefault("priority", "MEDIUM"));
        t.setStatus("OPEN");
        t = ticketRepo.save(t);
        auditService.record(principal.getUserId(), "ADMIN_TICKET_CREATED", "SUPPORT_TICKET", t.getId().toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("priority", t.getPriority()));
        return ResponseEntity.status(HttpStatus.CREATED).body(t);
    }

    @PatchMapping("/tickets/{id}")
    public ResponseEntity<SupportTicketEntity> updateTicket(
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        SupportTicketEntity t = ticketRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_NOT_FOUND", "Ticket not found."));
        t.setStatus(body.getOrDefault("status", "IN_PROGRESS"));
        return ResponseEntity.ok(ticketRepo.save(t));
    }

    // 9. CMS Management
    @GetMapping("/cms/summary")
    public ResponseEntity<Map<String, Object>> cmsSummary() {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("services", serviceRepo.findAll());
        summary.put("solutions", solutionRepo.findAll());
        summary.put("industries", industryRepo.findAll());
        summary.put("caseStudies", caseStudyRepo.findAll());
        summary.put("articles", articleRepo.findByPublishedTrueOrderByPublishedDateDesc());
        return ResponseEntity.ok(summary);
    }

    @PostMapping("/cms/articles")
    public ResponseEntity<ArticleEntity> publishArticle(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String title = String.valueOf(body.getOrDefault("title", "")).trim();
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ARTICLE_TITLE", "Article title is required.");
        }
        String rawSlug = String.valueOf(body.getOrDefault("slug", "")).trim();
        if (rawSlug.isEmpty()) {
            rawSlug = title.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        }
        if (articleRepo.findBySlugAndPublishedTrue(rawSlug).isPresent()) {
            rawSlug = rawSlug + "-" + UUID.randomUUID().toString().substring(0, 5);
        }

        ArticleEntity article = new ArticleEntity();
        article.setSlug(rawSlug);
        article.setTitle(title);
        article.setCategory(String.valueOf(body.getOrDefault("category", "Architecture")));
        article.setExcerpt(String.valueOf(body.getOrDefault("excerpt", "Technical architecture note from RATVIC engineering.")));
        article.setBodyMarkdown(String.valueOf(body.getOrDefault("bodyMarkdown", "## Overview\n\nGoverned enterprise automation note.")));
        article.setAuthorName(String.valueOf(body.getOrDefault("authorName", "RATVIC Engineering")));
        article.setAuthorRole(String.valueOf(body.getOrDefault("authorRole", "Systems Architecture")));
        article.setReadTimeMinutes(Integer.parseInt(String.valueOf(body.getOrDefault("readTimeMinutes", "5"))));
        article.setPublishedDate(LocalDate.now());
        article.setImagePath(String.valueOf(body.getOrDefault("imagePath", "/assets/images/insight-deterministic.webp")));
        article.setPublished(true);
        article = articleRepo.save(article);

        auditService.record(principal.getUserId(), "ADMIN_ARTICLE_PUBLISHED", "ARTICLE", article.getId().toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("slug", article.getSlug()));
        return ResponseEntity.status(HttpStatus.CREATED).body(article);
    }

    // 10. Audit & Security Ledger
    @GetMapping("/audit-logs")
    public ResponseEntity<List<AuditLogEntity>> globalAuditLogs() {
        return ResponseEntity.ok(auditRepo.findTop100ByOrderByCreatedAtDesc());
    }

    // 11. System Configuration & Runtime Health
    @GetMapping("/system-config")
    public ResponseEntity<Map<String, Object>> systemConfig() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rustEngineHealthy", rustEngineClient.isHealthy());
        out.put("rlsEnabled", true);
        out.put("configs", systemConfigRepo.findAllByOrderByCategoryAscConfigKeyAsc());
        return ResponseEntity.ok(out);
    }

    @PutMapping("/system-config/{configKey}")
    public ResponseEntity<SystemConfigurationEntity> updateSystemConfig(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable String configKey,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        SystemConfigurationEntity cfg = systemConfigRepo.findById(configKey)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONFIG_NOT_FOUND", "Configuration key not found."));
        String val = body.getOrDefault("configValue", "").trim();
        if (val.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE", "Configuration value cannot be empty.");
        }
        cfg.setConfigValue(val);
        cfg.setUpdatedByEmail(principal.getEmail());
        cfg.setUpdatedAt(Instant.now());
        cfg = systemConfigRepo.save(cfg);
        auditService.record(principal.getUserId(), "ADMIN_CONFIG_UPDATED", "SYSTEM_CONFIG", configKey,
                val, req.getRemoteAddr(), Map.of());
        return ResponseEntity.ok(cfg);
    }
}
