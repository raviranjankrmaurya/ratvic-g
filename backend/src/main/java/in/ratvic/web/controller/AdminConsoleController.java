// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminConsoleController {

    private final AdminControlPlaneService controlPlaneService;
    private final AdminCmsService cmsService;
    private final AdminAuditSecurityService auditSecurityService;
    private final AdminSystemHealthService systemHealthService;
    private final AgentOrchestrationService orchestrationService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private AiProviderCredentialService aiCredentialService;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private AiProviderGatewayService aiGatewayService;

    public AdminConsoleController(
            AdminControlPlaneService controlPlaneService,
            AdminCmsService cmsService,
            AdminAuditSecurityService auditSecurityService,
            AdminSystemHealthService systemHealthService,
            AgentOrchestrationService orchestrationService) {
        this.controlPlaneService = controlPlaneService;
        this.cmsService = cmsService;
        this.auditSecurityService = auditSecurityService;
        this.systemHealthService = systemHealthService;
        this.orchestrationService = orchestrationService;
    }

    // ---------- Control Plane Overview ----------

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> overview() {
        return ResponseEntity.ok(controlPlaneService.getOverviewSummary());
    }

    // ---------- Organizations ----------

    @GetMapping("/organizations")
    public ResponseEntity<List<Map<String, Object>>> organizations() {
        return ResponseEntity.ok(controlPlaneService.listOrganizations());
    }

    @GetMapping("/organizations/duplicates")
    public ResponseEntity<Map<String, Object>> duplicateOrganizations() {
        return ResponseEntity.ok(controlPlaneService.findDuplicateOrganizations());
    }

    @PostMapping("/organizations")
    public ResponseEntity<Map<String, Object>> createOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.createOrganization(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/organizations/{id}")
    public ResponseEntity<Map<String, Object>> organizationDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(controlPlaneService.getOrganizationDetail(id));
    }

    @PatchMapping("/organizations/{id}")
    public ResponseEntity<Map<String, Object>> updateOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.updateOrganization(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    // ---------- Users ----------

    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> users() {
        return ResponseEntity.ok(controlPlaneService.listUsers());
    }

    @PostMapping("/users")
    public ResponseEntity<Map<String, Object>> createUser(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.createUser(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/users/{id}")
    public ResponseEntity<Map<String, Object>> userDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(controlPlaneService.getUserDetail(id));
    }

    @PatchMapping("/users/{id}")
    public ResponseEntity<Map<String, Object>> updateUser(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.updateUser(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    // ---------- Products ----------

    @GetMapping("/products")
    public ResponseEntity<List<Map<String, Object>>> products() {
        return ResponseEntity.ok(controlPlaneService.listProducts());
    }

    @PostMapping("/products")
    public ResponseEntity<PlatformProductEntity> createProduct(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.createProduct(principal.getUserId(), principal.getEmail(), body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/products/{id}")
    public ResponseEntity<PlatformProductEntity> updateProduct(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.updateProduct(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/products/{id}/status")
    public ResponseEntity<PlatformProductEntity> updateProductStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String status = String.valueOf(body.getOrDefault("releaseStatus", "GA"));
        return ResponseEntity.ok(controlPlaneService.updateProductStatus(principal.getUserId(), id, status, ClientIpResolver.resolve(req)));
    }

    // ---------- Global Agents ----------

    @GetMapping("/agents")
    public ResponseEntity<List<Map<String, Object>>> allAgents() {
        return ResponseEntity.ok(controlPlaneService.listAgents());
    }

    @GetMapping("/agent-workflows")
    public ResponseEntity<Map<String, Object>> allAgentWorkflows() {
        return ResponseEntity.ok(orchestrationService.listAllWorkflowsAndStackHealthForAdmin());
    }

    @PatchMapping("/agents/{id}/status")
    public ResponseEntity<AiAgentEntity> updateAgentStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String status = String.valueOf(body.getOrDefault("status", "PAUSED"));
        String reason = body.get("reason") != null ? String.valueOf(body.get("reason")) : null;
        return ResponseEntity.ok(controlPlaneService.updateAgentStatus(
                principal.getUserId(), principal.getEmail(), id, status, reason, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/agents/{id}/governance")
    public ResponseEntity<AiAgentEntity> updateAgentGovernance(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.updateAgentGovernance(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/agents/{id}/emergency-disable")
    public ResponseEntity<AiAgentEntity> emergencyDisableAgent(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpServletRequest req) {
        String reason = body != null && body.get("reason") != null ? String.valueOf(body.get("reason")) : "Emergency disable from Console";
        return ResponseEntity.ok(controlPlaneService.updateAgentStatus(
                principal.getUserId(), principal.getEmail(), id, "DISABLED_EMERGENCY", reason, ClientIpResolver.resolve(req)));
    }

    // ---------- Global Integrations ----------

    @GetMapping("/integrations")
    public ResponseEntity<List<Map<String, Object>>> allIntegrations() {
        return ResponseEntity.ok(controlPlaneService.listIntegrations());
    }

    @PatchMapping("/integrations/{id}/status")
    public ResponseEntity<IntegrationEntity> updateIntegrationStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String status = String.valueOf(body.getOrDefault("status", "PAUSED"));
        return ResponseEntity.ok(controlPlaneService.updateIntegrationStatus(principal.getUserId(), id, status, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/integrations/{id}/verify")
    public ResponseEntity<IntegrationEntity> verifyIntegration(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean liveProbe,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.verifyIntegration(
                principal.getUserId(), id, liveProbe, ClientIpResolver.resolve(req)));
    }

    // ---------- Delivery Projects ----------

    @GetMapping("/projects")
    public ResponseEntity<List<Map<String, Object>>> projects() {
        return ResponseEntity.ok(controlPlaneService.listProjects());
    }

    @PostMapping("/projects")
    public ResponseEntity<AdminProjectEntity> createProject(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.createProject(principal.getUserId(), principal.getEmail(), body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/projects/{id}")
    public ResponseEntity<AdminProjectEntity> updateProject(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.updateProject(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/projects/{id}/milestones")
    public ResponseEntity<AdminProjectMilestoneEntity> addMilestone(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.addProjectMilestone(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/milestones/{milestoneId}")
    public ResponseEntity<AdminProjectMilestoneEntity> updateMilestone(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID milestoneId,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String status = body.get("status") != null ? String.valueOf(body.get("status")) : null;
        return ResponseEntity.ok(controlPlaneService.toggleMilestoneStatus(principal.getUserId(), milestoneId, status, ClientIpResolver.resolve(req)));
    }

    // ---------- Billing & Financial Ledger ----------

    @GetMapping("/billing")
    public ResponseEntity<List<OrganizationSubscriptionEntity>> billingSubscriptions() {
        return ResponseEntity.ok(controlPlaneService.listBillingSubscriptions());
    }

    @GetMapping("/billing/workspace")
    public ResponseEntity<Map<String, Object>> billingWorkspace() {
        return ResponseEntity.ok(controlPlaneService.getBillingWorkspace());
    }

    @PostMapping("/billing")
    public ResponseEntity<OrganizationSubscriptionEntity> createBillingSubscription(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.createSubscription(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/billing/{id}")
    public ResponseEntity<OrganizationSubscriptionEntity> updateBillingSubscription(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.updateSubscription(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/billing/invoices/{invoiceId}/action")
    public ResponseEntity<BillingInvoiceEntity> invoiceAction(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID invoiceId,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.recordInvoicePaymentOrAdjustment(
                principal.getUserId(), principal.getEmail(), invoiceId, body, ClientIpResolver.resolve(req)));
    }

    // ---------- Support Tickets ----------

    @GetMapping("/tickets")
    public ResponseEntity<List<Map<String, Object>>> tickets() {
        return ResponseEntity.ok(controlPlaneService.listTickets());
    }

    @PostMapping("/tickets")
    public ResponseEntity<SupportTicketEntity> createTicket(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.createTicket(principal.getUserId(), principal.getEmail(), body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/tickets/{id}")
    public ResponseEntity<SupportTicketEntity> updateTicket(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.updateTicket(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/tickets/{id}/messages")
    public ResponseEntity<SupportTicketMessageEntity> addTicketMessage(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(controlPlaneService.addTicketMessage(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    // ---------- CMS & Public Catalog ----------

    @GetMapping("/cms/summary")
    public ResponseEntity<Map<String, Object>> cmsSummary() {
        return ResponseEntity.ok(cmsService.getCmsSummary());
    }

    @PostMapping("/cms/articles")
    public ResponseEntity<ArticleEntity> createArticle(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(cmsService.createArticle(principal.getUserId(), principal.getEmail(), body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/cms/articles/{id}")
    public ResponseEntity<ArticleEntity> updateArticle(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(cmsService.updateArticle(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/cms/articles/{id}/status")
    public ResponseEntity<ArticleEntity> updateArticleStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String status = String.valueOf(body.getOrDefault("status", "DRAFT"));
        String scheduledFor = body.get("scheduledFor") != null ? String.valueOf(body.get("scheduledFor")) : null;
        return ResponseEntity.ok(cmsService.transitionArticleStatus(
                principal.getUserId(), principal.getEmail(), id, status, scheduledFor, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/cms/preview")
    public ResponseEntity<Map<String, Object>> previewMarkdown(@RequestBody Map<String, Object> body) {
        String md = body.get("bodyMarkdown") != null ? String.valueOf(body.get("bodyMarkdown")) : "";
        return ResponseEntity.ok(cmsService.renderSanitizedMarkdownPreview(md));
    }

    @PatchMapping("/cms/services/{id}")
    public ResponseEntity<ServiceEntity> updateCmsService(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(cmsService.updateServiceCatalogItem(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/cms/solutions/{id}")
    public ResponseEntity<SolutionEntity> updateCmsSolution(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(cmsService.updateSolutionCatalogItem(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/cms/industries/{id}")
    public ResponseEntity<IndustryEntity> updateCmsIndustry(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(cmsService.updateIndustryCatalogItem(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/cms/case-studies/{id}")
    public ResponseEntity<CaseStudyEntity> updateCmsCaseStudy(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(cmsService.updateCaseStudyCatalogItem(principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/cms/faqs")
    public ResponseEntity<CmsFaqEntity> createFaq(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(cmsService.upsertFaq(principal.getUserId(), null, body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/cms/faqs/{id}")
    public ResponseEntity<CmsFaqEntity> updateFaq(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(cmsService.upsertFaq(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/cms/media")
    public ResponseEntity<CmsMediaAssetEntity> registerMedia(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(cmsService.registerMediaAsset(principal.getUserId(), principal.getEmail(), body, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/cms/revisions/{entityType}/{entityId}")
    public ResponseEntity<List<CmsContentRevisionEntity>> revisions(
            @PathVariable String entityType,
            @PathVariable UUID entityId) {
        return ResponseEntity.ok(cmsService.getRevisions(entityType, entityId));
    }

    // ---------- Audit & Security ----------

    @GetMapping("/audit-logs")
    public ResponseEntity<List<AuditLogEntity>> globalAuditLogs() {
        return ResponseEntity.ok(auditSecurityService.getLegacyTop100());
    }

    @GetMapping("/audit-ledger")
    public ResponseEntity<Map<String, Object>> queryAuditLedger(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String outcome,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) UUID organizationId,
            @RequestParam(required = false) String actorEmail,
            @RequestParam(required = false) Instant fromDate,
            @RequestParam(required = false) Instant toDate,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "25") int size,
            @RequestParam(defaultValue = "0") int alertPage,
            @RequestParam(defaultValue = "25") int alertSize,
            @RequestParam(required = false) String alertStatus,
            @RequestParam(required = false) Instant cursorCreatedAt,
            @RequestParam(required = false) UUID cursorId,
            @RequestParam(required = false) Instant alertCursorCreatedAt,
            @RequestParam(required = false) UUID alertCursorId) {
        return ResponseEntity.ok(auditSecurityService.queryLedger(
                q, eventType, outcome, severity, organizationId, actorEmail, fromDate, toDate,
                page, size, alertPage, alertSize, alertStatus,
                cursorCreatedAt, cursorId, alertCursorCreatedAt, alertCursorId));
    }

    @GetMapping("/audit-ledger/export")
    public ResponseEntity<?> exportAuditLedger(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String eventType,
            @RequestParam(required = false) String outcome,
            @RequestParam(required = false) String severity,
            @RequestParam(required = false) UUID organizationId,
            @RequestParam(required = false) String actorEmail,
            @RequestParam(required = false) Instant fromDate,
            @RequestParam(required = false) Instant toDate,
            @RequestParam(defaultValue = "json") String format) {
        var export = auditSecurityService.exportLedger(
                q, eventType, outcome, severity, organizationId, actorEmail, fromDate, toDate);
        if ("csv".equalsIgnoreCase(format)) {
            String csv = auditSecurityService.renderExportCsv(export);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION,
                            "attachment; filename=\"ratvic-audit-ledger-" + export.exportedCount() + ".csv\"")
                    .header("X-Export-Total-Count", String.valueOf(export.totalCount()))
                    .header("X-Export-Returned-Count", String.valueOf(export.exportedCount()))
                    .header("X-Export-Limit", String.valueOf(export.exportLimit()))
                    .header("X-Export-Truncated", String.valueOf(export.truncated()))
                    .contentType(MediaType.parseMediaType("text/csv; charset=utf-8"))
                    .body(csv);
        }
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("items", export.items());
        body.put("exportedCount", export.exportedCount());
        body.put("totalCount", export.totalCount());
        body.put("exportLimit", export.exportLimit());
        body.put("truncated", export.truncated());
        return ResponseEntity.ok(body);
    }

    @PatchMapping("/security-alerts/{id}")
    public ResponseEntity<SecurityAlertEntity> updateSecurityAlert(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String status = String.valueOf(body.getOrDefault("status", "ACKNOWLEDGED"));
        String note = body.get("resolutionNote") != null ? String.valueOf(body.get("resolutionNote")) : null;
        return ResponseEntity.ok(auditSecurityService.updateAlertStatus(
                principal.getUserId(), principal.getEmail(), id, status, note, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/security/disposable-email-audit")
    public ResponseEntity<Map<String, Object>> disposableEmailAudit() {
        return ResponseEntity.ok(controlPlaneService.getDisposableEmailAuditReport());
    }

    @PostMapping("/security/disposable-email-blocklist/refresh")
    public ResponseEntity<Map<String, Object>> refreshDisposableBlocklist(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            HttpServletRequest req) {
        return ResponseEntity.ok(controlPlaneService.refreshDisposableBlocklist(
                principal.getUserId(), ClientIpResolver.resolve(req)));
    }

    // ---------- System Configuration & Runtime Health ----------

    @GetMapping("/system-config")
    public ResponseEntity<Map<String, Object>> systemConfig() {
        return ResponseEntity.ok(systemHealthService.getSystemSummary());
    }

    @PostMapping("/system-config/health-refresh")
    public ResponseEntity<List<Map<String, Object>>> refreshHealthProbes() {
        return ResponseEntity.ok(systemHealthService.runHealthProbes());
    }

    @PostMapping("/system-config/health-refresh/{serviceName}")
    public ResponseEntity<Map<String, Object>> refreshSingleHealthProbe(@PathVariable String serviceName) {
        return ResponseEntity.ok(systemHealthService.runSingleHealthProbe(serviceName));
    }

    // ---------- Admin Platform & Organization AI Credentials & Usage ----------

    public record AdminOrganizationRefRequest(@NotNull UUID organizationId) {}

    public record AdminAiByokRequest(
            @NotNull UUID organizationId,
            @NotBlank @Size(max = 40) String provider,
            @Size(max = 120) String model,
            @Size(max = 4096) String apiKey,
            @Size(max = 500) String customEndpoint,
            List<@Size(max = 40) String> allowedFallbackProviders,
            Boolean isDefault) {}

    public record AdminAiPolicyRequest(
            @NotNull UUID organizationId,
            @Size(max = 32) String routingMode,
            @Size(max = 120) String preferredModel,
            @Size(max = 120) String fallbackModel,
            @DecimalMin("0.00") BigDecimal dailyBudgetUsd,
            @Min(1) @Max(5000) Integer maxRequestsPerMinute,
            Boolean allowFallbackModels,
            Boolean redactPiiInTraces) {}

    public record AdminConfigUpdateRequest(
            @NotBlank @Size(max = 480) String configValue,
            @Size(max = 400) String reason) {}

    public record AdminRollbackRequest(
            UUID historyId,
            @Size(max = 400) String reason) {}

    @GetMapping("/ai-settings")
    public ResponseEntity<Map<String, Object>> getAdminAiSettings(
            @RequestParam UUID organizationId) {
        return ResponseEntity.ok(aiCredentialService.getSettingsForOrganization(organizationId));
    }

    @PutMapping("/ai-settings/byok")
    public ResponseEntity<Map<String, Object>> saveAdminAiSettings(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody AdminAiByokRequest body,
            HttpServletRequest req) {
        return ResponseEntity.ok(aiCredentialService.saveByokForOrganization(
                body.organizationId(),
                principal.getUserId(),
                body.provider(),
                body.model(),
                body.apiKey(),
                body.customEndpoint(),
                body.allowedFallbackProviders(),
                body.isDefault(),
                ClientIpResolver.resolve(req)));
    }

    @PostMapping("/ai-settings/verify")
    public ResponseEntity<Map<String, Object>> verifyAdminAiSettings(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody AdminOrganizationRefRequest body) {
        return ResponseEntity.ok(aiGatewayService.verifyForOrganization(body.organizationId(), principal.getUserId()));
    }

    @DeleteMapping("/ai-settings")
    public ResponseEntity<Map<String, Object>> deleteAdminAiSettings(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam UUID organizationId,
            HttpServletRequest req) {
        return ResponseEntity.ok(aiCredentialService.deleteSettingsForOrganization(
                organizationId, principal.getUserId(), ClientIpResolver.resolve(req)));
    }

    @GetMapping("/ai-settings/policy")
    public ResponseEntity<Map<String, Object>> getAdminAiPolicy(@RequestParam UUID organizationId) {
        return ResponseEntity.ok(aiGatewayService.getGatewayPolicyForOrganization(organizationId));
    }

    @PutMapping("/ai-settings/policy")
    public ResponseEntity<Map<String, Object>> updateAdminAiPolicy(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody AdminAiPolicyRequest body) {
        Map<String, Object> payload = new LinkedHashMap<>();
        if (body.routingMode() != null) payload.put("routingMode", body.routingMode());
        if (body.preferredModel() != null) payload.put("preferredModel", body.preferredModel());
        if (body.fallbackModel() != null) payload.put("fallbackModel", body.fallbackModel());
        if (body.dailyBudgetUsd() != null) payload.put("dailyBudgetUsd", body.dailyBudgetUsd());
        if (body.maxRequestsPerMinute() != null) payload.put("maxRequestsPerMinute", body.maxRequestsPerMinute());
        if (body.allowFallbackModels() != null) payload.put("allowFallbackModels", body.allowFallbackModels());
        if (body.redactPiiInTraces() != null) payload.put("redactPiiInTraces", body.redactPiiInTraces());
        return ResponseEntity.ok(aiGatewayService.updateGatewayPolicyForOrganization(
                body.organizationId(), principal.getUserId(), payload));
    }

    @GetMapping("/ai-usage")
    public ResponseEntity<Map<String, Object>> getAdminAiUsage(
            @RequestParam(required = false) UUID organizationId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(aiGatewayService.getPlatformUsageForAdmin(organizationId, from, to, page, size));
    }

    @PutMapping("/system-config/{configKey}")
    public ResponseEntity<Map<String, Object>> updateConfig(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable String configKey,
            @Valid @RequestBody AdminConfigUpdateRequest body,
            HttpServletRequest req) {
        return ResponseEntity.ok(systemHealthService.updateConfig(
                principal.getUserId(), principal.getEmail(), configKey, body.configValue(), body.reason(),
                ClientIpResolver.resolve(req)));
    }

    @PostMapping("/system-config/{configKey}/rollback")
    public ResponseEntity<Map<String, Object>> rollbackConfig(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable String configKey,
            @Valid @RequestBody(required = false) AdminRollbackRequest body,
            HttpServletRequest req) {
        UUID historyId = body != null ? body.historyId() : null;
        String reason = body != null ? body.reason() : null;
        return ResponseEntity.ok(systemHealthService.rollbackConfig(
                principal.getUserId(), principal.getEmail(), configKey, historyId, reason, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/system-config/history")
    public ResponseEntity<List<ConfigurationChangeHistoryEntity>> configHistory(
            @RequestParam(required = false) String configKey) {
        return ResponseEntity.ok(systemHealthService.getConfigHistory(configKey));
    }
}
