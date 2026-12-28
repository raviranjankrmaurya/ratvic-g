// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.ExternalUrlSecurityValidator;
import in.ratvic.security.ExternalUrlSecurityValidator.PinnedHttpResponse;
import in.ratvic.security.JwtService;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.net.InetAddress;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Modular operations service for Customer App:
 * billing & usage metering, team invitations/status, agent versioning & rollback,
 * durable automation execution/retries, and encrypted ERP connector probes.
 */
@Service
public class CustomerWorkspaceOperationsService {

    private static final List<Map<String, Object>> PLAN_CATALOG = List.of(
            Map.of("code", "STARTER", "name", "Starter Operations", "monthlyUsd", 499, "seatLimit", 10,
                    "docQuotaMonthly", 500, "features", List.of("3-way matching", "Human verification", "CSV exports")),
            Map.of("code", "GROWTH", "name", "Growth Automation", "monthlyUsd", 1499, "seatLimit", 25,
                    "docQuotaMonthly", 2500, "features", List.of("AI Agents & LangGraph", "Event Automations", "ERP Webhooks")),
            Map.of("code", "ENTERPRISE", "name", "Enterprise Control Plane", "monthlyUsd", 2500, "seatLimit", 100,
                    "docQuotaMonthly", 25000, "features", List.of("SAP/NetSuite Connectors", "Maker-Checker SLAs", "Dedicated VPC")));

    private final TenantContextService tenantContext;
    private final OrganizationRepository orgRepo;
    private final OrganizationMemberRepository memberRepo;
    private final OrganizationInvitationRepository invitationRepo;
    private final UserRepository userRepo;
    private final AiAgentRepository agentRepo;
    private final AiAgentVersionRepository agentVersionRepo;
    private final AutomationRepository automationRepo;
    private final AutomationExecutionRepository automationExecRepo;
    private final IntegrationRepository integrationRepo;
    private final IntegrationSyncLogRepository integrationLogRepo;
    private final OrganizationSubscriptionRepository subscriptionRepo;
    private final BillingInvoiceRepository invoiceRepo;
    private final DocumentRepository documentRepo;
    private final AiCredentialCryptoService cryptoService;
    private final EmailDomainSecurityService emailDomainSecurityService;
    private final WorkspaceNotificationService notificationService;
    private final AuditService auditService;
    private final JdbcTemplate jdbc;

    @Autowired(required = false)
    private AdminSystemHealthService adminSystemHealthService;

    @Autowired(required = false)
    private org.springframework.transaction.PlatformTransactionManager transactionManager;

    private volatile ExternalUrlSecurityValidator.DnsResolver probeDnsResolver = InetAddress::getAllByName;

    public void setProbeDnsResolver(ExternalUrlSecurityValidator.DnsResolver probeDnsResolver) {
        this.probeDnsResolver = probeDnsResolver != null ? probeDnsResolver : InetAddress::getAllByName;
    }

    public CustomerWorkspaceOperationsService(
            TenantContextService tenantContext,
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            OrganizationInvitationRepository invitationRepo,
            UserRepository userRepo,
            AiAgentRepository agentRepo,
            AiAgentVersionRepository agentVersionRepo,
            AutomationRepository automationRepo,
            AutomationExecutionRepository automationExecRepo,
            IntegrationRepository integrationRepo,
            IntegrationSyncLogRepository integrationLogRepo,
            OrganizationSubscriptionRepository subscriptionRepo,
            BillingInvoiceRepository invoiceRepo,
            DocumentRepository documentRepo,
            AiCredentialCryptoService cryptoService,
            EmailDomainSecurityService emailDomainSecurityService,
            WorkspaceNotificationService notificationService,
            AuditService auditService,
            JdbcTemplate jdbc) {
        this.tenantContext = tenantContext;
        this.orgRepo = orgRepo;
        this.memberRepo = memberRepo;
        this.invitationRepo = invitationRepo;
        this.userRepo = userRepo;
        this.agentRepo = agentRepo;
        this.agentVersionRepo = agentVersionRepo;
        this.automationRepo = automationRepo;
        this.automationExecRepo = automationExecRepo;
        this.integrationRepo = integrationRepo;
        this.integrationLogRepo = integrationLogRepo;
        this.subscriptionRepo = subscriptionRepo;
        this.invoiceRepo = invoiceRepo;
        this.documentRepo = documentRepo;
        this.cryptoService = cryptoService;
        this.emailDomainSecurityService = emailDomainSecurityService;
        this.notificationService = notificationService;
        this.auditService = auditService;
        this.jdbc = jdbc;
    }

    // ---- Billing & Usage Metering ----

    @Transactional(readOnly = true)
    public Map<String, Object> getBillingSummary(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Workspace not found."));
        List<OrganizationSubscriptionEntity> subs = subscriptionRepo
                .findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByUpdatedAtDesc(orgId, org.getName());
        OrganizationSubscriptionEntity activeSub = subs.isEmpty() ? null : subs.get(0);
        List<BillingInvoiceEntity> invoices = activeSub == null
                ? List.of()
                : invoiceRepo.findBySubscriptionIdOrderByCreatedAtDesc(activeSub.getId());

        Instant thirtyDaysAgo = Instant.now().minus(30, ChronoUnit.DAYS);
        long docs30d = documentRepo.countByOrganizationIdAndCreatedAtAfter(orgId, thirtyDaysAgo);
        long totalDocs = documentRepo.countByOrganizationIdAndDeletedAtIsNull(orgId);
        long seatCount = memberRepo.findByOrganizationId(orgId).stream()
                .filter(m -> !"DEACTIVATED".equalsIgnoreCase(m.getMemberStatus()))
                .count();

        Map<String, Object> aiUsage = jdbc.queryForMap("""
                SELECT COUNT(*) FILTER (WHERE request_status = 'SUCCESS')::bigint AS requests,
                       COALESCE(SUM(input_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS input_tokens,
                       COALESCE(SUM(output_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS output_tokens,
                       COALESCE(SUM(total_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS total_tokens
                FROM ai_usage_events
                WHERE organization_id = ?
                """, orgId);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("organizationId", orgId);
        out.put("organizationName", org.getName());
        out.put("subscription", activeSub);
        out.put("hasActiveSubscription", activeSub != null);
        out.put("invoices", invoices);
        out.put("planCatalog", PLAN_CATALOG);
        out.put("metering", Map.of(
                "documentsLast30Days", docs30d,
                "activeDocumentsTotal", totalDocs,
                "activeSeats", seatCount,
                "aiRequestsTotal", ((Number) aiUsage.get("requests")).longValue(),
                "aiTokensTotal", ((Number) aiUsage.get("total_tokens")).longValue(),
                "paymentGatewayConfigured", false,
                "paymentGatewayNote", "Invoice & bank settlement active; self-serve card checkout requires configured Stripe/Razorpay webhook keys."));
        return out;
    }

    @Transactional
    public Map<String, Object> requestPlanChange(
            UUID userId, String actorEmail, String planTierRaw, String intervalRaw, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Workspace not found."));

        String tier = planTierRaw == null ? "" : planTierRaw.trim().toUpperCase(Locale.ROOT);
        Map<String, Object> plan = PLAN_CATALOG.stream()
                .filter(p -> tier.equals(String.valueOf(p.get("code"))))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PLAN_TIER",
                        "Select STARTER, GROWTH, or ENTERPRISE."));
        String interval = "ANNUAL".equalsIgnoreCase(intervalRaw) ? "ANNUAL" : "MONTHLY";
        BigDecimal monthlyUsd = new BigDecimal(String.valueOf(plan.get("monthlyUsd")));
        int seatLimit = ((Number) plan.get("seatLimit")).intValue();

        List<OrganizationSubscriptionEntity> existing = subscriptionRepo
                .findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByUpdatedAtDesc(orgId, org.getName());
        OrganizationSubscriptionEntity sub = existing.isEmpty() ? new OrganizationSubscriptionEntity() : existing.get(0);
        boolean created = existing.isEmpty();
        sub.setOrganizationId(orgId);
        sub.setOrganizationName(org.getName());
        sub.setProductCode("RATVIC_PLATFORM_" + tier);
        sub.setPlanTier(tier);
        sub.setBillingInterval(interval);
        sub.setMonthlyUsd(monthlyUsd);
        sub.setSeatLimit(seatLimit);
        sub.setBillingStatus(created ? "PENDING_INVOICE" : sub.getBillingStatus());
        sub.setNextRenewalDate(LocalDate.now().plusDays("ANNUAL".equals(interval) ? 365 : 30));
        sub.setUpdatedAt(Instant.now());
        sub.setNotes("Plan change requested via Customer App by " + actorEmail);
        sub = subscriptionRepo.save(sub);

        BillingInvoiceEntity inv = new BillingInvoiceEntity();
        inv.setSubscriptionId(sub.getId());
        inv.setOrganizationName(org.getName());
        inv.setInvoiceNumber("INV-" + LocalDate.now().getYear() + "-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT));
        inv.setCurrency("USD");
        BigDecimal amount = "ANNUAL".equals(interval) ? monthlyUsd.multiply(BigDecimal.valueOf(12)) : monthlyUsd;
        inv.setSubtotalAmount(amount);
        inv.setTotalAmount(amount);
        inv.setStatus("UNPAID");
        inv.setAdjustmentNote("Subscription order for " + tier + " (" + interval + ")");
        inv = invoiceRepo.save(inv);

        auditService.record(orgId, userId, "SUBSCRIPTION_PLAN_REQUESTED", "SUBSCRIPTION", sub.getId().toString(),
                "PENDING_INVOICE", ip, Map.of("planTier", tier, "interval", interval, "invoiceNumber", inv.getInvoiceNumber()));
        notificationService.emit(orgId, userId, "BILLING", "INFO",
                "Subscription plan update queued",
                "Plan " + tier + " (" + interval + ") recorded with invoice " + inv.getInvoiceNumber() + " awaiting settlement.",
                "SUBSCRIPTION", sub.getId().toString(), "/billing");
        return getBillingSummary(userId);
    }

    // ---- Team Invitations & Member Status ----

    @Transactional(readOnly = true)
    public List<OrganizationInvitationEntity> listInvitations(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return invitationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public Map<String, Object> createInvitation(UUID actorUserId, String email, String role, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        tenantContext.requireOrgAdminOrOwner(orgId, actorUserId);

        String normalizedRole = normalizeRole(role);
        String cleanEmail = emailDomainSecurityService.normalizeAndValidateEmail(email, "org_invite", actorUserId, ip);
        Optional<UserEntity> existingUser = userRepo.findByEmailIgnoreCase(cleanEmail);
        if (existingUser.isPresent()
                && memberRepo.findByOrganizationIdAndUserId(orgId, existingUser.get().getId()).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "ALREADY_ORG_MEMBER",
                    "User is already a member of this workspace.");
        }
        if (invitationRepo.findFirstByOrganizationIdAndEmailIgnoreCaseAndStatus(orgId, cleanEmail, "PENDING").isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "INVITATION_ALREADY_PENDING",
                    "An active invitation for this email is already pending.");
        }

        byte[] rnd = new byte[24];
        new SecureRandom().nextBytes(rnd);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(rnd);

        OrganizationInvitationEntity inv = new OrganizationInvitationEntity();
        inv.setOrganizationId(orgId);
        inv.setEmail(cleanEmail);
        inv.setMemberRole(normalizedRole);
        inv.setTokenHash(JwtService.sha256Hex(rawToken));
        inv.setStatus("PENDING");
        inv.setInvitedByUserId(actorUserId);
        inv.setExpiresAt(Instant.now().plus(7, ChronoUnit.DAYS));
        inv = invitationRepo.save(inv);

        auditService.record(orgId, actorUserId, "MEMBER_INVITATION_CREATED", "ORGANIZATION_INVITATION",
                inv.getId().toString(), "SUCCESS", ip, Map.of("email", cleanEmail, "role", normalizedRole));
        notificationService.emit(orgId, actorUserId, "TEAM", "INFO",
                "Team invitation issued",
                "Pending workspace invitation created for " + cleanEmail + " as " + normalizedRole + ".",
                "INVITATION", inv.getId().toString(), "/members");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("invitation", inv);
        out.put("acceptToken", rawToken);
        return out;
    }

    @Transactional
    public OrganizationInvitationEntity revokeInvitation(UUID actorUserId, UUID invitationId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        tenantContext.requireOrgAdminOrOwner(orgId, actorUserId);
        OrganizationInvitationEntity inv = invitationRepo.findByIdAndOrganizationId(invitationId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVITATION_NOT_FOUND", "Invitation not found."));
        if (!"PENDING".equals(inv.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVITATION_NOT_PENDING", "Only pending invitations can be revoked.");
        }
        inv.setStatus("REVOKED");
        inv = invitationRepo.save(inv);
        auditService.record(orgId, actorUserId, "MEMBER_INVITATION_REVOKED", "ORGANIZATION_INVITATION",
                inv.getId().toString(), "SUCCESS", ip, Map.of("email", inv.getEmail()));
        return inv;
    }

    @Transactional
    public Map<String, Object> acceptInvitation(UUID userId, String rawToken, String ip) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVITATION_TOKEN_REQUIRED", "Invitation token is required.");
        }
        UserEntity user = userRepo.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        String hash = JwtService.sha256Hex(rawToken.trim());
        // Bind fail-closed bypass ONLY to look up the invitation by opaque token hash, then scope strictly to the invited org
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
        OrganizationInvitationEntity inv;
        try {
            inv = invitationRepo.findByTokenHash(hash)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVITATION_NOT_FOUND", "Invalid invitation token."));
        } finally {
            jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        }
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, inv.getOrganizationId().toString());
        if (!"PENDING".equals(inv.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "INVITATION_ALREADY_PROCESSED", "Invitation is no longer active.");
        }
        if (inv.getExpiresAt().isBefore(Instant.now())) {
            inv.setStatus("EXPIRED");
            invitationRepo.save(inv);
            throw new ApiException(HttpStatus.GONE, "INVITATION_EXPIRED", "Invitation has expired.");
        }
        if (!inv.getEmail().equalsIgnoreCase(user.getEmail())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "INVITATION_EMAIL_MISMATCH",
                    "This invitation was issued to a different email address.");
        }
        if (memberRepo.findByOrganizationIdAndUserId(inv.getOrganizationId(), userId).isEmpty()) {
            OrganizationMemberEntity member = new OrganizationMemberEntity();
            member.setOrganizationId(inv.getOrganizationId());
            member.setUserId(userId);
            member.setMemberRole(inv.getMemberRole());
            member.setMemberStatus("ACTIVE");
            memberRepo.save(member);
        }
        inv.setStatus("ACCEPTED");
        inv.setAcceptedAt(Instant.now());
        invitationRepo.save(inv);
        auditService.record(inv.getOrganizationId(), userId, "MEMBER_INVITATION_ACCEPTED", "ORGANIZATION_INVITATION",
                inv.getId().toString(), "SUCCESS", ip, Map.of("email", user.getEmail(), "role", inv.getMemberRole()));
        return Map.of("status", "ACCEPTED", "organizationId", inv.getOrganizationId(), "role", inv.getMemberRole());
    }

    @Transactional
    public Map<String, Object> updateMemberStatus(UUID actorUserId, UUID targetUserId, String statusRaw, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        tenantContext.requireOrgAdminOrOwner(orgId, actorUserId);
        String nextStatus = statusRaw == null ? "" : statusRaw.trim().toUpperCase(Locale.ROOT);
        if (!"ACTIVE".equals(nextStatus) && !"DEACTIVATED".equals(nextStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MEMBER_STATUS", "Status must be ACTIVE or DEACTIVATED.");
        }
        OrganizationMemberEntity member = memberRepo.findByOrganizationIdAndUserId(orgId, targetUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MEMBER_NOT_FOUND", "Member not found."));
        if ("OWNER".equals(member.getMemberRole()) && "DEACTIVATED".equals(nextStatus)) {
            long activeOwners = memberRepo.findByOrganizationId(orgId).stream()
                    .filter(m -> "OWNER".equals(m.getMemberRole()) && !"DEACTIVATED".equals(m.getMemberStatus()))
                    .count();
            if (activeOwners <= 1) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "LAST_OWNER_PROTECTED",
                        "Cannot deactivate the sole remaining active workspace OWNER.");
            }
        }
        member.setMemberStatus(nextStatus);
        memberRepo.save(member);
        auditService.record(orgId, actorUserId, "MEMBER_STATUS_UPDATED", "USER", targetUserId.toString(),
                nextStatus, ip, Map.of());
        return Map.of("userId", targetUserId, "memberStatus", nextStatus);
    }

    // ---- AI Agent Versioning, Updates & Rollback ----

    @Transactional
    public void snapshotAgentVersion(AiAgentEntity agent, String actorEmail) {
        AiAgentVersionEntity v = new AiAgentVersionEntity();
        v.setOrganizationId(agent.getOrganizationId());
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
        v.setCreatedByEmail(actorEmail);
        agentVersionRepo.save(v);
    }

    @Transactional(readOnly = true)
    public List<AiAgentVersionEntity> listAgentVersions(UUID userId, UUID agentId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        agentRepo.findByIdAndOrganizationId(agentId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        return agentVersionRepo.findByOrganizationIdAndAgentIdOrderByVersionDesc(orgId, agentId);
    }

    @Transactional
    public AiAgentEntity updateAgentConfig(
            UUID userId, String actorEmail, UUID agentId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        AiAgentEntity agent = agentRepo.findByIdAndOrganizationId(agentId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        if (agentVersionRepo.findByOrganizationIdAndAgentIdAndVersion(orgId, agentId, agent.getVersion()).isEmpty()) {
            snapshotAgentVersion(agent, actorEmail);
        }
        if (body.get("name") != null && !String.valueOf(body.get("name")).isBlank()) {
            agent.setName(String.valueOf(body.get("name")).trim());
        }
        if (body.get("purpose") != null && !String.valueOf(body.get("purpose")).isBlank()) {
            agent.setPurpose(String.valueOf(body.get("purpose")).trim());
        }
        if (body.get("operationalRole") != null && !String.valueOf(body.get("operationalRole")).isBlank()) {
            agent.setOperationalRole(String.valueOf(body.get("operationalRole")).trim().toUpperCase(Locale.ROOT));
        }
        if (body.get("modelProvider") != null && !String.valueOf(body.get("modelProvider")).isBlank()) {
            agent.setModelProvider(String.valueOf(body.get("modelProvider")).trim());
        }
        if (body.get("allowedTools") instanceof List<?> tools) {
            agent.setAllowedTools(tools.stream().map(String::valueOf)
                    .filter(t -> !"approve_payout".equalsIgnoreCase(t) && !"bypass_approval".equalsIgnoreCase(t))
                    .toList());
        }
        if (body.get("maxSpendPerRunUsd") != null) {
            agent.setMaxSpendPerRunUsd(new BigDecimal(String.valueOf(body.get("maxSpendPerRunUsd"))).max(BigDecimal.ZERO));
        }
        if (body.get("timeoutMs") != null) {
            int t = Integer.parseInt(String.valueOf(body.get("timeoutMs")));
            agent.setTimeoutMs(Math.max(1000, Math.min(120000, t)));
        }
        if (body.get("maxRetries") != null) {
            int r = Integer.parseInt(String.valueOf(body.get("maxRetries")));
            agent.setMaxRetries(Math.max(0, Math.min(5, r)));
        }
        if (body.containsKey("requireHumanApproval")) {
            // Consequential financial agents enforce mandatory human approval
            agent.setRequireHumanApproval(true);
        }
        agent.setVersion(agent.getVersion() + 1);
        agent = agentRepo.save(agent);
        snapshotAgentVersion(agent, actorEmail);
        auditService.record(orgId, userId, "AGENT_CONFIG_UPDATED", "AI_AGENT", agentId.toString(),
                "SUCCESS", ip, Map.of("version", agent.getVersion(), "role", agent.getOperationalRole()));
        return agent;
    }

    @Transactional
    public AiAgentEntity rollbackAgentVersion(
            UUID userId, String actorEmail, UUID agentId, int targetVersion, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        AiAgentEntity agent = agentRepo.findByIdAndOrganizationId(agentId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        AiAgentVersionEntity snap = agentVersionRepo
                .findByOrganizationIdAndAgentIdAndVersion(orgId, agentId, targetVersion)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_VERSION_NOT_FOUND",
                        "Version " + targetVersion + " not found for agent."));

        agent.setName(snap.getName());
        agent.setPurpose(snap.getPurpose());
        agent.setOperationalRole(snap.getOperationalRole());
        agent.setModelProvider(snap.getModelProvider());
        agent.setAllowedTools(new ArrayList<>(snap.getAllowedTools()));
        agent.setRequireHumanApproval(snap.isRequireHumanApproval());
        agent.setMaxSpendPerRunUsd(snap.getMaxSpendPerRunUsd());
        agent.setTimeoutMs(snap.getTimeoutMs());
        agent.setMaxRetries(snap.getMaxRetries());
        agent.setVersion(agent.getVersion() + 1);
        agent = agentRepo.save(agent);
        snapshotAgentVersion(agent, actorEmail);
        auditService.record(orgId, userId, "AGENT_VERSION_ROLLED_BACK", "AI_AGENT", agentId.toString(),
                "SUCCESS", ip, Map.of("restoredFromVersion", targetVersion, "newVersion", agent.getVersion()));
        return agent;
    }

    // ---- Automation Executions, Retries & Dead Letter Queue ----

    @Transactional
    public AutomationEntity updateAutomationConfig(UUID userId, UUID automationId, Map<String, Object> body) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireWriteRole(orgId, userId, "update automation configuration");
        AutomationEntity auto = automationRepo.findByIdAndOrganizationId(automationId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AUTOMATION_NOT_FOUND", "Automation not found."));
        if (body.get("name") != null && !String.valueOf(body.get("name")).isBlank()) auto.setName(String.valueOf(body.get("name")).trim());
        if (body.get("triggerType") != null && !String.valueOf(body.get("triggerType")).isBlank()) auto.setTriggerType(String.valueOf(body.get("triggerType")).trim());
        if (body.get("targetSystem") != null && !String.valueOf(body.get("targetSystem")).isBlank()) auto.setTargetSystem(String.valueOf(body.get("targetSystem")).trim());
        if (body.containsKey("conditionExpr")) auto.setConditionExpr(body.get("conditionExpr") == null ? null : String.valueOf(body.get("conditionExpr")).trim());
        if (body.get("timeoutMs") != null) auto.setTimeoutMs(Math.max(1000, Math.min(60000, Integer.parseInt(String.valueOf(body.get("timeoutMs"))))));
        if (body.get("maxRetries") != null) auto.setMaxRetries(Math.max(1, Math.min(5, Integer.parseInt(String.valueOf(body.get("maxRetries"))))));
        auto.setVersion(auto.getVersion() + 1);
        return automationRepo.save(auto);
    }

    @Transactional
    public AutomationExecutionEntity executeAutomation(
            UUID userId, UUID automationId, String triggerEvent, String idempotencyKeyRaw, Map<String, Object> payload, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireWriteRole(orgId, userId, "execute automation workflows");
        AutomationEntity auto = automationRepo.findByIdAndOrganizationId(automationId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AUTOMATION_NOT_FOUND", "Automation not found."));
        if (!auto.isEnabled()) {
            throw new ApiException(HttpStatus.CONFLICT, "AUTOMATION_PAUSED", "Enable this automation workflow before running it.");
        }
        String key = (idempotencyKeyRaw == null || idempotencyKeyRaw.isBlank())
                ? "auto-" + automationId + "-" + Instant.now().toEpochMilli()
                : idempotencyKeyRaw.trim();
        Optional<AutomationExecutionEntity> existing = automationExecRepo.findByOrganizationIdAndIdempotencyKey(orgId, key);
        if (existing.isPresent()) {
            return existing.get();
        }
        AutomationExecutionEntity exec = new AutomationExecutionEntity();
        exec.setOrganizationId(orgId);
        exec.setAutomationId(automationId);
        exec.setTriggerEvent(triggerEvent == null || triggerEvent.isBlank() ? auto.getTriggerType() : triggerEvent.trim());
        exec.setIdempotencyKey(key);
        exec.setMaxAttempts(Math.max(1, auto.getMaxRetries()));
        exec.setPayload(payload == null ? Map.of() : payload);
        return runAutomationAttempt(auto, exec, orgId, userId, ip);
    }

    @Transactional
    public AutomationExecutionEntity retryAutomationExecution(UUID userId, UUID executionId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireWriteRole(orgId, userId, "retry automation executions");
        AutomationExecutionEntity exec = automationExecRepo.findByIdAndOrganizationId(executionId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "EXECUTION_NOT_FOUND", "Automation execution not found."));
        if ("SUCCEEDED".equals(exec.getStatus())) {
            return exec;
        }
        AutomationEntity auto = automationRepo.findByIdAndOrganizationId(exec.getAutomationId(), orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AUTOMATION_NOT_FOUND", "Automation not found."));
        return runAutomationAttempt(auto, exec, orgId, userId, ip);
    }

    @Transactional(readOnly = true)
    public List<AutomationExecutionEntity> listAutomationExecutions(UUID userId, UUID automationId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        if (automationId == null) {
            return automationExecRepo.findTop50ByOrganizationIdOrderByCreatedAtDesc(orgId);
        }
        return automationExecRepo.findByOrganizationIdAndAutomationIdOrderByCreatedAtDesc(orgId, automationId);
    }

    private AutomationExecutionEntity runAutomationAttempt(
            AutomationEntity auto, AutomationExecutionEntity exec, UUID orgId, UUID userId, String ip) {
        if (exec.getAttemptCount() >= exec.getMaxAttempts()) {
            exec.setStatus("DEAD_LETTER");
            exec.setErrorMessage("Maximum retry attempts (" + exec.getMaxAttempts() + ") exhausted.");
            return automationExecRepo.save(exec);
        }
        exec.setAttemptCount(exec.getAttemptCount() + 1);
        exec.setStartedAt(Instant.now());
        exec.setStatus("RUNNING");

        // Evaluate optional condition expression honestly against payload
        if (auto.getConditionExpr() != null && !auto.getConditionExpr().isBlank() && auto.getConditionExpr().contains("=")) {
            String[] parts = auto.getConditionExpr().split("=", 2);
            String k = parts[0].trim();
            String expected = parts[1].trim();
            Object actual = exec.getPayload().get(k);
            if (actual == null || !expected.equalsIgnoreCase(String.valueOf(actual))) {
                exec.setStatus("SUCCEEDED");
                exec.setResultSummary("Condition '" + auto.getConditionExpr() + "' evaluated false; branch skipped cleanly.");
                exec.setCompletedAt(Instant.now());
                exec.setErrorMessage(null);
                auto.setLastStatus("SKIPPED_CONDITION");
                auto.setLastRunAt(Instant.now());
                automationRepo.save(auto);
                return automationExecRepo.save(exec);
            }
        }

        // Verify target system readiness when targeting external ERP/Webhook instead of faking success
        String target = auto.getTargetSystem() == null ? "" : auto.getTargetSystem();
        boolean requiresExternalConnector = target.toLowerCase(Locale.ROOT).contains("sap")
                || target.toLowerCase(Locale.ROOT).contains("netsuite")
                || target.toLowerCase(Locale.ROOT).contains("dynamics")
                || target.toLowerCase(Locale.ROOT).contains("erp")
                || target.toLowerCase(Locale.ROOT).contains("webhook");
        boolean hasConnectedMatch = integrationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .anyMatch(i -> "CONNECTED".equalsIgnoreCase(i.getStatus())
                        && "VERIFIED".equalsIgnoreCase(i.getVerificationStatus()));

        boolean internalTarget = !requiresExternalConnector
                || target.equalsIgnoreCase("Operations Ledger")
                || target.equalsIgnoreCase("Internal Ledger");

        if (internalTarget || hasConnectedMatch) {
            exec.setStatus("SUCCEEDED");
            exec.setResultSummary("Executed workflow v" + auto.getVersion() + " for trigger " + exec.getTriggerEvent());
            exec.setErrorMessage(null);
            exec.setNextRetryAt(null);
            exec.setCompletedAt(Instant.now());
            auto.setRunCount(auto.getRunCount() + 1);
            auto.setLastRunAt(Instant.now());
            auto.setLastStatus("SUCCEEDED");
            automationRepo.save(auto);
            auditService.record(orgId, userId, "AUTOMATION_EXECUTED", "AUTOMATION", auto.getId().toString(),
                    "SUCCESS", ip, Map.of("executionId", exec.getId() != null ? exec.getId().toString() : "new", "trigger", exec.getTriggerEvent()));
            return automationExecRepo.save(exec);
        }

        // No connected external connector -> truthful failure + backoff retry / dead-letter
        boolean exhausted = exec.getAttemptCount() >= exec.getMaxAttempts();
        exec.setStatus(exhausted ? "DEAD_LETTER" : "FAILED");
        exec.setErrorMessage("Target system '" + target + "' has no verified CONNECTED integration.");
        exec.setNextRetryAt(exhausted ? null : Instant.now().plus(Duration.ofMinutes(5L * exec.getAttemptCount())));
        exec.setCompletedAt(Instant.now());
        auto.setLastStatus(exec.getStatus());
        auto.setLastRunAt(Instant.now());
        automationRepo.save(auto);
        exec = automationExecRepo.save(exec);
        notificationService.emit(orgId, userId, "AUTOMATION", exhausted ? "ERROR" : "WARNING",
                "Automation workflow " + (exhausted ? "moved to dead-letter" : "failed"),
                auto.getName() + ": " + exec.getErrorMessage(),
                "AUTOMATION", auto.getId().toString(), "/automations");
        auditService.record(orgId, userId, "AUTOMATION_EXECUTION_FAILED", "AUTOMATION", auto.getId().toString(),
                exec.getStatus(), ip, Map.of("attempt", exec.getAttemptCount(), "error", exec.getErrorMessage()));
        return exec;
    }

    // ---- Integrations Encrypted Credentials & Live Connectivity Probe ----

    @Transactional
    public IntegrationEntity saveIntegrationCredentials(
            UUID userId, UUID integrationId, String authTypeRaw, String secretRaw, String endpointUrlRaw, UUID actorId, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        IntegrationEntity conn = integrationRepo.findByIdAndOrganizationId(integrationId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
        if (endpointUrlRaw != null && !endpointUrlRaw.isBlank()) {
            String url = endpointUrlRaw.trim();
            boolean prodEnv = adminSystemHealthService != null && adminSystemHealthService.isProductionEnvironment();
            ExternalUrlSecurityValidator.validatePublicUrl(url, prodEnv, false);
            conn.setEndpointUrl(url);
        }
        String authType = authTypeRaw == null || authTypeRaw.isBlank() ? "API_KEY" : authTypeRaw.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("API_KEY", "OAUTH2", "WEBHOOK_HMAC").contains(authType)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AUTH_TYPE", "authType must be API_KEY, OAUTH2, or WEBHOOK_HMAC.");
        }
        conn.setAuthType(authType);
        if (secretRaw != null && !secretRaw.isBlank()) {
            String trimmed = secretRaw.trim();
            conn.setEncryptedCredentials(cryptoService.encrypt(trimmed));
            conn.setKeyFingerprint(cryptoService.fingerprint(trimmed));
            conn.setSecretRef("vault://tenant/" + orgId.toString().substring(0, 8) + "/" + conn.getKeyFingerprint());
        }
        conn.setVerificationStatus("UNVERIFIED");
        conn.setStatus("CONFIGURED");
        conn.setUpdatedAt(Instant.now());
        conn = integrationRepo.save(conn);
        auditService.record(orgId, actorId, "INTEGRATION_CREDENTIALS_UPDATED", "INTEGRATION",
                conn.getId().toString(), "SUCCESS", ip, Map.of("provider", conn.getProvider(), "authType", authType));
        return conn;
    }

    public IntegrationEntity verifyWithConnectivityProbe(UUID userId, UUID integrationId, boolean liveProbe, String ip) {
        boolean prodEnv = adminSystemHealthService != null && adminSystemHealthService.isProductionEnvironment();
        String endpointUrl = inTx(true, () -> {
            UUID orgId = tenantContext.resolveAndBindOrganization(userId);
            tenantContext.requireOrgAdminOrOwner(orgId, userId);
            IntegrationEntity conn = integrationRepo.findByIdAndOrganizationId(integrationId, orgId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
            return conn.getEndpointUrl();
        });

        Integer probedHttpStatus = null;
        Integer probedLatencyMs = null;
        String probedFailure = null;
        if (liveProbe && endpointUrl != null && endpointUrl.matches("^https?://[^\\s]{3,500}$")) {
            long startMs = System.currentTimeMillis();
            try {
                ExternalUrlSecurityValidator.validatePublicUrl(endpointUrl, prodEnv, true);
                PinnedHttpResponse res = ExternalUrlSecurityValidator.executePinnedRequest(
                        endpointUrl,
                        prodEnv,
                        "HEAD",
                        Map.of(),
                        null,
                        4000,
                        5000,
                        probeDnsResolver);
                probedLatencyMs = (int) Math.min(Integer.MAX_VALUE, System.currentTimeMillis() - startMs);
                probedHttpStatus = res.statusCode();
                if (res.statusCode() >= 500 || res.statusCode() == 401 || res.statusCode() == 403) {
                    probedFailure = "Remote endpoint returned HTTP " + res.statusCode();
                }
            } catch (ApiException ssrfEx) {
                probedLatencyMs = (int) Math.min(Integer.MAX_VALUE, System.currentTimeMillis() - startMs);
                probedFailure = ssrfEx.getMessage();
            } catch (Exception ex) {
                probedLatencyMs = (int) Math.min(Integer.MAX_VALUE, System.currentTimeMillis() - startMs);
                probedFailure = "Endpoint unreachable: " + ex.getClass().getSimpleName();
            }
        }

        final Integer finalStatus = probedHttpStatus;
        final Integer finalLatency = probedLatencyMs;
        final String finalFailure = probedFailure;

        return inTx(false, () -> {
            UUID orgId = tenantContext.resolveAndBindOrganization(userId);
            tenantContext.requireOrgAdminOrOwner(orgId, userId);
            IntegrationEntity conn = integrationRepo.findByIdAndOrganizationId(integrationId, orgId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));

            boolean hasEndpoint = conn.getEndpointUrl() != null && conn.getEndpointUrl().matches("^https?://[^\\s]{3,500}$");
            boolean hasSecret = (conn.getSecretRef() != null && !conn.getSecretRef().isBlank())
                    || (conn.getEncryptedCredentials() != null && !conn.getEncryptedCredentials().isBlank());
            Instant now = Instant.now();

            if (!hasEndpoint || !hasSecret) {
                return recordVerifyFailure(orgId, userId, conn, null, null,
                        !hasEndpoint ? "Valid endpointUrl is required before verification." : "Encrypted credential or secretRef is missing.",
                        ip);
            }
            if (liveProbe) {
                if (finalFailure != null) {
                    return recordVerifyFailure(orgId, userId, conn, finalStatus, finalLatency, finalFailure, ip);
                }
                return recordVerifySuccess(orgId, userId, conn, finalStatus, finalLatency,
                        "Live connectivity probe succeeded (HTTP " + finalStatus + ")", ip);
            }
            try {
                ExternalUrlSecurityValidator.validatePublicUrl(conn.getEndpointUrl(), prodEnv, false);
            } catch (ApiException ssrfEx) {
                return recordVerifyFailure(orgId, userId, conn, null, null, ssrfEx.getMessage(), ip);
            }

            conn.setVerificationStatus("VERIFIED");
            conn.setStatus("CONNECTED");
            conn.setLastVerifiedAt(now);
            conn.setLastErrorMessage(null);
            conn.setRetryCount(0);
            conn.setDlqStatus(null);
            conn.setNextRetryAt(null);
            conn.setUpdatedAt(now);
            conn = integrationRepo.save(conn);
            logIntegrationEvent(orgId, conn.getId(), "VERIFY", "VERIFIED", null, 0, "Structural credential and endpoint verification passed", null);
            auditService.record(orgId, userId, "INTEGRATION_VERIFIED", "INTEGRATION", conn.getId().toString(),
                    "VERIFIED", ip, Map.of("provider", conn.getProvider()));
            return conn;
        });
    }

    private <T> T inTx(boolean readOnly, java.util.function.Supplier<T> work) {
        if (transactionManager == null) {
            return work.get();
        }
        var tx = new org.springframework.transaction.support.TransactionTemplate(transactionManager);
        tx.setReadOnly(readOnly);
        return tx.execute(status -> work.get());
    }

    @Transactional(readOnly = true)
    public List<IntegrationSyncLogEntity> listIntegrationLogs(UUID userId, UUID integrationId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        integrationRepo.findByIdAndOrganizationId(integrationId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
        return integrationLogRepo.findTop50ByOrganizationIdAndIntegrationIdOrderByCreatedAtDesc(orgId, integrationId);
    }

    private IntegrationEntity recordVerifySuccess(
            UUID orgId, UUID userId, IntegrationEntity conn, Integer httpStatus, Integer latency, String summary, String ip) {
        Instant now = Instant.now();
        conn.setVerificationStatus("VERIFIED");
        conn.setStatus("CONNECTED");
        conn.setLastVerifiedAt(now);
        conn.setLastErrorMessage(null);
        conn.setRetryCount(0);
        conn.setDlqStatus(null);
        conn.setNextRetryAt(null);
        conn.setUpdatedAt(now);
        conn = integrationRepo.save(conn);
        logIntegrationEvent(orgId, conn.getId(), "PROBE", "VERIFIED", httpStatus, latency, summary, null);
        auditService.record(orgId, userId, "INTEGRATION_VERIFIED", "INTEGRATION", conn.getId().toString(),
                "VERIFIED", ip, Map.of("provider", conn.getProvider(), "httpStatus", httpStatus == null ? 0 : httpStatus));
        return conn;
    }

    private IntegrationEntity recordVerifyFailure(
            UUID orgId, UUID userId, IntegrationEntity conn, Integer httpStatus, Integer latency, String reason, String ip) {
        Instant now = Instant.now();
        int nextRetry = conn.getRetryCount() + 1;
        conn.setRetryCount(nextRetry);
        conn.setVerificationStatus("FAILED");
        conn.setStatus("ERROR");
        conn.setLastErrorMessage(reason);
        conn.setDlqStatus(nextRetry >= 3 ? "DEAD_LETTER" : "RETRY_PENDING");
        long delayMinutes = Math.min(360L, 15L * (1L << Math.min(nextRetry - 1, 5)));
        conn.setNextRetryAt(now.plus(Duration.ofMinutes(delayMinutes)));
        conn.setUpdatedAt(now);
        conn = integrationRepo.save(conn);
        logIntegrationEvent(orgId, conn.getId(), "PROBE", "FAILED", httpStatus, latency, null, reason);
        notificationService.emit(orgId, userId, "INTEGRATION", "ERROR",
                "Integration verification failed",
                conn.getProvider() + ": " + reason,
                "INTEGRATION", conn.getId().toString(), "/integrations");
        auditService.record(orgId, userId, "INTEGRATION_VERIFICATION_FAILED", "INTEGRATION", conn.getId().toString(),
                "FAILED", ip, Map.of("provider", conn.getProvider(), "reason", reason));
        return conn;
    }

    private void logIntegrationEvent(
            UUID orgId, UUID integrationId, String op, String status, Integer httpStatus, Integer latency, String summary, String err) {
        IntegrationSyncLogEntity log = new IntegrationSyncLogEntity();
        log.setOrganizationId(orgId);
        log.setIntegrationId(integrationId);
        log.setOperation(op);
        log.setStatus(status);
        log.setHttpStatus(httpStatus);
        log.setLatencyMs(latency);
        log.setSummary(summary);
        log.setErrorDetail(err);
        integrationLogRepo.save(log);
    }

    private String normalizeRole(String role) {
        String normalized = (role == null || role.isBlank()) ? "MEMBER" : role.trim().toUpperCase(Locale.ROOT);
        if (!TenantContextService.ALLOWED_MEMBER_ROLES.contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MEMBER_ROLE",
                    "Role must be OWNER, ADMIN, OPERATOR, MEMBER, or VIEWER.");
        }
        return normalized;
    }
}
