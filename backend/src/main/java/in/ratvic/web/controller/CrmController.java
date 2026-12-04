package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.CrmAndEmailService;
import jakarta.servlet.http.HttpServletRequest;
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
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(crmService.updateDealStage(id, body.getOrDefault("stage", "DISCOVERY")));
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

    @PostMapping("/api/v1/crm/email/campaigns/{id}/send")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> sendCampaign(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(crmService.dispatchCampaign(principal.getUserId(), id, req.getRemoteAddr()));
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
