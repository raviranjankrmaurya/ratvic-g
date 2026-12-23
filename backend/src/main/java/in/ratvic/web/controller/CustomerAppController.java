// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AgentOrchestrationService;
import in.ratvic.service.AgentOrchestrationService.StartReconciliationWorkflowRequest;
import in.ratvic.service.CustomerAppService;
import in.ratvic.web.dto.ReconcileDtos.ReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentReconciliationRequestDto;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import java.util.UUID;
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

    public CustomerAppController(
            CustomerAppService appService,
            AgentOrchestrationService orchestrationService) {
        this.appService = appService;
        this.orchestrationService = orchestrationService;
    }

    @GetMapping("/overview")
    public ResponseEntity<Map<String, Object>> overview(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) Integer days) {
        return ResponseEntity.ok(appService.getOverview(principal.getUserId(), days));
    }

    @GetMapping("/analytics")
    public ResponseEntity<Map<String, Object>> analytics(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(appService.getAnalytics(principal.getUserId()));
    }

    @GetMapping("/organizations")
    public ResponseEntity<List<Map<String, Object>>> organizations(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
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
        return ResponseEntity.ok(appService.updateOrganization(principal.getUserId(), body, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/organization/archive")
    public ResponseEntity<Map<String, Object>> archiveOrganization(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        return ResponseEntity.ok(appService.archiveWorkspace(
                principal.getUserId(), body.get("confirmationName"), ClientIpResolver.resolve(req)));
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
            @PathVariable UUID id) {
        return ResponseEntity.ok(appService.verifyIntegration(principal.getUserId(), id));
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
}
