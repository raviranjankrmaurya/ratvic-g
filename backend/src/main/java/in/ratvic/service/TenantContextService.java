package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TenantContextService {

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
        UUID orgId = memberRepository.findByUserId(userId).stream()
                .findFirst()
                .map(OrganizationMemberEntity::getOrganizationId)
                .orElseGet(() -> provisionDefaultOrganization(userId));

        entityManager.createNativeQuery("SELECT set_config('app.current_org_id', :orgId, true)")
                .setParameter("orgId", orgId.toString())
                .getSingleResult();
        return orgId;
    }

    private UUID provisionDefaultOrganization(UUID userId) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));

        OrganizationEntity org = new OrganizationEntity();
        org.setName(user.getFullName() + " Workspace");
        org.setSlug("ws-" + UUID.randomUUID().toString().substring(0, 8));
        org = organizationRepository.save(org);

        OrganizationMemberEntity member = new OrganizationMemberEntity();
        member.setOrganizationId(org.getId());
        member.setUserId(userId);
        member.setMemberRole("OWNER");
        memberRepository.save(member);

        AiAgentEntity defaultAgent = new AiAgentEntity();
        defaultAgent.setOrganizationId(org.getId());
        defaultAgent.setName("AP Three-Way Reconciliation Agent");
        defaultAgent.setPurpose("Extracts vendor invoice line items and invokes Rust decimal verification.");
        defaultAgent.setStatus("ACTIVE");
        defaultAgent.setRequireHumanApproval(true);
        defaultAgent.setAllowedTools(List.of("erp_read_po", "reconcile_invoice", "flag_exception"));
        defaultAgent.setMaxSpendPerRunUsd(new BigDecimal("25.00"));
        agentRepository.save(defaultAgent);

        AutomationEntity auto = new AutomationEntity();
        auto.setOrganizationId(org.getId());
        auto.setName("Vendor Invoice Ingestion -> Rust Verification");
        auto.setTriggerType("DOCUMENT_UPLOAD");
        auto.setTargetSystem("PostgreSQL Ledger");
        auto.setEnabled(true);
        auto.setLastRunAt(Instant.now());
        auto.setRunCount(1);
        automationRepository.save(auto);

        IntegrationEntity conn = new IntegrationEntity();
        conn.setOrganizationId(org.getId());
        conn.setProvider("SAP S/4HANA Adapter");
        conn.setCategory("ERP");
        conn.setStatus("CONNECTED");
        conn.setLastSyncedAt(Instant.now());
        integrationRepository.save(conn);

        return org.getId();
    }
}
