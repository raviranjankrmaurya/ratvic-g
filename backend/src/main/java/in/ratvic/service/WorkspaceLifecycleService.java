// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Manages full organization/workspace lifecycle:
 * extended profile & branding metadata, restore archived workspaces,
 * pre-deletion compliance inspection, safe organization closure/deletion,
 * and atomic ownership transfer.
 */
@Service
public class WorkspaceLifecycleService {

    private final TenantContextService tenantContext;
    private final OrganizationRepository orgRepo;
    private final OrganizationMemberRepository memberRepo;
    private final OrganizationInvitationRepository invitationRepo;
    private final UserRepository userRepo;
    private final DocumentRepository documentRepo;
    private final ReconciliationRunRepository reconciliationRepo;
    private final IntegrationRepository integrationRepo;
    private final AiAgentRepository agentRepo;
    private final AuditLogRepository auditLogRepo;
    private final OrganizationSubscriptionRepository subscriptionRepo;
    private final BillingInvoiceRepository invoiceRepo;
    private final PasswordEncoder passwordEncoder;
    private final EmailDomainSecurityService emailDomainSecurityService;
    private final NeonObjectStorageService storageService;
    private final AuditService auditService;

    public WorkspaceLifecycleService(
            TenantContextService tenantContext,
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            OrganizationInvitationRepository invitationRepo,
            UserRepository userRepo,
            DocumentRepository documentRepo,
            ReconciliationRunRepository reconciliationRepo,
            IntegrationRepository integrationRepo,
            AiAgentRepository agentRepo,
            AuditLogRepository auditLogRepo,
            OrganizationSubscriptionRepository subscriptionRepo,
            BillingInvoiceRepository invoiceRepo,
            PasswordEncoder passwordEncoder,
            EmailDomainSecurityService emailDomainSecurityService,
            NeonObjectStorageService storageService,
            AuditService auditService) {
        this.tenantContext = tenantContext;
        this.orgRepo = orgRepo;
        this.memberRepo = memberRepo;
        this.invitationRepo = invitationRepo;
        this.userRepo = userRepo;
        this.documentRepo = documentRepo;
        this.reconciliationRepo = reconciliationRepo;
        this.integrationRepo = integrationRepo;
        this.agentRepo = agentRepo;
        this.auditLogRepo = auditLogRepo;
        this.subscriptionRepo = subscriptionRepo;
        this.invoiceRepo = invoiceRepo;
        this.passwordEncoder = passwordEncoder;
        this.emailDomainSecurityService = emailDomainSecurityService;
        this.storageService = storageService;
        this.auditService = auditService;
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listWorkspaces(UUID userId, boolean includeArchived) {
        return tenantContext.listOrganizationsForUser(userId, includeArchived);
    }

    @Transactional
    public Map<String, Object> updateWorkspace(
            UUID userId, UUID targetOrgId, Map<String, String> body, String ip) {
        UUID orgId = targetOrgId != null ? targetOrgId : tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);

        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        if (TenantContextService.STATUS_DELETED.equalsIgnoreCase(org.getStatus())) {
            throw new ApiException(HttpStatus.GONE, "WORKSPACE_DELETED", "Closed workspaces cannot be modified.");
        }

        if (body.containsKey("name") && StringUtils.hasText(body.get("name"))) {
            org.setName(body.get("name").trim());
        }
        if (body.containsKey("description")) {
            String desc = body.get("description");
            if (desc != null && desc.length() > 1000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DESCRIPTION",
                        "Organization description must be 1000 characters or fewer.");
            }
            org.setDescription(!StringUtils.hasText(desc) ? null : desc.trim());
        }
        if (body.containsKey("industry")) org.setIndustry(cleanNullable(body.get("industry"), 120));
        if (body.containsKey("companySize")) org.setCompanySize(cleanNullable(body.get("companySize"), 60));
        if (body.containsKey("country")) org.setCountry(cleanNullable(body.get("country"), 80));
        if (body.containsKey("website")) {
            String site = cleanNullable(body.get("website"), 255);
            if (site != null && !site.matches("^https?://[^\\s]{1,245}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_WEBSITE", "Website must start with https:// or http://.");
            }
            org.setWebsite(site);
        }
        if (body.containsKey("primaryContact")) org.setPrimaryContact(cleanNullable(body.get("primaryContact"), 160));
        if (body.containsKey("businessEmail")) {
            String be = body.get("businessEmail");
            org.setBusinessEmail(!StringUtils.hasText(be)
                    ? null
                    : emailDomainSecurityService.normalizeAndValidateEmail(be, "organization_business_email", userId, ip));
        }
        if (body.containsKey("businessPhone")) {
            String phone = cleanNullable(body.get("businessPhone"), 40);
            if (phone != null && !phone.matches("^[+0-9()\\-\\s]{7,25}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BUSINESS_PHONE",
                        "Enter a valid business phone number (7 to 25 characters).");
            }
            org.setBusinessPhone(phone);
        }
        if (body.containsKey("gstin")) {
            String gstin = body.get("gstin");
            if (StringUtils.hasText(gstin) && !gstin.trim().matches("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GSTIN", "Enter a valid 15-character GSTIN.");
            }
            org.setGstin(!StringUtils.hasText(gstin) ? null : gstin.trim().toUpperCase(Locale.ROOT));
        }
        if (body.containsKey("billingAddress")) {
            String addr = body.get("billingAddress");
            if (addr != null && addr.length() > 1000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BILLING_ADDRESS", "Billing address must be 1000 characters or fewer.");
            }
            org.setBillingAddress(!StringUtils.hasText(addr) ? null : addr.trim());
        }
        if (body.containsKey("defaultCurrency") && StringUtils.hasText(body.get("defaultCurrency"))) {
            String ccy = body.get("defaultCurrency").trim().toUpperCase(Locale.ROOT);
            if (!ccy.matches("^[A-Z]{3}$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CURRENCY", "Default currency must be a 3-letter ISO code.");
            }
            org.setDefaultCurrency(ccy);
        }
        if (body.containsKey("timezone") && StringUtils.hasText(body.get("timezone"))) {
            String tz = body.get("timezone").trim();
            try {
                ZoneId.of(tz);
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIMEZONE", "Enter a valid IANA timezone.");
            }
            org.setTimezone(tz);
        }

        if (body.containsKey("logoIcon")) {
            String icon = cleanNullable(body.get("logoIcon"), 64);
            if (icon != null && !AvatarStorageService.ALLOWED_ORG_ICONS.contains(icon)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORG_ICON", "Unsupported organization icon selection.");
            }
            String prevLogoUrl = org.getLogoUrl();
            org.setLogoIcon(icon);
            if (icon != null) {
                org.setLogoUrl(null);
                cleanupManagedOrgLogo(prevLogoUrl);
            }
        }
        if (body.containsKey("logoUrl")) {
            String nextLogo = body.get("logoUrl") == null ? "" : body.get("logoUrl").trim();
            if (!nextLogo.isEmpty()
                    && !nextLogo.matches("^https://[^\\s]{1,500}$")
                    && !AvatarStorageService.isSelfManagedOrgLogoUrl(orgId, nextLogo)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ORG_LOGO_URL",
                        "Organization logo URL must be a valid HTTPS URL or uploaded RATVIC organization logo.");
            }
            String prevLogo = org.getLogoUrl();
            String resolved = nextLogo.isEmpty() ? null : nextLogo;
            org.setLogoUrl(resolved);
            if (!Objects.equals(prevLogo, resolved)) {
                cleanupManagedOrgLogo(prevLogo);
            }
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
    public Map<String, Object> archiveWorkspace(
            UUID userId, UUID targetOrgId, String confirmationName, String ip) {
        UUID orgId = targetOrgId != null ? targetOrgId : tenantContext.resolveAndBindOrganization(userId);
        OrganizationMemberEntity membership = requireActiveOwner(orgId, userId, "Only the workspace OWNER can archive this workspace.");

        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Workspace not found."));
        if (TenantContextService.STATUS_DELETED.equalsIgnoreCase(org.getStatus())) {
            throw new ApiException(HttpStatus.GONE, "WORKSPACE_DELETED", "This workspace has already been closed.");
        }
        if (!org.getName().equals(confirmationName == null ? "" : confirmationName.trim())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WORKSPACE_CONFIRMATION_MISMATCH",
                    "Enter the exact workspace name to confirm archiving.");
        }

        long otherActiveWorkspaces = memberRepo.findByUserIdOrderByCreatedAtAsc(userId).stream()
                .filter(m -> !"DEACTIVATED".equalsIgnoreCase(m.getMemberStatus()))
                .filter(m -> !m.getOrganizationId().equals(orgId))
                .filter(m -> orgRepo.findById(m.getOrganizationId())
                        .map(o -> !TenantContextService.STATUS_ARCHIVED.equalsIgnoreCase(o.getStatus())
                                && !TenantContextService.STATUS_DELETED.equalsIgnoreCase(o.getStatus()))
                        .orElse(false))
                .count();
        if (otherActiveWorkspaces == 0) {
            throw new ApiException(HttpStatus.CONFLICT, "LAST_WORKSPACE_CANNOT_ARCHIVE",
                    "Create or join another workspace before archiving your last active workspace.");
        }

        org.setStatus(TenantContextService.STATUS_ARCHIVED);
        org.setArchivedAt(Instant.now());
        orgRepo.save(org);
        auditService.record(orgId, userId, "ORGANIZATION_ARCHIVED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of("name", org.getName(), "memberRole", membership.getMemberRole()));
        return Map.of("id", orgId, "status", "ARCHIVED", "message", "Workspace archived. Documents, invoices, and audit trails are preserved.");
    }

    @Transactional
    public Map<String, Object> restoreWorkspace(UUID userId, UUID targetOrgId, String ip) {
        requireActiveOwner(targetOrgId, userId, "Only an organization OWNER can restore an archived workspace.");
        OrganizationEntity org = orgRepo.findById(targetOrgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Workspace not found."));
        if (TenantContextService.STATUS_DELETED.equalsIgnoreCase(org.getStatus())) {
            throw new ApiException(HttpStatus.GONE, "WORKSPACE_DELETED", "Closed organizations cannot be restored.");
        }
        if (!TenantContextService.STATUS_ARCHIVED.equalsIgnoreCase(org.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "WORKSPACE_NOT_ARCHIVED", "Workspace is already active.");
        }

        org.setStatus(TenantContextService.STATUS_ACTIVE);
        org.setArchivedAt(null);
        orgRepo.save(org);
        auditService.record(targetOrgId, userId, "ORGANIZATION_RESTORED", "ORGANIZATION", targetOrgId.toString(),
                "SUCCESS", ip, Map.of("name", org.getName()));
        return tenantContext.toOrgMap(org, "OWNER");
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDeletionPreview(UUID userId, UUID targetOrgId) {
        UUID orgId = targetOrgId != null ? targetOrgId : tenantContext.resolveAndBindOrganization(userId);
        requireActiveOwner(orgId, userId, "Only an organization OWNER can inspect deletion details.");

        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        UserEntity actor = userRepo.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        long memberCount = memberRepo.countByOrganizationId(orgId);
        long documentCount = documentRepo.countByOrganizationId(orgId);
        long reconciliationCount = reconciliationRepo.countByOrganizationId(orgId);
        List<IntegrationEntity> integrations = integrationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
        long connectedIntegrationCount = integrations.stream()
                .filter(i -> "CONNECTED".equalsIgnoreCase(i.getStatus()))
                .count();
        long agentCount = agentRepo.countByOrganizationId(orgId);
        long auditLogCount = auditLogRepo.countByOrganizationId(orgId);

        List<OrganizationSubscriptionEntity> subs =
                subscriptionRepo.findByOrganizationIdOrOrganizationNameIgnoreCaseOrderByUpdatedAtDesc(orgId, org.getName());
        long invoiceCount = 0;
        for (OrganizationSubscriptionEntity sub : subs) {
            invoiceCount += invoiceRepo.findBySubscriptionIdOrderByCreatedAtDesc(sub.getId()).size();
        }

        boolean hasPassword = StringUtils.hasText(actor.getPasswordHash());
        boolean recentAuthValid = actor.getLastLoginAt() != null
                && actor.getLastLoginAt().isAfter(Instant.now().minus(Duration.ofMinutes(15)));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", org.getId());
        out.put("name", org.getName());
        out.put("status", org.getStatus());
        out.put("isDefaultPersonal", org.isDefaultPersonal());
        out.put("memberCount", memberCount);
        out.put("documentCount", documentCount);
        out.put("reconciliationCount", reconciliationCount);
        out.put("invoiceCount", invoiceCount);
        out.put("integrationCount", (long) integrations.size());
        out.put("connectedIntegrationCount", connectedIntegrationCount);
        out.put("agentCount", agentCount);
        out.put("auditLogCount", auditLogCount);
        out.put("hasPassword", hasPassword);
        out.put("recentAuthValid", recentAuthValid);
        out.put("legalRetentionApplies", documentCount > 0 || reconciliationCount > 0 || invoiceCount > 0 || auditLogCount > 0);
        out.put("consequences", List.of(
                "All team members lose immediate workspace access and pending invitations are revoked",
                "All connected external integrations are disconnected and stored credentials scrubbed",
                "Organization workspace becomes permanently closed and removed from active switchers",
                "Financial documents, reconciliations, billing invoices, and immutable audit trails remain retained in tamper-evident archives for legal compliance"));
        return out;
    }

    @Transactional
    public Map<String, Object> deleteOrganization(
            UUID userId, UUID targetOrgId, Map<String, Object> body, String ip) {
        UUID orgId = targetOrgId != null ? targetOrgId : tenantContext.resolveAndBindOrganization(userId);
        requireActiveOwner(orgId, userId, "Only an organization OWNER can delete this organization.");

        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        if (TenantContextService.STATUS_DELETED.equalsIgnoreCase(org.getStatus())) {
            throw new ApiException(HttpStatus.GONE, "WORKSPACE_DELETED", "This organization is already closed.");
        }

        UserEntity actor = userRepo.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        String confirmationName = body.get("confirmationName") == null ? "" : String.valueOf(body.get("confirmationName")).trim();
        if (!org.getName().equals(confirmationName)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WORKSPACE_CONFIRMATION_MISMATCH",
                    "Type the exact organization name to confirm deletion.");
        }
        boolean secondConfirmation = Boolean.TRUE.equals(body.get("secondConfirmation"))
                || "true".equalsIgnoreCase(String.valueOf(body.get("secondConfirmation")));
        if (!secondConfirmation) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SECOND_CONFIRMATION_REQUIRED",
                    "Explicit second confirmation is required before closing this organization.");
        }

        String currentPassword = body.get("currentPassword") == null ? "" : String.valueOf(body.get("currentPassword"));
        if (StringUtils.hasText(actor.getPasswordHash())) {
            if (!StringUtils.hasText(currentPassword) || !passwordEncoder.matches(currentPassword, actor.getPasswordHash())) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CURRENT_PASSWORD",
                        "Password verification failed. Confirm your current password before deleting the organization.");
            }
        } else if (actor.getLastLoginAt() == null
                || actor.getLastLoginAt().isBefore(Instant.now().minus(Duration.ofMinutes(15)))) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "REAUTHENTICATION_REQUIRED",
                    "Recent authentication (< 15 minutes) is required before deleting an organization.");
        }

        Instant now = Instant.now();

        // Scrub sensitive credentials & disconnect integrations cleanly
        for (IntegrationEntity integration : integrationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId)) {
            integration.setEncryptedCredentials(null);
            integration.setKeyFingerprint(null);
            integration.setWebhookSecretHash(null);
            integration.setStatus("DISCONNECTED");
            integrationRepo.save(integration);
        }

        // Revoke pending invitations cleanly
        for (OrganizationInvitationEntity inv : invitationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId)) {
            if ("PENDING".equalsIgnoreCase(inv.getStatus())) {
                inv.setStatus("REVOKED");
                invitationRepo.save(inv);
            }
        }

        // Pause agents cleanly
        for (AiAgentEntity agent : agentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId)) {
            agent.setStatus("PAUSED");
            agentRepo.save(agent);
        }

        // Clean up branding logo from S3 while retaining documents/financial ledgers under compliance policy
        cleanupManagedOrgLogo(org.getLogoUrl());
        org.setLogoUrl(null);
        org.setStatus(TenantContextService.STATUS_DELETED);
        org.setDeletedAt(now);
        org.setDeletedByUserId(userId);
        orgRepo.save(org);

        // Deactivate memberships so closed org never surfaces in active switchers, while keeping audit/FK integrity
        for (OrganizationMemberEntity m : memberRepo.findByOrganizationId(orgId)) {
            m.setMemberStatus("DEACTIVATED");
            memberRepo.save(m);
        }

        auditService.record(orgId, userId, "ORGANIZATION_DELETED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of("name", org.getName(), "retentionPolicy", "COMPLIANCE_RECORDS_RETAINED"));
        return Map.of(
                "id", orgId,
                "status", "DELETED",
                "message", "Organization closed, credentials scrubbed, and compliance audit records retained.");
    }

    @Transactional
    public Map<String, Object> transferOwnership(
            UUID actorUserId, UUID targetUserId, String demoteSelfToRoleRaw, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        OrganizationMemberEntity actorMembership =
                requireActiveOwner(orgId, actorUserId, "Only the current organization OWNER can transfer ownership.");
        if (actorUserId.equals(targetUserId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "CANNOT_TRANSFER_TO_SELF",
                    "Select another active member to transfer organization ownership.");
        }

        OrganizationMemberEntity targetMembership = memberRepo.findByOrganizationIdAndUserId(orgId, targetUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "MEMBER_NOT_FOUND",
                        "Target member is not part of this organization."));
        if ("DEACTIVATED".equalsIgnoreCase(targetMembership.getMemberStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "TARGET_MEMBER_DEACTIVATED",
                    "Reactivate this member before transferring ownership.");
        }

        UserEntity targetUser = userRepo.findById(targetUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "Target user not found."));
        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));

        String nextActorRole = StringUtils.hasText(demoteSelfToRoleRaw)
                ? demoteSelfToRoleRaw.trim().toUpperCase(Locale.ROOT)
                : "ADMIN";
        if (!Set.of("ADMIN", "OPERATOR", "MEMBER").contains(nextActorRole)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DEMOTE_ROLE",
                    "Previous owner role must transition to ADMIN, OPERATOR, or MEMBER.");
        }

        // Elevate target first so there is never a zero-owner window
        targetMembership.setMemberRole("OWNER");
        memberRepo.saveAndFlush(targetMembership);

        org.setOwnerUserId(targetUserId);
        org.setOwnerEmail(targetUser.getEmail());
        orgRepo.save(org);

        actorMembership.setMemberRole(nextActorRole);
        memberRepo.save(actorMembership);

        auditService.record(orgId, actorUserId, "OWNERSHIP_TRANSFERRED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of(
                        "newOwnerUserId", targetUserId.toString(),
                        "newOwnerEmail", targetUser.getEmail(),
                        "previousOwnerNewRole", nextActorRole));

        return Map.of(
                "status", "TRANSFERRED",
                "organizationId", orgId,
                "newOwnerUserId", targetUserId,
                "newOwnerEmail", targetUser.getEmail(),
                "previousOwnerRole", nextActorRole);
    }

    private OrganizationMemberEntity requireActiveOwner(UUID orgId, UUID userId, String denyMessage) {
        OrganizationMemberEntity membership = memberRepo.findByOrganizationIdAndUserId(orgId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "ORGANIZATION_ACCESS_DENIED",
                        "Workspace membership required."));
        if ("DEACTIVATED".equalsIgnoreCase(membership.getMemberStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "MEMBER_DEACTIVATED",
                    "Your access to this workspace has been deactivated.");
        }
        if (!"OWNER".equalsIgnoreCase(membership.getMemberRole())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "OWNER_REQUIRED", denyMessage);
        }
        return membership;
    }

    private void cleanupManagedOrgLogo(String logoUrl) {
        AvatarStorageService.extractManagedOrgLogoKey(logoUrl).ifPresent(oldKey -> {
            if (storageService != null && storageService.isEnabled()) {
                try {
                    storageService.deleteOrgLogo(oldKey);
                } catch (ApiException ignored) {
                }
            }
        });
    }

    private static String cleanNullable(String raw, int maxLen) {
        if (!StringUtils.hasText(raw)) {
            return null;
        }
        String trimmed = raw.trim();
        return trimmed.length() > maxLen ? trimmed.substring(0, maxLen) : trimmed;
    }
}
