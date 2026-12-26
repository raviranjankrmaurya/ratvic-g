// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AgentOrchestrationService;
import in.ratvic.service.AgentOrchestrationService.StartReconciliationWorkflowRequest;
import in.ratvic.service.AvatarStorageService;
import in.ratvic.service.CustomerAppService;
import in.ratvic.service.CustomerWorkspaceOperationsService;
import in.ratvic.service.WorkspaceLifecycleService;
import in.ratvic.service.WorkspaceNotificationService;
import in.ratvic.web.dto.ReconcileDtos.ReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentReconciliationRequestDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/app")
public class CustomerAppController {

    private final CustomerAppService appService;
    private final AgentOrchestrationService orchestrationService;
    private final CustomerWorkspaceOperationsService operationsService;
    private final WorkspaceNotificationService notificationService;
    private WorkspaceLifecycleService workspaceLifecycleService;
    private AvatarStorageService avatarStorageService;

    public CustomerAppController(
            CustomerAppService appService,
            AgentOrchestrationService orchestrationService) {
        this(appService, orchestrationService, null, null);
    }

    @Autowired
    public CustomerAppController(
            CustomerAppService appService,
            AgentOrchestrationService orchestrationService,
            CustomerWorkspaceOperationsService operationsService,
            WorkspaceNotificationService notificationService) {
        this.appService = appService;
        this.orchestrationService = orchestrationService;
        this.operationsService = operationsService;
        this.notificationService = notificationService;
    }

    @Autowired(required = false)
    public void setLifecycleAndBrandingServices(
            WorkspaceLifecycleService workspaceLifecycleService,
            AvatarStorageService avatarStorageService) {
        this.workspaceLifecycleService = workspaceLifecycleService;
        this.avatarStorageService = avatarStorageService;
    }

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> overview(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) Integer days) {
        return ResponseEntity.ok(appService.getOverview(principal.getUserId(), days));
    }

    @GetMapping("/analytics")
    public ResponseEntity<Map<String, Object>> analytics(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) Integer days,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        return ResponseEntity.ok(appService.getAnalytics(principal.getUserId(), days, from, to));
    }

    @GetMapping("/analytics/export")
    public ResponseEntity<String> exportAnalytics(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) Integer days,
            @RequestParam(required = false) String from,
            @RequestParam(required = false) String to) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ratvic-workspace-analytics.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(appService.exportAnalyticsCsv(principal.getUserId(), days, from, to));
    }

    @GetMapping("/organizations")
    public ResponseEntity<List<Map<String, Object>>> organizations(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(defaultValue = "false") boolean includeArchived) {
        if (workspaceLifecycleService != null) {
            return ResponseEntity.ok(workspaceLifecycleService.listWorkspaces(principal.getUserId(), includeArchived));
        }
        return ResponseEntity.ok(appService.listOrganizations(principal.getUserId()));
    }

    @PostMapping("/organizations")
    public ResponseEntity<Map<String, Object>> createOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appService.createOrganization(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/organization")
    public ResponseEntity<Map<String, Object>> currentOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.getOrganization(principal.getUserId()));
    }

    @PatchMapping("/organization")
    public ResponseEntity<Map<String, Object>> updateOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        if (workspaceLifecycleService != null) {
            return ResponseEntity.ok(workspaceLifecycleService.updateWorkspace(
                    principal.getUserId(), null, body, ClientIpResolver.resolve(req)));
        }
        return ResponseEntity.ok(appService.updateOrganization(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/organizations/{orgId}")
    public ResponseEntity<Map<String, Object>> updateWorkspaceById(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID orgId,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(workspaceLifecycleService.updateWorkspace(
                principal.getUserId(), orgId, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping(value = "/organization/logo", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> uploadOrganizationLogo(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest req) {
        return ResponseEntity.ok(avatarStorageService.uploadOrganizationLogo(
                principal.getUserId(), file, ClientIpResolver.resolve(req)));
    }

    @DeleteMapping("/organization/logo")
    public ResponseEntity<Map<String, Object>> deleteOrganizationLogo(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            HttpServletRequest req) {
        return ResponseEntity.ok(avatarStorageService.deleteOrganizationLogo(
                principal.getUserId(), ClientIpResolver.resolve(req)));
    }

    @GetMapping("/organization/{orgId}/logo/{fileName}")
    public ResponseEntity<byte[]> getOrganizationLogo(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID orgId,
            @PathVariable String fileName) {
        AvatarStorageService.AvatarPayload payload = avatarStorageService.getOrganizationLogo(
                principal.getUserId(), principal.getRole(), orgId, fileName);
        return ResponseEntity.ok()
                .contentType(payload.mediaType())
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(payload.fileName()).build().toString())
                .body(payload.bytes());
    }

    @PostMapping("/organization/archive")
    public ResponseEntity<Map<String, Object>> archiveOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        if (workspaceLifecycleService != null) {
            return ResponseEntity.ok(workspaceLifecycleService.archiveWorkspace(
                    principal.getUserId(), null, body.get("confirmationName"), ClientIpResolver.resolve(req)));
        }
        return ResponseEntity.ok(appService.archiveWorkspace(
                principal.getUserId(), body.get("confirmationName"), ClientIpResolver.resolve(req)));
    }

    @PostMapping("/organizations/{orgId}/archive")
    public ResponseEntity<Map<String, Object>> archiveWorkspaceById(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID orgId,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(workspaceLifecycleService.archiveWorkspace(
                principal.getUserId(), orgId, body.get("confirmationName"), ClientIpResolver.resolve(req)));
    }

    @PostMapping("/organizations/{orgId}/restore")
    public ResponseEntity<Map<String, Object>> restoreWorkspaceById(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID orgId,
            HttpServletRequest req) {
        return ResponseEntity.ok(workspaceLifecycleService.restoreWorkspace(
                principal.getUserId(), orgId, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/organization/deletion-preview")
    public ResponseEntity<Map<String, Object>> currentOrgDeletionPreview(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(workspaceLifecycleService.getDeletionPreview(principal.getUserId(), null));
    }

    @GetMapping("/organizations/{orgId}/deletion-preview")
    public ResponseEntity<Map<String, Object>> orgDeletionPreviewById(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID orgId) {
        return ResponseEntity.ok(workspaceLifecycleService.getDeletionPreview(principal.getUserId(), orgId));
    }

    @PostMapping("/organization/delete")
    public ResponseEntity<Map<String, Object>> deleteCurrentOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(workspaceLifecycleService.deleteOrganization(
                principal.getUserId(), null, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/organizations/{orgId}/delete")
    public ResponseEntity<Map<String, Object>> deleteOrganizationById(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID orgId,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(workspaceLifecycleService.deleteOrganization(
                principal.getUserId(), orgId, body, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/agents")
    public ResponseEntity<List<AiAgentEntity>> agents(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listAgents(principal.getUserId()));
    }

    @PostMapping("/agents")
    public ResponseEntity<AiAgentEntity> createAgent(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appService.createAgent(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/agents/{id}/status")
    public ResponseEntity<AiAgentEntity> updateAgentStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.updateAgentStatus(
                principal.getUserId(), id, body.getOrDefault("status", "PAUSED"), ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/agents/{id}")
    public ResponseEntity<AiAgentEntity> updateAgent(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.updateAgentConfig(
                principal.getUserId(), principal.getEmail(), id, body, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/agents/{id}/versions")
    public ResponseEntity<List<AiAgentVersionEntity>> agentVersions(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(operationsService.listAgentVersions(principal.getUserId(), id));
    }

    @PostMapping("/agents/{id}/rollback/{version}")
    public ResponseEntity<AiAgentEntity> rollbackAgent(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @PathVariable int version,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.rollbackAgentVersion(
                principal.getUserId(), principal.getEmail(), id, version, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/agents/emergency-disable-all")
    public ResponseEntity<Map<String, Object>> emergencyDisableAll(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.emergencyDisableAllAgents(principal.getUserId(), ClientIpResolver.resolve(req)));
    }

    @PostMapping("/agents/{id}/evaluate-policy")
    public ResponseEntity<Map<String, Object>> evaluateAgentPolicy(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.evaluateAgentPolicy(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/automations")
    public ResponseEntity<List<AutomationEntity>> automations(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listAutomations(principal.getUserId()));
    }

    @PostMapping("/automations")
    public ResponseEntity<AutomationEntity> createAutomation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(appService.createAutomation(principal.getUserId(), body));
    }

    @PatchMapping("/automations/{id}/toggle")
    public ResponseEntity<AutomationEntity> toggleAutomation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(appService.toggleAutomation(principal.getUserId(), id));
    }

    @PatchMapping("/automations/{id}")
    public ResponseEntity<AutomationEntity> updateAutomation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(operationsService.updateAutomationConfig(principal.getUserId(), id, body));
    }

    @PostMapping("/automations/{id}/execute")
    @SuppressWarnings("unchecked")
    public ResponseEntity<AutomationExecutionEntity> executeAutomation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpServletRequest req) {
        Map<String, Object> reqBody = body == null ? Map.of() : body;
        String triggerEvent = reqBody.get("triggerEvent") != null ? String.valueOf(reqBody.get("triggerEvent")) : null;
        String idemKey = reqBody.get("idempotencyKey") != null ? String.valueOf(reqBody.get("idempotencyKey")) : null;
        Map<String, Object> payload = reqBody.get("payload") instanceof Map<?, ?> m ? (Map<String, Object>) m : Map.of();
        return ResponseEntity.ok(operationsService.executeAutomation(
                principal.getUserId(), id, triggerEvent, idemKey, payload, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/automations/executions")
    public ResponseEntity<List<AutomationExecutionEntity>> listAutomationExecutions(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) UUID automationId) {
        return ResponseEntity.ok(operationsService.listAutomationExecutions(principal.getUserId(), automationId));
    }

    @PostMapping("/automations/executions/{executionId}/retry")
    public ResponseEntity<AutomationExecutionEntity> retryAutomationExecution(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID executionId,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.retryAutomationExecution(
                principal.getUserId(), executionId, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/integrations")
    public ResponseEntity<List<IntegrationEntity>> integrations(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listIntegrations(principal.getUserId()));
    }

    @PostMapping("/integrations")
    public ResponseEntity<IntegrationEntity> createIntegration(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(appService.createIntegration(principal.getUserId(), body));
    }

    @PostMapping("/integrations/{id}/sync")
    public ResponseEntity<IntegrationEntity> syncIntegration(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(appService.syncIntegration(principal.getUserId(), id));
    }

    @PostMapping("/integrations/{id}/verify")
    public ResponseEntity<IntegrationEntity> verifyIntegration(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestParam(defaultValue = "false") boolean liveProbe,
            HttpServletRequest req) {
        if (operationsService != null) {
            return ResponseEntity.ok(operationsService.verifyWithConnectivityProbe(
                    principal.getUserId(), id, liveProbe, ClientIpResolver.resolve(req)));
        }
        return ResponseEntity.ok(appService.verifyIntegration(principal.getUserId(), id));
    }

    @PutMapping("/integrations/{id}/credentials")
    public ResponseEntity<IntegrationEntity> updateIntegrationCredentials(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.saveIntegrationCredentials(
                principal.getUserId(),
                id,
                body.get("authType"),
                body.get("secret"),
                body.get("endpointUrl"),
                principal.getUserId(),
                ClientIpResolver.resolve(req)));
    }

    @GetMapping("/integrations/{id}/logs")
    public ResponseEntity<List<IntegrationSyncLogEntity>> integrationLogs(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(operationsService.listIntegrationLogs(principal.getUserId(), id));
    }

    @GetMapping("/purchase-orders/export")
    public ResponseEntity<String> exportPurchaseOrders(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ratvic-purchase-orders.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(appService.exportPurchaseOrdersCsv(principal.getUserId()));
    }

    @GetMapping("/documents")
    public ResponseEntity<List<DocumentEntity>> documents(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listDocuments(principal.getUserId()));
    }

    @PostMapping("/documents")
    public ResponseEntity<DocumentEntity> createDocument(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appService.createDocument(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/documents/{id}/verify")
    public ResponseEntity<DocumentEntity> verifyDocument(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.verifyDocument(
                principal.getUserId(), id, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/documents/{id}")
    public ResponseEntity<DocumentEntity> updateDocument(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.updateDocument(principal.getUserId(), id, body, ClientIpResolver.resolve(req)));
    }

    @PostMapping(value = "/documents/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<DocumentEntity> uploadDocument(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "documentType", required = false) String documentType,
            @RequestParam(value = "documentNumber", required = false) String documentNumber,
            @RequestParam(value = "vendorName", required = false) String vendorName,
            @RequestParam(value = "currency", required = false) String currency,
            @RequestParam(value = "replaceDuplicate", defaultValue = "false") boolean replaceDuplicate,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(appService.uploadDocument(
                principal.getUserId(), file, documentType, documentNumber, vendorName, currency, replaceDuplicate, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/documents/archived")
    public ResponseEntity<List<DocumentEntity>> archivedDocuments(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listArchivedDocuments(principal.getUserId()));
    }

    @PostMapping("/documents/{id}/restore")
    public ResponseEntity<Map<String, Object>> restoreDocument(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        appService.restoreDocument(principal.getUserId(), id, ClientIpResolver.resolve(req));
        return ResponseEntity.ok(Map.of("status", "RESTORED", "documentId", id));
    }

    @DeleteMapping("/documents/{id}")
    public ResponseEntity<Map<String, Object>> deleteDocument(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        appService.deleteDocument(principal.getUserId(), id, ClientIpResolver.resolve(req));
        return ResponseEntity.ok(Map.of("status", "SOFT_DELETED", "documentId", id));
    }

    @GetMapping("/documents/{id}/file")
    public ResponseEntity<byte[]> downloadDocumentFile(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        CustomerAppService.DocumentFilePayload payload = appService.getDocumentFile(principal.getUserId(), id);
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType(payload.contentType()));
        headers.setContentDisposition(ContentDisposition.inline().filename(payload.fileName()).build());
        headers.setCacheControl(CacheControl.noStore());
        return new ResponseEntity<>(payload.bytes(), headers, HttpStatus.OK);
    }

    @GetMapping("/reconciliations")
    public ResponseEntity<List<ReconciliationRunEntity>> reconciliations(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listReconciliations(principal.getUserId()));
    }

    @PostMapping("/reconciliations")
    public ResponseEntity<ReconciliationRunEntity> runReconciliation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody ReconcileRequestDto body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appService.runAndPersistReconciliation(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/reconciliations/from-documents")
    public ResponseEntity<ReconciliationRunEntity> reconcileVerifiedDocuments(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody DocumentReconciliationRequestDto body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(appService.runDocumentBackedReconciliation(
                principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/approvals/{id}/decision")
    public ResponseEntity<ReconciliationRunEntity> decideApproval(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.decideApproval(
                principal.getUserId(),
                principal.getEmail(),
                id,
                body.getOrDefault("decision", ""),
                body.getOrDefault("notes", ""),
                ClientIpResolver.resolve(req)));
    }

    @GetMapping("/agent-workflows")
    public ResponseEntity<List<Map<String, Object>>> listAgentWorkflows(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(orchestrationService.listWorkflowRuns(principal.getUserId()));
    }

    @GetMapping("/agent-workflows/{id}")
    public ResponseEntity<Map<String, Object>> getAgentWorkflow(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(orchestrationService.getWorkflowRunDetail(principal.getUserId(), id));
    }

    @PostMapping("/agent-workflows/reconciliation")
    public ResponseEntity<Map<String, Object>> startReconciliationWorkflow(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody StartReconciliationWorkflowRequest body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(orchestrationService.startReconciliationWorkflow(
                        principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/agent-workflows/{id}/retry-resume")
    public ResponseEntity<Map<String, Object>> retryAgentWorkflowResume(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(orchestrationService.retryWorkflowResume(
                principal.getUserId(), id, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<List<AuditLogEntity>> auditLogs(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listAuditLogs(principal.getUserId()));
    }

    @GetMapping("/members")
    public ResponseEntity<List<Map<String, Object>>> members(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.listMembers(principal.getUserId()));
    }

    @PostMapping("/members/invite")
    public ResponseEntity<Map<String, Object>> inviteMember(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(appService.inviteMember(
                        principal.getUserId(),
                        body.getOrDefault("email", ""),
                        body.getOrDefault("role", "MEMBER"),
                        ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/members/{userId}/role")
    public ResponseEntity<Map<String, Object>> updateMemberRole(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID userId,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.updateMemberRole(
                principal.getUserId(), userId, body.getOrDefault("role", "MEMBER"), ClientIpResolver.resolve(req)));
    }

    @DeleteMapping("/members/{userId}")
    public ResponseEntity<Map<String, Object>> removeMember(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID userId,
            HttpServletRequest req) {
        appService.removeMember(principal.getUserId(), userId, ClientIpResolver.resolve(req));
        return ResponseEntity.ok(Map.of("status", "REMOVED", "userId", userId));
    }

    @PostMapping("/members/{userId}/transfer-ownership")
    public ResponseEntity<Map<String, Object>> transferOwnership(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID userId,
            @RequestBody(required = false) Map<String, String> body,
            HttpServletRequest req) {
        String demoteTo = body != null ? body.get("demoteSelfToRole") : "ADMIN";
        return ResponseEntity.ok(workspaceLifecycleService.transferOwnership(
                principal.getUserId(), userId, demoteTo, ClientIpResolver.resolve(req)));
    }

    @PatchMapping("/members/{userId}/status")
    public ResponseEntity<Map<String, Object>> updateMemberStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID userId,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.updateMemberStatus(
                principal.getUserId(), userId, body.getOrDefault("status", "ACTIVE"), ClientIpResolver.resolve(req)));
    }

    @GetMapping("/members/invitations")
    public ResponseEntity<List<OrganizationInvitationEntity>> listInvitations(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(operationsService.listInvitations(principal.getUserId()));
    }

    @PostMapping("/members/invitations")
    public ResponseEntity<Map<String, Object>> createInvitation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(operationsService.createInvitation(
                principal.getUserId(),
                body.getOrDefault("email", ""),
                body.getOrDefault("role", "MEMBER"),
                ClientIpResolver.resolve(req)));
    }

    @PostMapping("/members/invitations/{id}/revoke")
    public ResponseEntity<OrganizationInvitationEntity> revokeInvitation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.revokeInvitation(
                principal.getUserId(), id, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/members/invitations/{id}/resend")
    public ResponseEntity<Map<String, Object>> resendInvitation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.resendInvitation(
                principal.getUserId(), id, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/members/invitations/accept")
    public ResponseEntity<Map<String, Object>> acceptInvitation(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.acceptInvitation(
                principal.getUserId(), body.getOrDefault("token", ""), ClientIpResolver.resolve(req)));
    }

    // ---- Billing & Subscription ----

    @GetMapping("/billing")
    public ResponseEntity<Map<String, Object>> billing(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(operationsService.getBillingSummary(principal.getUserId()));
    }

    @PostMapping("/billing/upgrade")
    public ResponseEntity<Map<String, Object>> requestBillingUpgrade(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(operationsService.requestPlanChange(
                principal.getUserId(),
                principal.getEmail(),
                body.getOrDefault("planTier", "GROWTH"),
                body.getOrDefault("billingInterval", "MONTHLY"),
                ClientIpResolver.resolve(req)));
    }

    // ---- Persisted Workspace Notifications & Preferences ----

    @GetMapping("/notifications")
    public ResponseEntity<Map<String, Object>> notifications(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(notificationService.listNotifications(principal.getUserId()));
    }

    @PostMapping("/notifications/{id}/read")
    public ResponseEntity<WorkspaceNotificationEntity> markNotificationRead(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(notificationService.markRead(principal.getUserId(), id));
    }

    @PostMapping("/notifications/read-all")
    public ResponseEntity<Map<String, Object>> markAllNotificationsRead(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(notificationService.markAllRead(principal.getUserId()));
    }

    @PutMapping("/notifications/preferences")
    public ResponseEntity<WorkspaceNotificationPreferenceEntity> updateNotificationPreferences(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(notificationService.updatePreferences(principal.getUserId(), body));
    }
}
