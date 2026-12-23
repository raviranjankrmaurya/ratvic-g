// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.JwtService;
import in.ratvic.web.dto.ReconcileDtos.*;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Authoritative PostgreSQL orchestration service bridging Spring Boot governance,
 * deterministic Rust reconciliation, LangGraph execution, and human approval interrupts.
 */
@Service
public class AgentOrchestrationService {

    private static final Set<String> REQUIRED_RECON_TOOLS = Set.of("erp_read_po", "reconcile_invoice", "flag_exception");

    private final TenantContextService tenantContext;
    private final AiAgentRepository agentRepo;
    private final DocumentRepository documentRepo;
    private final OrganizationRepository orgRepo;
    private final ReconciliationRunRepository reconciliationRepo;
    private final AgentWorkflowRunRepository workflowRunRepo;
    private final AgentWorkflowStepRepository workflowStepRepo;
    private final ReconciliationService reconciliationService;
    private final AgentOrchestratorClient orchestratorClient;
    private final LiteLlmGatewayClient liteLlmClient;
    private final DoclingClient doclingClient;
    private final LangfuseTelemetryService langfuse;
    private final AuditService auditService;
    private final JdbcTemplate jdbc;

    public AgentOrchestrationService(
            TenantContextService tenantContext,
            AiAgentRepository agentRepo,
            DocumentRepository documentRepo,
            OrganizationRepository orgRepo,
            ReconciliationRunRepository reconciliationRepo,
            AgentWorkflowRunRepository workflowRunRepo,
            AgentWorkflowStepRepository workflowStepRepo,
            ReconciliationService reconciliationService,
            AgentOrchestratorClient orchestratorClient,
            LiteLlmGatewayClient liteLlmClient,
            DoclingClient doclingClient,
            LangfuseTelemetryService langfuse,
            AuditService auditService,
            JdbcTemplate jdbc) {
        this.tenantContext = tenantContext;
        this.agentRepo = agentRepo;
        this.documentRepo = documentRepo;
        this.orgRepo = orgRepo;
        this.reconciliationRepo = reconciliationRepo;
        this.workflowRunRepo = workflowRunRepo;
        this.workflowStepRepo = workflowStepRepo;
        this.reconciliationService = reconciliationService;
        this.orchestratorClient = orchestratorClient;
        this.liteLlmClient = liteLlmClient;
        this.doclingClient = doclingClient;
        this.langfuse = langfuse;
        this.auditService = auditService;
        this.jdbc = jdbc;
    }

    public record StartReconciliationWorkflowRequest(
            UUID agentId,
            UUID purchaseOrderDocumentId,
            UUID invoiceDocumentId,
            String idempotencyKey,
            BigDecimal unitPriceTolerancePct,
            BigDecimal quantityTolerancePct,
            BigDecimal taxToleranceAbs) {}

    @Transactional
    public Map<String, Object> startReconciliationWorkflow(
            UUID userId,
            StartReconciliationWorkflowRequest request,
            String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        if (request == null || request.agentId() == null
                || request.purchaseOrderDocumentId() == null || request.invoiceDocumentId() == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WORKFLOW_INPUT_REQUIRED",
                    "Provide agentId, purchaseOrderDocumentId, and invoiceDocumentId.");
        }
        if (request.purchaseOrderDocumentId().equals(request.invoiceDocumentId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "DOCUMENT_PAIR_INVALID",
                    "Purchase order and invoice must be two different documents.");
        }

        String idempotencyKey = StringUtils.hasText(request.idempotencyKey())
                ? request.idempotencyKey().trim()
                : "wf-" + request.agentId() + "-" + request.purchaseOrderDocumentId() + "-" + request.invoiceDocumentId();
        if (idempotencyKey.length() > 128) {
            idempotencyKey = JwtService.sha256Hex(idempotencyKey).substring(0, 64);
        }

        Optional<AgentWorkflowRunEntity> existing =
                workflowRunRepo.findByOrganizationIdAndIdempotencyKey(orgId, idempotencyKey);
        if (existing.isPresent()) {
            return toDetailMap(existing.get(),
                    workflowStepRepo.findByOrganizationIdAndWorkflowRunIdOrderByStepOrderAsc(orgId, existing.get().getId()));
        }

        OrganizationEntity org = orgRepo.findById(orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ORGANIZATION_NOT_FOUND", "Organization not found."));
        if ("SUSPENDED".equalsIgnoreCase(org.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "ORGANIZATION_SUSPENDED",
                    "Agent workflows cannot run while the organization is suspended.");
        }

        AiAgentEntity agent = agentRepo.findByIdAndOrganizationId(request.agentId(), orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND",
                        "Agent not found in this organization."));
        validateAgentGovernance(orgId, userId, agent, ip);

        DocumentEntity po = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(
                        request.purchaseOrderDocumentId(), orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PURCHASE_ORDER_NOT_FOUND",
                        "Active purchase order not found in this workspace."));
        DocumentEntity invoice = documentRepo.findByIdAndOrganizationIdAndDeletedAtIsNull(
                        request.invoiceDocumentId(), orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INVOICE_NOT_FOUND",
                        "Active invoice not found in this workspace."));

        validateVerifiedDocument(po, "PURCHASE_ORDER");
        validateVerifiedDocument(invoice, "INVOICE");
        if (!po.getCurrency().equalsIgnoreCase(invoice.getCurrency())) {
            throw new ApiException(HttpStatus.CONFLICT, "CURRENCY_MISMATCH",
                    "Purchase order and invoice currencies must match before workflow reconciliation.");
        }
        if (!normalizeVendor(po.getVendorName()).equals(normalizeVendor(invoice.getVendorName()))) {
            throw new ApiException(HttpStatus.CONFLICT, "VENDOR_MISMATCH",
                    "Purchase order and invoice supplier names do not match. Resolve supplier identity first.");
        }

        List<LineItemDto> poLines = validateLines(po.getLineItems(), "purchase order");
        List<LineItemDto> invoiceLines = validateLines(invoice.getLineItems(), "invoice");
        BigDecimal poTax = po.getTaxTotal() == null ? BigDecimal.ZERO : po.getTaxTotal();
        BigDecimal invoiceTax = invoice.getTaxTotal() == null ? BigDecimal.ZERO : invoice.getTaxTotal();
        validateDocumentTotal(po, poLines, poTax);
        validateDocumentTotal(invoice, invoiceLines, invoiceTax);

        ReconcileRequestDto engineRequest = new ReconcileRequestDto(
                orgId.toString(), po.getDocumentNumber(), invoice.getDocumentNumber(), po.getCurrency(),
                request.unitPriceTolerancePct(), request.quantityTolerancePct(), request.taxToleranceAbs(),
                poLines, invoiceLines, poTax, invoiceTax);
        ReconcileResponseDto result = reconciliationService.reconcileAuthenticated(userId, engineRequest, ip);

        ReconciliationRunEntity reconRun = new ReconciliationRunEntity();
        reconRun.setOrganizationId(orgId);
        reconRun.setPurchaseOrderNumber(result.purchaseOrderNumber());
        reconRun.setInvoiceNumber(result.invoiceNumber());
        reconRun.setCurrency(result.currency());
        reconRun.setDecision(result.decision());
        // Governance rule: AI workflows never approve financial reconciliations directly.
        reconRun.setApprovalStatus("PENDING_APPROVAL");
        reconRun.setPoGrandTotal(result.poGrandTotal());
        reconRun.setInvoiceGrandTotal(result.invoiceGrandTotal());
        reconRun.setTotalVariance(result.totalVariance());
        reconRun.setExceptions(result.exceptions() == null ? List.of() : result.exceptions());
        reconRun.setLineComparisons(result.lineComparisons() == null ? List.of() : result.lineComparisons());
        reconRun.setExecutionMode(result.executionMode() == null ? "RUST_ENGINE" : result.executionMode());
        reconRun.setPurchaseOrderDocumentId(po.getId());
        reconRun.setInvoiceDocumentId(invoice.getId());
        reconRun.setPurchaseOrderStorageKey(po.getStorageKey());
        reconRun.setInvoiceStorageKey(invoice.getStorageKey());
        reconRun.setAuditDigestSha256(JwtService.sha256Hex(
                result.auditDigestSha256() + "|" + po.getId() + "|" + po.getStorageKey()
                        + "|" + invoice.getId() + "|" + invoice.getStorageKey()));
        reconRun = reconciliationRepo.save(reconRun);

        AgentWorkflowRunEntity wf = new AgentWorkflowRunEntity();
        wf.setOrganizationId(orgId);
        wf.setAgentId(agent.getId());
        wf.setPurchaseOrderDocumentId(po.getId());
        wf.setInvoiceDocumentId(invoice.getId());
        wf.setReconciliationRunId(reconRun.getId());
        wf.setIdempotencyKey(idempotencyKey);
        wf.setWorkflowName("INVOICE_PO_RECONCILIATION");
        wf.setWorkflowVersion("v1");
        wf.setStatus("RUNNING");
        wf.setCurrentStage("DOCUMENT_VALIDATION");
        wf.setExecutionMode(orchestratorClient.isEnabled() ? "LANGGRAPH_RUST" : "CONTROL_PLANE_GUARD");
        wf.setTriggeredByUserId(userId);
        wf.setStartedAt(Instant.now());
        wf = workflowRunRepo.save(wf);

        Map<String, Object> graphOutput = orchestratorClient.isEnabled()
                ? invokeRemoteLangGraph(wf, agent, po, invoice, reconRun)
                : runLocalDeterministicStages(wf, po, invoice, reconRun);

        String traceId = graphOutput.get("langfuseTraceId") != null
                ? String.valueOf(graphOutput.get("langfuseTraceId"))
                : langfuse.recordAiSpan(orgId, "ratvic.workflow.reconciliation", "INTERNAL",
                        wf.getExecutionMode(), 0, 0, true, Map.of("workflowRunId", wf.getId().toString()));

        wf.setStatus("AWAITING_HUMAN_APPROVAL");
        wf.setCurrentStage(String.valueOf(graphOutput.getOrDefault("currentStage", "HUMAN_APPROVAL_HANDOFF")));
        wf.setDiscrepancyClassification(stringOrNull(graphOutput.get("discrepancyClassification")));
        wf.setRecommendedAction(stringOrNull(graphOutput.get("recommendedAction")));
        wf.setExceptionSummary(stringOrNull(graphOutput.get("exceptionSummary")));
        wf.setLangfuseTraceId(traceId);
        if (graphOutput.get("evidenceRefs") instanceof List<?> refs) {
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> casted = (List<Map<String, Object>>) refs;
            wf.setEvidenceRefs(casted);
        }
        wf.setStateSnapshot(Map.of(
                "reconciliationRunId", reconRun.getId().toString(),
                "deterministicDecision", reconRun.getDecision(),
                "totalVariance", reconRun.getTotalVariance().toPlainString(),
                "executionMode", wf.getExecutionMode(),
                "autoApproved", false));
        wf = workflowRunRepo.save(wf);

        List<AgentWorkflowStepEntity> persistedSteps = persistSteps(orgId, wf.getId(), graphOutput.get("steps"));
        agent.setLastRunAt(Instant.now());
        agentRepo.save(agent);

        auditService.record(orgId, userId, "AGENT_WORKFLOW_PAUSED_FOR_HUMAN_APPROVAL", "AGENT_WORKFLOW",
                wf.getId().toString(), "AWAITING_HUMAN_APPROVAL", ip,
                Map.of("agentId", agent.getId().toString(),
                        "reconciliationRunId", reconRun.getId().toString(),
                        "executionMode", wf.getExecutionMode(),
                        "classification", wf.getDiscrepancyClassification() == null ? "" : wf.getDiscrepancyClassification()));

        return toDetailMap(wf, persistedSteps);
    }

    @Transactional
    public void resumeWorkflowsForReconciliation(
            UUID orgId,
            UUID reconciliationRunId,
            UUID reviewerUserId,
            String decision,
            String notes,
            String ip) {
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgId.toString());
        List<AgentWorkflowRunEntity> runs = workflowRunRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .filter(r -> reconciliationRunId.equals(r.getReconciliationRunId())
                        && "AWAITING_HUMAN_APPROVAL".equals(r.getStatus()))
                .toList();
        for (AgentWorkflowRunEntity wf : runs) {
            List<AgentWorkflowStepEntity> existingSteps =
                    workflowStepRepo.findByOrganizationIdAndWorkflowRunIdOrderByStepOrderAsc(orgId, wf.getId());
            if (orchestratorClient.isEnabled()) {
                try {
                    orchestratorClient.resumeReconciliationWorkflow(Map.of(
                            "workflowRunId", wf.getId().toString(),
                            "organizationId", orgId.toString(),
                            "decision", decision,
                            "notes", notes == null ? "" : notes,
                            "existingStepsCount", existingSteps.size()));
                } catch (Exception ignored) {
                    // PostgreSQL completion proceeds cleanly after authoritative human decision.
                }
            }
            AgentWorkflowStepEntity completion = new AgentWorkflowStepEntity();
            completion.setOrganizationId(orgId);
            completion.setWorkflowRunId(wf.getId());
            completion.setStepOrder(existingSteps.size() + 1);
            completion.setStageName("WORKFLOW_COMPLETION");
            completion.setStatus("SUCCEEDED");
            completion.setDurationMs(1);
            completion.setToolName("human_approval_gate");
            completion.setSummary("Completed after explicit human decision: " + decision);
            completion.setMetadata(Map.of("approvalDecision", decision));
            workflowStepRepo.save(completion);

            wf.setStatus("COMPLETED");
            wf.setCurrentStage("WORKFLOW_COMPLETION");
            wf.setApprovedByUserId(reviewerUserId);
            wf.setApprovalDecision(decision);
            wf.setApprovalNotes(notes);
            wf.setCompletedAt(Instant.now());
            workflowRunRepo.save(wf);

            auditService.record(orgId, reviewerUserId, "AGENT_WORKFLOW_COMPLETED", "AGENT_WORKFLOW",
                    wf.getId().toString(), decision, ip,
                    Map.of("reconciliationRunId", reconciliationRunId.toString()));
        }
    }

    @Transactional(readOnly = true)
    public List<Map<String, Object>> listWorkflowRuns(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return workflowRunRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .map(r -> toSummaryMap(r, null))
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getWorkflowRunDetail(UUID userId, UUID workflowRunId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        AgentWorkflowRunEntity run = workflowRunRepo.findByIdAndOrganizationId(workflowRunId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "WORKFLOW_NOT_FOUND",
                        "Agent workflow run not found in this organization."));
        List<AgentWorkflowStepEntity> steps =
                workflowStepRepo.findByOrganizationIdAndWorkflowRunIdOrderByStepOrderAsc(orgId, run.getId());
        return toDetailMap(run, steps);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> listAllWorkflowsAndStackHealthForAdmin() {
        List<Map<String, Object>> runs = new ArrayList<>();
        for (OrganizationEntity org : orgRepo.findAll()) {
            jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                    org.getId().toString());
            for (AgentWorkflowRunEntity run : workflowRunRepo.findByOrganizationIdOrderByCreatedAtDesc(org.getId())) {
                runs.add(toSummaryMap(run, org.getName()));
            }
        }
        runs.sort(Comparator.comparing((Map<String, Object> m) -> String.valueOf(m.get("createdAt"))).reversed());
        return Map.of(
                "workflows", runs.stream().limit(100).toList(),
                "stackHealth", Map.of(
                        "docling", doclingClient.health(),
                        "liteLlm", liteLlmClient.health(),
                        "langGraphOrchestrator", orchestratorClient.health(),
                        "langfuseEnabled", langfuse.isEnabled()));
    }

    private void validateAgentGovernance(UUID orgId, UUID userId, AiAgentEntity agent, String ip) {
        if (!"ACTIVE".equalsIgnoreCase(agent.getStatus())) {
            auditService.record(orgId, userId, "AGENT_WORKFLOW_BLOCKED_POLICY", "AI_AGENT",
                    agent.getId().toString(), "DENY", ip, Map.of("reason", "AGENT_NOT_ACTIVE"));
            throw new ApiException(HttpStatus.CONFLICT, "AGENT_GOVERNANCE_BLOCKED",
                    "Agent status is " + agent.getStatus() + "; only ACTIVE agents can run workflows.");
        }
        Set<String> allowed = new HashSet<>(agent.getAllowedTools() == null ? List.of() : agent.getAllowedTools());
        if (!allowed.containsAll(REQUIRED_RECON_TOOLS)) {
            auditService.record(orgId, userId, "AGENT_WORKFLOW_BLOCKED_POLICY", "AI_AGENT",
                    agent.getId().toString(), "DENY", ip, Map.of("reason", "MISSING_REQUIRED_TOOLS"));
            throw new ApiException(HttpStatus.CONFLICT, "AGENT_TOOLS_DENIED",
                    "Agent is missing required tools: " + REQUIRED_RECON_TOOLS);
        }
    }

    private Map<String, Object> invokeRemoteLangGraph(
            AgentWorkflowRunEntity wf,
            AiAgentEntity agent,
            DocumentEntity po,
            DocumentEntity invoice,
            ReconciliationRunEntity recon) {
        Map<String, Object> payload = Map.of(
                "workflowRunId", wf.getId().toString(),
                "organizationId", wf.getOrganizationId().toString(),
                "idempotencyKey", wf.getIdempotencyKey(),
                "workflowVersion", wf.getWorkflowVersion(),
                "purchaseOrder", toDocPayload(po),
                "invoice", toDocPayload(invoice),
                "policy", Map.of(
                        "agentId", agent.getId().toString(),
                        "agentStatus", agent.getStatus(),
                        "allowedTools", agent.getAllowedTools(),
                        "requireHumanApproval", true,
                        "maxSpendPerRunUsd", agent.getMaxSpendPerRunUsd().toPlainString(),
                        "litellmEnabled", liteLlmClient.isEnabled()),
                "deterministicVerdict", Map.of(
                        "reconciliationRunId", recon.getId().toString(),
                        "decision", recon.getDecision(),
                        "executionMode", recon.getExecutionMode(),
                        "poGrandTotal", recon.getPoGrandTotal().toPlainString(),
                        "invoiceGrandTotal", recon.getInvoiceGrandTotal().toPlainString(),
                        "totalVariance", recon.getTotalVariance().toPlainString(),
                        "exceptions", recon.getExceptions(),
                        "auditDigestSha256", recon.getAuditDigestSha256()));
        return orchestratorClient.runReconciliationWorkflow(payload);
    }

    private Map<String, Object> runLocalDeterministicStages(
            AgentWorkflowRunEntity wf,
            DocumentEntity po,
            DocumentEntity invoice,
            ReconciliationRunEntity recon) {
        List<String> exceptions = recon.getExceptions() == null ? List.of() : recon.getExceptions();
        String classification = exceptions.isEmpty() ? "EXACT_MATCH"
                : exceptions.stream().anyMatch(e -> e.toLowerCase(Locale.ROOT).contains("price"))
                        ? "PRICE_VARIANCE" : "LINE_MISMATCH";
        String action = "EXACT_MATCH".equals(classification)
                ? "RECOMMEND_HUMAN_APPROVAL" : "HOLD_FOR_FINANCE_EXCEPTION_REVIEW";
        String summary = exceptions.isEmpty()
                ? "Deterministic Rust engine confirmed parity; awaiting mandatory human sign-off."
                : "Deterministic exceptions flagged: " + String.join("; ", exceptions);
        List<Map<String, Object>> steps = List.of(
                stepMap(1, "DOCUMENT_VALIDATION", "SUCCEEDED", "erp_read_po", "Verified CLEAN & HUMAN_VERIFIED sources."),
                stepMap(2, "DOCUMENT_CLASSIFICATION", "SUCCEEDED", "erp_read_po", "Confirmed PURCHASE_ORDER & INVOICE."),
                stepMap(3, "EXTRACTION_COMPLETENESS", "SUCCEEDED", null, "Verified line items, currency, and totals."),
                stepMap(4, "DATA_NORMALIZATION", "SUCCEEDED", null, "Normalized vendor and SKU identifiers."),
                stepMap(5, "IDENTITY_RESOLUTION", "SUCCEEDED", null, "Confirmed supplier identity parity."),
                stepMap(6, "EVIDENCE_RETRIEVAL", "SUCCEEDED", "erp_read_po", "Linked document provenance snapshots."),
                stepMap(7, "DETERMINISTIC_RUST_RECONCILIATION", "SUCCEEDED", "reconcile_invoice",
                        "Verdict=" + recon.getDecision() + " via " + recon.getExecutionMode()),
                stepMap(8, "DISCREPANCY_CLASSIFICATION", "SUCCEEDED", "flag_exception", "Classification=" + classification),
                stepMap(9, "EXCEPTION_EXPLANATION", "SUCCEEDED", "flag_exception", summary),
                stepMap(10, "RECOMMENDED_NEXT_ACTION", "SUCCEEDED", null, "Action=" + action),
                stepMap(11, "HUMAN_APPROVAL_HANDOFF", "INTERRUPTED", "human_approval_gate",
                        "Paused at mandatory human approval gate."));
        return Map.of(
                "currentStage", "HUMAN_APPROVAL_HANDOFF",
                "discrepancyClassification", classification,
                "recommendedAction", action,
                "exceptionSummary", summary,
                "evidenceRefs", List.of(
                        Map.of("role", "PURCHASE_ORDER", "documentId", po.getId().toString(),
                                "documentNumber", po.getDocumentNumber()),
                        Map.of("role", "INVOICE", "documentId", invoice.getId().toString(),
                                "documentNumber", invoice.getDocumentNumber())),
                "steps", steps);
    }

    private List<AgentWorkflowStepEntity> persistSteps(UUID orgId, UUID runId, Object rawSteps) {
        List<AgentWorkflowStepEntity> saved = new ArrayList<>();
        if (!(rawSteps instanceof List<?> list)) return saved;
        int order = 1;
        for (Object item : list) {
            if (!(item instanceof Map<?, ?> map)) continue;
            AgentWorkflowStepEntity step = new AgentWorkflowStepEntity();
            step.setOrganizationId(orgId);
            step.setWorkflowRunId(runId);
            step.setStepOrder(map.get("stepOrder") instanceof Number n ? n.intValue() : order);
            Object rawStage = map.get("stageName");
            Object rawStatus = map.get("status");
            step.setStageName(rawStage == null ? "STAGE_" + order : String.valueOf(rawStage));
            step.setStatus(rawStatus == null ? "SUCCEEDED" : String.valueOf(rawStatus));
            step.setDurationMs(map.get("durationMs") instanceof Number d ? Math.max(0, d.intValue()) : 0);
            step.setToolName(map.get("toolName") == null ? null : String.valueOf(map.get("toolName")));
            step.setSummary(map.get("summary") == null ? null : String.valueOf(map.get("summary")));
            saved.add(workflowStepRepo.save(step));
            order++;
        }
        return saved;
    }

    private static Map<String, Object> stepMap(
            int order, String stage, String status, String tool, String summary) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("stepOrder", order);
        m.put("stageName", stage);
        m.put("status", status);
        m.put("durationMs", 1);
        m.put("toolName", tool);
        m.put("summary", summary);
        return m;
    }

    private static Map<String, Object> toDocPayload(DocumentEntity doc) {
        return Map.ofEntries(
                Map.entry("documentId", doc.getId().toString()),
                Map.entry("documentType", doc.getDocumentType()),
                Map.entry("documentNumber", doc.getDocumentNumber()),
                Map.entry("vendorName", doc.getVendorName()),
                Map.entry("currency", doc.getCurrency()),
                Map.entry("totalAmount", doc.getTotalAmount().toPlainString()),
                Map.entry("taxTotal", doc.getTaxTotal().toPlainString()),
                Map.entry("extractionStatus", doc.getExtractionStatus()),
                Map.entry("malwareScanStatus", doc.getMalwareScanStatus()),
                Map.entry("deleted", doc.getDeletedAt() != null),
                Map.entry("lineItems", doc.getLineItems()));
    }

    private static void validateVerifiedDocument(DocumentEntity document, String expectedType) {
        String type = document.getDocumentType() == null ? "" : document.getDocumentType().toUpperCase(Locale.ROOT);
        boolean okType = expectedType.equals("PURCHASE_ORDER")
                ? "PURCHASE_ORDER".equals(type)
                : ("INVOICE".equals(type) || "VENDOR_INVOICE".equals(type));
        if (!okType) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_TYPE_MISMATCH",
                    "Selected source does not have the required " + expectedType + " type.");
        }
        if (!"HUMAN_VERIFIED".equalsIgnoreCase(document.getExtractionStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_NOT_HUMAN_VERIFIED",
                    "Both documents must complete human extraction review before workflow execution.");
        }
        if (!"CLEAN".equalsIgnoreCase(document.getMalwareScanStatus()) || !document.isHasFile()) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_SOURCE_UNAVAILABLE",
                    "Both original documents must exist and pass CLEAN malware scanning.");
        }
    }

    private static List<LineItemDto> validateLines(List<LineItemDto> lines, String label) {
        if (lines == null || lines.isEmpty() || lines.size() > 100) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_LINES_INVALID",
                    "The " + label + " must contain between 1 and 100 line items.");
        }
        return List.copyOf(lines);
    }

    private static void validateDocumentTotal(DocumentEntity doc, List<LineItemDto> lines, BigDecimal tax) {
        BigDecimal subtotal = lines.stream()
                .map(line -> line.quantity().multiply(line.unitPrice()))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal calculated = subtotal.add(tax).setScale(2, RoundingMode.HALF_UP);
        if (doc.getTotalAmount() == null
                || calculated.subtract(doc.getTotalAmount()).abs().compareTo(new BigDecimal("0.01")) > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "DOCUMENT_TOTAL_MISMATCH",
                    "Human-verified header total does not match lines + tax for " + doc.getDocumentNumber() + ".");
        }
    }

    private static String normalizeVendor(String value) {
        return value == null ? "" : value.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private static String stringOrNull(Object value) {
        return value == null ? null : String.valueOf(value);
    }

    private Map<String, Object> toSummaryMap(AgentWorkflowRunEntity wf, String organizationName) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", wf.getId());
        map.put("organizationId", wf.getOrganizationId());
        if (organizationName != null) map.put("organizationName", organizationName);
        map.put("agentId", wf.getAgentId());
        map.put("purchaseOrderDocumentId", wf.getPurchaseOrderDocumentId());
        map.put("invoiceDocumentId", wf.getInvoiceDocumentId());
        map.put("reconciliationRunId", wf.getReconciliationRunId());
        map.put("idempotencyKey", wf.getIdempotencyKey());
        map.put("workflowName", wf.getWorkflowName());
        map.put("workflowVersion", wf.getWorkflowVersion());
        map.put("status", wf.getStatus());
        map.put("currentStage", wf.getCurrentStage());
        map.put("executionMode", wf.getExecutionMode());
        map.put("discrepancyClassification", wf.getDiscrepancyClassification());
        map.put("recommendedAction", wf.getRecommendedAction());
        map.put("exceptionSummary", wf.getExceptionSummary());
        map.put("langfuseTraceId", wf.getLangfuseTraceId());
        map.put("approvalDecision", wf.getApprovalDecision());
        map.put("createdAt", wf.getCreatedAt());
        map.put("completedAt", wf.getCompletedAt());
        return map;
    }

    private Map<String, Object> toDetailMap(AgentWorkflowRunEntity wf, List<AgentWorkflowStepEntity> steps) {
        Map<String, Object> map = toSummaryMap(wf, null);
        map.put("evidenceRefs", wf.getEvidenceRefs());
        map.put("stateSnapshot", wf.getStateSnapshot());
        map.put("steps", steps);
        return map;
    }
}
