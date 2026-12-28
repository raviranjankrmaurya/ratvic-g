// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.TenantHeaderContext;
import in.ratvic.web.exception.ApiException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TenantContextService {

    public static final Set<String> ORG_ADMIN_ROLES = Set.of("OWNER", "ADMIN");
    public static final Set<String> ALLOWED_MEMBER_ROLES = Set.of("OWNER", "ADMIN", "OPERATOR", "MEMBER", "VIEWER");

    @PersistenceContext
    private EntityManager entityManager;

    private final OrganizationMemberRepository memberRepository;
    private final OrganizationRepository organizationRepository;
    private final UserRepository userRepository;
    private final AiAgentRepository agentRepository;
    private final AutomationRepository automationRepository;
    private final IntegrationRepository integrationRepository;

    public TenantContextService(
            OrganizationMemberRepository memberRepository,
            OrganizationRepository organizationRepository,
            UserRepository userRepository,
            AiAgentRepository agentRepository,
            AutomationRepository automationRepository,
            IntegrationRepository integrationRepository) {
        this.memberRepository = memberRepository;
        this.organizationRepository = organizationRepository;
        this.userRepository = userRepository;
        this.agentRepository = agentRepository;
        this.automationRepository = automationRepository;
        this.integrationRepository = integrationRepository;
    }

    @Transactional
    public UUID resolveAndBindOrganization(UUID userId) {
        UUID requestedOrgId = TenantHeaderContext.get();
        UUID orgId;
        if (requestedOrgId != null) {
            OrganizationMemberEntity membership = memberRepository
                    .findByOrganizationIdAndUserId(requestedOrgId, userId)
                    .orElseThrow(() -> new ApiException(
                            HttpStatus.FORBIDDEN,
                            "ORGANIZATION_ACCESS_DENIED",
                            "You do not have membership access to the requested organization."));
            if ("DEACTIVATED".equalsIgnoreCase(membership.getMemberStatus())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "MEMBER_DEACTIVATED",
                        "Your access to this workspace has been deactivated by an administrator.");
            }
            orgId = membership.getOrganizationId();
            ensureWorkspaceActive(orgId);
            bindPostgresOrgContext(orgId);
        } else {
            List<OrganizationMemberEntity> memberships = memberRepository.findByUserIdOrderByCreatedAtAsc(userId);
            List<OrganizationMemberEntity> nonArchived = memberships.stream()
                    .filter(m -> organizationRepository.findById(m.getOrganizationId())
                            .map(org -> !"ARCHIVED".equalsIgnoreCase(org.getStatus()))
                            .orElse(false))
                    .toList();
            Optional<UUID> activeOrgId = nonArchived.stream()
                    .filter(m -> !"DEACTIVATED".equalsIgnoreCase(m.getMemberStatus()))
                    .map(OrganizationMemberEntity::getOrganizationId)
                    .findFirst();
            if (activeOrgId.isPresent()) {
                orgId = activeOrgId.get();
            } else if (!nonArchived.isEmpty()) {
                throw new ApiException(HttpStatus.FORBIDDEN, "MEMBER_DEACTIVATED",
                        "Your access to this workspace has been deactivated by an administrator.");
            } else {
                orgId = provisionDefaultOrganization(userId);
            }
            bindPostgresOrgContext(orgId);
        }
        return orgId;
    }

    private void ensureWorkspaceActive(UUID orgId) {
        OrganizationEntity org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        if ("ARCHIVED".equalsIgnoreCase(org.getStatus())) {
            throw new ApiException(HttpStatus.GONE, "WORKSPACE_ARCHIVED", "This workspace has been archived.");
        }
    }

    @Transactional(readOnly = true)
    public void requireOrgAdminOrOwner(UUID orgId, UUID userId) {
        OrganizationMemberEntity membership = memberRepository
                .findByOrganizationIdAndUserId(orgId, userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN,
                        "ORGANIZATION_ACCESS_DENIED",
                        "You are not a member of this organization."));
        if ("DEACTIVATED".equalsIgnoreCase(membership.getMemberStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "MEMBER_DEACTIVATED",
                    "Your access to this workspace has been deactivated.");
        }
        if (!ORG_ADMIN_ROLES.contains(membership.getMemberRole())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "INSUFFICIENT_ORG_ROLE",
                    "Only organization OWNER or ADMIN members can perform this action.");
        }
    }

    @Transactional(readOnly = true)
    public void requireWriteRole(UUID orgId, UUID userId, String actionDesc) {
        OrganizationMemberEntity membership = memberRepository
                .findByOrganizationIdAndUserId(orgId, userId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.FORBIDDEN,
                        "ORGANIZATION_ACCESS_DENIED",
                        "You are not a member of this organization."));
        if ("DEACTIVATED".equalsIgnoreCase(membership.getMemberStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "MEMBER_DEACTIVATED",
                    "Your access to this workspace has been deactivated.");
        }
        if ("VIEWER".equalsIgnoreCase(membership.getMemberRole())) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "INSUFFICIENT_ORG_ROLE",
                    "VIEWER role cannot " + actionDesc + ". Contact an OWNER or ADMIN.");
        }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listOrganizationsForUser(UUID userId) {
        List<OrganizationMemberEntity> memberships = memberRepository.findByUserIdOrderByCreatedAtAsc(userId);
        List<Map<String, Object>> result = new ArrayList<>();
        for (OrganizationMemberEntity m : memberships) {
            organizationRepository.findById(m.getOrganizationId()).ifPresent(org -> result.add(toOrgMap(org, m.getMemberRole())));
        }
        return result;
    }

    @Transactional
    public Map<String, Object> getCurrentOrganization(UUID userId) {
        UUID orgId = resolveAndBindOrganization(userId);
        OrganizationEntity org = organizationRepository.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        String role = memberRepository.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("MEMBER");
        return toOrgMap(org, role);
    }

    @Transactional
    public Map<String, Object> createWorkspace(
            UUID userId,
            String name,
            String industry,
            String companySize,
            String country) {
        String cleanName = (name == null || name.isBlank()) ? "Enterprise Workspace" : name.trim();
        OrganizationEntity org = saveOrganizationAndOwner(cleanName, userId, industry, companySize, country);
        bindPostgresOrgContext(org.getId());
        seedWorkspaceDefaults(org.getId());
        return toOrgMap(org, "OWNER");
    }

    private UUID provisionDefaultOrganization(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        OrganizationEntity org = saveOrganizationAndOwner(
                user.getFullName() + " Workspace",
                userId,
                null,
                null,
                null);
        bindPostgresOrgContext(org.getId());
        seedWorkspaceDefaults(org.getId());
        return org.getId();
    }

    private OrganizationEntity saveOrganizationAndOwner(
            String name,
            UUID ownerUserId,
            String industry,
            String companySize,
            String country) {
        String baseSlug = name.toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("^-|-$", "");
        if (baseSlug.isEmpty()) {
            baseSlug = "ws";
        }
        OrganizationEntity org = new OrganizationEntity();
        org.setName(name);
        org.setSlug(baseSlug + "-" + UUID.randomUUID().toString().substring(0, 8));
        org.setIndustry(industry);
        org.setCompanySize(companySize);
        org.setCountry(country);
        org = organizationRepository.save(org);

        OrganizationMemberEntity member = new OrganizationMemberEntity();
        member.setOrganizationId(org.getId());
        member.setUserId(ownerUserId);
        member.setMemberRole("OWNER");
        memberRepository.save(member);
        return org;
    }

    private void seedWorkspaceDefaults(UUID orgId) {
        AiAgentEntity defaultAgent = new AiAgentEntity();
        defaultAgent.setOrganizationId(orgId);
        defaultAgent.setName("AP Three-Way Reconciliation Agent");
        defaultAgent.setPurpose("Extracts supplier invoice line items and verifies purchase order parity.");
        // New workspaces start with an inactive template; activation requires an explicit admin action.
        defaultAgent.setStatus("PAUSED");
        defaultAgent.setRequireHumanApproval(true);
        defaultAgent.setAllowedTools(List.of("erp_read_po", "reconcile_invoice", "flag_exception"));
        defaultAgent.setMaxSpendPerRunUsd(new BigDecimal("25.00"));
        agentRepository.save(defaultAgent);

        AutomationEntity auto = new AutomationEntity();
        auto.setOrganizationId(orgId);
        auto.setName("Vendor Invoice Ingestion -> Automated Verification");
        auto.setTriggerType("DOCUMENT_UPLOAD");
        auto.setTargetSystem("Operations Ledger");
        // A template is not an executed automation. Never seed fictitious activity.
        auto.setEnabled(false);
        auto.setLastRunAt(null);
        auto.setRunCount(0);
        automationRepository.save(auto);

        IntegrationEntity conn = new IntegrationEntity();
        conn.setOrganizationId(orgId);
        conn.setProvider("SAP S/4HANA Adapter");
        conn.setCategory("ERP");
        // A provider label is not proof of a live credentialed connection.
        conn.setStatus("NOT_CONNECTED");
        conn.setLastSyncedAt(null);
        integrationRepository.save(conn);
    }

    private void bindPostgresOrgContext(UUID orgId) {
        entityManager.createNativeQuery("SELECT set_config('app.rls_bypass', '', true)").getSingleResult();
        entityManager.createNativeQuery("SELECT set_config('app.current_org_id', :orgId, true)")
                .setParameter("orgId", orgId.toString())
                .getSingleResult();
    }

    public Map<String, Object> toOrgMap(OrganizationEntity org, String memberRole) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", org.getId());
        map.put("name", org.getName());
        map.put("slug", org.getSlug());
        map.put("industry", org.getIndustry());
        map.put("companySize", org.getCompanySize());
        map.put("country", org.getCountry());
        map.put("website", org.getWebsite());
        map.put("primaryContact", org.getPrimaryContact());
        map.put("businessEmail", org.getBusinessEmail());
        map.put("status", org.getStatus());
        map.put("gstin", org.getGstin());
        map.put("billingAddress", org.getBillingAddress());
        map.put("defaultCurrency", org.getDefaultCurrency());
        map.put("timezone", org.getTimezone());
        List<String> missingFields = new ArrayList<>();
        if (org.getIndustry() == null || org.getIndustry().isBlank()) missingFields.add("industry");
        if (org.getCompanySize() == null || org.getCompanySize().isBlank()) missingFields.add("companySize");
        if (org.getCountry() == null || org.getCountry().isBlank()) missingFields.add("country");
        if (org.getWebsite() == null || org.getWebsite().isBlank()) missingFields.add("website");
        if (org.getPrimaryContact() == null || org.getPrimaryContact().isBlank()) missingFields.add("primaryContact");
        if (org.getBusinessEmail() == null || org.getBusinessEmail().isBlank()) missingFields.add("businessEmail");
        if (org.getGstin() == null || org.getGstin().isBlank()) missingFields.add("gstin");
        if (org.getBillingAddress() == null || org.getBillingAddress().isBlank()) missingFields.add("billingAddress");
        int totalTracked = 8;
        int completedPct = Math.round(((totalTracked - missingFields.size()) * 100.0f) / totalTracked);
        map.put("profileCompletionPct", completedPct);
        map.put("missingProfileFields", missingFields);
        map.put("memberRole", memberRole);
        map.put("createdAt", org.getCreatedAt());
        return map;
    }
}
