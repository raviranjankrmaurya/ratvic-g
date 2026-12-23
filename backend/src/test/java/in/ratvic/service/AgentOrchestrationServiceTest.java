// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.atLeast;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import in.ratvic.domain.AgentWorkflowRunEntity;
import in.ratvic.domain.AiAgentEntity;
import in.ratvic.domain.DocumentEntity;
import in.ratvic.domain.OrganizationEntity;
import in.ratvic.domain.ReconciliationRunEntity;
import in.ratvic.repository.AgentWorkflowRunRepository;
import in.ratvic.repository.AgentWorkflowStepRepository;
import in.ratvic.repository.AiAgentRepository;
import in.ratvic.repository.DocumentRepository;
import in.ratvic.repository.OrganizationRepository;
import in.ratvic.repository.ReconciliationRunRepository;
import in.ratvic.web.dto.ReconcileDtos.LineItemDto;
import in.ratvic.web.dto.ReconcileDtos.ReconcileResponseDto;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.util.ReflectionTestUtils;

class AgentOrchestrationServiceTest {

    @Test
    void pausesAtHumanApprovalGateEvenWhenDeterministicMatchPasses() {
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID agentId = UUID.randomUUID();
        UUID poId = UUID.randomUUID();
        UUID invId = UUID.randomUUID();

        TenantContextService tenantContext = mock(TenantContextService.class);
        when(tenantContext.resolveAndBindOrganization(userId)).thenReturn(orgId);

        OrganizationRepository orgRepo = mock(OrganizationRepository.class);
        OrganizationEntity org = new OrganizationEntity();
        org.setStatus("ACTIVE");
        when(orgRepo.findById(orgId)).thenReturn(Optional.of(org));

        AiAgentRepository agentRepo = mock(AiAgentRepository.class);
        AiAgentEntity agent = new AiAgentEntity();
        ReflectionTestUtils.setField(agent, "id", agentId);
        agent.setOrganizationId(orgId);
        agent.setStatus("ACTIVE");
        agent.setAllowedTools(List.of("erp_read_po", "reconcile_invoice", "flag_exception"));
        when(agentRepo.findByIdAndOrganizationId(agentId, orgId)).thenReturn(Optional.of(agent));

        DocumentEntity po = verifiedDoc(poId, orgId, "PURCHASE_ORDER", "PO-100", "Acme Steel", "100.00");
        DocumentEntity inv = verifiedDoc(invId, orgId, "INVOICE", "INV-200", "Acme Steel", "100.00");
        DocumentRepository docRepo = mock(DocumentRepository.class);
        when(docRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(poId, orgId)).thenReturn(Optional.of(po));
        when(docRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(invId, orgId)).thenReturn(Optional.of(inv));

        ReconciliationService reconService = mock(ReconciliationService.class);
        when(reconService.reconcileAuthenticated(any(), any(), any())).thenReturn(new ReconcileResponseDto(
                "PO-100", "INV-200", "INR", "AUTO_APPROVE",
                new BigDecimal("100.00"), new BigDecimal("100.00"),
                BigDecimal.ZERO, BigDecimal.ZERO,
                new BigDecimal("100.00"), new BigDecimal("100.00"),
                BigDecimal.ZERO, List.of(), List.of(),
                "abc123", "2026-12-23T00:00:00Z", "1.0.0", "RUST_ENGINE"));

        ReconciliationRunRepository reconRepo = mock(ReconciliationRunRepository.class);
        when(reconRepo.save(any())).thenAnswer(invoc -> {
            ReconciliationRunEntity entity = invoc.getArgument(0);
            if (entity.getId() == null) ReflectionTestUtils.setField(entity, "id", UUID.randomUUID());
            return entity;
        });

        AgentWorkflowRunRepository wfRepo = mock(AgentWorkflowRunRepository.class);
        when(wfRepo.findByOrganizationIdAndIdempotencyKey(any(), any())).thenReturn(Optional.empty());
        when(wfRepo.save(any())).thenAnswer(invoc -> {
            AgentWorkflowRunEntity entity = invoc.getArgument(0);
            if (entity.getId() == null) ReflectionTestUtils.setField(entity, "id", UUID.randomUUID());
            return entity;
        });

        AgentWorkflowStepRepository stepRepo = mock(AgentWorkflowStepRepository.class);
        when(stepRepo.save(any())).thenAnswer(invoc -> invoc.getArgument(0));

        AgentOrchestratorClient client = mock(AgentOrchestratorClient.class);
        when(client.isEnabled()).thenReturn(false);
        LiteLlmGatewayClient liteLlm = mock(LiteLlmGatewayClient.class);
        DoclingClient docling = mock(DoclingClient.class);
        LangfuseTelemetryService langfuse = mock(LangfuseTelemetryService.class);
        when(langfuse.recordAiSpan(any(), any(), any(), any(), anyInt(), anyInt(), anyBoolean(), any()))
                .thenReturn("trace-1");

        AgentOrchestrationService service = new AgentOrchestrationService(
                tenantContext, agentRepo, docRepo, orgRepo, reconRepo, wfRepo, stepRepo,
                reconService, client, liteLlm, docling, langfuse, mock(AuditService.class), mock(JdbcTemplate.class));

        Map<String, Object> result = service.startReconciliationWorkflow(
                userId,
                new AgentOrchestrationService.StartReconciliationWorkflowRequest(
                        agentId, poId, invId, "idem-key-1", null, null, null),
                "127.0.0.1");

        assertThat(result.get("status")).isEqualTo("AWAITING_HUMAN_APPROVAL");
        assertThat(result.get("discrepancyClassification")).isEqualTo("EXACT_MATCH");
        verify(reconRepo).save(any(ReconciliationRunEntity.class));
        verify(wfRepo, atLeast(2)).save(any(AgentWorkflowRunEntity.class));
    }

    @Test
    void rejectsEmergencyDisabledAgentBeforeExecutingWorkflow() {
        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        UUID agentId = UUID.randomUUID();

        TenantContextService tenantContext = mock(TenantContextService.class);
        when(tenantContext.resolveAndBindOrganization(userId)).thenReturn(orgId);

        OrganizationRepository orgRepo = mock(OrganizationRepository.class);
        OrganizationEntity org = new OrganizationEntity();
        org.setStatus("ACTIVE");
        when(orgRepo.findById(orgId)).thenReturn(Optional.of(org));

        AiAgentRepository agentRepo = mock(AiAgentRepository.class);
        AiAgentEntity agent = new AiAgentEntity();
        ReflectionTestUtils.setField(agent, "id", agentId);
        agent.setOrganizationId(orgId);
        agent.setStatus("DISABLED_EMERGENCY");
        when(agentRepo.findByIdAndOrganizationId(agentId, orgId)).thenReturn(Optional.of(agent));

        AgentWorkflowRunRepository wfRepo = mock(AgentWorkflowRunRepository.class);
        when(wfRepo.findByOrganizationIdAndIdempotencyKey(any(), any())).thenReturn(Optional.empty());

        AgentOrchestrationService service = new AgentOrchestrationService(
                tenantContext, agentRepo, mock(DocumentRepository.class), orgRepo,
                mock(ReconciliationRunRepository.class), wfRepo, mock(AgentWorkflowStepRepository.class),
                mock(ReconciliationService.class), mock(AgentOrchestratorClient.class),
                mock(LiteLlmGatewayClient.class), mock(DoclingClient.class),
                mock(LangfuseTelemetryService.class), mock(AuditService.class), mock(JdbcTemplate.class));

        assertThatThrownBy(() -> service.startReconciliationWorkflow(
                userId,
                new AgentOrchestrationService.StartReconciliationWorkflowRequest(
                        agentId, UUID.randomUUID(), UUID.randomUUID(), "k1", null, null, null),
                "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasMessageContaining("only ACTIVE agents");
    }

    @Test
    void doesNotMarkWorkflowCompletedWhenRemoteLangGraphResumeFails() {
        UUID orgId = UUID.randomUUID();
        UUID reconId = UUID.randomUUID();
        UUID wfId = UUID.randomUUID();
        UUID reviewerId = UUID.randomUUID();

        AgentWorkflowRunEntity wf = new AgentWorkflowRunEntity();
        ReflectionTestUtils.setField(wf, "id", wfId);
        wf.setOrganizationId(orgId);
        wf.setReconciliationRunId(reconId);
        wf.setExecutionMode("LANGGRAPH_RUST");
        wf.setStatus("AWAITING_HUMAN_APPROVAL");

        AgentWorkflowRunRepository wfRepo = mock(AgentWorkflowRunRepository.class);
        when(wfRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId)).thenReturn(List.of(wf));
        when(wfRepo.save(any())).thenAnswer(invoc -> invoc.getArgument(0));

        AgentOrchestratorClient client = mock(AgentOrchestratorClient.class);
        when(client.isEnabled()).thenReturn(true);
        when(client.resumeReconciliationWorkflow(any()))
                .thenThrow(new IllegalStateException("Simulated orchestrator outage"));

        AgentOrchestrationService service = new AgentOrchestrationService(
                mock(TenantContextService.class), mock(AiAgentRepository.class), mock(DocumentRepository.class),
                mock(OrganizationRepository.class), mock(ReconciliationRunRepository.class),
                wfRepo, mock(AgentWorkflowStepRepository.class), mock(ReconciliationService.class),
                client, mock(LiteLlmGatewayClient.class), mock(DoclingClient.class),
                mock(LangfuseTelemetryService.class), mock(AuditService.class), mock(JdbcTemplate.class));

        service.resumeWorkflowsForReconciliation(orgId, reconId, reviewerId, "APPROVED", "Approved PO", "127.0.0.1");

        assertThat(wf.getStatus()).isEqualTo("RESUME_FAILED");
        assertThat(wf.getResumeStatus()).isEqualTo("RESUME_FAILED");
        assertThat(wf.getApprovalDecision()).isEqualTo("APPROVED");
        assertThat(wf.getCompletedAt()).isNull();
        assertThat(wf.getResumeAttempts()).isEqualTo(1);
    }

    private static DocumentEntity verifiedDoc(UUID id, UUID orgId, String type, String num, String vendor, String total) {
        DocumentEntity doc = new DocumentEntity();
        ReflectionTestUtils.setField(doc, "id", id);
        doc.setOrganizationId(orgId);
        doc.setDocumentType(type);
        doc.setDocumentNumber(num);
        doc.setVendorName(vendor);
        doc.setCurrency("INR");
        doc.setTotalAmount(new BigDecimal(total));
        doc.setTaxTotal(BigDecimal.ZERO);
        doc.setExtractionStatus("HUMAN_VERIFIED");
        doc.setMalwareScanStatus("CLEAN");
        doc.setStorageProvider("LEGACY_DB");
        doc.setStorageKey("org/test/" + num + ".pdf");
        doc.setFileContent(new byte[] {37, 80, 68, 70});
        doc.setLineItems(List.of(new LineItemDto("SKU-1", "Bolt", BigDecimal.TEN, BigDecimal.TEN, BigDecimal.ZERO)));
        return doc;
    }
}
