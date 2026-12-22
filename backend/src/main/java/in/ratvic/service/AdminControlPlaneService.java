// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AdminControlPlaneService {

    private static final Set<String> VALID_SYSTEM_ROLES = Set.of("MEMBER", "CRM_MANAGER", "ADMIN");
    private static final Set<String> VALID_USER_STATUSES = Set.of("ACTIVE", "PENDING_VERIFICATION", "SUSPENDED", "DISABLED");
    private static final Set<String> VALID_PRODUCT_STATUSES = Set.of("DEVELOPMENT", "BETA", "GA", "GENERAL_AVAILABILITY", "DEPRECATED");
    private static final Set<String> VALID_PROJECT_PHASES = Set.of(
            "DISCOVERY", "ARCHITECTURE", "IMPLEMENTATION", "INTEGRATION", "TESTING", "DEPLOYMENT", "HANDOVER", "COMPLETED");
    private static final Set<String> VALID_PROJECT_HEALTH = Set.of("ON_TRACK", "AT_RISK", "BLOCKED", "COMPLETED");
    private static final Set<String> VALID_TICKET_STATUSES = Set.of(
            "OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "ESCALATED", "RESOLVED", "CLOSED");

    private final OrganizationRepository orgRepo;
    private final OrganizationMemberRepository memberRepo;
    private final UserRepository userRepo;
    private final RefreshTokenRepository refreshTokenRepo;
    private final PlatformProductRepository productRepo;
    private final PlatformProductPriceHistoryRepository productPriceRepo;
    private final AiAgentRepository agentRepo;
    private final IntegrationRepository integrationRepo;
    private final DocumentRepository documentRepo;
    private final AdminProjectRepository projectRepo;
    private final AdminProjectMilestoneRepository milestoneRepo;
    private final AdminProjectHistoryRepository projectHistoryRepo;
    private final OrganizationSubscriptionRepository subscriptionRepo;
    private final BillingInvoiceRepository invoiceRepo;
    private final BillingAdjustmentRepository adjustmentRepo;
    private final SupportTicketRepository ticketRepo;
    private final SupportTicketMessageRepository ticketMessageRepo;
    private final AuditLogRepository auditRepo;
    private final SecurityAlertRepository alertRepo;
    private final AdminSystemHealthService systemHealthService;
    private final AuditService auditService;
    private final EmailDomainSecurityService emailDomainSecurityService;
    private final PasswordEncoder passwordEncoder;
    private static final SecureRandom RANDOM = new SecureRandom();

    public AdminControlPlaneService(
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            UserRepository userRepo,
            RefreshTokenRepository refreshTokenRepo,
            PlatformProductRepository productRepo,
            PlatformProductPriceHistoryRepository productPriceRepo,
            AiAgentRepository agentRepo,
            IntegrationRepository integrationRepo,
            DocumentRepository documentRepo,
            AdminProjectRepository projectRepo,
            AdminProjectMilestoneRepository milestoneRepo,
            AdminProjectHistoryRepository projectHistoryRepo,
            OrganizationSubscriptionRepository subscriptionRepo,
            BillingInvoiceRepository invoiceRepo,
            BillingAdjustmentRepository adjustmentRepo,
            SupportTicketRepository ticketRepo,
            SupportTicketMessageRepository ticketMessageRepo,
            AuditLogRepository auditRepo,
            SecurityAlertRepository alertRepo,
            AdminSystemHealthService systemHealthService,
            AuditService auditService,
            EmailDomainSecurityService emailDomainSecurityService,
            PasswordEncoder passwordEncoder) {
        this.orgRepo = orgRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
        this.refreshTokenRepo = refreshTokenRepo;
        this.productRepo = productRepo;
        this.productPriceRepo = productPriceRepo;
        this.agentRepo = agentRepo;
        this.integrationRepo = integrationRepo;
        this.documentRepo = documentRepo;
        this.projectRepo = projectRepo;
        this.milestoneRepo = milestoneRepo;
        this.projectHistoryRepo = projectHistoryRepo;
        this.subscriptionRepo = subscriptionRepo;
        this.invoiceRepo = invoiceRepo;
        this.adjustmentRepo = adjustmentRepo;
        this.ticketRepo = ticketRepo;
        this.ticketMessageRepo = ticketMessageRepo;
        this.auditRepo = auditRepo;
        this.alertRepo = alertRepo;
        this.systemHealthService = systemHealthService;
        this.auditService = auditService;
        this.emailDomainSecurityService = emailDomainSecurityService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Map<String, Object> getOverviewSummary() {
        List<OrganizationEntity> orgs = orgRepo.findAll();
        List<UserEntity> users = userRepo.findAll();
        List<PlatformProductEntity> products = productRepo.findAll();
        List<AiAgentEntity> agents = agentRepo.findAll();
        List<IntegrationEntity> integrations = integrationRepo.findAll();
        List<AdminProjectEntity> projects = projectRepo.findAllByOrderByUpdatedAtDesc();
        List<OrganizationSubscriptionEntity> subs = subscriptionRepo.findAllByOrderByUpdatedAtDesc();
        List<BillingInvoiceEntity> invoices = invoiceRepo.findAllByOrderByCreatedAtDesc();
        List<SupportTicketEntity> tickets = ticketRepo.findAllByOrderByCreatedAtDesc();

        long activeOrgs = orgs.stream().filter(o -> !"SUSPENDED".equalsIgnoreCase(o.getStatus())).count();
        long suspendedOrgs = orgs.stream().filter(o -> "SUSPENDED".equalsIgnoreCase(o.getStatus())).count();
        long verifiedUsers = users.stream().filter(UserEntity::isEmailVerified).count();
        long adminUsers = users.stream().filter(u -> "ADMIN".equalsIgnoreCase(u.getRole())).count();
        long activeAgents = agents.stream().filter(a -> "ACTIVE".equalsIgnoreCase(a.getStatus())).count();
        long emergencyDisabledAgents = agents.stream().filter(a -> "DISABLED_EMERGENCY".equalsIgnoreCase(a.getStatus())).count();
        long connectedIntegrations = integrations.stream().filter(i -> "CONNECTED".equalsIgnoreCase(i.getStatus())).count();
        long erroredIntegrations = integrations.stream().filter(i -> "ERROR".equalsIgnoreCase(i.getStatus()) || "PAUSED".equalsIgnoreCase(i.getStatus())).count();

        BigDecimal activeMrr = subs.stream()
                .filter(s -> "ACTIVE".equalsIgnoreCase(s.getBillingStatus()))
                .map(OrganizationSubscriptionEntity::getMonthlyUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalInvoiced = invoices.stream()
                .map(BillingInvoiceEntity::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalCollected = invoices.stream()
                .map(BillingInvoiceEntity::getCollectedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long openTickets = tickets.stream().filter(t -> !"RESOLVED".equalsIgnoreCase(t.getStatus()) && !"CLOSED".equalsIgnoreCase(t.getStatus())).count();
        long escalatedTickets = tickets.stream().filter(t -> "ESCALATED".equalsIgnoreCase(t.getStatus()) || "CRITICAL".equalsIgnoreCase(t.getPriority())).count();
        long projectsAtRisk = projects.stream().filter(p -> "AT_RISK".equalsIgnoreCase(p.getStatus()) || "BLOCKED".equalsIgnoreCase(p.getHealth())).count();

        long openAlerts = alertRepo.countByStatusIn(List.of("OPEN", "INVESTIGATING"));
        List<Map<String, Object>> recentEvents = auditRepo.findTop100ByOrderByCreatedAtDesc().stream()
                .limit(12)
                .map(e -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", e.getId());
                    m.put("eventType", e.getEventType());
                    m.put("resourceType", e.getResourceType());
                    m.put("resourceId", e.getResourceId());
                    m.put("outcome", e.getOutcome());
                    m.put("severity", e.getSeverity());
                    m.put("actorEmail", e.getActorEmail());
                    m.put("createdAt", e.getCreatedAt());
                    return m;
                })
                .toList();

        Map<String, Long> subscriptionBreakdown = new LinkedHashMap<>();
        subs.forEach(s -> subscriptionBreakdown.merge(s.getBillingStatus(), 1L, Long::sum));

        Map<String, Long> projectHealthBreakdown = new LinkedHashMap<>();
        projects.forEach(p -> projectHealthBreakdown.merge(p.getStatus(), 1L, Long::sum));

        List<Map<String, Object>> healthChecks = systemHealthService.runHealthProbes();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalOrganizations", orgs.size());
        out.put("activeOrganizations", activeOrgs);
        out.put("suspendedOrganizations", suspendedOrgs);
        out.put("totalUsers", users.size());
        out.put("verifiedUsers", verifiedUsers);
        out.put("adminUsers", adminUsers);
        out.put("activeProducts", products.stream().filter(PlatformProductEntity::isActive).count());
        out.put("activeAgents", activeAgents);
        out.put("emergencyDisabledAgents", emergencyDisabledAgents);
        out.put("connectedIntegrations", connectedIntegrations);
        out.put("pausedOrErroredIntegrations", erroredIntegrations);
        out.put("activeMrrUsd", activeMrr);
        out.put("totalInvoicedUsd", totalInvoiced);
        out.put("totalCollectedUsd", totalCollected);
        out.put("openSupportTickets", openTickets);
        out.put("escalatedOrCriticalTickets", escalatedTickets);
        out.put("totalProjects", projects.size());
        out.put("projectsAtRisk", projectsAtRisk);
        out.put("openSecurityAlerts", openAlerts);
        out.put("subscriptionBreakdown", subscriptionBreakdown);
        out.put("projectHealthBreakdown", projectHealthBreakdown);
        out.put("recentAdminActivity", recentEvents);
        out.put("securityAlerts", alertRepo.findAllByOrderByCreatedAtDesc().stream().limit(6).toList());
        out.put("runtimeHealth", healthChecks);
        return out;
    }

    // ---------- Organizations ----------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listOrganizations() {
        return orgRepo.findAll().stream()
                .sorted(Comparator.comparing(OrganizationEntity::getCreatedAt).reversed())
                .map(this::toOrgSummary)
                .toList();
    }

    @Transactional
    public Map<String, Object> createOrganization(UUID actorUserId, Map<String, Object> body, String ip) {
        String name = String.valueOf(body.getOrDefault("name", "")).trim();
        if (!StringUtils.hasText(name)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORGANIZATION_NAME", "Organization name is required.");
        }
        String requestedSlug = body.get("slug") != null ? String.valueOf(body.get("slug")).trim() : null;
        String baseSlug = slugify(StringUtils.hasText(requestedSlug) ? requestedSlug : name);
        if (StringUtils.hasText(requestedSlug) && orgRepo.findBySlug(baseSlug).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "ORGANIZATION_SLUG_EXISTS", "Organization slug already exists: " + baseSlug);
        }
        String uniqueSlug = orgRepo.findBySlug(baseSlug).isPresent()
                ? baseSlug + "-" + UUID.randomUUID().toString().substring(0, 6)
                : baseSlug;

        OrganizationEntity org = new OrganizationEntity();
        org.setName(name);
        org.setSlug(uniqueSlug);
        org.setIndustry(StringUtils.hasText(str(body.get("industry"))) ? str(body.get("industry")) : "Enterprise Operations");
        org.setCompanySize(StringUtils.hasText(str(body.get("companySize"))) ? str(body.get("companySize")) : "51-200");
        org.setCountry(StringUtils.hasText(str(body.get("country"))) ? str(body.get("country")) : "India");
        org.setStatus("ACTIVE");
        org.setWebsite(str(body.get("website")));
        org.setPrimaryContact(str(body.get("primaryContact")));
        org.setBusinessEmail(str(body.get("businessEmail")));
        org.setOwnerEmail(str(body.get("ownerEmail")));
        org = orgRepo.save(org);

        auditService.record(org.getId(), actorUserId, "ORGANIZATION_CREATED", "ORGANIZATION", org.getId().toString(),
                "SUCCESS", ip, Map.of("name", org.getName(), "slug", org.getSlug()));
        return toOrgSummary(org);
    }

    @Transactional
    public Map<String, Object> updateOrganization(UUID actorUserId, UUID orgId, Map<String, Object> body, String ip) {
        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        if (StringUtils.hasText(str(body.get("name")))) org.setName(str(body.get("name")));
        if (body.containsKey("industry")) org.setIndustry(str(body.get("industry")));
        if (body.containsKey("companySize")) org.setCompanySize(str(body.get("companySize")));
        if (body.containsKey("country")) org.setCountry(str(body.get("country")));
        if (body.containsKey("website")) org.setWebsite(str(body.get("website")));
        if (body.containsKey("primaryContact")) org.setPrimaryContact(str(body.get("primaryContact")));
        if (body.containsKey("businessEmail")) org.setBusinessEmail(str(body.get("businessEmail")));
        if (body.containsKey("ownerEmail")) org.setOwnerEmail(str(body.get("ownerEmail")));
        if (StringUtils.hasText(str(body.get("status")))) {
            String nextStatus = str(body.get("status")).toUpperCase(Locale.ROOT);
            if (!Set.of("ACTIVE", "SUSPENDED").contains(nextStatus)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORG_STATUS", "Organization status must be ACTIVE or SUSPENDED.");
            }
            org.setStatus(nextStatus);
            auditService.record(org.getId(), actorUserId, "ACTIVE".equals(nextStatus) ? "ORGANIZATION_REACTIVATED" : "ORGANIZATION_SUSPENDED",
                    "ORGANIZATION", org.getId().toString(), nextStatus, ip, Map.of("name", org.getName()));
        } else {
            auditService.record(org.getId(), actorUserId, "ORGANIZATION_UPDATED", "ORGANIZATION", org.getId().toString(),
                    "SUCCESS", ip, Map.of("name", org.getName()));
        }
        org.setUpdatedAt(Instant.now());
        return toOrgSummary(orgRepo.save(org));
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getOrganizationDetail(UUID orgId) {
        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));

        List<Map<String, Object>> members = memberRepo.findByOrganizationId(orgId).stream()
                .map(m -> {
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("userId", m.getUserId());
                    row.put("memberRole", m.getMemberRole());
                    row.put("joinedAt", m.getCreatedAt());
                    userRepo.findById(m.getUserId()).ifPresent(u -> {
                        row.put("email", u.getEmail());
                        row.put("fullName", u.getFullName());
                        row.put("systemRole", u.getRole());
                        row.put("accountStatus", u.getAccountStatus());
                        row.put("lastLoginAt", u.getLastLoginAt());
                    });
                    return row;
                }).toList();

        List<OrganizationSubscriptionEntity> subscriptions =
                subscriptionRepo.findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByUpdatedAtDesc(orgId, org.getName());
        List<String> subscribedProductCodes = subscriptions.stream()
                .map(OrganizationSubscriptionEntity::getProductCode)
                .filter(StringUtils::hasText)
                .toList();
        List<PlatformProductEntity> enabledProducts = productRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(p -> subscribedProductCodes.contains(p.getCode()))
                .toList();

        List<AiAgentEntity> agents = agentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
        List<IntegrationEntity> integrations = integrationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .map(this::sanitizeIntegrationForReturn)
                .toList();
        List<AdminProjectEntity> projects =
                projectRepo.findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByUpdatedAtDesc(orgId, org.getName());
        List<SupportTicketEntity> tickets =
                ticketRepo.findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByCreatedAtDesc(orgId, org.getName());
        List<DocumentEntity> documents = documentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
        List<AuditLogEntity> auditLogs = auditRepo.findTop100ByOrganizationIdOrderByCreatedAtDesc(orgId);

        Map<String, Object> detail = new LinkedHashMap<>();
        detail.put("organization", toOrgSummary(org));
        detail.put("members", members);
        detail.put("products", enabledProducts);
        detail.put("agents", agents);
        detail.put("integrations", integrations);
        detail.put("projects", projects);
        detail.put("billing", subscriptions);
        detail.put("tickets", tickets);
        detail.put("documentsCount", documents.size());
        detail.put("documents", documents.stream().limit(25).map(d -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", d.getId());
            m.put("documentType", d.getDocumentType());
            m.put("documentNumber", d.getDocumentNumber());
            m.put("vendorName", d.getVendorName());
            m.put("currency", d.getCurrency());
            m.put("totalAmount", d.getTotalAmount());
            m.put("extractionStatus", d.getExtractionStatus());
            m.put("createdAt", d.getCreatedAt());
            return m;
        }).toList());
        detail.put("auditLogs", auditLogs);
        return detail;
    }

    // ---------- Users ----------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listUsers() {
        return userRepo.findAll().stream()
                .sorted(Comparator.comparing(UserEntity::getCreatedAt).reversed())
                .map(this::toUserSummary)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUserDetail(UUID userId) {
        UserEntity u = userRepo.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        List<Map<String, Object>> orgMemberships = memberRepo.findByUserIdOrderByCreatedAtAsc(userId).stream()
                .map(m -> {
                    Map<String, Object> map = new LinkedHashMap<>();
                    map.put("organizationId", m.getOrganizationId());
                    map.put("memberRole", m.getMemberRole());
                    map.put("joinedAt", m.getCreatedAt());
                    orgRepo.findById(m.getOrganizationId()).ifPresent(o -> {
                        map.put("organizationName", o.getName());
                        map.put("organizationStatus", o.getStatus());
                    });
                    return map;
                }).toList();
        int activeSessionsCount = refreshTokenRepo
                .findByUserIdAndRevokedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(userId, Instant.now()).size();
        List<AuditLogEntity> auditLogs = auditRepo.findTop100ByActorUserIdOrderByCreatedAtDesc(userId);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("user", toUserSummary(u));
        out.put("organizations", orgMemberships);
        out.put("activeSessionsCount", activeSessionsCount);
        out.put("auditLogs", auditLogs);
        return out;
    }

    @Transactional
    public Map<String, Object> createUser(UUID actorUserId, Map<String, Object> body, String ip) {
        String fullName = str(body.get("fullName"));
        String rawEmail = str(body.get("email"));
        String password = body.get("password") != null ? String.valueOf(body.get("password")) : null;
        String requestedRole = str(body.get("role"));
        String requestedStatus = str(body.get("accountStatus"));
        String jobTitle = str(body.get("jobTitle"));

        if (!StringUtils.hasText(fullName) || fullName.length() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_NAME", "Full name is required.");
        }
        String normalizedEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                rawEmail, "admin_user_create", actorUserId, ip);
        if (userRepo.existsByEmailIgnoreCase(normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_REGISTERED",
                    "An account with this email address already exists.");
        }

        String role = StringUtils.hasText(requestedRole) ? requestedRole.toUpperCase(Locale.ROOT) : "MEMBER";
        if (!VALID_SYSTEM_ROLES.contains(role)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLE", "Role must be MEMBER, CRM_MANAGER, or ADMIN.");
        }

        String status = StringUtils.hasText(requestedStatus) ? requestedStatus.toUpperCase(Locale.ROOT) : "ACTIVE";
        if (!VALID_USER_STATUSES.contains(status)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACCOUNT_STATUS",
                    "Account status must be ACTIVE, PENDING_VERIFICATION, SUSPENDED, or DISABLED.");
        }

        String rawPassword = StringUtils.hasText(password) ? password : generateSecureTempPassword();
        if (rawPassword.length() < 10 || rawPassword.length() > 128) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PASSWORD",
                    "Password must be between 10 and 128 characters.");
        }

        UserEntity user = new UserEntity();
        user.setEmail(normalizedEmail);
        user.setFullName(fullName.trim());
        user.setJobTitle(StringUtils.hasText(jobTitle) ? jobTitle.trim() : null);
        user.setPasswordHash(passwordEncoder.encode(rawPassword));
        user.setRole(role);
        user.setAccountStatus(status);
        boolean verified = "ACTIVE".equals(status);
        user.setEmailVerified(verified);
        if (verified) {
            user.setEmailVerifiedAt(Instant.now());
        }
        user = userRepo.save(user);

        auditService.record(actorUserId, "ADMIN_USER_CREATED", "USER", user.getId().toString(),
                "SUCCESS", ip, Map.of("role", role, "status", status));
        return toUserSummary(user);
    }

    @Transactional
    public Map<String, Object> updateUser(UUID actorUserId, UUID targetUserId, Map<String, Object> body, String ip) {
        UserEntity user = userRepo.findById(targetUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        if (body.get("email") != null && StringUtils.hasText(str(body.get("email")))) {
            String normalizedEmail = emailDomainSecurityService.normalizeAndValidateEmail(
                    str(body.get("email")), "admin_user_update", actorUserId, ip);
            if (!normalizedEmail.equalsIgnoreCase(user.getEmail())) {
                userRepo.findByEmailIgnoreCase(normalizedEmail).ifPresent(other -> {
                    if (!other.getId().equals(targetUserId)) {
                        throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_REGISTERED",
                                "An account with this email address already exists.");
                    }
                });
                user.setEmail(normalizedEmail);
                refreshTokenRepo.revokeAllForUser(targetUserId, Instant.now());
                auditService.record(actorUserId, "ADMIN_USER_EMAIL_UPDATED", "USER", targetUserId.toString(),
                        "SUCCESS", ip, Map.of("newEmail", normalizedEmail));
            }
        }

        if (body.get("fullName") != null && StringUtils.hasText(str(body.get("fullName")))) {
            user.setFullName(str(body.get("fullName")));
        }
        if (body.containsKey("jobTitle")) {
            user.setJobTitle(str(body.get("jobTitle")));
        }

        if (body.get("role") != null && StringUtils.hasText(str(body.get("role")))) {
            String nextRole = str(body.get("role")).toUpperCase(Locale.ROOT);
            if (!VALID_SYSTEM_ROLES.contains(nextRole)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLE", "Role must be MEMBER, CRM_MANAGER, or ADMIN.");
            }
            if (actorUserId.equals(targetUserId) && !"ADMIN".equals(nextRole)) {
                throw new ApiException(HttpStatus.CONFLICT, "SELF_DEMOTION_DENIED",
                        "Administrators cannot remove their own ADMIN role.");
            }
            String prevRole = user.getRole();
            user.setRole(nextRole);
            if (!prevRole.equals(nextRole)) {
                auditService.record(actorUserId, "USER_ROLE_CHANGED", "USER", targetUserId.toString(),
                        "SUCCESS", ip, Map.of("email", user.getEmail(), "previousRole", prevRole, "newRole", nextRole));
            }
        }

        if (body.get("accountStatus") != null && StringUtils.hasText(str(body.get("accountStatus")))) {
            String nextStatus = str(body.get("accountStatus")).toUpperCase(Locale.ROOT);
            if (!VALID_USER_STATUSES.contains(nextStatus)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ACCOUNT_STATUS",
                        "Account status must be ACTIVE, PENDING_VERIFICATION, SUSPENDED, or DISABLED.");
            }
            if (actorUserId.equals(targetUserId) && !"ACTIVE".equals(nextStatus)) {
                throw new ApiException(HttpStatus.CONFLICT, "SELF_SUSPENSION_DENIED",
                        "Administrators cannot suspend or disable their own active session.");
            }
            user.setAccountStatus(nextStatus);
            if ("SUSPENDED".equals(nextStatus) || "DISABLED".equals(nextStatus)) {
                refreshTokenRepo.revokeAllForUser(targetUserId, Instant.now());
                auditService.record(actorUserId, "USER_STATUS_SUSPENDED", "USER", targetUserId.toString(),
                        nextStatus, ip, Map.of("email", user.getEmail()));
            }
        }

        user = userRepo.save(user);
        auditService.record(actorUserId, "ADMIN_USER_UPDATED", "USER", targetUserId.toString(),
                "SUCCESS", ip, Map.of("role", user.getRole(), "status", user.getAccountStatus()));
        return toUserSummary(user);
    }

    // ---------- Products ----------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listProducts() {
        return productRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", p.getId());
                    m.put("code", p.getCode());
                    m.put("name", p.getName());
                    m.put("category", p.getCategory());
                    m.put("version", p.getVersion());
                    m.put("releaseStatus", p.getReleaseStatus());
                    m.put("defaultMonthlyUsd", p.getDefaultMonthlyUsd());
                    m.put("currency", p.getCurrency());
                    m.put("active", p.isActive());
                    m.put("archivedAt", p.getArchivedAt());
                    m.put("description", p.getDescription());
                    m.put("entitlements", p.getEntitlements());
                    m.put("linkedSubscriptionsCount", subscriptionRepo.countByProductCodeIgnoreCase(p.getCode()));
                    m.put("priceHistory", productPriceRepo.findByProductIdOrderByChangedAtDesc(p.getId()));
                    m.put("createdAt", p.getCreatedAt());
                    m.put("updatedAt", p.getUpdatedAt());
                    return m;
                }).toList();
    }

    @Transactional
    public PlatformProductEntity createProduct(UUID actorUserId, String actorEmail, Map<String, Object> body, String ip) {
        String code = slugify(String.valueOf(body.getOrDefault("code", "")));
        if (!StringUtils.hasText(code)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PRODUCT_CODE", "Product code is required.");
        }
        if (productRepo.findByCode(code).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "PRODUCT_CODE_EXISTS", "Product code already exists: " + code);
        }

        String releaseStatus = normalizeProductStatus(String.valueOf(body.getOrDefault("releaseStatus", "GA")));
        BigDecimal price = new BigDecimal(String.valueOf(body.getOrDefault("defaultMonthlyUsd", "1000.00")));
        String currency = String.valueOf(body.getOrDefault("currency", "USD")).toUpperCase(Locale.ROOT);
        String version = String.valueOf(body.getOrDefault("version", "1.0.0"));

        PlatformProductEntity product = new PlatformProductEntity();
        product.setCode(code);
        product.setName(String.valueOf(body.getOrDefault("name", code)));
        product.setCategory(String.valueOf(body.getOrDefault("category", "AI Infrastructure")));
        product.setVersion(version);
        product.setReleaseStatus(releaseStatus);
        product.setDefaultMonthlyUsd(price);
        product.setCurrency(currency);
        product.setActive(!"DEPRECATED".equals(releaseStatus));
        product.setDescription(str(body.get("description")));
        if (body.get("entitlements") instanceof List<?> ents) {
            product.setEntitlements(ents.stream().map(String::valueOf).toList());
        }
        product.setUpdatedAt(Instant.now());
        product = productRepo.save(product);

        PlatformProductPriceHistoryEntity priceHist = new PlatformProductPriceHistoryEntity();
        priceHist.setProductId(product.getId());
        priceHist.setVersion(version);
        priceHist.setCurrency(currency);
        priceHist.setMonthlyAmount(price);
        priceHist.setChangedByEmail(actorEmail);
        priceHist.setReason("Initial product creation");
        productPriceRepo.save(priceHist);

        auditService.record(actorUserId, "ADMIN_PRODUCT_CREATED", "PLATFORM_PRODUCT", product.getId().toString(),
                "SUCCESS", ip, Map.of("code", code, "version", version));
        return product;
    }

    @Transactional
    public PlatformProductEntity updateProduct(UUID actorUserId, String actorEmail, UUID id, Map<String, Object> body, String ip) {
        PlatformProductEntity product = productRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PRODUCT_NOT_FOUND", "Product not found."));

        boolean priceOrVersionChanged = false;
        if (StringUtils.hasText(str(body.get("name")))) product.setName(str(body.get("name")));
        if (StringUtils.hasText(str(body.get("category")))) product.setCategory(str(body.get("category")));
        if (body.containsKey("description")) product.setDescription(str(body.get("description")));
        if (body.get("entitlements") instanceof List<?> ents) {
            product.setEntitlements(ents.stream().map(String::valueOf).toList());
        }
        if (StringUtils.hasText(str(body.get("version"))) && !str(body.get("version")).equals(product.getVersion())) {
            product.setVersion(str(body.get("version")));
            priceOrVersionChanged = true;
        }
        if (body.get("defaultMonthlyUsd") != null) {
            BigDecimal nextPrice = new BigDecimal(String.valueOf(body.get("defaultMonthlyUsd")));
            if (nextPrice.compareTo(product.getDefaultMonthlyUsd()) != 0) {
                product.setDefaultMonthlyUsd(nextPrice);
                priceOrVersionChanged = true;
            }
        }
        if (StringUtils.hasText(str(body.get("currency")))) {
            product.setCurrency(str(body.get("currency")).toUpperCase(Locale.ROOT));
        }
        if (StringUtils.hasText(str(body.get("releaseStatus")))) {
            String nextStatus = normalizeProductStatus(str(body.get("releaseStatus")));
            product.setReleaseStatus(nextStatus);
            if ("DEPRECATED".equals(nextStatus)) {
                product.setActive(false);
                if (product.getArchivedAt() == null) product.setArchivedAt(Instant.now());
            } else {
                product.setActive(true);
                product.setArchivedAt(null);
            }
        }
        product.setUpdatedAt(Instant.now());
        product = productRepo.save(product);

        if (priceOrVersionChanged) {
            PlatformProductPriceHistoryEntity priceHist = new PlatformProductPriceHistoryEntity();
            priceHist.setProductId(product.getId());
            priceHist.setVersion(product.getVersion());
            priceHist.setCurrency(product.getCurrency());
            priceHist.setMonthlyAmount(product.getDefaultMonthlyUsd());
            priceHist.setChangedByEmail(actorEmail);
            priceHist.setReason(StringUtils.hasText(str(body.get("reason"))) ? str(body.get("reason")) : "Pricing or release version updated");
            productPriceRepo.save(priceHist);
        }

        auditService.record(actorUserId, "ADMIN_PRODUCT_UPDATED", "PLATFORM_PRODUCT", product.getId().toString(),
                "SUCCESS", ip, Map.of("code", product.getCode(), "releaseStatus", product.getReleaseStatus()));
        return product;
    }

    @Transactional
    public PlatformProductEntity updateProductStatus(UUID actorUserId, UUID id, String releaseStatus, String ip) {
        PlatformProductEntity p = productRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PRODUCT_NOT_FOUND", "Product not found."));
        String normalized = normalizeProductStatus(releaseStatus);
        p.setReleaseStatus(normalized);
        if ("DEPRECATED".equals(normalized)) {
            p.setActive(false);
            p.setArchivedAt(Instant.now());
        } else {
            p.setActive(true);
            p.setArchivedAt(null);
        }
        p.setUpdatedAt(Instant.now());
        p = productRepo.save(p);
        auditService.record(actorUserId, "ADMIN_PRODUCT_STATUS_UPDATED", "PLATFORM_PRODUCT", id.toString(),
                normalized, ip, Map.of("code", p.getCode()));
        return p;
    }

    // ---------- Global Agents & Integrations ----------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listAgents() {
        Map<UUID, String> orgNames = orgNameMap();
        return agentRepo.findAll().stream()
                .sorted(Comparator.comparing(AiAgentEntity::getUpdatedAt).reversed())
                .map(a -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", a.getId());
                    m.put("organizationId", a.getOrganizationId());
                    m.put("organizationName", orgNames.getOrDefault(a.getOrganizationId(), "Unknown Org"));
                    m.put("name", a.getName());
                    m.put("purpose", a.getPurpose());
                    m.put("modelProvider", a.getModelProvider());
                    m.put("status", a.getStatus());
                    m.put("requireHumanApproval", a.isRequireHumanApproval());
                    m.put("allowedTools", a.getAllowedTools());
                    m.put("maxSpendPerRunUsd", a.getMaxSpendPerRunUsd());
                    m.put("monthlyBudgetUsd", a.getMonthlyBudgetUsd());
                    m.put("disabledReason", a.getDisabledReason());
                    m.put("disabledByEmail", a.getDisabledByEmail());
                    m.put("disabledAt", a.getDisabledAt());
                    m.put("lastRunAt", a.getLastRunAt());
                    m.put("createdAt", a.getCreatedAt());
                    m.put("updatedAt", a.getUpdatedAt());
                    return m;
                }).toList();
    }

    @Transactional
    public AiAgentEntity updateAgentStatus(UUID actorUserId, String actorEmail, UUID id, String status, String reason, String ip) {
        AiAgentEntity a = agentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        String normalized = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("ACTIVE", "PAUSED", "DISABLED_EMERGENCY").contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AGENT_STATUS", "Status must be ACTIVE, PAUSED, or DISABLED_EMERGENCY.");
        }
        a.setStatus(normalized);
        if ("DISABLED_EMERGENCY".equals(normalized)) {
            a.setDisabledReason(StringUtils.hasText(reason) ? reason.trim() : "Emergency stop via RATVIC Console");
            a.setDisabledByEmail(actorEmail);
            a.setDisabledAt(Instant.now());
        } else if ("ACTIVE".equals(normalized)) {
            a.setDisabledReason(null);
            a.setDisabledByEmail(null);
            a.setDisabledAt(null);
        }
        a = agentRepo.save(a);
        auditService.record(a.getOrganizationId(), actorUserId,
                "DISABLED_EMERGENCY".equals(normalized) ? "ADMIN_AGENT_EMERGENCY_DISABLED" : "ADMIN_AGENT_STATUS_UPDATED",
                "AI_AGENT", id.toString(), normalized, ip, Map.of("reason", reason == null ? "" : reason));
        return a;
    }

    @Transactional
    public AiAgentEntity updateAgentGovernance(UUID actorUserId, UUID id, Map<String, Object> body, String ip) {
        AiAgentEntity a = agentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        if (body.get("allowedTools") instanceof List<?> tools) {
            a.setAllowedTools(tools.stream().map(String::valueOf).toList());
        }
        if (body.containsKey("requireHumanApproval")) {
            a.setRequireHumanApproval(Boolean.parseBoolean(String.valueOf(body.get("requireHumanApproval"))));
        }
        if (body.get("maxSpendPerRunUsd") != null) {
            a.setMaxSpendPerRunUsd(new BigDecimal(String.valueOf(body.get("maxSpendPerRunUsd"))));
        }
        if (body.get("monthlyBudgetUsd") != null) {
            a.setMonthlyBudgetUsd(new BigDecimal(String.valueOf(body.get("monthlyBudgetUsd"))));
        }
        a = agentRepo.save(a);
        auditService.record(a.getOrganizationId(), actorUserId, "ADMIN_AGENT_POLICY_UPDATED",
                "AI_AGENT", id.toString(), "SUCCESS", ip, Map.of("tools", a.getAllowedTools(), "maxSpend", a.getMaxSpendPerRunUsd()));
        return a;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listIntegrations() {
        Map<UUID, String> orgNames = orgNameMap();
        return integrationRepo.findAll().stream()
                .sorted(Comparator.comparing(IntegrationEntity::getCreatedAt).reversed())
                .map(i -> {
                    IntegrationEntity clean = sanitizeIntegrationForReturn(i);
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", clean.getId());
                    m.put("organizationId", clean.getOrganizationId());
                    m.put("organizationName", orgNames.getOrDefault(clean.getOrganizationId(), "Unknown Org"));
                    m.put("provider", clean.getProvider());
                    m.put("category", clean.getCategory());
                    m.put("status", clean.getStatus());
                    m.put("endpointUrl", clean.getEndpointUrl());
                    m.put("syncFrequency", clean.getSyncFrequency());
                    m.put("retryCount", clean.getRetryCount());
                    m.put("lastErrorMessage", clean.getLastErrorMessage());
                    m.put("secretRef", clean.getSecretRef());
                    m.put("environment", clean.getEnvironment());
                    m.put("lastSyncedAt", clean.getLastSyncedAt());
                    m.put("createdAt", clean.getCreatedAt());
                    m.put("updatedAt", clean.getUpdatedAt());
                    return m;
                }).toList();
    }

    @Transactional
    public IntegrationEntity updateIntegrationStatus(UUID actorUserId, UUID id, String status, String ip) {
        IntegrationEntity conn = integrationRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
        String normalized = status == null ? "" : status.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("CONNECTED", "PAUSED", "ERROR", "DISABLED").contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_INTEGRATION_STATUS",
                    "Status must be CONNECTED, PAUSED, ERROR, or DISABLED.");
        }
        conn.setStatus(normalized);
        conn.setUpdatedAt(Instant.now());
        conn = integrationRepo.save(conn);
        auditService.record(conn.getOrganizationId(), actorUserId, "ADMIN_INTEGRATION_STATUS_UPDATED",
                "INTEGRATION", id.toString(), normalized, ip, Map.of("provider", conn.getProvider()));
        return sanitizeIntegrationForReturn(conn);
    }

    // ---------- Delivery Projects ----------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listProjects() {
        return projectRepo.findAllByOrderByUpdatedAtDesc().stream()
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", p.getId());
                    m.put("organizationId", p.getOrganizationId());
                    m.put("organizationName", p.getOrganizationName());
                    m.put("name", p.getName());
                    m.put("phase", p.getPhase());
                    m.put("status", p.getStatus());
                    m.put("health", p.getHealth());
                    m.put("ownerEmail", p.getOwnerEmail());
                    m.put("startDate", p.getStartDate());
                    m.put("targetDate", p.getTargetDate());
                    m.put("summary", p.getSummary());
                    m.put("milestones", milestoneRepo.findByProjectIdOrderByDueDateAscCreatedAtAsc(p.getId()));
                    m.put("history", projectHistoryRepo.findByProjectIdOrderByChangedAtDesc(p.getId()));
                    m.put("createdAt", p.getCreatedAt());
                    m.put("updatedAt", p.getUpdatedAt());
                    return m;
                }).toList();
    }

    @Transactional
    public AdminProjectEntity createProject(UUID actorUserId, String actorEmail, Map<String, Object> body, String ip) {
        String orgName = String.valueOf(body.getOrDefault("organizationName", "Enterprise Customer")).trim();
        AdminProjectEntity p = new AdminProjectEntity();
        orgRepo.findByNameIgnoreCase(orgName).ifPresent(o -> p.setOrganizationId(o.getId()));
        p.setOrganizationName(orgName);
        p.setName(String.valueOf(body.getOrDefault("name", "Enterprise AI Rollout")).trim());
        p.setPhase(normalizeProjectPhase(String.valueOf(body.getOrDefault("phase", "ARCHITECTURE"))));
        String status = normalizeProjectHealth(String.valueOf(body.getOrDefault("status", "ON_TRACK")));
        p.setStatus(status);
        p.setHealth(status);
        p.setOwnerEmail(String.valueOf(body.getOrDefault("ownerEmail", actorEmail)));
        if (StringUtils.hasText(str(body.get("targetDate")))) p.setTargetDate(LocalDate.parse(str(body.get("targetDate"))));
        p.setSummary(str(body.get("summary")));
        p.setUpdatedAt(Instant.now());
        AdminProjectEntity saved = projectRepo.save(p);

        AdminProjectHistoryEntity hist = new AdminProjectHistoryEntity();
        hist.setProjectId(saved.getId());
        hist.setNewPhase(saved.getPhase());
        hist.setNewStatus(saved.getStatus());
        hist.setChangedByEmail(actorEmail);
        hist.setNote("Project initiated via RATVIC Console");
        projectHistoryRepo.save(hist);

        auditService.record(actorUserId, "ADMIN_PROJECT_CREATED", "ADMIN_PROJECT", saved.getId().toString(),
                "SUCCESS", ip, Map.of("name", saved.getName(), "organization", orgName));
        return saved;
    }

    @Transactional
    public AdminProjectEntity updateProject(UUID actorUserId, String actorEmail, UUID id, Map<String, Object> body, String ip) {
        AdminProjectEntity p = projectRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROJECT_NOT_FOUND", "Project not found."));
        String prevPhase = p.getPhase();
        String prevStatus = p.getStatus();
        if (StringUtils.hasText(str(body.get("status")))) {
            String nextStatus = normalizeProjectHealth(str(body.get("status")));
            p.setStatus(nextStatus);
            p.setHealth(nextStatus);
        }
        if (StringUtils.hasText(str(body.get("health")))) {
            p.setHealth(normalizeProjectHealth(str(body.get("health"))));
        }
        if (StringUtils.hasText(str(body.get("phase")))) {
            p.setPhase(normalizeProjectPhase(str(body.get("phase"))));
        }
        if (StringUtils.hasText(str(body.get("ownerEmail")))) {
            p.setOwnerEmail(str(body.get("ownerEmail")));
        }
        if (body.containsKey("summary")) {
            p.setSummary(str(body.get("summary")));
        }
        if (body.containsKey("targetDate")) {
            p.setTargetDate(StringUtils.hasText(str(body.get("targetDate"))) ? LocalDate.parse(str(body.get("targetDate"))) : null);
        }
        p.setUpdatedAt(Instant.now());
        p = projectRepo.save(p);

        AdminProjectHistoryEntity hist = new AdminProjectHistoryEntity();
        hist.setProjectId(p.getId());
        hist.setPreviousPhase(prevPhase);
        hist.setNewPhase(p.getPhase());
        hist.setPreviousStatus(prevStatus);
        hist.setNewStatus(p.getStatus());
        hist.setChangedByEmail(actorEmail);
        hist.setNote(StringUtils.hasText(str(body.get("note"))) ? str(body.get("note")) : "Updated via Delivery Console");
        projectHistoryRepo.save(hist);

        auditService.record(actorUserId, "ADMIN_PROJECT_UPDATED", "ADMIN_PROJECT", id.toString(),
                "SUCCESS", ip, Map.of("phase", p.getPhase(), "status", p.getStatus()));
        return p;
    }

    @Transactional
    public AdminProjectMilestoneEntity addProjectMilestone(UUID actorUserId, UUID projectId, Map<String, Object> body, String ip) {
        AdminProjectEntity project = projectRepo.findById(projectId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROJECT_NOT_FOUND", "Project not found."));
        AdminProjectMilestoneEntity m = new AdminProjectMilestoneEntity();
        m.setProjectId(project.getId());
        m.setTitle(String.valueOf(body.getOrDefault("title", "Delivery Milestone")).trim());
        m.setOwnerEmail(String.valueOf(body.getOrDefault("ownerEmail", project.getOwnerEmail())));
        m.setStatus(String.valueOf(body.getOrDefault("status", "PENDING")).toUpperCase(Locale.ROOT));
        if (StringUtils.hasText(str(body.get("dueDate")))) m.setDueDate(LocalDate.parse(str(body.get("dueDate"))));
        m.setNotes(str(body.get("notes")));
        m = milestoneRepo.save(m);
        auditService.record(actorUserId, "PROJECT_MILESTONE_ADDED", "ADMIN_PROJECT", projectId.toString(), "SUCCESS", ip,
                Map.of("title", m.getTitle()));
        return m;
    }

    @Transactional
    public AdminProjectMilestoneEntity toggleMilestoneStatus(UUID actorUserId, UUID milestoneId, String status, String ip) {
        AdminProjectMilestoneEntity m = milestoneRepo.findById(milestoneId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MILESTONE_NOT_FOUND", "Milestone not found."));
        String next = StringUtils.hasText(status) ? status.trim().toUpperCase(Locale.ROOT)
                : ("COMPLETED".equalsIgnoreCase(m.getStatus()) ? "IN_PROGRESS" : "COMPLETED");
        m.setStatus(next);
        m.setCompletedAt("COMPLETED".equals(next) ? Instant.now() : null);
        m = milestoneRepo.save(m);
        auditService.record(actorUserId, "PROJECT_MILESTONE_UPDATED", "PROJECT_MILESTONE", milestoneId.toString(), next, ip, Map.of());
        return m;
    }

    // ---------- Billing & Financial Ledger ----------

    @Transactional(readOnly = true)
    public Map<String, Object> getBillingWorkspace() {
        List<OrganizationSubscriptionEntity> subs = subscriptionRepo.findAllByOrderByUpdatedAtDesc();
        List<BillingInvoiceEntity> invoices = invoiceRepo.findAllByOrderByCreatedAtDesc();
        List<BillingAdjustmentEntity> adjustments = adjustmentRepo.findAllByOrderByCreatedAtDesc();

        BigDecimal activeMrr = subs.stream()
                .filter(s -> "ACTIVE".equalsIgnoreCase(s.getBillingStatus()))
                .map(OrganizationSubscriptionEntity::getMonthlyUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalContractValue = subs.stream()
                .map(OrganizationSubscriptionEntity::getContractValue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalInvoiced = invoices.stream()
                .map(BillingInvoiceEntity::getTotalAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal totalCollected = invoices.stream()
                .map(BillingInvoiceEntity::getCollectedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("activeMrrUsd", activeMrr);
        out.put("totalContractValueUsd", totalContractValue);
        out.put("totalInvoicedUsd", totalInvoiced);
        out.put("totalCollectedUsd", totalCollected);
        out.put("outstandingReceivableUsd", totalInvoiced.subtract(totalCollected).max(BigDecimal.ZERO));
        out.put("subscriptions", subs);
        out.put("invoices", invoices);
        out.put("adjustments", adjustments);
        return out;
    }

    @Transactional(readOnly = true)
    public List<OrganizationSubscriptionEntity> listBillingSubscriptions() {
        return subscriptionRepo.findAllByOrderByUpdatedAtDesc();
    }

    @Transactional
    public OrganizationSubscriptionEntity createSubscription(UUID actorUserId, Map<String, Object> body, String ip) {
        String orgName = String.valueOf(body.getOrDefault("organizationName", "Enterprise Customer")).trim();
        BigDecimal monthlyUsd = new BigDecimal(String.valueOf(body.getOrDefault("monthlyUsd", "2500.00")));
        BigDecimal discountPct = body.get("discountPct") != null ? new BigDecimal(String.valueOf(body.get("discountPct"))) : BigDecimal.ZERO;
        if (monthlyUsd.compareTo(BigDecimal.ZERO) < 0 || discountPct.compareTo(BigDecimal.ZERO) < 0 || discountPct.compareTo(new BigDecimal("100")) > 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BILLING_AMOUNT", "Subscription amount and discount must be non-negative.");
        }

        OrganizationSubscriptionEntity sub = new OrganizationSubscriptionEntity();
        orgRepo.findByNameIgnoreCase(orgName).ifPresent(o -> sub.setOrganizationId(o.getId()));
        sub.setOrganizationName(orgName);
        sub.setProductCode(str(body.get("productCode")));
        sub.setPlanTier(String.valueOf(body.getOrDefault("planTier", "ENTERPRISE_VPC")));
        sub.setBillingInterval(String.valueOf(body.getOrDefault("billingInterval", "MONTHLY")).toUpperCase(Locale.ROOT));
        sub.setCurrency(String.valueOf(body.getOrDefault("currency", "USD")).toUpperCase(Locale.ROOT));
        sub.setMonthlyUsd(monthlyUsd);
        sub.setDiscountPct(discountPct);
        sub.setSeatLimit(Integer.parseInt(String.valueOf(body.getOrDefault("seatLimit", "25"))));
        sub.setBillingStatus(String.valueOf(body.getOrDefault("billingStatus", "ACTIVE")).toUpperCase(Locale.ROOT));
        sub.setNextRenewalDate(LocalDate.now().plusDays(30));

        BigDecimal netFactor = BigDecimal.ONE.subtract(discountPct.divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP));
        BigDecimal netMonthly = monthlyUsd.multiply(netFactor).setScale(2, RoundingMode.HALF_UP);
        sub.setContractValue(netMonthly.multiply(new BigDecimal("12")).setScale(2, RoundingMode.HALF_UP));
        sub.setInvoicedAmount(netMonthly);
        sub.setCollectedAmount("ACTIVE".equalsIgnoreCase(sub.getBillingStatus()) ? netMonthly : BigDecimal.ZERO);
        sub.setUpdatedAt(Instant.now());

        OrganizationSubscriptionEntity saved = subscriptionRepo.save(sub);

        // Create initial immutable invoice record clearly separating invoiced vs collected
        BillingInvoiceEntity inv = new BillingInvoiceEntity();
        inv.setSubscriptionId(saved.getId());
        inv.setOrganizationName(orgName);
        inv.setInvoiceNumber("INV-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(Locale.ROOT));
        inv.setCurrency(saved.getCurrency());
        inv.setSubtotalAmount(monthlyUsd);
        inv.setDiscountAmount(monthlyUsd.subtract(netMonthly).setScale(2, RoundingMode.HALF_UP));
        inv.setTotalAmount(netMonthly);
        boolean active = "ACTIVE".equalsIgnoreCase(saved.getBillingStatus());
        inv.setCollectedAmount(active ? netMonthly : BigDecimal.ZERO);
        inv.setStatus(active ? "PAID" : ("PAST_DUE".equalsIgnoreCase(saved.getBillingStatus()) ? "OVERDUE" : "UNPAID"));
        inv.setPaidAt(active ? Instant.now() : null);
        invoiceRepo.save(inv);

        auditService.record(actorUserId, "ADMIN_BILLING_CREATED", "BILLING_SUBSCRIPTION", saved.getId().toString(),
                "SUCCESS", ip, Map.of("organization", orgName, "planTier", saved.getPlanTier(), "monthlyUsd", monthlyUsd));
        return saved;
    }

    @Transactional
    public OrganizationSubscriptionEntity updateSubscription(UUID actorUserId, UUID id, Map<String, Object> body, String ip) {
        OrganizationSubscriptionEntity sub = subscriptionRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SUBSCRIPTION_NOT_FOUND", "Subscription not found."));
        if (StringUtils.hasText(str(body.get("billingStatus")))) sub.setBillingStatus(str(body.get("billingStatus")).toUpperCase(Locale.ROOT));
        if (StringUtils.hasText(str(body.get("planTier")))) sub.setPlanTier(str(body.get("planTier")));
        if (body.get("seatLimit") != null) sub.setSeatLimit(Integer.parseInt(String.valueOf(body.get("seatLimit"))));
        if (body.get("monthlyUsd") != null) sub.setMonthlyUsd(new BigDecimal(String.valueOf(body.get("monthlyUsd"))));
        if (body.get("discountPct") != null) sub.setDiscountPct(new BigDecimal(String.valueOf(body.get("discountPct"))));
        sub.setUpdatedAt(Instant.now());
        sub = subscriptionRepo.save(sub);
        auditService.record(actorUserId, "ADMIN_BILLING_UPDATED", "BILLING_SUBSCRIPTION", id.toString(),
                "SUCCESS", ip, Map.of("billingStatus", sub.getBillingStatus(), "planTier", sub.getPlanTier()));
        return sub;
    }

    @Transactional
    public BillingInvoiceEntity recordInvoicePaymentOrAdjustment(UUID actorUserId, String actorEmail, UUID invoiceId, Map<String, Object> body, String ip) {
        BillingInvoiceEntity inv = invoiceRepo.findById(invoiceId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND", "Invoice not found."));
        String action = String.valueOf(body.getOrDefault("action", "MARK_PAID")).toUpperCase(Locale.ROOT);
        String reason = StringUtils.hasText(str(body.get("reason"))) ? str(body.get("reason")) : "Billing adjustment recorded in Console";

        if ("MARK_PAID".equals(action)) {
            inv.setCollectedAmount(inv.getTotalAmount());
            inv.setStatus("PAID");
            inv.setPaidAt(Instant.now());
        } else if ("CREDIT".equals(action) && body.get("amount") != null) {
            BigDecimal credit = new BigDecimal(String.valueOf(body.get("amount"))).max(BigDecimal.ZERO);
            inv.setAdjustmentNote(reason);
            BillingAdjustmentEntity adj = new BillingAdjustmentEntity();
            adj.setSubscriptionId(inv.getSubscriptionId());
            adj.setInvoiceId(inv.getId());
            adj.setAdjustmentType("CREDIT_NOTE");
            adj.setAmount(credit);
            adj.setCurrency(inv.getCurrency());
            adj.setReason(reason);
            adj.setCreatedByEmail(actorEmail);
            adjustmentRepo.save(adj);
        }
        inv = invoiceRepo.save(inv);
        auditService.record(actorUserId, "BILLING_INVOICE_" + action, "BILLING_INVOICE", inv.getId().toString(),
                inv.getStatus(), ip, Map.of("invoiceNumber", inv.getInvoiceNumber(), "reason", reason));
        return inv;
    }

    // ---------- Support Tickets ----------

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listTickets() {
        return ticketRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(t -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", t.getId());
                    m.put("ticketCode", t.getTicketCode() != null ? t.getTicketCode() : "TCK-" + t.getId().toString().substring(0, 6).toUpperCase(Locale.ROOT));
                    m.put("organizationId", t.getOrganizationId());
                    m.put("organizationName", t.getOrganizationName());
                    m.put("requesterEmail", t.getRequesterEmail());
                    m.put("subject", t.getSubject());
                    m.put("priority", t.getPriority());
                    m.put("status", t.getStatus());
                    m.put("assignedEngineer", t.getAssignedEngineer());
                    m.put("slaDeadline", t.getSlaDeadline());
                    m.put("resolutionSummary", t.getResolutionSummary());
                    m.put("messages", ticketMessageRepo.findByTicketIdOrderByCreatedAtAsc(t.getId()));
                    m.put("createdAt", t.getCreatedAt());
                    m.put("updatedAt", t.getUpdatedAt());
                    return m;
                }).toList();
    }

    @Transactional
    public SupportTicketEntity createTicket(UUID actorUserId, String actorEmail, Map<String, Object> body, String ip) {
        String orgName = String.valueOf(body.getOrDefault("organizationName", "Enterprise Customer")).trim();
        String priority = String.valueOf(body.getOrDefault("priority", "MEDIUM")).toUpperCase(Locale.ROOT);
        SupportTicketEntity t = new SupportTicketEntity();
        orgRepo.findByNameIgnoreCase(orgName).ifPresent(o -> t.setOrganizationId(o.getId()));
        t.setTicketCode("TCK-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase(Locale.ROOT));
        t.setOrganizationName(orgName);
        t.setRequesterEmail(String.valueOf(body.getOrDefault("requesterEmail", "customer@ratvic.in")).trim());
        t.setSubject(String.valueOf(body.getOrDefault("subject", "Operational inquiry")).trim());
        t.setPriority(priority);
        t.setStatus("OPEN");
        t.setAssignedEngineer(str(body.get("assignedEngineer")));
        t.setSlaDeadline(Instant.now().plus(slaForPriority(priority)));
        t.setUpdatedAt(Instant.now());
        SupportTicketEntity saved = ticketRepo.save(t);

        if (StringUtils.hasText(str(body.get("description")))) {
            SupportTicketMessageEntity msg = new SupportTicketMessageEntity();
            msg.setTicketId(saved.getId());
            msg.setAuthorEmail(saved.getRequesterEmail());
            msg.setAuthorRole("CUSTOMER");
            msg.setInternalNote(false);
            msg.setBody(str(body.get("description")));
            ticketMessageRepo.save(msg);
        }

        auditService.record(actorUserId, "ADMIN_TICKET_CREATED", "SUPPORT_TICKET", saved.getId().toString(),
                "SUCCESS", ip, Map.of("ticketCode", saved.getTicketCode(), "priority", priority));
        return saved;
    }

    @Transactional
    public SupportTicketEntity updateTicket(UUID actorUserId, UUID id, Map<String, Object> body, String ip) {
        SupportTicketEntity t = ticketRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_NOT_FOUND", "Support ticket not found."));
        if (StringUtils.hasText(str(body.get("status")))) {
            String nextStatus = str(body.get("status")).toUpperCase(Locale.ROOT);
            if (!VALID_TICKET_STATUSES.contains(nextStatus)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TICKET_STATUS", "Invalid support ticket status.");
            }
            t.setStatus(nextStatus);
        }
        if (body.containsKey("assignedEngineer")) {
            t.setAssignedEngineer(str(body.get("assignedEngineer")));
        }
        if (StringUtils.hasText(str(body.get("priority")))) {
            t.setPriority(str(body.get("priority")).toUpperCase(Locale.ROOT));
        }
        if (body.containsKey("resolutionSummary")) {
            t.setResolutionSummary(str(body.get("resolutionSummary")));
        }
        t.setUpdatedAt(Instant.now());
        t = ticketRepo.save(t);
        auditService.record(actorUserId, "ADMIN_TICKET_UPDATED", "SUPPORT_TICKET", id.toString(),
                t.getStatus(), ip, Map.of("assignedEngineer", String.valueOf(t.getAssignedEngineer())));
        return t;
    }

    @Transactional
    public SupportTicketMessageEntity addTicketMessage(UUID actorUserId, String actorEmail, UUID ticketId, Map<String, Object> body, String ip) {
        SupportTicketEntity t = ticketRepo.findById(ticketId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_NOT_FOUND", "Support ticket not found."));
        String text = str(body.get("body"));
        if (!StringUtils.hasText(text)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_TICKET_MESSAGE", "Reply message cannot be empty.");
        }
        boolean internalNote = Boolean.parseBoolean(String.valueOf(body.getOrDefault("internalNote", "false")));
        SupportTicketMessageEntity msg = new SupportTicketMessageEntity();
        msg.setTicketId(t.getId());
        msg.setAuthorEmail(actorEmail);
        msg.setAuthorRole("ADMIN");
        msg.setInternalNote(internalNote);
        msg.setBody(text);
        msg = ticketMessageRepo.save(msg);

        t.setUpdatedAt(Instant.now());
        if ("OPEN".equals(t.getStatus()) && !internalNote) {
            t.setStatus("IN_PROGRESS");
            ticketRepo.save(t);
        }
        auditService.record(actorUserId, internalNote ? "TICKET_INTERNAL_NOTE_ADDED" : "TICKET_REPLY_POSTED",
                "SUPPORT_TICKET", ticketId.toString(), "SUCCESS", ip, Map.of("internalNote", internalNote));
        return msg;
    }

    // ---------- Helpers ----------

    private Map<UUID, String> orgNameMap() {
        Map<UUID, String> out = new HashMap<>();
        orgRepo.findAll().forEach(o -> out.put(o.getId(), o.getName()));
        return out;
    }

    private IntegrationEntity sanitizeIntegrationForReturn(IntegrationEntity i) {
        if (i.getSecretRef() != null && !i.getSecretRef().isBlank() && !i.getSecretRef().startsWith("vault://")) {
            i.setSecretRef("vault://masked/" + i.getProvider().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-"));
        }
        return i;
    }

    private Map<String, Object> toOrgSummary(OrganizationEntity o) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", o.getId());
        map.put("name", o.getName());
        map.put("slug", o.getSlug());
        map.put("industry", o.getIndustry());
        map.put("companySize", o.getCompanySize());
        map.put("country", o.getCountry());
        map.put("status", o.getStatus() != null ? o.getStatus() : "ACTIVE");
        map.put("website", o.getWebsite());
        map.put("primaryContact", o.getPrimaryContact());
        map.put("businessEmail", o.getBusinessEmail());
        map.put("ownerEmail", o.getOwnerEmail());
        map.put("memberCount", memberRepo.countByOrganizationId(o.getId()));
        map.put("agentCount", agentRepo.findByOrganizationIdOrderByCreatedAtDesc(o.getId()).size());
        map.put("integrationCount", integrationRepo.findByOrganizationIdOrderByCreatedAtDesc(o.getId()).size());
        map.put("createdAt", o.getCreatedAt());
        map.put("updatedAt", o.getUpdatedAt());
        return map;
    }

    private Map<String, Object> toUserSummary(UserEntity u) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", u.getId());
        map.put("email", u.getEmail());
        map.put("fullName", u.getFullName());
        map.put("jobTitle", u.getJobTitle());
        map.put("role", u.getRole());
        map.put("accountStatus", u.getAccountStatus());
        map.put("emailVerified", u.isEmailVerified());
        map.put("onboardingCompleted", u.isOnboardingCompleted());
        map.put("disposableDomainFlagged", emailDomainSecurityService.isAccountEmailDisposable(u.getEmail()));
        map.put("lastLoginAt", u.getLastLoginAt());
        map.put("createdAt", u.getCreatedAt());
        return map;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDisposableEmailAuditReport() {
        List<UserEntity> allUsers = userRepo.findAll();
        List<Map<String, Object>> flaggedUsers = new ArrayList<>();
        for (UserEntity u : allUsers) {
            if (emailDomainSecurityService.isAccountEmailDisposable(u.getEmail())) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("userId", u.getId());
                row.put("email", u.getEmail());
                row.put("domain", emailDomainSecurityService.extractDomainSafe(u.getEmail()));
                row.put("fullName", u.getFullName());
                row.put("role", u.getRole());
                row.put("accountStatus", u.getAccountStatus());
                row.put("emailVerified", u.isEmailVerified());
                row.put("lastLoginAt", u.getLastLoginAt());
                row.put("createdAt", u.getCreatedAt());
                row.put("remediationRequired", true);
                flaggedUsers.add(row);
            }
        }

        List<Map<String, Object>> recentBlocked = auditRepo.findTop500ByOrderByCreatedAtDesc().stream()
                .filter(a -> a.getEventType() != null && a.getEventType().toUpperCase(Locale.ROOT).contains("DISPOSABLE"))
                .limit(50)
                .map(a -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("id", a.getId());
                    item.put("eventType", a.getEventType());
                    item.put("resourceType", a.getResourceType());
                    item.put("resourceId", a.getResourceId());
                    item.put("outcome", a.getOutcome());
                    item.put("ipAddress", a.getIpAddress());
                    item.put("metadataJson", AuditService.redactMetadata(a.getMetadataJson()));
                    item.put("createdAt", a.getCreatedAt());
                    return item;
                })
                .toList();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("totalUsersScanned", allUsers.size());
        report.put("flaggedCount", flaggedUsers.size());
        report.put("flaggedUsers", flaggedUsers);
        report.put("blocklistStatus", emailDomainSecurityService.getDiagnosticsSummary());
        report.put("recentBlockedAttempts", recentBlocked);
        report.put("policyNote",
                "Existing accounts flagged on disposable domains are preserved intact without deletion or suspension and prompted for controlled email replacement + OTP re-verification upon login.");
        return report;
    }

    @Transactional
    public Map<String, Object> refreshDisposableBlocklist(UUID actorUserId, String ip) {
        EmailDomainSecurityService.RefreshOutcome outcome = emailDomainSecurityService.refreshBlocklistNow();
        auditService.record(
                actorUserId,
                "ADMIN_DISPOSABLE_BLOCKLIST_REFRESH",
                "SECURITY_BLOCKLIST",
                "disposable-email-domains",
                outcome.updated() ? "SUCCESS" : "FALLBACK",
                ip,
                Map.of(
                        "updated", outcome.updated(),
                        "status", outcome.status(),
                        "loadedDomains", outcome.loadedDomains()));
        Map<String, Object> response = new LinkedHashMap<>(emailDomainSecurityService.getDiagnosticsSummary());
        response.put("refreshUpdated", outcome.updated());
        response.put("refreshStatus", outcome.status());
        return response;
    }

    private String generateSecureTempPassword() {
        byte[] bytes = new byte[24];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private String normalizeProductStatus(String s) {
        String upper = s == null ? "GA" : s.trim().toUpperCase(Locale.ROOT);
        if (!VALID_PRODUCT_STATUSES.contains(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PRODUCT_STATUS", "Invalid product release status: " + upper);
        }
        return upper;
    }

    private String normalizeProjectPhase(String s) {
        String upper = s == null ? "ARCHITECTURE" : s.trim().toUpperCase(Locale.ROOT).replace(' ', '_');
        if (!VALID_PROJECT_PHASES.contains(upper)) {
            return s.trim();
        }
        return upper;
    }

    private String normalizeProjectHealth(String s) {
        String upper = s == null ? "ON_TRACK" : s.trim().toUpperCase(Locale.ROOT);
        if (!VALID_PROJECT_HEALTH.contains(upper)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROJECT_STATUS", "Status must be ON_TRACK, AT_RISK, BLOCKED, or COMPLETED.");
        }
        return upper;
    }

    private Duration slaForPriority(String priority) {
        return switch (priority) {
            case "CRITICAL" -> Duration.ofHours(2);
            case "HIGH" -> Duration.ofHours(8);
            case "LOW" -> Duration.ofHours(72);
            default -> Duration.ofHours(24);
        };
    }

    private String slugify(String raw) {
        String slug = raw.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
        return slug.isEmpty() ? "org" : slug;
    }

    private String str(Object v) {
        return v == null ? null : String.valueOf(v).trim();
    }
}
