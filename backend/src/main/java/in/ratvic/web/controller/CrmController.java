package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.CrmAndEmailService;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
public class CrmController {

    private final CrmAndEmailService crmService;

    public CrmController(CrmAndEmailService crmService) {
        this.crmService = crmService;
    }

    @GetMapping("/api/v1/public/unsubscribe")
    public ResponseEntity<Map<String, String>> publicUnsubscribe(@RequestParam String email) {
        crmService.suppressEmail(email, "USER_UNSUBSCRIBED");
        return ResponseEntity.ok(Map.of("status", "UNSUBSCRIBED", "email", email));
    }

    @PostMapping("/api/v1/public/resend-webhook")
    public ResponseEntity<Map<String, String>> resendWebhook(@RequestBody Map<String, Object> payload) {
        crmService.handleResendWebhook(payload);
        return ResponseEntity.ok(Map.of("status", "PROCESSED"));
    }

    @GetMapping("/api/v1/crm/leads")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<CrmLeadEntity>> leads() {
        return ResponseEntity.ok(crmService.listLeads());
    }

    @PostMapping("/api/v1/crm/leads/{id}/convert")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmContactEntity> convertLead(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.convertLead(id));
    }

    @GetMapping("/api/v1/crm/companies")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<CrmCompanyEntity>> companies() {
        return ResponseEntity.ok(crmService.listCompanies());
    }

    @PostMapping("/api/v1/crm/companies")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmCompanyEntity> createCompany(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createCompany(body));
    }

    @GetMapping("/api/v1/crm/contacts")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<CrmContactEntity>> contacts() {
        return ResponseEntity.ok(crmService.listContacts());
    }

    @PostMapping("/api/v1/crm/contacts")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmContactEntity> createContact(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createContact(body));
    }

    @PatchMapping("/api/v1/crm/contacts/{id}/consent")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmContactEntity> updateConsent(
            @PathVariable UUID id,
            @RequestBody Map<String, Boolean> body) {
        return ResponseEntity.ok(crmService.updateConsent(id, Boolean.TRUE.equals(body.get("marketingConsent"))));
    }

    @GetMapping("/api/v1/crm/deals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<CrmDealEntity>> deals() {
        return ResponseEntity.ok(crmService.listDeals());
    }

    @PostMapping("/api/v1/crm/deals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmDealEntity> createDeal(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createDeal(body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/deals/{id}/stage")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmDealEntity> updateDealStage(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(crmService.updateDealStage(id, body.getOrDefault("stage", "DISCOVERY"), principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/tasks")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<CrmTaskEntity>> tasks() {
        return ResponseEntity.ok(crmService.listTasks());
    }

    @PostMapping("/api/v1/crm/tasks")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmTaskEntity> createTask(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createTask(body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/tasks/{id}/toggle")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmTaskEntity> toggleTask(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.toggleTask(id));
    }

    @GetMapping("/api/v1/crm/activities")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<CrmActivityEntity>> activities() {
        return ResponseEntity.ok(crmService.listActivities());
    }

    @PostMapping("/api/v1/crm/activities")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmActivityEntity> createActivity(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createActivity(body, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/proposals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<CrmProposalEntity>> proposals() {
        return ResponseEntity.ok(crmService.listProposals());
    }

    @PostMapping("/api/v1/crm/proposals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmProposalEntity> createProposal(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createProposal(body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/proposals/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmProposalEntity> updateProposalStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(crmService.updateProposalStatus(
                id, body.getOrDefault("status", "SENT"), principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/reports")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<Map<String, Object>> reports() {
        return ResponseEntity.ok(crmService.getCrmReports());
    }

    @GetMapping("/api/v1/crm/email/templates")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<EmailTemplateEntity>> templates() {
        return ResponseEntity.ok(crmService.listTemplates());
    }

    @PostMapping("/api/v1/crm/email/templates")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailTemplateEntity> createTemplate(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createTemplate(body));
    }

    @GetMapping("/api/v1/crm/email/segments")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<Map<String, Object>>> segments() {
        return ResponseEntity.ok(crmService.listSegments());
    }

    @PostMapping("/api/v1/crm/email/segments")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<Map<String, Object>> createSegment(@RequestBody Map<String, String> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createSegment(body));
    }

    @GetMapping("/api/v1/crm/email/campaigns")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<EmailCampaignEntity>> campaigns() {
        return ResponseEntity.ok(crmService.listCampaigns());
    }

    @PostMapping("/api/v1/crm/email/campaigns")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> createCampaign(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createCampaign(body));
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/schedule")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> scheduleCampaign(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        Instant when = Instant.parse(body.getOrDefault("scheduledFor", Instant.now().plusSeconds(3600).toString()));
        return ResponseEntity.ok(crmService.scheduleCampaign(id, when, principal.getEmail()));
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/send")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> sendCampaign(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(crmService.dispatchCampaign(principal.getUserId(), id, req.getRemoteAddr()));
    }

    @GetMapping("/api/v1/crm/email/campaigns/{id}/deliveries")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<EmailDeliveryEntity>> campaignDeliveries(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.listCampaignDeliveries(id));
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/retry-failed")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> retryFailed(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(crmService.retryFailedDeliveries(principal.getUserId(), id, req.getRemoteAddr()));
    }

    @PostMapping("/api/v1/crm/email/deliveries/{deliveryId}/bounce")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailDeliveryEntity> recordBounce(
            @PathVariable UUID deliveryId,
            @RequestBody Map<String, Object> body) {
        String reason = String.valueOf(body.getOrDefault("reason", "HARD_BOUNCE"));
        boolean complaint = Boolean.parseBoolean(String.valueOf(body.getOrDefault("complaint", "false")));
        return ResponseEntity.ok(crmService.recordBounceOrComplaint(deliveryId, reason, complaint));
    }

    @GetMapping("/api/v1/crm/email/suppressions")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<List<EmailSuppressionEntity>> suppressions() {
        return ResponseEntity.ok(crmService.listSuppressions());
    }

    @PostMapping("/api/v1/crm/email/suppressions")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailSuppressionEntity> addSuppression(@RequestBody Map<String, String> body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(crmService.suppressEmail(body.getOrDefault("email", ""), body.getOrDefault("reason", "MANUAL")));
    }
}
