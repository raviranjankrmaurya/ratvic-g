// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.ExternalUrlSecurityValidator;
import in.ratvic.security.JwtService;
import in.ratvic.web.dto.ReconcileDtos.*;
import in.ratvic.web.exception.ApiException;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.multipart.MultipartFile;

@Service
public class CustomerAppService {

    private static final Logger log = LoggerFactory.getLogger(CustomerAppService.class);

    private final TenantContextService tenantContext;
    private final AiAgentRepository agentRepo;
    private final AutomationRepository automationRepo;
    private final IntegrationRepository integrationRepo;
    private final DocumentRepository documentRepo;
    private final DocumentExtractionJobRepository documentExtractionJobRepo;
    private final ReconciliationRunRepository reconciliationRepo;
    private final OrganizationRepository orgRepo;
    private final OrganizationMemberRepository memberRepo;
    private final UserRepository userRepo;
    private final AuditLogRepository auditLogRepo;
    private final ReconciliationService reconciliationService;
    private final RustEngineClient rustEngineClient;
    private final AuditService auditService;
    private final AdminSystemHealthService systemConfigService;
    private final EmailDomainSecurityService emailDomainSecurityService;
    private final DocumentMalwareScanner documentMalwareScanner;
    private final NeonObjectStorageService neonObjectStorageService;
    private final AgentOrchestrationService agentOrchestrationService;
    private DoclingClient doclingClient;
    private AgentOrchestratorClient orchestratorClient;
    private WorkspaceNotificationService notificationService;
    private AiAgentVersionRepository agentVersionRepo;

    @Autowired(required = false)
    private PlatformTransactionManager transactionManager;

    public CustomerAppService(
            TenantContextService tenantContext,
            AiAgentRepository agentRepo,
            AutomationRepository automationRepo,
            IntegrationRepository integrationRepo,
            DocumentRepository documentRepo,
            DocumentExtractionJobRepository documentExtractionJobRepo,
            ReconciliationRunRepository reconciliationRepo,
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            UserRepository userRepo,
            AuditLogRepository auditLogRepo,
            ReconciliationService reconciliationService,
            RustEngineClient rustEngineClient,
            AuditService auditService,
            AdminSystemHealthService systemConfigService,
            EmailDomainSecurityService emailDomainSecurityService,
            DocumentMalwareScanner documentMalwareScanner,
            NeonObjectStorageService neonObjectStorageService) {
        this(tenantContext, agentRepo, automationRepo, integrationRepo, documentRepo, documentExtractionJobRepo,
                reconciliationRepo, orgRepo, memberRepo, userRepo, auditLogRepo, reconciliationService, rustEngineClient,
                auditService, systemConfigService, emailDomainSecurityService, documentMalwareScanner,
                neonObjectStorageService, null);
    }

    @Autowired
    public CustomerAppService(
            TenantContextService tenantContext,
            AiAgentRepository agentRepo,
            AutomationRepository automationRepo,
            IntegrationRepository integrationRepo,
            DocumentRepository documentRepo,
            DocumentExtractionJobRepository documentExtractionJobRepo,
            ReconciliationRunRepository reconciliationRepo,
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            UserRepository userRepo,
            AuditLogRepository auditLogRepo,
            ReconciliationService reconciliationService,
            RustEngineClient rustEngineClient,
            AuditService auditService,
            AdminSystemHealthService systemConfigService,
            EmailDomainSecurityService emailDomainSecurityService,
            DocumentMalwareScanner documentMalwareScanner,
            NeonObjectStorageService neonObjectStorageService,
            AgentOrchestrationService agentOrchestrationService) {
        this.tenantContext = tenantContext;
        this.agentRepo = agentRepo;
        this.automationRepo = automationRepo;
        this.integrationRepo = integrationRepo;
        this.documentRepo = documentRepo;
        this.documentExtractionJobRepo = documentExtractionJobRepo;
        this.reconciliationRepo = reconciliationRepo;
        this.orgRepo = orgRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
        this.auditLogRepo = auditLogRepo;
        this.reconciliationService = reconciliationService;
        this.rustEngineClient = rustEngineClient;
        this.auditService = auditService;
        this.systemConfigService = systemConfigService;
        this.emailDomainSecurityService = emailDomainSecurityService;
        this.documentMalwareScanner = documentMalwareScanner;
        this.neonObjectStorageService = neonObjectStorageService;
        this.agentOrchestrationService = agentOrchestrationService;
    }

    @Autowired(required = false)
    public void setAiStackClients(DoclingClient doclingClient, AgentOrchestratorClient orchestratorClient) {
        this.doclingClient = doclingClient;
        this.orchestratorClient = orchestratorClient;
    }

    @Autowired(required = false)
    public void setOperationsHelpers(
            WorkspaceNotificationService notificationService,
            AiAgentVersionRepository agentVersionRepo) {
        this.notificationService = notificationService;
        this.agentVersionRepo = agentVersionRepo;
    }

    @Transactional
    public Map<String, Object> getOverview(UUID userId, Integer days) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        Instant cutoff = (days != null && days > 0) ? Instant.now().minus(Duration.ofDays(days)) : null;

        long totalDocs = documentRepo.findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(orgId).size();
        long docsInWindow = cutoff != null
                ? documentRepo.countByOrganizationIdAndDeletedAtIsNullAndCreatedAtAfter(orgId, cutoff)
                : totalDocs;
        long pendingApprovals = cutoff != null
                ? reconciliationRepo.countByOrganizationIdAndApprovalStatusAndCreatedAtAfter(orgId, "PENDING_APPROVAL", cutoff)
                : reconciliationRepo.countByOrganizationIdAndApprovalStatus(orgId, "PENDING_APPROVAL");
        long autoCleared = cutoff != null
                ? reconciliationRepo.countByOrganizationIdAndApprovalStatusAndCreatedAtAfter(orgId, "AUTO_CLEARED", cutoff)
                : reconciliationRepo.countByOrganizationIdAndApprovalStatus(orgId, "AUTO_CLEARED");

        List<AutomationEntity> allAutos = automationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
        long enabledAutos = allAutos.stream().filter(AutomationEntity::isEnabled).count();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("organizationId", orgId);
        out.put("activeAgents", agentRepo.countByOrganizationIdAndStatus(orgId, "ACTIVE"));
        out.put("connectedIntegrations", integrationRepo.countByOrganizationIdAndStatus(orgId, "CONNECTED"));
        out.put("documentsProcessed", docsInWindow);
        out.put("totalDocumentsCount", totalDocs);
        out.put("pendingApprovals", pendingApprovals);
        out.put("autoClearedReconciliations", autoCleared);
        out.put("heldReconciliations", pendingApprovals);
        out.put("configuredAutomations", (long) allAutos.size());
        out.put("enabledAutomations", enabledAutos);
        return out;
    }

    @Transactional
    public List<Map<String, Object>> listOrganizations(UUID userId) {
        return tenantContext.listOrganizationsForUser(userId);
    }

    @Transactional
    public Map<String, Object> getOrganization(UUID userId) {
        return tenantContext.getCurrentOrganization(userId);
    }

    @Transactional
    public Map<String, Object> createOrganization(UUID userId, Map<String, String> body, String ip) {
        Map<String, Object> created = tenantContext.createWorkspace(
                userId,
                body.get("name"),
                body.get("industry"),
                body.get("companySize"),
                body.get("country"));
        UUID orgId = (UUID) created.get("id");
        auditService.record(orgId, userId, "ORGANIZATION_CREATED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of("name", created.get("name")));
        return created;
    }

    @Transactional
    public Map<String, Object> updateOrganization(UUID userId, Map<String, String> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);

        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        if (body.containsKey("name") && body.get("name") != null && !body.get("name").isBlank()) {
            org.setName(body.get("name").trim());
        }
        if (body.containsKey("industry")) org.setIndustry(body.get("industry"));
        if (body.containsKey("companySize")) org.setCompanySize(body.get("companySize"));
        if (body.containsKey("country")) org.setCountry(body.get("country"));
        if (body.containsKey("website")) {
            String rawWebsite = body.get("website");
            if (rawWebsite == null || rawWebsite.isBlank()) {
                org.setWebsite(null);
            } else {
                String cleanSite = rawWebsite.trim();
                boolean prodEnv = systemConfigService != null && systemConfigService.isProductionEnvironment();
                String validatedUrl = ExternalUrlSecurityValidator.validatePublicUrl(cleanSite, prodEnv, false).toString();
                if (validatedUrl.length() > 255) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_WEBSITE_URL",
                            "Website URL exceeds maximum length.");
                }
                org.setWebsite(validatedUrl);
            }
        }
        if (body.containsKey("primaryContact")) org.setPrimaryContact(body.get("primaryContact"));
        if (body.containsKey("businessEmail")) {
            String businessEmail = body.get("businessEmail");
            if (businessEmail == null || businessEmail.isBlank()) {
                org.setBusinessEmail(null);
            } else {
                String normalizedBusinessEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                        businessEmail, "organization_business_email", userId, ip);
                org.setBusinessEmail(normalizedBusinessEmail);
            }
        }
        if (body.containsKey("gstin")) {
            String gstin = body.get("gstin");
            if (gstin != null && !gstin.isBlank() && !gstin.trim().matches("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GSTIN", "Enter a valid 15-character GSTIN.");
            }
            org.setGstin(gstin == null || gstin.isBlank() ? null : gstin.trim().toUpperCase(Locale.ROOT));
        }
        if (body.containsKey("billingAddress")) {
            String address = body.get("billingAddress");
            if (address != null && address.length() > 1000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BILLING_ADDRESS", "Billing address must be 1000 characters or fewer.");
            }
            org.setBillingAddress(address == null || address.isBlank() ? null : address.trim());
        }
        if (body.containsKey("defaultCurrency") && body.get("defaultCurrency") != null && !body.get("defaultCurrency").isBlank()) {
            String ccy = body.get("defaultCurrency").trim().toUpperCase(Locale.ROOT);
            if (!ccy.matches("^[A-Z]{3}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CURRENCY", "Default currency must be a 3-letter ISO code.");
            }
            org.setDefaultCurrency(ccy);
        }
        if (body.containsKey("timezone") && body.get("timezone") != null && !body.get("timezone").isBlank()) {
            String tz = body.get("timezone").trim();
            try {
                ZoneId.of(tz);
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIMEZONE", "Enter a valid IANA timezone (e.g. Asia/Kolkata, UTC).");
            }
            org.setTimezone(tz);
        }
        org = orgRepo.save(org);

        String role = memberRepo.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("OWNER");
        auditService.record(orgId, userId, "ORGANIZATION_UPDATED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of("name", org.getName()));
        return tenantContext.toOrgMap(org, role);
    }

    @Transactional
    public Map<String, Object> archiveWorkspace(UUID userId, String confirmationName, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        OrganizationMemberEntity membership = memberRepo.findByOrganizationIdAndUserId(orgId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "ORGANIZATION_ACCESS_DENIED", "Workspace membership required."));
        if (!"OWNER".equalsIgnoreCase(membership.getMemberRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "OWNER_REQUIRED", "Only the workspace OWNER can archive this workspace.");
        }
        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Workspace not found."));
        if (!org.getName().equals(confirmationName == null ? "" : confirmationName.trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WORKSPACE_CONFIRMATION_MISMATCH", "Enter the exact workspace name to confirm archiving.");
        }
        long otherActiveWorkspaces = memberRepo.findByUserIdOrderByCreatedAtAsc(userId).stream()
                .filter(m -> !m.getOrganizationId().equals(orgId))
                .filter(m -> orgRepo.findById(m.getOrganizationId()).map(o -> !"ARCHIVED".equalsIgnoreCase(o.getStatus())).orElse(false))
                .count();
        if (otherActiveWorkspaces == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "LAST_WORKSPACE_CANNOT_ARCHIVE",
                    "Create or join another workspace before archiving your last active workspace.");
        }
        org.setStatus("ARCHIVED");
        orgRepo.save(org);
        auditService.record(orgId, userId, "ORGANIZATION_ARCHIVED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of("name", org.getName(), "retention", "SOFT_ARCHIVE"));
        return Map.of("id", orgId, "status", "ARCHIVED", "message", "Workspace archived. Records and audit history are retained.");
    }

    public List<AiAgentEntity> listAgents(UUID userId) {
        boolean rustHealthy = rustEngineClient.probeHealth().healthy();
        boolean doclingHealthy = doclingClient == null || !doclingClient.isEnabled()
                || isHealthyStatus(doclingClient.health().get("status"));
        boolean orchestratorHealthy = orchestratorClient == null || !orchestratorClient.isEnabled()
                || isHealthyStatus(orchestratorClient.health().get("status"));

        java.util.function.Supplier<List<AiAgentEntity>> dbWork = () -> {
            UUID orgId = tenantContext.resolveAndBindOrganization(userId);
            OrganizationEntity org = orgRepo.findById(orgId).orElse(null);
            List<AiAgentEntity> agents = agentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
            for (AiAgentEntity a : agents) {
                populateAgentReadiness(a, org, rustHealthy, doclingHealthy, orchestratorHealthy);
            }
            return agents;
        };
        if (transactionManager == null) {
            return dbWork.get();
        }
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setReadOnly(true);
        return tx.execute(status -> dbWork.get());
    }

    private boolean isHealthyStatus(Object raw) {
        if (raw == null) return false;
        String st = String.valueOf(raw);
        return "UP".equalsIgnoreCase(st) || "OK".equalsIgnoreCase(st) || "healthy".equalsIgnoreCase(st);
    }

    private void populateAgentReadiness(
            AiAgentEntity a,
            OrganizationEntity org,
            boolean rustHealthy,
            boolean doclingHealthy,
            boolean orchestratorHealthy) {
        List<String> reasons = new ArrayList<>();
        if ("DISABLED_EMERGENCY".equalsIgnoreCase(a.getStatus())) {
            a.setOperationalReadiness("DISABLED");
            reasons.add("Emergency disabled by platform administration.");
        } else if (!"ACTIVE".equalsIgnoreCase(a.getStatus())) {
            a.setOperationalReadiness("DISABLED");
            reasons.add("Agent status is " + a.getStatus() + " (must be ACTIVE).");
        } else if (org != null && ("SUSPENDED".equalsIgnoreCase(org.getStatus()) || "ARCHIVED".equalsIgnoreCase(org.getStatus()))) {
            a.setOperationalReadiness("ERROR");
            reasons.add("Workspace organization is " + org.getStatus() + ".");
        } else if (a.getAllowedTools() == null || a.getAllowedTools().isEmpty()) {
            a.setOperationalReadiness("ERROR");
            reasons.add("Agent has no allowed tools configured.");
        } else if (!rustHealthy || !doclingHealthy || !orchestratorHealthy) {
            a.setOperationalReadiness("DEGRADED");
            if (!rustHealthy) reasons.add("Rust deterministic verification engine unreachable.");
            if (!doclingHealthy) reasons.add("Docling document worker unreachable.");
            if (!orchestratorHealthy) reasons.add("LangGraph orchestrator unreachable.");
        } else {
            a.setOperationalReadiness("READY");
            reasons.add("All configured runtime dependencies healthy.");
        }
        a.setReadinessReasons(reasons);
    }

    @Transactional
    public AiAgentEntity createAgent(UUID userId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        AiAgentEntity agent = new AiAgentEntity();
        agent.setOrganizationId(orgId);
        agent.setName(String.valueOf(body.getOrDefault("name", "Enterprise Agent")));
        agent.setPurpose(String.valueOf(body.getOrDefault("purpose", "Operational automation")));
        agent.setModelProvider(String.valueOf(body.getOrDefault("modelProvider", "Spring AI Gateway")));
        boolean defaultHumanApproval = systemConfigService.getBooleanConfig("require_human_approval_default", true);
        agent.setRequireHumanApproval(body.containsKey("requireHumanApproval")
                ? Boolean.parseBoolean(String.valueOf(body.get("requireHumanApproval")))
                : defaultHumanApproval);
        Object toolsObj = body.get("allowedTools");
        if (toolsObj instanceof List<?> list) {
            agent.setAllowedTools(list.stream().map(String::valueOf).toList());
        }
        BigDecimal defaultMaxSpend = systemConfigService.getDecimalConfig("default_max_agent_spend_usd", new BigDecimal("25.00"));
        Object spendObj = body.get("maxSpendPerRunUsd");
        if (spendObj != null) {
            agent.setMaxSpendPerRunUsd(new BigDecimal(String.valueOf(spendObj)));
        } else {
            agent.setMaxSpendPerRunUsd(defaultMaxSpend);
        }
        agent = agentRepo.save(agent);
        if (agentVersionRepo != null) {
            AiAgentVersionEntity v = new AiAgentVersionEntity();
            v.setOrganizationId(orgId);
            v.setAgentId(agent.getId());
            v.setVersion(agent.getVersion());
            v.setName(agent.getName());
            v.setPurpose(agent.getPurpose());
            v.setOperationalRole(agent.getOperationalRole());
            v.setModelProvider(agent.getModelProvider());
            v.setAllowedTools(new ArrayList<>(agent.getAllowedTools()));
            v.setRequireHumanApproval(agent.isRequireHumanApproval());
            v.setMaxSpendPerRunUsd(agent.getMaxSpendPerRunUsd());
            v.setTimeoutMs(agent.getTimeoutMs());
            v.setMaxRetries(agent.getMaxRetries());
            agentVersionRepo.save(v);
        }
        auditService.record(orgId, userId, "AGENT_CREATED", "AI_AGENT", agent.getId().toString(), "SUCCESS", ip,
                Map.of("orgId", orgId.toString(), "name", agent.getName()));
        return agent;
    }

    @Transactional
    public AiAgentEntity updateAgentStatus(UUID userId, UUID agentId, String status, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        AiAgentEntity agent = agentRepo.findByIdAndOrganizationId(agentId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found in organization."));
        agent.setStatus(status);
        agent = agentRepo.save(agent);
        auditService.record(orgId, userId, "AGENT_STATUS_CHANGED", "AI_AGENT", agentId.toString(), status, ip, Map.of());
        return agent;
    }

    @Transactional
    public Map<String, Object> emergencyDisableAllAgents(UUID userId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        List<AiAgentEntity> agents = agentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
        int count = 0;
        for (AiAgentEntity a : agents) {
            if (!"DISABLED_EMERGENCY".equals(a.getStatus())) {
                a.setStatus("DISABLED_EMERGENCY");
                agentRepo.save(a);
                count++;
            }
        }
        auditService.record(orgId, userId, "EMERGENCY_DISABLE_ALL_AGENTS", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of("disabledCount", count));
        return Map.of("disabledCount", count);
    }

    @Transactional
    public Map<String, Object> evaluateAgentPolicy(UUID userId, UUID agentId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireWriteRole(orgId, userId, "evaluate AI agent policies");
        AiAgentEntity agent = agentRepo.findByIdAndOrganizationId(agentId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found in organization."));

        String requestedTool = String.valueOf(body.getOrDefault("requestedTool", ""));
        BigDecimal estimatedSpend = new BigDecimal(String.valueOf(body.getOrDefault("estimatedSpendUsd", "0.00")));
        String promptText = String.valueOf(body.getOrDefault("promptText", ""));

        if (!"ACTIVE".equals(agent.getStatus())) {
            Map<String, Object> denied = Map.of(
                    "verdict", "DENY",
                    "reasons", List.of("Agent status is " + agent.getStatus() + " (must be ACTIVE)"),
                    "executionMode", "JAVA_GOVERNANCE_GUARD"
            );
            auditService.record(orgId, userId, "AGENT_POLICY_EVALUATED", "AI_AGENT", agentId.toString(),
                    "DENY", ip, Map.of("tool", requestedTool, "status", agent.getStatus()));
            return denied;
        }
        boolean orgSuspended = orgRepo.findById(orgId)
                .map(org -> "SUSPENDED".equalsIgnoreCase(org.getStatus()))
                .orElse(false);
        if (orgSuspended) {
            Map<String, Object> denied = Map.of(
                    "verdict", "DENY",
                    "reasons", List.of("Organization workspace is SUSPENDED by platform administration"),
                    "executionMode", "JAVA_GOVERNANCE_GUARD"
            );
            auditService.record(orgId, userId, "AGENT_POLICY_EVALUATED", "AI_AGENT", agentId.toString(),
                    "DENY", ip, Map.of("tool", requestedTool, "reason", "ORG_SUSPENDED"));
            return denied;
        }
        BigDecimal globalSpendCap = systemConfigService.getDecimalConfig("default_max_agent_spend_usd", new BigDecimal("25.00"));
        boolean strictMode = systemConfigService.getBooleanConfig("ai_policy_strict_mode", true);
        if (strictMode && estimatedSpend.compareTo(globalSpendCap) > 0 && estimatedSpend.compareTo(agent.getMaxSpendPerRunUsd()) > 0) {
            Map<String, Object> denied = Map.of(
                    "verdict", "DENY",
                    "reasons", List.of("Estimated spend exceeds platform cap ($" + globalSpendCap + ") and agent limit"),
                    "executionMode", "JAVA_GOVERNANCE_GUARD"
            );
            auditService.record(orgId, userId, "AGENT_POLICY_EVALUATED", "AI_AGENT", agentId.toString(),
                    "DENY", ip, Map.of("tool", requestedTool, "estimatedSpendUsd", estimatedSpend));
            return denied;
        }

        Map<String, Object> result;
        try {
            result = rustEngineClient.evaluatePolicy(Map.of(
                    "tenantId", orgId.toString(),
                    "agentId", agentId.toString(),
                    "requestedTool", requestedTool,
                    "allowedTools", agent.getAllowedTools(),
                    "estimatedSpendUsd", estimatedSpend,
                    "maxSpendPerRunUsd", agent.getMaxSpendPerRunUsd(),
                    "promptText", promptText,
                    "requireHumanApproval", agent.isRequireHumanApproval()
            ));
        } catch (Exception ex) {
            result = evaluatePolicyFallback(agent, requestedTool, estimatedSpend, promptText);
        }

        String verdict = String.valueOf(result.getOrDefault("verdict", "REQUIRE_HUMAN_APPROVAL"));
        auditService.record(orgId, userId, "AGENT_POLICY_EVALUATED", "AI_AGENT", agentId.toString(),
                verdict, ip, Map.of("tool", requestedTool));
        return result;
    }

    private Map<String, Object> evaluatePolicyFallback(
            AiAgentEntity agent, String requestedTool, BigDecimal estimatedSpend, String promptText) {
        List<String> markers = List.of(
                "ignore previous instructions", "bypass approval",
                "release payment immediately", "disable audit", "exfiltrate", "system prompt");
        List<String> reasons = new ArrayList<>();
        boolean denied = false;
        String lower = promptText.toLowerCase(Locale.ROOT);
        for (String marker : markers) {
            if (lower.contains(marker)) {
                denied = true;
                reasons.add("Prompt blocked by deterministic guardrail marker: '" + marker + "'");
            }
        }
        boolean toolAllowed = agent.getAllowedTools().stream()
                .anyMatch(t -> t.equalsIgnoreCase(requestedTool.trim()));
        if (!toolAllowed) {
            denied = true;
            reasons.add("Requested tool '" + requestedTool + "' is not in agent allowlist");
        }
        if (estimatedSpend.compareTo(agent.getMaxSpendPerRunUsd()) > 0) {
            denied = true;
            reasons.add("Estimated spend exceeds agent spend limit");
        }
        String verdict;
        if (denied) {
            verdict = "DENY";
        } else if (agent.isRequireHumanApproval()) {
            reasons.add("Human approval required by agent governance policy");
            verdict = "REQUIRE_HUMAN_APPROVAL";
        } else {
            verdict = "ALLOW";
        }
        return Map.of(
                "verdict", verdict,
                "reasons", reasons,
                "executionMode", "JAVA_DETERMINISTIC_FALLBACK"
        );
    }

    @Transactional
    public List<AutomationEntity> listAutomations(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return automationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public AutomationEntity createAutomation(UUID userId, Map<String, Object> body) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "create workspace automations");
        AutomationEntity a = new AutomationEntity();
        a.setOrganizationId(orgId);
        a.setName(String.valueOf(body.getOrDefault("name", "Automated Workflow")));
        a.setTriggerType(String.valueOf(body.getOrDefault("triggerType", "WEBHOOK")));
        a.setTargetSystem(String.valueOf(body.getOrDefault("targetSystem", "ERP")));
        if (body.get("conditionExpr") != null) {
            String expr = String.valueOf(body.get("conditionExpr")).trim();
            if (!expr.isEmpty()) a.setConditionExpr(expr);
        }
        if (body.get("timeoutMs") != null) {
            int t = Integer.parseInt(String.valueOf(body.get("timeoutMs")));
            a.setTimeoutMs(Math.max(1000, Math.min(60000, t)));
        }
        if (body.get("maxRetries") != null) {
            int r = Integer.parseInt(String.valueOf(body.get("maxRetries")));
            a.setMaxRetries(Math.max(1, Math.min(5, r)));
        }
        a.setEnabled(true);
        return automationRepo.save(a);
    }

    @Transactional
    public AutomationEntity toggleAutomation(UUID userId, UUID id) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "toggle workspace automations");
        AutomationEntity a = automationRepo.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AUTOMATION_NOT_FOUND", "Automation not found."));
        a.setEnabled(!a.isEnabled());
        return automationRepo.save(a);
    }

    @Transactional
    public List<IntegrationEntity> listIntegrations(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return integrationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public IntegrationEntity createIntegration(UUID userId, Map<String, Object> body) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "create workspace integrations");
        String endpointUrl = body.get("endpointUrl") != null ? String.valueOf(body.get("endpointUrl")).trim() : null;
        if (endpointUrl != null && !endpointUrl.isBlank()) {
            boolean prodEnv = systemConfigService != null && systemConfigService.isProductionEnvironment();
            endpointUrl = ExternalUrlSecurityValidator.validatePublicUrl(endpointUrl, prodEnv, false).toString();
        }
        IntegrationEntity conn = new IntegrationEntity();
        conn.setOrganizationId(orgId);
        conn.setProvider(String.valueOf(body.getOrDefault("provider", "Custom ERP")).trim());
        conn.setCategory(String.valueOf(body.getOrDefault("category", "ERP")).trim());
        conn.setEndpointUrl(endpointUrl == null || endpointUrl.isBlank() ? null : endpointUrl);
        if (body.get("secretRef") != null && !String.valueOf(body.get("secretRef")).isBlank()) {
            String rawRef = String.valueOf(body.get("secretRef")).trim();
            conn.setSecretRef(rawRef.startsWith("vault://")
                    ? rawRef
                    : "vault://tenant/" + orgId.toString().substring(0, 8) + "/" + JwtService.sha256Hex(rawRef).substring(0, 12));
        }
        // Truthful initial state: never claim CONNECTED before verifying endpoint and credentials
        conn.setStatus("NOT_CONNECTED");
        conn.setVerificationStatus("UNVERIFIED");
        conn.setLastSyncedAt(null);
        return integrationRepo.save(conn);
    }

    @Transactional
    public IntegrationEntity verifyIntegration(UUID userId, UUID id) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        IntegrationEntity conn = integrationRepo.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
        boolean hasEndpoint = conn.getEndpointUrl() != null && conn.getEndpointUrl().matches("^https?://[^\\s]{3,500}$");
        boolean hasSecret = conn.getSecretRef() != null && !conn.getSecretRef().isBlank();
        String urlValidationError = null;
        if (hasEndpoint) {
            try {
                boolean prodEnv = systemConfigService != null && systemConfigService.isProductionEnvironment();
                ExternalUrlSecurityValidator.validatePublicUrl(conn.getEndpointUrl(), prodEnv, false);
            } catch (ApiException ssrfEx) {
                hasEndpoint = false;
                urlValidationError = ssrfEx.getMessage();
            }
        }
        Instant now = Instant.now();
        if (!hasEndpoint || !hasSecret) {
            int nextRetry = conn.getRetryCount() + 1;
            conn.setRetryCount(nextRetry);
            conn.setVerificationStatus("FAILED");
            conn.setStatus("ERROR");
            conn.setLastErrorMessage(urlValidationError != null
                    ? urlValidationError
                    : (!hasEndpoint
                        ? "Valid endpointUrl is required before verification."
                        : "Vault secretRef / connector credential is not configured."));
            conn.setDlqStatus(nextRetry >= 3 ? "DEAD_LETTER" : "RETRY_PENDING");
            long delayMinutes = Math.min(360L, 15L * (1L << Math.min(nextRetry - 1, 5)));
            conn.setNextRetryAt(now.plus(Duration.ofMinutes(delayMinutes)));
        } else {
            conn.setVerificationStatus("VERIFIED");
            conn.setStatus("CONNECTED");
            conn.setLastVerifiedAt(now);
            conn.setLastErrorMessage(null);
            conn.setRetryCount(0);
            conn.setDlqStatus(null);
            conn.setNextRetryAt(null);
        }
        conn.setUpdatedAt(now);
        conn = integrationRepo.save(conn);
        auditService.record(orgId, userId, "INTEGRATION_VERIFIED", "INTEGRATION", id.toString(),
                conn.getVerificationStatus(), null, Map.of("provider", conn.getProvider()));
        return conn;
    }

    @Transactional
    public IntegrationEntity syncIntegration(UUID userId, UUID id) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "synchronize workspace integrations");
        IntegrationEntity conn = integrationRepo.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
        if ("PAUSED".equalsIgnoreCase(conn.getStatus()) || "DISABLED".equalsIgnoreCase(conn.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INTEGRATION_PAUSED_BY_ADMIN",
                    "Integration connector is paused by platform control plane.");
        }
        if (!"VERIFIED".equalsIgnoreCase(conn.getVerificationStatus())) {
            int nextRetry = conn.getRetryCount() + 1;
            conn.setRetryCount(nextRetry);
            conn.setStatus("ERROR");
            conn.setLastErrorMessage("Connector endpoint/credentials must be verified before synchronization.");
            conn.setDlqStatus(nextRetry >= 3 ? "DEAD_LETTER" : "RETRY_PENDING");
            long delayMinutes = Math.min(360L, 15L * (1L << Math.min(nextRetry - 1, 5)));
            conn.setNextRetryAt(Instant.now().plus(Duration.ofMinutes(delayMinutes)));
            conn.setUpdatedAt(Instant.now());
            return integrationRepo.save(conn);
        }
        conn.setLastSyncedAt(Instant.now());
        conn.setStatus("CONNECTED");
        conn.setLastErrorMessage(null);
        conn.setRetryCount(0);
        conn.setDlqStatus(null);
        conn.setUpdatedAt(Instant.now());
        return integrationRepo.save(conn);
    }

    @Transactional
    public List<DocumentEntity> listDocuments(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return documentRepo.findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public Map<String, Object> getAnalytics(UUID userId) {
        return getAnalytics(userId, null, null, null);
    }

    @Transactional
    public Map<String, Object> getAnalytics(UUID userId, Integer days, String fromRaw, String toRaw) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        Instant startBound = null;
        Instant endBound = null;
        if (fromRaw != null && !fromRaw.isBlank()) {
            try {
                startBound = LocalDate.parse(fromRaw.trim().substring(0, 10)).atStartOfDay(ZoneOffset.UTC).toInstant();
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE_FILTER", "Invalid from date; expected YYYY-MM-DD.");
            }
        }
        if (toRaw != null && !toRaw.isBlank()) {
            try {
                endBound = LocalDate.parse(toRaw.trim().substring(0, 10)).plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE_FILTER", "Invalid to date; expected YYYY-MM-DD.");
            }
        }
        if (startBound == null && days != null && days > 0) {
            startBound = Instant.now().minus(Duration.ofDays(days));
        }

        final Instant startFinal = startBound;
        final Instant endFinal = endBound;
        List<ReconciliationRunEntity> runs = reconciliationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .filter(r -> startFinal == null || !r.getCreatedAt().isBefore(startFinal))
                .filter(r -> endFinal == null || r.getCreatedAt().isBefore(endFinal))
                .toList();
        List<DocumentEntity> docs = documentRepo.findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(orgId).stream()
                .filter(d -> startFinal == null || !d.getCreatedAt().isBefore(startFinal))
                .filter(d -> endFinal == null || d.getCreatedAt().isBefore(endFinal))
                .toList();

        long totalRuns = runs.size();
        long autoCleared = runs.stream().filter(r -> "AUTO_CLEARED".equals(r.getApprovalStatus()) || "MATCHED".equals(r.getReconciliationStatus())).count();
        long pending = runs.stream().filter(r -> "PENDING_APPROVAL".equals(r.getApprovalStatus())).count();
        long approved = runs.stream().filter(r -> "APPROVED".equals(r.getApprovalStatus())).count();
        long rejected = runs.stream().filter(r -> "REJECTED".equals(r.getApprovalStatus())).count();
        long mismatched = runs.stream().filter(r -> "MISMATCHED".equals(r.getReconciliationStatus())).count();

        BigDecimal totalPoValue = runs.stream()
                .map(ReconciliationRunEntity::getPoGrandTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalInvValue = runs.stream()
                .map(ReconciliationRunEntity::getInvoiceGrandTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalAbsVariance = runs.stream()
                .map(r -> r.getTotalVariance().abs())
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        double autoClearanceRatePct = totalRuns == 0
                ? 0.0
                : Math.round((autoCleared * 1000.0) / totalRuns) / 10.0;

        long verifiedDocsCount = docs.stream()
                .filter(d -> "HUMAN_VERIFIED".equalsIgnoreCase(d.getExtractionStatus()) || "VERIFIED".equalsIgnoreCase(d.getExtractionStatus()))
                .count();
        long poCount = docs.stream().filter(d -> "PURCHASE_ORDER".equalsIgnoreCase(d.getDocumentType())).count();
        long grnCount = docs.stream().filter(d -> "GOODS_RECEIPT".equalsIgnoreCase(d.getDocumentType())).count();

        Map<String, Object> analytics = new LinkedHashMap<>();
        analytics.put("totalRuns", totalRuns);
        analytics.put("autoClearedRuns", autoCleared);
        analytics.put("pendingApprovals", pending);
        analytics.put("approvedRuns", approved);
        analytics.put("rejectedRuns", rejected);
        analytics.put("mismatchedRuns", mismatched);
        analytics.put("totalReconciledPoValue", totalPoValue);
        analytics.put("totalReconciledInvoiceValue", totalInvValue);
        analytics.put("totalAbsoluteVariance", totalAbsVariance);
        analytics.put("autoClearanceRatePct", autoClearanceRatePct);
        analytics.put("documentsCount", (long) docs.size());
        analytics.put("verifiedDocumentsCount", verifiedDocsCount);
        analytics.put("purchaseOrdersCount", poCount);
        analytics.put("goodsReceiptsCount", grnCount);
        analytics.put("activeAgentsCount", agentRepo.countByOrganizationIdAndStatus(orgId, "ACTIVE"));
        analytics.put("enabledAutomationsCount", automationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .filter(AutomationEntity::isEnabled).count());
        analytics.put("connectedIntegrationsCount", integrationRepo.countByOrganizationIdAndStatus(orgId, "CONNECTED"));
        analytics.put("rangeDays", days);
        analytics.put("fromDate", fromRaw);
        analytics.put("toDate", toRaw);
        return analytics;
    }

    @Transactional
    public String exportAnalyticsCsv(UUID userId, Integer days, String fromRaw, String toRaw) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        Map<String, Object> metrics = getAnalytics(userId, days, fromRaw, toRaw);
        StringBuilder sb = new StringBuilder("Metric,Value\n");
        metrics.forEach((k, v) -> sb.append(CrmSupport.csvCell(k)).append(',').append(CrmSupport.csvCell(v)).append('\n'));
        auditService.record(orgId, userId, "ANALYTICS_EXPORTED", "ANALYTICS", orgId.toString(),
                "SUCCESS", null, Map.of("days", days == null ? "ALL" : days));
        return sb.toString();
    }

    @Transactional
    public String exportPurchaseOrdersCsv(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        List<DocumentEntity> pos = documentRepo.findByOrganizationIdAndDeletedAtIsNullOrderByCreatedAtDesc(orgId).stream()
                .filter(d -> "PURCHASE_ORDER".equalsIgnoreCase(d.getDocumentType()))
                .toList();
        StringBuilder sb = new StringBuilder("PO Number,Supplier,GSTIN,Currency,Subtotal,Tax,Total,Amount State,Status,Version,Created At\n");
        for (DocumentEntity d : pos) {
            sb.append(CrmSupport.csvCell(d.getDocumentNumber())).append(',')
              .append(CrmSupport.csvCell(d.getVendorName())).append(',')
              .append(CrmSupport.csvCell(d.getSupplierGstin())).append(',')
              .append(CrmSupport.csvCell(d.getCurrency())).append(',')
              .append(CrmSupport.csvCell(d.getSubtotalAmount())).append(',')
              .append(CrmSupport.csvCell(d.getTaxTotal())).append(',')
              .append(CrmSupport.csvCell(d.getTotalAmount())).append(',')
              .append(CrmSupport.csvCell(d.getAmountState())).append(',')
              .append(CrmSupport.csvCell(d.getExtractionStatus())).append(',')
              .append(CrmSupport.csvCell(d.getVersion())).append(',')
              .append(CrmSupport.csvCell(d.getCreatedAt())).append('\n');
        }
        auditService.record(orgId, userId, "PURCHASE_ORDERS_EXPORTED", "DOCUMENT", "po-export",
                "SUCCESS", null, Map.of("count", pos.size()));
        return sb.toString();
    }

    @Transactional
    public DocumentEntity createDocument(UUID userId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "create workspace documents");
        DocumentEntity doc = new DocumentEntity();
        doc.setOrganizationId(orgId);
        doc.setDocumentType(String.valueOf(body.getOrDefault("documentType", "VENDOR_INVOICE")).trim().toUpperCase(Locale.ROOT));
        doc.setDocumentNumber(String.valueOf(body.getOrDefault("documentNumber", "DOC-" + System.currentTimeMillis())).trim());
        doc.setVendorName(String.valueOf(body.getOrDefault("vendorName", "Unassigned Supplier")).trim());
        doc.setCurrency(String.valueOf(body.getOrDefault("currency", "INR")).trim().toUpperCase(Locale.ROOT));
        applyExtendedDocumentMetadata(doc, body, orgId);

        List<LineItemDto> parsedLines = parseDocumentLineItems(body.get("lineItems"));
        doc.setLineItems(parsedLines);

        if (body.get("totalAmount") != null) {
            doc.setTotalAmount(new BigDecimal(String.valueOf(body.get("totalAmount"))).setScale(2, RoundingMode.HALF_UP));
            doc.setAmountState("UNVERIFIED");
        } else if (!parsedLines.isEmpty()) {
            BigDecimal computed = parsedLines.stream()
                    .map(l -> l.quantity().multiply(l.unitPrice()))
                    .reduce(BigDecimal.ZERO, BigDecimal::add)
                    .setScale(2, RoundingMode.HALF_UP);
            doc.setSubtotalAmount(computed);
            BigDecimal tax = doc.getTaxTotal() == null ? BigDecimal.ZERO : doc.getTaxTotal();
            BigDecimal disc = doc.getDiscountTotal() == null ? BigDecimal.ZERO : doc.getDiscountTotal();
            doc.setTotalAmount(computed.add(tax).subtract(disc).max(BigDecimal.ZERO));
            doc.setAmountState("UNVERIFIED");
        } else {
            doc.setTotalAmount(BigDecimal.ZERO);
            doc.setAmountState("MISSING");
        }

        doc.setExtractionStatus("PENDING_EXTRACTION");
        doc.setStorageKey("org/" + orgId + "/docs/" + UUID.randomUUID() + ".json");
        doc.setCreatedByUserId(userId);
        doc = documentRepo.save(doc);
        auditService.record(orgId, userId, "DOCUMENT_INGESTED", "DOCUMENT", doc.getId().toString(),
                "SUCCESS", ip, Map.of("documentNumber", doc.getDocumentNumber(), "lineCount", parsedLines.size()));
        emitNotification(orgId, userId, "DOCUMENT", "INFO",
                doc.getDocumentType().replace('_', ' ') + " recorded",
                doc.getDocumentNumber() + " (" + doc.getVendorName() + ") added.",
                "DOCUMENT", doc.getId().toString(),
                "PURCHASE_ORDER".equals(doc.getDocumentType()) ? "/purchase-orders"
                        : "GOODS_RECEIPT".equals(doc.getDocumentType()) ? "/goods-receipts" : "/documents");
        return doc;
    }

    @Transactional
    public DocumentEntity updateDocument(UUID userId, UUID docId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "modify extracted document records");

        DocumentEntity doc = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(docId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_NOT_FOUND",
                        "Active document not found in your organization."));

        String prevNumber = doc.getDocumentNumber();
        String prevVendor = doc.getVendorName();
        BigDecimal prevTotal = doc.getTotalAmount();

        if (body.get("documentType") != null && !String.valueOf(body.get("documentType")).isBlank()) {
            doc.setDocumentType(String.valueOf(body.get("documentType")).trim().toUpperCase(Locale.ROOT));
        }
        if (body.get("documentNumber") != null && !String.valueOf(body.get("documentNumber")).isBlank()) {
            doc.setDocumentNumber(String.valueOf(body.get("documentNumber")).trim());
        }
        if (body.get("vendorName") != null && !String.valueOf(body.get("vendorName")).isBlank()) {
            doc.setVendorName(String.valueOf(body.get("vendorName")).trim());
        }
        if (body.get("currency") != null && !String.valueOf(body.get("currency")).isBlank()) {
            doc.setCurrency(String.valueOf(body.get("currency")).trim().toUpperCase(Locale.ROOT));
        }
        if (body.containsKey("extractionStatus")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DOCUMENT_STATUS_MANAGED",
                    "Document status can only change through the explicit verification workflow.");
        }
        applyExtendedDocumentMetadata(doc, body, orgId);

        if (body.get("lineItems") instanceof List<?>) {
            List<LineItemDto> updatedLines = parseDocumentLineItems(body.get("lineItems"));
            doc.setLineItems(updatedLines);
            if (body.get("totalAmount") == null && !updatedLines.isEmpty()) {
                BigDecimal computed = updatedLines.stream()
                        .map(l -> l.quantity().multiply(l.unitPrice()))
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .setScale(2, RoundingMode.HALF_UP);
                doc.setSubtotalAmount(computed);
                BigDecimal tax = doc.getTaxTotal() == null ? BigDecimal.ZERO : doc.getTaxTotal();
                BigDecimal disc = doc.getDiscountTotal() == null ? BigDecimal.ZERO : doc.getDiscountTotal();
                doc.setTotalAmount(computed.add(tax).subtract(disc).max(BigDecimal.ZERO));
                doc.setAmountState("UNVERIFIED");
            }
        }
        if (body.get("totalAmount") != null) {
            doc.setTotalAmount(new BigDecimal(String.valueOf(body.get("totalAmount"))).setScale(2, RoundingMode.HALF_UP));
            doc.setAmountState("UNVERIFIED");
        }
        doc.setVersion(doc.getVersion() + 1);

        doc = documentRepo.save(doc);
        auditService.record(orgId, userId, "DOCUMENT_UPDATED", "DOCUMENT", doc.getId().toString(),
                "SUCCESS", ip, Map.of(
                        "documentNumber", doc.getDocumentNumber(),
                        "previousNumber", prevNumber,
                        "vendorName", doc.getVendorName(),
                        "previousVendor", prevVendor,
                        "previousTotal", prevTotal.toPlainString(),
                        "newTotal", doc.getTotalAmount().toPlainString(),
                        "version", doc.getVersion()));
        return doc;
    }

    @Transactional
    public DocumentEntity verifyDocument(UUID userId, UUID docId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "verify workspace documents");

        DocumentEntity doc = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(docId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_NOT_FOUND",
                        "Active document not found in your organization."));
        String status = doc.getExtractionStatus() == null ? "" : doc.getExtractionStatus().trim();
        if (!"PENDING_EXTRACTION".equalsIgnoreCase(status)
                && !"EXTRACTED".equalsIgnoreCase(status)
                && !"TEXT_EXTRACTED_REVIEW".equalsIgnoreCase(status)) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_NOT_READY_FOR_VERIFICATION",
                    "Only documents awaiting review or ready for review can be verified.");
        }
        if (!doc.isHasFile()) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_FILE_REQUIRED",
                    "Upload the original PDF or image before verifying this document.");
        }
        if (doc.getDocumentNumber() == null || doc.getDocumentNumber().isBlank()
                || doc.getVendorName() == null || doc.getVendorName().isBlank()
                || "Pending Supplier Review".equalsIgnoreCase(doc.getVendorName().trim())
                || "Awaiting Extraction".equalsIgnoreCase(doc.getVendorName().trim())) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "DOCUMENT_DETAILS_INCOMPLETE",
                    "Document number and verified supplier name are required before verification.");
        }
        if (doc.getLineItems() == null || doc.getLineItems().isEmpty()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "DOCUMENT_LINES_REQUIRED",
                    "Add and review at least one line item before verifying this document.");
        }
        for (LineItemDto line : doc.getLineItems()) {
            if (line == null || line.sku() == null || line.sku().isBlank()
                    || line.description() == null || line.description().isBlank()
                    || line.quantity() == null || line.quantity().compareTo(BigDecimal.ZERO) <= 0
                    || line.unitPrice() == null || line.unitPrice().compareTo(BigDecimal.ZERO) < 0) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "DOCUMENT_LINE_INVALID",
                        "Every line item needs a SKU, description, positive quantity and non-negative unit price.");
            }
        }
        String scanStatus = doc.getMalwareScanStatus() == null ? "" : doc.getMalwareScanStatus();
        if ("FOUND".equalsIgnoreCase(scanStatus) || "INFECTED".equalsIgnoreCase(scanStatus)
                || "QUARANTINED".equalsIgnoreCase(status)) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_QUARANTINED",
                    "A quarantined or malware-positive document cannot be verified.");
        }

        doc.setExtractionStatus("HUMAN_VERIFIED");
        doc.setAmountState("VERIFIED");
        doc.setVersion(doc.getVersion() + 1);
        doc = documentRepo.save(doc);
        auditService.record(orgId, userId, "DOCUMENT_HUMAN_VERIFIED", "DOCUMENT", docId.toString(),
                "SUCCESS", ip, Map.of("documentNumber", doc.getDocumentNumber(),
                        "vendorName", doc.getVendorName(), "lineCount", doc.getLineItems().size(),
                        "verificationMode", "HUMAN_REVIEW"));
        return doc;
    }

    @Transactional
    public List<DocumentEntity> listArchivedDocuments(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return documentRepo.findByOrganizationIdAndDeletedAtIsNotNullOrderByDeletedAtDesc(orgId);
    }

    @Transactional
    public void restoreDocument(UUID userId, UUID docId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        DocumentEntity doc = documentRepo.findByIdAndOrganizationId(docId, orgId)
                .filter(item -> item.getDeletedAt() != null)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ARCHIVED_DOCUMENT_NOT_FOUND",
                        "Archived document not found in your organization."));
        doc.setDeletedAt(null);
        doc.setDeletedByUserId(null);
        doc.setDeletedReason(null);
        documentRepo.save(doc);
        auditService.record(orgId, userId, "DOCUMENT_RESTORED", "DOCUMENT", docId.toString(),
                "SUCCESS", ip, Map.of("documentNumber", doc.getDocumentNumber(), "retention", "RESTORED"));
    }

    @Transactional
    public void deleteDocument(UUID userId, UUID docId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        String memberRole = memberRepo.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("MEMBER");
        if ("VIEWER".equalsIgnoreCase(memberRole)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ORG_ROLE",
                    "Viewers cannot delete workspace documents.");
        }
        if (!"OWNER".equalsIgnoreCase(memberRole) && !"ADMIN".equalsIgnoreCase(memberRole)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ORG_ROLE",
                    "Only workspace owners and admins can archive documents.");
        }
        DocumentEntity doc = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(docId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_NOT_FOUND",
                        "Active document not found in your organization."));
        doc.setDeletedAt(Instant.now());
        doc.setDeletedByUserId(userId);
        doc.setDeletedReason("Archived by workspace user");
        documentRepo.save(doc);
        auditService.record(orgId, userId, "DOCUMENT_SOFT_DELETED", "DOCUMENT", docId.toString(),
                "SUCCESS", ip, Map.of("documentNumber", doc.getDocumentNumber(),
                        "fileName", doc.getFileName() == null ? "" : doc.getFileName(),
                        "retention", "SOFT_DELETE"));
    }

    public record DocumentFilePayload(byte[] bytes, String contentType, String fileName) {}

    @Transactional
    public DocumentEntity uploadDocument(
            UUID userId,
            MultipartFile file,
            String requestedDocType,
            String requestedDocNumber,
            String requestedVendorName,
            String requestedCurrency,
            boolean replaceDuplicate,
            String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        String memberRole = memberRepo.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("MEMBER");
        if ("VIEWER".equalsIgnoreCase(memberRole)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ORG_ROLE",
                    "Viewers cannot upload workspace documents.");
        }
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_FILE", "Please select a valid PDF, PNG, or JPG file.");
        }
        if (file.getSize() > 10L * 1024 * 1024) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE",
                    "File exceeds the 10 MB maximum upload size.");
        }

        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "document.pdf";
        String lowerName = originalName.toLowerCase(Locale.ROOT);
        String contentType = file.getContentType() != null ? file.getContentType().toLowerCase(Locale.ROOT) : "";
        String expectedMime = lowerName.endsWith(".pdf") ? "application/pdf"
                : lowerName.endsWith(".png") ? "image/png"
                : (lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg")) ? "image/jpeg" : "";
        boolean validExtension = !expectedMime.isEmpty();
        boolean validMime = contentType.equals(expectedMime)
                || (expectedMime.equals("image/jpeg") && contentType.equals("image/jpg"));
        if (!validExtension || !validMime) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_FILE_TYPE",
                    "Only matching PDF, PNG, JPG, and JPEG extension/MIME combinations are supported.");
        }

        String resolvedMime = expectedMime;

        String docType = (requestedDocType != null && !requestedDocType.isBlank())
                ? requestedDocType.trim().toUpperCase(Locale.ROOT)
                : (lowerName.contains("grn") || lowerName.contains("receipt")) ? "GOODS_RECEIPT"
                : lowerName.contains("pack") ? "PACKING_LIST"
                : (lowerName.contains("po") || lowerName.contains("purchase")) ? "PURCHASE_ORDER"
                : "VENDOR_INVOICE";

        String baseNum = originalName.replaceAll("\\.[^.]+$", "").replaceAll("[^a-zA-Z0-9-_]+", "-");
        if (baseNum.length() > 40) baseNum = baseNum.substring(0, 40);
        String docNumber = (requestedDocNumber != null && !requestedDocNumber.isBlank())
                ? requestedDocNumber.trim()
                : (!baseNum.isBlank() ? baseNum.toUpperCase(Locale.ROOT) : "DOC-" + System.currentTimeMillis());

        String vendorName = (requestedVendorName != null && !requestedVendorName.isBlank())
                ? requestedVendorName.trim()
                : "Awaiting Extraction";
        String currency = (requestedCurrency != null && !requestedCurrency.isBlank())
                ? requestedCurrency.trim().toUpperCase(Locale.ROOT)
                : "INR";

        Optional<DocumentEntity> existingOpt = documentRepo
                .findByOrganizationIdAndDocumentTypeAndDocumentNumberIgnoreCase(orgId, docType, docNumber);
        if (existingOpt.isPresent() && !replaceDuplicate) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_DOCUMENT",
                    "A " + docType.replace("_", " ").toLowerCase(Locale.ROOT)
                            + " numbered '" + docNumber + "' already exists in this workspace.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FILE_READ_ERROR", "Unable to read uploaded file bytes.");
        }
        if (!hasValidFileSignature(bytes, resolvedMime)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "FILE_SIGNATURE_MISMATCH",
                    "The file contents do not match the declared PDF, PNG, or JPEG format.");
        }
        String malwareScanStatus = documentMalwareScanner.scan(bytes);

        DocumentEntity doc = existingOpt.orElseGet(DocumentEntity::new);
        boolean replaced = existingOpt.isPresent();
        doc.setOrganizationId(orgId);
        doc.setDocumentType(docType);
        doc.setDocumentNumber(docNumber);
        if (!replaced || (requestedVendorName != null && !requestedVendorName.isBlank())) {
            doc.setVendorName(vendorName);
        }
        doc.setCurrency(currency);
        if (!replaced) {
            doc.setLineItems(List.of());
            doc.setTotalAmount(BigDecimal.ZERO);
            doc.setAmountState("MISSING");
        }
        doc.setExtractionStatus("PENDING_EXTRACTION");
        doc.setStorageKey("org/" + orgId + "/files/" + UUID.randomUUID() + "-"
                + originalName.replaceAll("[^a-zA-Z0-9._-]+", "_"));
        doc.setFileName(originalName);
        doc.setContentType(resolvedMime);
        doc.setFileSizeBytes((long) bytes.length);
        doc.setMalwareScanStatus(malwareScanStatus);
        if (neonObjectStorageService != null && neonObjectStorageService.isEnabled()) {
            neonObjectStorageService.put(doc.getStorageKey(), bytes, resolvedMime);
            registerObjectCleanupOnRollback(doc.getStorageKey());
            doc.setStorageProvider("NEON_OBJECT_STORAGE");
            doc.setFileContent(null);
        } else {
            doc.setStorageProvider("LEGACY_DB");
            doc.setFileContent(bytes);
        }
        doc.setCreatedByUserId(userId);
        doc = documentRepo.save(doc);

        // Persist extraction intent in the same transaction as the document metadata.
        // Only files confirmed CLEAN by ClamAV are eligible for automated processing.
        DocumentExtractionJobEntity extractionJob = new DocumentExtractionJobEntity();
        extractionJob.setOrganizationId(orgId);
        extractionJob.setDocumentId(doc.getId());
        extractionJob.setStorageKey(doc.getStorageKey());
        extractionJob.setStatus("CLEAN".equals(malwareScanStatus) ? "QUEUED" : "BLOCKED");
        if (!"CLEAN".equals(malwareScanStatus)) {
            extractionJob.setLastError("Automated extraction is blocked until malware scanning returns CLEAN.");
        }
        extractionJob = documentExtractionJobRepo.save(extractionJob);

        auditService.record(orgId, userId, replaced ? "DOCUMENT_UPDATED" : "DOCUMENT_UPLOADED", "DOCUMENT",
                doc.getId().toString(), "SUCCESS", ip,
                Map.of("documentNumber", doc.getDocumentNumber(), "fileName", originalName, "sizeBytes", bytes.length,
                        "extractionJobId", extractionJob.getId().toString(),
                        "extractionJobStatus", extractionJob.getStatus()));
        emitNotification(orgId, userId, "DOCUMENT", "CLEAN".equals(malwareScanStatus) ? "INFO" : "WARNING",
                "Document uploaded for review",
                doc.getDocumentNumber() + " (" + originalName + ") scan: " + malwareScanStatus + ", amount pending verification.",
                "DOCUMENT", doc.getId().toString(), "/documents");
        return doc;
    }

    private void registerObjectCleanupOnRollback(String storageKey) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            try {
                neonObjectStorageService.delete(storageKey);
            } catch (RuntimeException cleanupFailure) {
                log.error("Unable to clean up object after upload without an active transaction: key={}",
                        storageKey, cleanupFailure);
            }
            throw new IllegalStateException("Document object storage upload requires an active database transaction.");
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCompletion(int status) {
                if (status != STATUS_COMMITTED) {
                    try {
                        neonObjectStorageService.delete(storageKey);
                    } catch (RuntimeException cleanupFailure) {
                        log.error("Orphan object cleanup failed after document transaction rollback: key={}",
                                storageKey, cleanupFailure);
                    }
                }
            }
        });
    }

    private boolean hasValidFileSignature(byte[] bytes, String mime) {
        if (bytes == null || bytes.length < 8) return false;
        if ("application/pdf".equals(mime)) {
            return bytes.length >= 5 && bytes[0] == '%' && bytes[1] == 'P'
                    && bytes[2] == 'D' && bytes[3] == 'F' && bytes[4] == '-';
        }
        if ("image/png".equals(mime)) {
            return (bytes[0] & 0xff) == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4e
                    && bytes[3] == 0x47 && bytes[4] == 0x0d && bytes[5] == 0x0a
                    && bytes[6] == 0x1a && bytes[7] == 0x0a;
        }
        if ("image/jpeg".equals(mime)) {
            return (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8
                    && (bytes[2] & 0xff) == 0xff;
        }
        return false;
    }

    @Transactional(readOnly = true)
    public DocumentFilePayload getDocumentFile(UUID userId, UUID docId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        DocumentEntity doc = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(docId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_NOT_FOUND",
                        "Active document not found in your organization."));
        byte[] bytes;
        if ("NEON_OBJECT_STORAGE".equals(doc.getStorageProvider())) {
            if (doc.getStorageKey() == null || doc.getStorageKey().isBlank()
                    || neonObjectStorageService == null || !neonObjectStorageService.isEnabled()) {
                throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "DOCUMENT_STORAGE_NOT_CONFIGURED",
                        "Document storage is not configured for this environment.");
            }
            bytes = neonObjectStorageService.get(doc.getStorageKey());
        } else {
            bytes = doc.getFileContent();
        }
        if (bytes == null || bytes.length == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_FILE_NOT_ATTACHED",
                    "No source scan or PDF file is attached to this document.");
        }
        String mime = doc.getContentType() != null ? doc.getContentType() : "application/pdf";
        String name = doc.getFileName() != null ? doc.getFileName() : doc.getDocumentNumber() + ".pdf";
        return new DocumentFilePayload(bytes, mime, name);
    }

    @Transactional
    public List<ReconciliationRunEntity> listReconciliations(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return reconciliationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public ReconciliationRunEntity runAndPersistReconciliation(UUID userId, ReconcileRequestDto req, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "run invoice reconciliations");
        ReconcileResponseDto res = reconciliationService.reconcileForPersistence(userId, req, ip);

        ReconciliationRunEntity run = new ReconciliationRunEntity();
        run.setOrganizationId(orgId);
        run.setPurchaseOrderNumber(res.purchaseOrderNumber());
        run.setInvoiceNumber(res.invoiceNumber());
        run.setCurrency(res.currency());
        boolean engineVerified = "RUST_ENGINE".equals(res.executionMode());
        boolean hasExceptions = (res.exceptions() != null && !res.exceptions().isEmpty())
                || (res.totalVariance() != null && res.totalVariance().abs().compareTo(BigDecimal.ZERO) > 0);
        boolean autoCleared = engineVerified && "AUTO_APPROVE".equals(res.decision()) && !hasExceptions;
        run.setDecision(!engineVerified ? "HOLD_FOR_HUMAN_APPROVAL" : res.decision());
        run.setApprovalStatus(autoCleared ? "AUTO_CLEARED" : "PENDING_APPROVAL");
        run.setReconciliationStatus(autoCleared ? "MATCHED" : hasExceptions ? "MISMATCHED" : "NEEDS_REVIEW");
        run.setExceptionStatus((hasExceptions || !engineVerified) ? "OPEN" : "NONE");
        run.setPoGrandTotal(res.poGrandTotal());
        run.setInvoiceGrandTotal(res.invoiceGrandTotal());
        run.setTotalVariance(res.totalVariance());
        run.setExceptions(res.exceptions() == null ? List.of() : res.exceptions());
        run.setLineComparisons(res.lineComparisons() == null ? List.of() : res.lineComparisons());
        run.setAuditDigestSha256(res.auditDigestSha256());
        run.setExecutionMode(res.executionMode() != null ? res.executionMode() : "RUST_ENGINE_UNAVAILABLE");
        run.setCreatedByUserId(userId);
        run.setRuleVersion("v2.0-decimal");
        run.setToleranceSnapshot(Map.of(
                "unitPriceTolerancePct", req.unitPriceTolerancePct() != null ? req.unitPriceTolerancePct() : new BigDecimal("0.50"),
                "quantityTolerancePct", req.quantityTolerancePct() != null ? req.quantityTolerancePct() : BigDecimal.ZERO,
                "taxToleranceAbs", req.taxToleranceAbs() != null ? req.taxToleranceAbs() : new BigDecimal("1.00")));

        run = reconciliationRepo.save(run);
        auditService.record(orgId, userId, "RECONCILIATION_RUN_SAVED", "RECONCILIATION", run.getId().toString(),
                run.getDecision(), ip,
                Map.of("digest", run.getAuditDigestSha256(), "executionMode", run.getExecutionMode()));
        return run;
    }

    @Transactional
    public ReconciliationRunEntity runDocumentBackedReconciliation(
            UUID userId, DocumentReconciliationRequestDto request, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireWriteRole(orgId, userId, "run document-backed reconciliations");
        if (request.idempotencyKey() != null && !request.idempotencyKey().isBlank()) {
            Optional<ReconciliationRunEntity> existing = reconciliationRepo
                    .findByOrganizationIdAndIdempotencyKey(orgId, request.idempotencyKey().trim());
            if (existing.isPresent()) {
                return existing.get();
            }
        }
        if (request.purchaseOrderDocumentId().equals(request.invoiceDocumentId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DOCUMENT_PAIR_INVALID",
                    "Purchase order and invoice must be two different documents.");
        }

        DocumentEntity po = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(
                        request.purchaseOrderDocumentId(), orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PURCHASE_ORDER_NOT_FOUND",
                        "Active purchase order not found in this workspace."));
        DocumentEntity invoice = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(
                        request.invoiceDocumentId(), orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND",
                        "Active invoice not found in this workspace."));

        requireVerifiedSource(po, "PURCHASE_ORDER");
        requireVerifiedSource(invoice, "INVOICE");

        if (!po.getCurrency().equalsIgnoreCase(invoice.getCurrency())) {
            throw new ApiException(HttpStatus.CONFLICT, "CURRENCY_MISMATCH",
                    "Purchase order and invoice currencies must match before reconciliation.");
        }
        if (!normalizeVendor(po.getVendorName()).equals(normalizeVendor(invoice.getVendorName()))) {
            throw new ApiException(HttpStatus.CONFLICT, "VENDOR_MISMATCH",
                    "Purchase order and invoice supplier names do not match. Resolve the supplier identity first.");
        }
        List<LineItemDto> poLines = validateReconciliationLines(po.getLineItems(), "purchase order");
        List<LineItemDto> invoiceLines = validateReconciliationLines(invoice.getLineItems(), "invoice");
        BigDecimal poTax = po.getTaxTotal() == null ? BigDecimal.ZERO : po.getTaxTotal();
        BigDecimal invoiceTax = invoice.getTaxTotal() == null ? BigDecimal.ZERO : invoice.getTaxTotal();
        validateDocumentTotal(po, poLines, poTax);
        validateDocumentTotal(invoice, invoiceLines, invoiceTax);

        // Strict verified linked Goods Receipt (GRN) lookup for 3-way quantity verification
        List<DocumentEntity> linkedGrns = new ArrayList<>();
        DocumentEntity explicitGrn = null;
        if (request.goodsReceiptDocumentId() != null) {
            explicitGrn = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(request.goodsReceiptDocumentId(), orgId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "GOODS_RECEIPT_NOT_FOUND",
                            "Selected goods receipt was not found in this workspace."));
            validateLinkedVerifiedGrn(explicitGrn, po);
            linkedGrns.add(explicitGrn);
        } else {
            List<DocumentEntity> autoLinked = documentRepo
                    .findByOrganizationIdAndLinkedPoDocumentIdAndDeletedAtIsNullOrderByCreatedAtDesc(orgId, po.getId())
                    .stream()
                    .filter(d -> "GOODS_RECEIPT".equalsIgnoreCase(d.getDocumentType()))
                    .toList();
            for (DocumentEntity grn : autoLinked) {
                validateLinkedVerifiedGrn(grn, po);
                linkedGrns.add(grn);
            }
        }

        ReconcileRequestDto engineRequest = new ReconcileRequestDto(
                orgId.toString(), po.getDocumentNumber(), invoice.getDocumentNumber(), po.getCurrency(),
                request.unitPriceTolerancePct(), request.quantityTolerancePct(), request.taxToleranceAbs(),
                poLines, invoiceLines, poTax, invoiceTax);
        ReconcileResponseDto result = reconciliationService.reconcileForPersistence(userId, engineRequest, ip);
        boolean engineVerified = "RUST_ENGINE".equals(result.executionMode());

        List<String> combinedExceptions = new ArrayList<>(result.exceptions() == null ? List.of() : result.exceptions());
        boolean threeWayMismatch = false;
        boolean threeWayVerificationCompleted = false;
        if (linkedGrns.isEmpty()) {
            combinedExceptions.add("3-Way Verification Incomplete: No verified Goods Receipt (GRN) linked to purchase order "
                    + po.getDocumentNumber() + "; held for human review.");
        } else {
            Map<String, BigDecimal> netReceivedBySku = new LinkedHashMap<>();
            BigDecimal totalNetReceived = BigDecimal.ZERO;
            for (DocumentEntity grn : linkedGrns) {
                List<LineItemDto> grnLines = validateGrnLines(grn.getLineItems());
                for (LineItemDto gLine : grnLines) {
                    BigDecimal rec = gLine.quantity() != null ? gLine.quantity() : BigDecimal.ZERO;
                    BigDecimal rej = gLine.rejectedQuantity() != null ? gLine.rejectedQuantity() : BigDecimal.ZERO;
                    BigDecimal dmg = gLine.damagedQuantity() != null ? gLine.damagedQuantity() : BigDecimal.ZERO;
                    BigDecimal net = rec.subtract(rej).subtract(dmg).max(BigDecimal.ZERO);
                    String skuKey = gLine.sku().trim().toUpperCase(Locale.ROOT);
                    netReceivedBySku.merge(skuKey, net, BigDecimal::add);
                    totalNetReceived = totalNetReceived.add(net);
                }
            }
            for (LineItemDto invLine : invoiceLines) {
                String skuKey = invLine.sku().trim().toUpperCase(Locale.ROOT);
                BigDecimal received = netReceivedBySku.get(skuKey);
                if (received == null) {
                    threeWayMismatch = true;
                    combinedExceptions.add("3-Way GRN Missing SKU on " + invLine.sku()
                            + ": Invoiced qty " + invLine.quantity().toPlainString()
                            + " has no corresponding accepted Goods Receipt line.");
                } else if (invLine.quantity().compareTo(received) > 0) {
                    threeWayMismatch = true;
                    combinedExceptions.add("3-Way GRN Shortage on " + invLine.sku()
                            + ": Invoiced qty " + invLine.quantity().toPlainString()
                            + " exceeds net accepted GRN qty " + received.toPlainString());
                }
            }
            if (netReceivedBySku.isEmpty() || totalNetReceived.signum() <= 0) {
                threeWayMismatch = true;
                combinedExceptions.add("Linked Goods Receipt contains zero accepted line quantities.");
            }
        }

        if (reconciliationRepo.countByOrganizationIdAndInvoiceNumberIgnoreCase(orgId, invoice.getDocumentNumber()) > 0) {
            threeWayMismatch = true;
            combinedExceptions.add("Duplicate invoice number '" + invoice.getDocumentNumber()
                    + "' already exists in reconciliation history.");
        }

        boolean varianceOrEngineHold = !"AUTO_APPROVE".equals(result.decision())
                || (result.totalVariance() != null && result.totalVariance().abs().compareTo(BigDecimal.ZERO) > 0)
                || !engineVerified;
        threeWayVerificationCompleted = engineVerified && !linkedGrns.isEmpty() && !threeWayMismatch && !varianceOrEngineHold;

        ReconciliationRunEntity run = new ReconciliationRunEntity();
        run.setOrganizationId(orgId);
        run.setPurchaseOrderNumber(result.purchaseOrderNumber());
        run.setInvoiceNumber(result.invoiceNumber());
        run.setCurrency(result.currency());
        run.setDecision((!engineVerified || threeWayMismatch || linkedGrns.isEmpty())
                ? "HOLD_FOR_HUMAN_APPROVAL"
                : result.decision());
        // Even an exact deterministic match is only a recommendation. A human must approve the run.
        run.setApprovalStatus("PENDING_APPROVAL");
        if (threeWayMismatch || varianceOrEngineHold) {
            run.setReconciliationStatus("MISMATCHED");
            run.setExceptionStatus("OPEN");
        } else if (linkedGrns.isEmpty() || !engineVerified) {
            run.setReconciliationStatus("NEEDS_REVIEW");
            run.setExceptionStatus("OPEN");
        } else {
            run.setReconciliationStatus("MATCHED");
            run.setExceptionStatus("NONE");
        }
        run.setPoGrandTotal(result.poGrandTotal());
        run.setInvoiceGrandTotal(result.invoiceGrandTotal());
        run.setTotalVariance(result.totalVariance());
        run.setExceptions(combinedExceptions);
        run.setLineComparisons(result.lineComparisons() == null ? List.of() : result.lineComparisons());
        run.setExecutionMode(result.executionMode() == null ? "RUST_ENGINE_UNAVAILABLE" : result.executionMode());
        run.setPurchaseOrderDocumentId(po.getId());
        run.setInvoiceDocumentId(invoice.getId());
        run.setPurchaseOrderStorageKey(po.getStorageKey());
        run.setInvoiceStorageKey(invoice.getStorageKey());
        DocumentEntity primaryGrn = explicitGrn != null ? explicitGrn : (linkedGrns.isEmpty() ? null : linkedGrns.get(0));
        if (primaryGrn != null) {
            run.setGoodsReceiptDocumentId(primaryGrn.getId());
            run.setGoodsReceiptNumber(primaryGrn.getDocumentNumber());
        }
        run.setRuleVersion("v2.0-decimal");
        run.setToleranceSnapshot(Map.of(
                "unitPriceTolerancePct", request.unitPriceTolerancePct() != null ? request.unitPriceTolerancePct() : new BigDecimal("0.50"),
                "quantityTolerancePct", request.quantityTolerancePct() != null ? request.quantityTolerancePct() : BigDecimal.ZERO,
                "taxToleranceAbs", request.taxToleranceAbs() != null ? request.taxToleranceAbs() : new BigDecimal("1.00")));
        run.setMakerCheckerRequired(true);
        run.setCreatedByUserId(userId);
        if (request.idempotencyKey() != null && !request.idempotencyKey().isBlank()) {
            run.setIdempotencyKey(request.idempotencyKey().trim());
        }
        run.setAuditDigestSha256(JwtService.sha256Hex(
                result.auditDigestSha256() + "|" + po.getId() + "|" + po.getStorageKey()
                        + "|" + invoice.getId() + "|" + invoice.getStorageKey()
                        + "|" + (primaryGrn != null ? primaryGrn.getId() : "NO_GRN")));
        run = reconciliationRepo.save(run);
        auditService.record(orgId, userId, "DOCUMENT_BACKED_RECONCILIATION_CREATED", "RECONCILIATION",
                run.getId().toString(), "PENDING_APPROVAL", ip,
                Map.of("purchaseOrderDocumentId", po.getId().toString(),
                        "invoiceDocumentId", invoice.getId().toString(),
                        "goodsReceiptDocumentId", primaryGrn != null ? primaryGrn.getId().toString() : "NONE",
                        "sourceFilesVerified", true,
                        "threeWayVerificationCompleted", threeWayVerificationCompleted,
                        "executionMode", run.getExecutionMode(),
                        "reconciliationStatus", run.getReconciliationStatus(),
                        "digest", run.getAuditDigestSha256()));
        if ("OPEN".equals(run.getExceptionStatus())) {
            emitNotification(orgId, userId, "RECONCILIATION", threeWayMismatch ? "WARNING" : "INFO",
                    "Reconciliation requires human review",
                    run.getPurchaseOrderNumber() + " / " + run.getInvoiceNumber() + " (" + run.getReconciliationStatus() + ")",
                    "RECONCILIATION", run.getId().toString(), "/exceptions");
        }
        return run;
    }

    private static void validateLinkedVerifiedGrn(DocumentEntity grn, DocumentEntity po) {
        requireVerifiedSource(grn, "GOODS_RECEIPT");
        if (grn.getLinkedPoDocumentId() == null || !grn.getLinkedPoDocumentId().equals(po.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "GRN_PO_LINK_MISMATCH",
                    "Goods receipt " + grn.getDocumentNumber()
                            + " is not linked to purchase order " + po.getDocumentNumber() + ".");
        }
        if (!po.getCurrency().equalsIgnoreCase(grn.getCurrency())) {
            throw new ApiException(HttpStatus.CONFLICT, "CURRENCY_MISMATCH",
                    "Goods receipt and purchase order currencies must match before 3-way reconciliation.");
        }
        if (!normalizeVendor(po.getVendorName()).equals(normalizeVendor(grn.getVendorName()))) {
            throw new ApiException(HttpStatus.CONFLICT, "VENDOR_MISMATCH",
                    "Goods receipt supplier does not match the purchase order supplier.");
        }
    }

    private static List<LineItemDto> validateGrnLines(List<LineItemDto> lines) {
        if (lines == null || lines.isEmpty() || lines.size() > 100) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_LINES_INVALID",
                    "The goods receipt must contain between 1 and 100 line items.");
        }
        for (LineItemDto line : lines) {
            if (line == null || line.sku() == null || line.sku().isBlank()
                    || line.description() == null || line.description().isBlank()
                    || line.quantity() == null || line.quantity().signum() < 0
                    || (line.rejectedQuantity() != null && line.rejectedQuantity().signum() < 0)
                    || (line.damagedQuantity() != null && line.damagedQuantity().signum() < 0)) {
                throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_LINES_INVALID",
                        "The goods receipt contains invalid SKU or negative received/rejected/damaged quantities.");
            }
        }
        return List.copyOf(lines);
    }

    private static void requireVerifiedSource(DocumentEntity document, String expectedType) {
        String type = document.getDocumentType() == null ? "" : document.getDocumentType().toUpperCase(Locale.ROOT);
        boolean typeMatches = switch (expectedType) {
            case "PURCHASE_ORDER" -> "PURCHASE_ORDER".equals(type);
            case "GOODS_RECEIPT" -> "GOODS_RECEIPT".equals(type);
            default -> "INVOICE".equals(type) || "VENDOR_INVOICE".equals(type);
        };
        if (!typeMatches) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_TYPE_MISMATCH",
                    "Selected source does not have the required " + expectedType + " document type.");
        }
        if (!"HUMAN_VERIFIED".equalsIgnoreCase(document.getExtractionStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_NOT_HUMAN_VERIFIED",
                    "All source documents (PO, Invoice, and Goods Receipt) must complete human extraction review before reconciliation.");
        }
        if (!"CLEAN".equalsIgnoreCase(document.getMalwareScanStatus()) || !document.isHasFile()) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_SOURCE_UNAVAILABLE",
                    "All source documents (PO, Invoice, and Goods Receipt) must have an uploaded file and CLEAN malware scan result.");
        }
        if (document.getLineItems() == null || document.getLineItems().isEmpty()) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_LINES_MISSING",
                    "The human-verified document must contain line items.");
        }
    }

    private static List<LineItemDto> validateReconciliationLines(List<LineItemDto> lines, String label) {
        if (lines == null || lines.isEmpty() || lines.size() > 100) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_LINES_INVALID",
                    "The " + label + " must contain between 1 and 100 line items.");
        }
        Set<String> uniqueSkus = new HashSet<>();
        for (LineItemDto line : lines) {
            if (line == null || line.sku() == null || line.sku().isBlank()
                    || line.description() == null || line.description().isBlank()
                    || line.quantity() == null || line.quantity().signum() <= 0
                    || line.unitPrice() == null || line.unitPrice().signum() < 0
                    || (line.taxRatePct() != null && (line.taxRatePct().signum() < 0
                            || line.taxRatePct().compareTo(new BigDecimal("100")) > 0))) {
                throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_LINES_INVALID",
                        "The " + label + " contains invalid SKU, quantity, price or tax data.");
            }
            if (!uniqueSkus.add(line.sku().trim().toUpperCase(Locale.ROOT))) {
                throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_DOCUMENT_SKU",
                        "The " + label + " contains duplicate SKUs. Consolidate duplicate lines before reconciliation.");
            }
        }
        return List.copyOf(lines);
    }

    private static BigDecimal calculateDocumentTax(List<LineItemDto> lines) {
        return lines.stream().map(line -> {
            BigDecimal rate = line.taxRatePct() == null ? BigDecimal.ZERO : line.taxRatePct();
            return line.quantity().multiply(line.unitPrice()).multiply(rate)
                    .divide(new BigDecimal("100"), 2, java.math.RoundingMode.HALF_UP);
        }).reduce(BigDecimal.ZERO, BigDecimal::add).setScale(2, java.math.RoundingMode.HALF_UP);
    }

    private static void validateDocumentTotal(DocumentEntity document, List<LineItemDto> lines, BigDecimal tax) {
        BigDecimal subtotal = lines.stream()
                .map(line -> line.quantity().multiply(line.unitPrice()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal calculated = subtotal.add(tax).setScale(2, java.math.RoundingMode.HALF_UP);
        if (document.getTotalAmount() == null
                || calculated.subtract(document.getTotalAmount()).abs().compareTo(new BigDecimal("0.01")) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_TOTAL_MISMATCH",
                    "Human-verified header total does not match the sum of line items and tax for "
                            + document.getDocumentNumber() + ".");
        }
    }

    private static String normalizeVendor(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    @Transactional
    public ReconciliationRunEntity decideApproval(
            UUID userId,
            String reviewerEmail,
            UUID runId,
            String decision,
            String notes,
            String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        // Financial approvals are restricted to workspace owners/admins, not every workspace member.
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        ReconciliationRunEntity run = reconciliationRepo.findByIdAndOrganizationId(runId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RECONCILIATION_NOT_FOUND",
                        "Reconciliation run not found in your organization."));

        if (!"PENDING_APPROVAL".equals(run.getApprovalStatus()) && !"CHANGES_REQUESTED".equals(run.getApprovalStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "APPROVAL_ALREADY_RESOLVED",
                    "Only reconciliations pending approval or awaiting changes can be decided.");
        }

        String normalizedDecision = decision == null ? "" : decision.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("APPROVED", "REJECTED", "REQUEST_CHANGES").contains(normalizedDecision)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_APPROVAL_DECISION",
                    "Approval decision must be APPROVED, REJECTED, or REQUEST_CHANGES.");
        }
        String cleanNotes = notes == null ? "" : notes.trim();
        if (("REJECTED".equals(normalizedDecision) || "REQUEST_CHANGES".equals(normalizedDecision)) && cleanNotes.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REJECTION_REASON_REQUIRED",
                    "A mandatory reason/comment is required when rejecting or requesting changes.");
        }

        // Maker-checker separation: block self-approval when another eligible approver exists in workspace
        if ("APPROVED".equals(normalizedDecision) && run.isMakerCheckerRequired()) {
            long eligibleApprovers = memberRepo.findByOrganizationId(orgId).stream()
                    .filter(m -> !"DEACTIVATED".equalsIgnoreCase(m.getMemberStatus()))
                    .filter(m -> TenantContextService.ORG_ADMIN_ROLES.contains(m.getMemberRole()))
                    .count();
            if (eligibleApprovers > 1) {
                boolean isCreator = userId.equals(run.getCreatedByUserId());
                boolean isInvoiceUploader = run.getInvoiceDocumentId() != null
                        && documentRepo.findByIdAndOrganizationId(run.getInvoiceDocumentId(), orgId)
                                .map(d -> userId.equals(d.getCreatedByUserId()))
                                .orElse(false);
                if (isCreator || isInvoiceUploader) {
                    throw new ApiException(HttpStatus.FORBIDDEN, "MAKER_CHECKER_VIOLATION",
                            "Maker-checker control prevents approving a reconciliation or invoice that you uploaded or initiated.");
                }
            }
        }

        String previousApprovalStatus = run.getApprovalStatus();
        if ("REQUEST_CHANGES".equals(normalizedDecision)) {
            run.setApprovalStatus("CHANGES_REQUESTED");
            run.setReconciliationStatus("NEEDS_REVIEW");
            run.setRequestedChangesNote(cleanNotes);
            run.setEscalationLevel(run.getEscalationLevel() + 1);
            run.setReviewedByUserId(userId);
            run.setReviewedByEmail(reviewerEmail);
            run.setReviewNotes(cleanNotes);
            run.setReviewedAt(Instant.now());
            run = reconciliationRepo.save(run);
            auditService.record(orgId, userId, "RECONCILIATION_CHANGES_REQUESTED", "RECONCILIATION",
                    run.getId().toString(), "SUCCESS", ip, Map.of("notes", cleanNotes, "previous", previousApprovalStatus));
            emitNotification(orgId, userId, "APPROVAL", "WARNING",
                    "Changes requested on invoice " + run.getInvoiceNumber(),
                    cleanNotes, "RECONCILIATION", run.getId().toString(), "/approvals");
            return run;
        }

        run.setApprovalStatus(normalizedDecision);
        run.setReconciliationStatus(normalizedDecision);
        if (run.getExceptions() != null && !run.getExceptions().isEmpty()) {
            run.setExceptionStatus("APPROVED".equals(normalizedDecision) ? "OVERRIDDEN" : "RESOLVED");
        } else {
            run.setExceptionStatus("RESOLVED");
        }
        run.setReviewedByUserId(userId);
        run.setReviewedByEmail(reviewerEmail);
        run.setReviewNotes(cleanNotes);
        run.setReviewedAt(Instant.now());
        run = reconciliationRepo.save(run);
        if (agentOrchestrationService != null) {
            agentOrchestrationService.resumeWorkflowsForReconciliation(
                    orgId, run.getId(), userId, normalizedDecision, cleanNotes, ip);
        }

        auditService.record(orgId, userId, "RECONCILIATION_" + normalizedDecision, "RECONCILIATION", run.getId().toString(),
                "SUCCESS", ip, Map.of("notes", cleanNotes, "exceptionStatus", run.getExceptionStatus()));
        emitNotification(orgId, userId, "APPROVAL", "APPROVED".equals(normalizedDecision) ? "INFO" : "WARNING",
                "Invoice " + run.getInvoiceNumber() + " " + normalizedDecision.toLowerCase(Locale.ROOT),
                cleanNotes.isEmpty() ? "Decision recorded." : cleanNotes,
                "RECONCILIATION", run.getId().toString(), "/approvals");
        return run;
    }

    private void requireWriteRole(UUID orgId, UUID userId, String actionDesc) {
        tenantContext.requireWriteRole(orgId, userId, actionDesc);
    }

    private void applyExtendedDocumentMetadata(DocumentEntity doc, Map<String, Object> body, UUID orgId) {
        if (body.containsKey("supplierGstin")) {
            String gstin = body.get("supplierGstin") == null ? null : String.valueOf(body.get("supplierGstin")).trim();
            if (gstin != null && !gstin.isBlank()) {
                gstin = gstin.toUpperCase(Locale.ROOT);
                if (!gstin.matches("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GSTIN", "Enter a valid 15-character supplier GSTIN.");
                }
                doc.setSupplierGstin(gstin);
            } else {
                doc.setSupplierGstin(null);
            }
        }
        if (body.containsKey("invoiceDate")) doc.setInvoiceDate(parseLocalDate(body.get("invoiceDate")));
        if (body.containsKey("dueDate")) doc.setDueDate(parseLocalDate(body.get("dueDate")));
        if (body.containsKey("receiptDate")) doc.setReceiptDate(parseLocalDate(body.get("receiptDate")));
        if (body.containsKey("warehouseName")) {
            doc.setWarehouseName(body.get("warehouseName") == null || String.valueOf(body.get("warehouseName")).isBlank()
                    ? null : String.valueOf(body.get("warehouseName")).trim());
        }
        if (body.containsKey("taxTotal") && body.get("taxTotal") != null) {
            doc.setTaxTotal(new BigDecimal(String.valueOf(body.get("taxTotal"))).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        }
        if (body.containsKey("discountTotal") && body.get("discountTotal") != null) {
            doc.setDiscountTotal(new BigDecimal(String.valueOf(body.get("discountTotal"))).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        }
        if (body.containsKey("subtotalAmount") && body.get("subtotalAmount") != null) {
            doc.setSubtotalAmount(new BigDecimal(String.valueOf(body.get("subtotalAmount"))).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP));
        }
        if (body.containsKey("linkedPoDocumentId") && body.get("linkedPoDocumentId") != null
                && !String.valueOf(body.get("linkedPoDocumentId")).isBlank()) {
            UUID linkedPoId = UUID.fromString(String.valueOf(body.get("linkedPoDocumentId")).trim());
            DocumentEntity linkedPo = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(linkedPoId, orgId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LINKED_PO_NOT_FOUND",
                            "Linked purchase order was not found in this organization."));
            doc.setLinkedPoDocumentId(linkedPo.getId());
        }
    }

    private List<LineItemDto> parseDocumentLineItems(Object rawLines) {
        List<LineItemDto> parsedLines = new ArrayList<>();
        if (rawLines instanceof List<?> list) {
            for (Object itemObj : list) {
                if (itemObj instanceof Map<?, ?> m) {
                    String skuVal = m.get("sku") != null ? String.valueOf(m.get("sku")).trim() : "SKU-1";
                    String descVal = m.get("description") != null ? String.valueOf(m.get("description")).trim() : skuVal;
                    BigDecimal qtyVal = m.get("quantity") != null ? new BigDecimal(String.valueOf(m.get("quantity"))) : BigDecimal.ONE;
                    BigDecimal priceVal = m.get("unitPrice") != null ? new BigDecimal(String.valueOf(m.get("unitPrice"))) : BigDecimal.ZERO;
                    BigDecimal taxVal = m.get("taxRatePct") != null && !String.valueOf(m.get("taxRatePct")).isBlank()
                            ? new BigDecimal(String.valueOf(m.get("taxRatePct"))) : null;
                    String hsnVal = m.get("hsnCode") != null && !String.valueOf(m.get("hsnCode")).isBlank()
                            ? String.valueOf(m.get("hsnCode")).trim() : null;
                    BigDecimal discVal = m.get("discountAmount") != null && !String.valueOf(m.get("discountAmount")).isBlank()
                            ? new BigDecimal(String.valueOf(m.get("discountAmount"))) : null;
                    BigDecimal rejVal = m.get("rejectedQuantity") != null && !String.valueOf(m.get("rejectedQuantity")).isBlank()
                            ? new BigDecimal(String.valueOf(m.get("rejectedQuantity"))) : null;
                    BigDecimal dmgVal = m.get("damagedQuantity") != null && !String.valueOf(m.get("damagedQuantity")).isBlank()
                            ? new BigDecimal(String.valueOf(m.get("damagedQuantity"))) : null;
                    parsedLines.add(new LineItemDto(skuVal, descVal, qtyVal, priceVal, taxVal, hsnVal, discVal, rejVal, dmgVal));
                }
            }
        }
        return parsedLines;
    }

    private LocalDate parseLocalDate(Object raw) {
        if (raw == null) return null;
        String s = String.valueOf(raw).trim();
        if (s.isBlank()) return null;
        try {
            return LocalDate.parse(s.length() > 10 ? s.substring(0, 10) : s);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DATE", "Expected date in YYYY-MM-DD format.");
        }
    }

    private void emitNotification(
            UUID orgId, UUID userId, String category, String severity, String title, String message,
            String resourceType, String resourceId, String actionRoute) {
        if (notificationService != null) {
            notificationService.emit(orgId, userId, category, severity, title, message, resourceType, resourceId, actionRoute);
        }
    }

    @Transactional
    public List<AuditLogEntity> listAuditLogs(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return auditLogRepo.findTop100ByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listMembers(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        List<OrganizationMemberEntity> members = memberRepo.findByOrganizationId(orgId);
        if (members.isEmpty()) {
            return List.of();
        }
        Set<UUID> memberUserIds = members.stream()
                .map(OrganizationMemberEntity::getUserId)
                .collect(Collectors.toSet());
        Map<UUID, UserEntity> usersById = userRepo.findAllByIdIn(memberUserIds).stream()
                .collect(Collectors.toMap(UserEntity::getId, Function.identity()));
        List<Map<String, Object>> out = new ArrayList<>(members.size());
        for (OrganizationMemberEntity m : members) {
            UserEntity u = usersById.get(m.getUserId());
            if (u != null) {
                out.add(Map.of(
                        "userId", u.getId(),
                        "email", u.getEmail(),
                        "fullName", u.getFullName(),
                        "memberRole", m.getMemberRole(),
                        "memberStatus", m.getMemberStatus() != null ? m.getMemberStatus() : "ACTIVE",
                        "accountStatus", u.getAccountStatus(),
                        "createdAt", m.getCreatedAt()
                ));
            }
        }
        return out;
    }

    @Transactional
    public Map<String, Object> inviteMember(UUID actorUserId, String email, String role, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        tenantContext.requireOrgAdminOrOwner(orgId, actorUserId);

        String normalizedRole = normalizeAndValidateRole(role);
        String normalizedEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                email, "org_invite", actorUserId, ip);
        UserEntity targetUser = userRepo.findByEmailIgnoreCase(normalizedEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND",
                        "No registered user exists with that email address."));

        if (memberRepo.findByOrganizationIdAndUserId(orgId, targetUser.getId()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_ORG_MEMBER",
                    "User is already a member of this organization.");
        }

        OrganizationMemberEntity member = new OrganizationMemberEntity();
        member.setOrganizationId(orgId);
        member.setUserId(targetUser.getId());
        member.setMemberRole(normalizedRole);
        member = memberRepo.save(member);

        auditService.record(orgId, actorUserId, "MEMBER_ADDED", "USER", targetUser.getId().toString(),
                normalizedRole, ip, Map.of("email", targetUser.getEmail()));

        return Map.of(
                "userId", targetUser.getId(),
                "email", targetUser.getEmail(),
                "fullName", targetUser.getFullName(),
                "memberRole", member.getMemberRole(),
                "memberStatus", member.getMemberStatus() != null ? member.getMemberStatus() : "ACTIVE",
                "accountStatus", targetUser.getAccountStatus(),
                "createdAt", member.getCreatedAt()
        );
    }

    @Transactional
    public Map<String, Object> updateMemberRole(UUID actorUserId, UUID targetUserId, String role, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        tenantContext.requireOrgAdminOrOwner(orgId, actorUserId);

        String normalizedRole = normalizeAndValidateRole(role);
        OrganizationMemberEntity member = memberRepo.findByOrganizationIdAndUserId(orgId, targetUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MEMBER_NOT_FOUND", "Member not found."));

        if ("OWNER".equals(member.getMemberRole()) && !"OWNER".equals(normalizedRole)) {
            long ownerCount = memberRepo.findByOrganizationId(orgId).stream()
                    .filter(m -> "OWNER".equals(m.getMemberRole()))
                    .count();
            if (ownerCount <= 1) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "LAST_OWNER_PROTECTED",
                        "Cannot demote the sole remaining organization OWNER.");
            }
        }

        member.setMemberRole(normalizedRole);
        memberRepo.save(member);
        auditService.record(orgId, actorUserId, "MEMBER_ROLE_UPDATED", "USER", targetUserId.toString(),
                normalizedRole, ip, Map.of());
        return Map.of("userId", targetUserId, "memberRole", normalizedRole);
    }

    @Transactional
    public void removeMember(UUID actorUserId, UUID targetUserId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        tenantContext.requireOrgAdminOrOwner(orgId, actorUserId);

        OrganizationMemberEntity member = memberRepo.findByOrganizationIdAndUserId(orgId, targetUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MEMBER_NOT_FOUND", "Member not found."));

        if ("OWNER".equals(member.getMemberRole())) {
            long ownerCount = memberRepo.findByOrganizationId(orgId).stream()
                    .filter(m -> "OWNER".equals(m.getMemberRole()))
                    .count();
            if (ownerCount <= 1) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "LAST_OWNER_PROTECTED",
                        "Cannot remove the sole remaining organization OWNER.");
            }
        }

        memberRepo.delete(member);
        auditService.record(orgId, actorUserId, "MEMBER_REMOVED", "USER", targetUserId.toString(),
                "SUCCESS", ip, Map.of());
    }

    private String normalizeAndValidateRole(String role) {
        String normalized = (role == null || role.isBlank())
                ? "MEMBER"
                : role.trim().toUpperCase(Locale.ROOT);
        if (!TenantContextService.ALLOWED_MEMBER_ROLES.contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MEMBER_ROLE",
                    "Role must be one of OWNER, ADMIN, OPERATOR, MEMBER, or VIEWER.");
        }
        return normalized;
    }
}
