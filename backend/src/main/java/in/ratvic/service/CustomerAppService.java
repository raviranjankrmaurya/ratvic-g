package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.dto.ReconcileDtos.*;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustomerAppService {

    private final TenantContextService tenantContext;
    private final AiAgentRepository agentRepo;
    private final AutomationRepository automationRepo;
    private final IntegrationRepository integrationRepo;
    private final DocumentRepository documentRepo;
    private final ReconciliationRunRepository reconciliationRepo;
    private final OrganizationRepository orgRepo;
    private final OrganizationMemberRepository memberRepo;
    private final UserRepository userRepo;
    private final AuditLogRepository auditLogRepo;
    private final ReconciliationService reconciliationService;
    private final RustEngineClient rustEngineClient;
    private final AuditService auditService;

    public CustomerAppService(
            TenantContextService tenantContext,
            AiAgentRepository agentRepo,
            AutomationRepository automationRepo,
            IntegrationRepository integrationRepo,
            DocumentRepository documentRepo,
            ReconciliationRunRepository reconciliationRepo,
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            UserRepository userRepo,
            AuditLogRepository auditLogRepo,
            ReconciliationService reconciliationService,
            RustEngineClient rustEngineClient,
            AuditService auditService) {
        this.tenantContext = tenantContext;
        this.agentRepo = agentRepo;
        this.automationRepo = automationRepo;
        this.integrationRepo = integrationRepo;
        this.documentRepo = documentRepo;
        this.reconciliationRepo = reconciliationRepo;
        this.orgRepo = orgRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
        this.auditLogRepo = auditLogRepo;
        this.reconciliationService = reconciliationService;
        this.rustEngineClient = rustEngineClient;
        this.auditService = auditService;
    }

    @Transactional
    public Map<String, Object> getOverview(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return Map.of(
                "activeAgents", agentRepo.countByOrganizationIdAndStatus(orgId, "ACTIVE"),
                "connectedIntegrations", integrationRepo.countByOrganizationIdAndStatus(orgId, "CONNECTED"),
                "documentsProcessed", documentRepo.countByOrganizationId(orgId),
                "pendingApprovals", reconciliationRepo.countByOrganizationIdAndApprovalStatus(orgId, "PENDING_APPROVAL"),
                "autoClearedReconciliations", reconciliationRepo.countByOrganizationIdAndApprovalStatus(orgId, "AUTO_CLEARED"),
                "heldReconciliations", reconciliationRepo.countByOrganizationIdAndApprovalStatus(orgId, "PENDING_APPROVAL")
        );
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
        org = orgRepo.save(org);

        String role = memberRepo.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("OWNER");
        auditService.record(orgId, userId, "ORGANIZATION_UPDATED", "ORGANIZATION", orgId.toString(),
                "SUCCESS", ip, Map.of("name", org.getName()));
        return tenantContext.toOrgMap(org, role);
    }

    @Transactional
    public List<AiAgentEntity> listAgents(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return agentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public AiAgentEntity createAgent(UUID userId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        AiAgentEntity agent = new AiAgentEntity();
        agent.setOrganizationId(orgId);
        agent.setName(String.valueOf(body.getOrDefault("name", "Enterprise Agent")));
        agent.setPurpose(String.valueOf(body.getOrDefault("purpose", "Operational automation")));
        agent.setModelProvider(String.valueOf(body.getOrDefault("modelProvider", "Spring AI Gateway")));
        agent.setRequireHumanApproval(Boolean.parseBoolean(String.valueOf(body.getOrDefault("requireHumanApproval", "true"))));
        Object toolsObj = body.get("allowedTools");
        if (toolsObj instanceof List<?> list) {
            agent.setAllowedTools(list.stream().map(String::valueOf).toList());
        }
        Object spendObj = body.get("maxSpendPerRunUsd");
        if (spendObj != null) {
            agent.setMaxSpendPerRunUsd(new BigDecimal(String.valueOf(spendObj)));
        }
        agent = agentRepo.save(agent);
        auditService.record(orgId, userId, "AGENT_CREATED", "AI_AGENT", agent.getId().toString(), "SUCCESS", ip,
                Map.of("orgId", orgId.toString(), "name", agent.getName()));
        return agent;
    }

    @Transactional
    public AiAgentEntity updateAgentStatus(UUID userId, UUID agentId, String status, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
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
                    "DENY", ip, Map.of("tool", requestedTool));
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
        AutomationEntity a = new AutomationEntity();
        a.setOrganizationId(orgId);
        a.setName(String.valueOf(body.getOrDefault("name", "Automated Workflow")));
        a.setTriggerType(String.valueOf(body.getOrDefault("triggerType", "WEBHOOK")));
        a.setTargetSystem(String.valueOf(body.getOrDefault("targetSystem", "ERP")));
        a.setEnabled(true);
        return automationRepo.save(a);
    }

    @Transactional
    public AutomationEntity toggleAutomation(UUID userId, UUID id) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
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
        IntegrationEntity conn = new IntegrationEntity();
        conn.setOrganizationId(orgId);
        conn.setProvider(String.valueOf(body.getOrDefault("provider", "Custom ERP")));
        conn.setCategory(String.valueOf(body.getOrDefault("category", "ERP")));
        conn.setEndpointUrl(body.get("endpointUrl") != null ? String.valueOf(body.get("endpointUrl")) : null);
        conn.setStatus("CONNECTED");
        conn.setLastSyncedAt(Instant.now());
        return integrationRepo.save(conn);
    }

    @Transactional
    public IntegrationEntity syncIntegration(UUID userId, UUID id) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        IntegrationEntity conn = integrationRepo.findByIdAndOrganizationId(id, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "INTEGRATION_NOT_FOUND", "Integration not found."));
        conn.setLastSyncedAt(Instant.now());
        conn.setStatus("CONNECTED");
        return integrationRepo.save(conn);
    }

    @Transactional
    public List<DocumentEntity> listDocuments(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return documentRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public Map<String, Object> getAnalytics(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        List<ReconciliationRunEntity> runs = reconciliationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
        long totalRuns = runs.size();
        long autoCleared = runs.stream().filter(r -> "AUTO_CLEARED".equals(r.getApprovalStatus())).count();
        long pending = runs.stream().filter(r -> "PENDING_APPROVAL".equals(r.getApprovalStatus())).count();
        long approved = runs.stream().filter(r -> "APPROVED".equals(r.getApprovalStatus())).count();
        long rejected = runs.stream().filter(r -> "REJECTED".equals(r.getApprovalStatus())).count();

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

        Map<String, Object> analytics = new LinkedHashMap<>();
        analytics.put("totalRuns", totalRuns);
        analytics.put("autoClearedRuns", autoCleared);
        analytics.put("pendingApprovals", pending);
        analytics.put("approvedRuns", approved);
        analytics.put("rejectedRuns", rejected);
        analytics.put("totalReconciledPoValue", totalPoValue);
        analytics.put("totalReconciledInvoiceValue", totalInvValue);
        analytics.put("totalAbsoluteVariance", totalAbsVariance);
        analytics.put("autoClearanceRatePct", autoClearanceRatePct);
        analytics.put("documentsCount", documentRepo.countByOrganizationId(orgId));
        analytics.put("activeAgentsCount", agentRepo.countByOrganizationIdAndStatus(orgId, "ACTIVE"));
        analytics.put("enabledAutomationsCount", automationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId).stream()
                .filter(AutomationEntity::isEnabled).count());
        return analytics;
    }

    @Transactional
    public DocumentEntity createDocument(UUID userId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        DocumentEntity doc = new DocumentEntity();
        doc.setOrganizationId(orgId);
        doc.setDocumentType(String.valueOf(body.getOrDefault("documentType", "VENDOR_INVOICE")));
        doc.setDocumentNumber(String.valueOf(body.getOrDefault("documentNumber", "DOC-" + System.currentTimeMillis())));
        doc.setVendorName(String.valueOf(body.getOrDefault("vendorName", "Vendor Corp")));
        doc.setCurrency(String.valueOf(body.getOrDefault("currency", "INR")));

        List<LineItemDto> parsedLines = new ArrayList<>();
        Object rawLines = body.get("lineItems");
        if (rawLines instanceof List<?> list) {
            for (Object itemObj : list) {
                if (itemObj instanceof Map<?, ?> m) {
                    String skuVal = m.get("sku") != null ? String.valueOf(m.get("sku")) : "SKU-1";
                    String descVal = m.get("description") != null ? String.valueOf(m.get("description")) : skuVal;
                    BigDecimal qtyVal = m.get("quantity") != null ? new BigDecimal(String.valueOf(m.get("quantity"))) : BigDecimal.ONE;
                    BigDecimal priceVal = m.get("unitPrice") != null ? new BigDecimal(String.valueOf(m.get("unitPrice"))) : BigDecimal.ZERO;
                    BigDecimal taxVal = m.get("taxRatePct") != null ? new BigDecimal(String.valueOf(m.get("taxRatePct"))) : null;
                    parsedLines.add(new LineItemDto(skuVal, descVal, qtyVal, priceVal, taxVal));
                }
            }
        }
        doc.setLineItems(parsedLines);

        if (body.get("totalAmount") != null) {
            doc.setTotalAmount(new BigDecimal(String.valueOf(body.get("totalAmount"))));
        } else if (!parsedLines.isEmpty()) {
            BigDecimal computed = parsedLines.stream()
                    .map(l -> l.quantity().multiply(l.unitPrice()))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            doc.setTotalAmount(computed);
        } else {
            doc.setTotalAmount(BigDecimal.ZERO);
        }

        doc.setExtractionStatus("EXTRACTED");
        doc.setStorageKey("org/" + orgId + "/docs/" + UUID.randomUUID() + ".json");
        doc.setCreatedByUserId(userId);
        doc = documentRepo.save(doc);
        auditService.record(orgId, userId, "DOCUMENT_INGESTED", "DOCUMENT", doc.getId().toString(),
                "SUCCESS", ip, Map.of("documentNumber", doc.getDocumentNumber(), "lineCount", parsedLines.size()));
        return doc;
    }

    @Transactional
    public DocumentEntity updateDocument(UUID userId, UUID docId, Map<String, Object> body, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        String memberRole = memberRepo.findByOrganizationIdAndUserId(orgId, userId)
                .map(OrganizationMemberEntity::getMemberRole)
                .orElse("MEMBER");
        if ("VIEWER".equalsIgnoreCase(memberRole)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "INSUFFICIENT_ORG_ROLE",
                    "Viewers cannot modify extracted document records.");
        }

        DocumentEntity doc = documentRepo.findByIdAndOrganizationId(docId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DOCUMENT_NOT_FOUND",
                        "Document not found in your organization."));

        if (body.get("documentType") != null && !String.valueOf(body.get("documentType")).isBlank()) {
            doc.setDocumentType(String.valueOf(body.get("documentType")).trim());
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
        if (body.get("extractionStatus") != null && !String.valueOf(body.get("extractionStatus")).isBlank()) {
            doc.setExtractionStatus(String.valueOf(body.get("extractionStatus")).trim());
        }

        if (body.get("lineItems") instanceof List<?> list) {
            List<LineItemDto> updatedLines = new ArrayList<>();
            for (Object itemObj : list) {
                if (itemObj instanceof Map<?, ?> m) {
                    String skuVal = m.get("sku") != null ? String.valueOf(m.get("sku")) : "SKU-1";
                    String descVal = m.get("description") != null ? String.valueOf(m.get("description")) : skuVal;
                    BigDecimal qtyVal = m.get("quantity") != null ? new BigDecimal(String.valueOf(m.get("quantity"))) : BigDecimal.ONE;
                    BigDecimal priceVal = m.get("unitPrice") != null ? new BigDecimal(String.valueOf(m.get("unitPrice"))) : BigDecimal.ZERO;
                    BigDecimal taxVal = m.get("taxRatePct") != null ? new BigDecimal(String.valueOf(m.get("taxRatePct"))) : null;
                    updatedLines.add(new LineItemDto(skuVal, descVal, qtyVal, priceVal, taxVal));
                }
            }
            doc.setLineItems(updatedLines);
            if (body.get("totalAmount") == null && !updatedLines.isEmpty()) {
                BigDecimal computed = updatedLines.stream()
                        .map(l -> l.quantity().multiply(l.unitPrice()))
                        .reduce(BigDecimal.ZERO, BigDecimal::add);
                doc.setTotalAmount(computed);
            }
        }
        if (body.get("totalAmount") != null) {
            doc.setTotalAmount(new BigDecimal(String.valueOf(body.get("totalAmount"))));
        }

        doc = documentRepo.save(doc);
        auditService.record(orgId, userId, "DOCUMENT_UPDATED", "DOCUMENT", doc.getId().toString(),
                "SUCCESS", ip, Map.of("documentNumber", doc.getDocumentNumber(), "vendorName", doc.getVendorName()));
        return doc;
    }

    @Transactional
    public List<ReconciliationRunEntity> listReconciliations(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return reconciliationRepo.findByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public ReconciliationRunEntity runAndPersistReconciliation(UUID userId, ReconcileRequestDto req, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        ReconcileResponseDto res = reconciliationService.reconcilePreview(req);

        ReconciliationRunEntity run = new ReconciliationRunEntity();
        run.setOrganizationId(orgId);
        run.setPurchaseOrderNumber(res.purchaseOrderNumber());
        run.setInvoiceNumber(res.invoiceNumber());
        run.setCurrency(res.currency());
        run.setDecision(res.decision());
        run.setApprovalStatus("AUTO_APPROVE".equals(res.decision()) ? "AUTO_CLEARED" : "PENDING_APPROVAL");
        run.setPoGrandTotal(res.poGrandTotal());
        run.setInvoiceGrandTotal(res.invoiceGrandTotal());
        run.setTotalVariance(res.totalVariance());
        run.setExceptions(res.exceptions() == null ? List.of() : res.exceptions());
        run.setLineComparisons(res.lineComparisons() == null ? List.of() : res.lineComparisons());
        run.setAuditDigestSha256(res.auditDigestSha256());

        run = reconciliationRepo.save(run);
        auditService.record(orgId, userId, "RECONCILIATION_RUN_SAVED", "RECONCILIATION", run.getId().toString(),
                run.getDecision(), ip, Map.of("digest", run.getAuditDigestSha256()));
        return run;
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
        ReconciliationRunEntity run = reconciliationRepo.findByIdAndOrganizationId(runId, orgId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "RECONCILIATION_NOT_FOUND",
                        "Reconciliation run not found in your organization."));

        if (!"APPROVED".equals(decision) && !"REJECTED".equals(decision)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_APPROVAL_DECISION",
                    "Approval decision must be APPROVED or REJECTED.");
        }

        run.setApprovalStatus(decision);
        run.setReviewedByUserId(userId);
        run.setReviewedByEmail(reviewerEmail);
        run.setReviewNotes(notes);
        run.setReviewedAt(Instant.now());
        run = reconciliationRepo.save(run);

        auditService.record(orgId, userId, "RECONCILIATION_" + decision, "RECONCILIATION", run.getId().toString(),
                "SUCCESS", ip, Map.of("notes", notes == null ? "" : notes));
        return run;
    }

    @Transactional
    public List<AuditLogEntity> listAuditLogs(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        return auditLogRepo.findTop100ByOrganizationIdOrderByCreatedAtDesc(orgId);
    }

    @Transactional
    public List<Map<String, Object>> listMembers(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        List<OrganizationMemberEntity> members = memberRepo.findByOrganizationId(orgId);
        List<Map<String, Object>> out = new ArrayList<>();
        for (OrganizationMemberEntity m : members) {
            userRepo.findById(m.getUserId()).ifPresent(u -> out.add(Map.of(
                    "userId", u.getId(),
                    "email", u.getEmail(),
                    "fullName", u.getFullName(),
                    "memberRole", m.getMemberRole(),
                    "accountStatus", u.getAccountStatus(),
                    "createdAt", m.getCreatedAt()
            )));
        }
        return out;
    }

    @Transactional
    public Map<String, Object> inviteMember(UUID actorUserId, String email, String role, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(actorUserId);
        tenantContext.requireOrgAdminOrOwner(orgId, actorUserId);

        String normalizedRole = normalizeAndValidateRole(role);
        if (email == null || email.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "Member email is required.");
        }
        UserEntity targetUser = userRepo.findByEmailIgnoreCase(email.trim().toLowerCase(Locale.ROOT))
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
