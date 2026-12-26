// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.CrmAndEmailService;
import in.ratvic.service.CrmSupport;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.HtmlUtils;

@RestController
public class CrmController {

    private final CrmAndEmailService crmService;

    public CrmController(CrmAndEmailService crmService) {
        this.crmService = crmService;
    }

    // ---- Public Email Unsubscribe & Resend Webhooks ----

    @GetMapping("/api/v1/public/unsubscribe")
    public ResponseEntity<?> publicUnsubscribeGet(
            @RequestParam(required = false) String token,
            @RequestHeader(value = HttpHeaders.ACCEPT, required = false) String accept) {
        return handleSignedUnsubscribe(token, accept);
    }

    @PostMapping("/api/v1/public/unsubscribe")
    public ResponseEntity<?> publicUnsubscribePost(
            @RequestParam(required = false) String token,
            @RequestHeader(value = HttpHeaders.ACCEPT, required = false) String accept) {
        return handleSignedUnsubscribe(token, accept);
    }

    private ResponseEntity<?> handleSignedUnsubscribe(String token, String accept) {
        boolean wantsHtml = accept != null && accept.contains("text/html") && !accept.contains("application/json");
        try {
            String verifiedEmail = crmService.verifyAndExtractUnsubscribeEmail(token);
            crmService.suppressEmail(verifiedEmail, "USER_UNSUBSCRIBED");
            if (wantsHtml) {
                String safeEmail = HtmlUtils.htmlEscape(verifiedEmail);
                String html = """
                        <!doctype html>
                        <html lang="en"><head><meta charset="utf-8"><title>Unsubscribed | RATVIC</title>
                        <style>body{background:#0B0F14;color:#E8EDF2;font-family:"Open Sans","Segoe UI",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
                        .card{max-width:460px;background:#141A20;border:1px solid #26313B;padding:32px}
                        .tag{color:#3DDC97;font-size:11px;letter-spacing:0.14em;font-family:monospace;margin:0 0 12px}</style></head>
                        <body><div class="card"><p class="tag">RATVIC PREFERENCE CENTER</p>
                        <h2 style="margin:0 0 12px">You are unsubscribed</h2>
                        <p style="color:#94A3B8;line-height:1.6"><strong>%s</strong> has been removed from marketing communications and added to our suppression registry.</p>
                        </div></body></html>
                        """.formatted(safeEmail);
                return ResponseEntity.ok().contentType(MediaType.TEXT_HTML).body(html);
            }
            return ResponseEntity.ok(Map.of("status", "UNSUBSCRIBED", "email", verifiedEmail));
        } catch (in.ratvic.web.exception.ApiException ex) {
            if (wantsHtml) {
                String safeMsg = HtmlUtils.htmlEscape(ex.getMessage());
                String html = """
                        <!doctype html>
                        <html lang="en"><head><meta charset="utf-8"><title>Invalid Unsubscribe Link | RATVIC</title>
                        <style>body{background:#0B0F14;color:#E8EDF2;font-family:"Open Sans","Segoe UI",system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0}
                        .card{max-width:460px;background:#141A20;border:1px solid #26313B;padding:32px}
                        .tag{color:#EF4444;font-size:11px;letter-spacing:0.14em;font-family:monospace;margin:0 0 12px}</style></head>
                        <body><div class="card"><p class="tag">RATVIC PREFERENCE CENTER</p>
                        <h2 style="margin:0 0 12px">Unsubscribe link invalid or expired</h2>
                        <p style="color:#94A3B8;line-height:1.6">%s</p>
                        </div></body></html>
                        """.formatted(safeMsg);
                return ResponseEntity.status(ex.getStatus()).contentType(MediaType.TEXT_HTML).body(html);
            }
            throw ex;
        }
    }

    @PostMapping("/api/v1/public/resend-webhook")
    public ResponseEntity<Map<String, Object>> resendWebhookLegacy(
            @RequestBody String rawPayload,
            @RequestHeader(value = "svix-id", required = false) String svixId,
            @RequestHeader(value = "svix-timestamp", required = false) String svixTimestamp,
            @RequestHeader(value = "svix-signature", required = false) String svixSignature) {
        return ResponseEntity.ok(crmService.handleResendWebhookLegacyOrVerified(
                rawPayload, svixId, svixTimestamp, svixSignature));
    }

    @PostMapping("/api/v1/webhooks/resend")
    public ResponseEntity<Map<String, String>> resendWebhookVerified(
            @RequestBody String rawPayload,
            @RequestHeader(value = "svix-id", required = false) String svixId,
            @RequestHeader(value = "svix-timestamp", required = false) String svixTimestamp,
            @RequestHeader(value = "svix-signature", required = false) String svixSignature) {
        return ResponseEntity.ok(crmService.handleResendWebhookRaw(rawPayload, svixId, svixTimestamp, svixSignature));
    }

    @GetMapping("/api/v1/public/proposals/view")
    public ResponseEntity<Map<String, Object>> viewPublicProposal(@RequestParam String token) {
        return ResponseEntity.ok(crmService.viewProposalByShareToken(token));
    }

    // ---- CRM Overview & Global Search ----

    @GetMapping("/api/v1/crm/overview")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> overview(
            @RequestParam(required = false) Integer rangeDays,
            @RequestParam(required = false) String ownerEmail) {
        return ResponseEntity.ok(crmService.getOverview(rangeDays, ownerEmail));
    }

    @GetMapping("/api/v1/crm/search")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<Map<String, Object>>> search(@RequestParam(defaultValue = "") String q) {
        return ResponseEntity.ok(crmService.search(q));
    }

    // ---- Leads ----

    @GetMapping("/api/v1/crm/leads")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<List<CrmLeadEntity>> leads(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String stage,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) String owner) {
        return ResponseEntity.ok(crmService.listLeads(q, stage, source, priority, owner));
    }

    @PostMapping("/api/v1/crm/leads")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmLeadEntity> createLead(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createLead(body, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/leads/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> leadDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.getLeadDetail(id));
    }

    @PatchMapping("/api/v1/crm/leads/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmLeadEntity> updateLead(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(crmService.updateLead(id, body, principal.getEmail()));
    }

    @PostMapping("/api/v1/crm/leads/bulk")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    @SuppressWarnings("unchecked")
    public ResponseEntity<Map<String, Object>> bulkLeads(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        List<String> rawIds = body.get("ids") instanceof List<?> list
                ? list.stream().map(String::valueOf).toList() : List.of();
        List<UUID> ids = rawIds.stream().map(UUID::fromString).toList();
        return ResponseEntity.ok(crmService.bulkUpdateLeads(
                ids,
                String.valueOf(body.getOrDefault("action", "STAGE")),
                String.valueOf(body.getOrDefault("value", "")),
                principal.getEmail()));
    }

    @PostMapping("/api/v1/crm/leads/{id}/convert")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<?> convertLead(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody(required = false) Map<String, Object> body) {
        if (body != null && !body.isEmpty()) {
            return ResponseEntity.ok(crmService.convertLeadDetailed(id, body, principal.getEmail()));
        }
        Map<String, Object> res = crmService.convertLeadDetailed(id, Map.of(), principal.getEmail());
        return ResponseEntity.ok((CrmContactEntity) res.get("contact"));
    }

    @GetMapping("/api/v1/crm/leads/export")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<String> exportLeads(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String stage,
            @RequestParam(required = false) String source,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) String owner,
            HttpServletRequest req) {
        String csv = crmService.exportLeadsCsv(q, stage, source, priority, owner);
        crmService.recordCrmAudit(
                principal.getUserId(),
                "CRM_LEADS_EXPORTED",
                "CRM_LEAD",
                "export",
                ClientIpResolver.resolve(req),
                Map.of("actorEmail", principal.getEmail(), "hasFilter", q != null || stage != null || source != null));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ratvic-crm-leads.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }

    @PostMapping("/api/v1/crm/leads/import")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<Map<String, Object>> importLeads(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(crmService.importLeadsCsv(body.getOrDefault("csv", ""), principal.getEmail()));
    }

    // ---- Companies / Accounts ----

    @GetMapping("/api/v1/crm/companies")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<CrmCompanyEntity>> companies(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) String relationshipStatus,
            @RequestParam(required = false) String country) {
        return ResponseEntity.ok(crmService.listCompanies(q, industry, relationshipStatus, country));
    }

    @PostMapping("/api/v1/crm/companies")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmCompanyEntity> createCompany(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createCompany(body, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/companies/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> companyDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.getCompanyDetail(id));
    }

    @PatchMapping("/api/v1/crm/companies/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmCompanyEntity> updateCompany(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(crmService.updateCompany(id, body, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/duplicates")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> duplicateCandidates() {
        return ResponseEntity.ok(crmService.findDuplicateCandidates());
    }

    @PostMapping("/api/v1/crm/companies/merge")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<Map<String, Object>> mergeCompanies(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        UUID primaryId = UUID.fromString(body.get("primaryCompanyId"));
        UUID duplicateId = UUID.fromString(body.get("duplicateCompanyId"));
        Map<String, Object> res = crmService.mergeCompanies(primaryId, duplicateId, principal.getEmail());
        crmService.recordCrmAudit(
                principal.getUserId(),
                "CRM_COMPANIES_MERGED",
                "CRM_COMPANY",
                primaryId.toString(),
                ClientIpResolver.resolve(req),
                Map.of("duplicateCompanyId", duplicateId.toString(), "actorEmail", principal.getEmail()));
        return ResponseEntity.ok(res);
    }

    // ---- Contacts & Consent Governance ----

    @GetMapping("/api/v1/crm/contacts")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<CrmContactEntity>> contacts(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String consentStatus,
            @RequestParam(required = false) Boolean suppressed,
            @RequestParam(required = false) String lifecycleStage,
            @RequestParam(required = false) UUID companyId) {
        return ResponseEntity.ok(crmService.listContacts(q, consentStatus, suppressed, lifecycleStage, companyId));
    }

    @PostMapping("/api/v1/crm/contacts")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmContactEntity> createContact(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createContact(body, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/contacts/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> contactDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.getContactDetail(id));
    }

    @PatchMapping("/api/v1/crm/contacts/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmContactEntity> updateContact(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(crmService.updateContact(id, body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/contacts/{id}/consent")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmContactEntity> updateConsent(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        boolean granted = Boolean.TRUE.equals(body.get("marketingConsent"))
                || "true".equalsIgnoreCase(String.valueOf(body.get("marketingConsent")));
        return ResponseEntity.ok(crmService.updateConsent(
                id,
                granted,
                CrmSupport.str(body.get("consentSource")),
                CrmSupport.str(body.get("policyVersion")),
                principal.getEmail(),
                ClientIpResolver.resolve(req),
                CrmSupport.nullableStr(body.get("notes"))));
    }

    @GetMapping("/api/v1/crm/contacts/export")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<String> exportContacts(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String consentStatus,
            @RequestParam(required = false) Boolean suppressed,
            @RequestParam(required = false) String lifecycleStage,
            @RequestParam(required = false) UUID companyId,
            HttpServletRequest req) {
        String csv = crmService.exportContactsCsv(q, consentStatus, suppressed, lifecycleStage, companyId);
        crmService.recordCrmAudit(
                principal.getUserId(),
                "CRM_CONTACTS_EXPORTED",
                "CRM_CONTACT",
                "export",
                ClientIpResolver.resolve(req),
                Map.of("actorEmail", principal.getEmail(), "hasFilter", q != null || consentStatus != null));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ratvic-crm-contacts.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }

    @PostMapping("/api/v1/crm/contacts/import")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<Map<String, Object>> importContacts(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(crmService.importContactsCsv(body.getOrDefault("csv", ""), principal.getEmail()));
    }

    // ---- Deals & Pipeline ----

    @GetMapping("/api/v1/crm/deals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<List<CrmDealEntity>> deals(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String stage,
            @RequestParam(required = false) String owner,
            @RequestParam(defaultValue = "false") boolean includeArchived) {
        return ResponseEntity.ok(crmService.listDeals(q, stage, owner, includeArchived));
    }

    @GetMapping("/api/v1/crm/pipeline")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> pipeline(@RequestParam(required = false) String owner) {
        return ResponseEntity.ok(crmService.getPipelineBoard(owner));
    }

    @PostMapping("/api/v1/crm/deals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmDealEntity> createDeal(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createDeal(body, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/deals/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> dealDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.getDealDetail(id));
    }

    @PatchMapping("/api/v1/crm/deals/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmDealEntity> updateDeal(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(crmService.updateDeal(id, body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/deals/{id}/stage")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmDealEntity> updateDealStage(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(crmService.updateDealStage(
                id,
                body.getOrDefault("stage", "DISCOVERY"),
                body.get("lostReason"),
                principal.getEmail()));
    }

    // ---- Tasks ----

    @GetMapping("/api/v1/crm/tasks")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<CrmTaskEntity>> tasks(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String priority,
            @RequestParam(required = false) String assignee,
            @RequestParam(defaultValue = "false") boolean overdueOnly) {
        return ResponseEntity.ok(crmService.listTasks(status, priority, assignee, overdueOnly));
    }

    @PostMapping("/api/v1/crm/tasks")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmTaskEntity> createTask(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createTask(body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/tasks/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmTaskEntity> updateTask(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(crmService.updateTask(id, body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/tasks/{id}/toggle")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmTaskEntity> toggleTask(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(crmService.toggleTask(id, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/tasks/reminders")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<CrmTaskEntity>> taskReminders() {
        return ResponseEntity.ok(crmService.listTaskReminders());
    }

    @PostMapping("/api/v1/crm/tasks/{id}/remind")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmTaskEntity> triggerTaskReminder(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(crmService.triggerTaskReminder(id, principal.getEmail()));
    }

    // ---- Activities ----

    @GetMapping("/api/v1/crm/activities")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<CrmActivityEntity>> activities(
            @RequestParam(required = false) String relatedType,
            @RequestParam(required = false) UUID relatedId,
            @RequestParam(required = false) String activityType) {
        return ResponseEntity.ok(crmService.listActivities(relatedType, relatedId, activityType));
    }

    @PostMapping("/api/v1/crm/activities")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER')")
    public ResponseEntity<CrmActivityEntity> createActivity(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createActivity(body, principal.getEmail()));
    }

    // ---- Proposals ----

    @GetMapping("/api/v1/crm/proposals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<List<CrmProposalEntity>> proposals(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID dealId,
            @RequestParam(required = false) UUID companyId) {
        return ResponseEntity.ok(crmService.listProposals(status, dealId, companyId));
    }

    @PostMapping("/api/v1/crm/proposals")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmProposalEntity> createProposal(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createProposal(body, principal.getEmail()));
    }

    @GetMapping("/api/v1/crm/proposals/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> proposalDetail(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.getProposalDetail(id));
    }

    @PostMapping("/api/v1/crm/proposals/{id}/revisions")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmProposalEntity> reviseProposal(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(crmService.createProposalRevision(id, body, principal.getEmail()));
    }

    @PatchMapping("/api/v1/crm/proposals/{id}/status")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<CrmProposalEntity> updateProposalStatus(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(crmService.updateProposalStatus(
                id,
                body.getOrDefault("status", "SENT"),
                body.get("rejectedReason"),
                principal.getEmail()));
    }

    @PostMapping("/api/v1/crm/proposals/{id}/approve")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER')")
    public ResponseEntity<CrmProposalEntity> approveProposal(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        CrmProposalEntity approved = crmService.approveProposal(id, principal.getEmail());
        crmService.recordCrmAudit(
                principal.getUserId(),
                "CRM_PROPOSAL_APPROVED",
                "CRM_PROPOSAL",
                id.toString(),
                ClientIpResolver.resolve(req),
                Map.of("actorEmail", principal.getEmail(), "version", approved.getVersion()));
        return ResponseEntity.ok(approved);
    }

    @PostMapping("/api/v1/crm/proposals/{id}/share-link")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP')")
    public ResponseEntity<Map<String, Object>> generateProposalShareLink(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        Map<String, Object> link = crmService.generateProposalShareLink(id, principal.getEmail());
        crmService.recordCrmAudit(
                principal.getUserId(),
                "CRM_PROPOSAL_SHARE_LINK_GENERATED",
                "CRM_PROPOSAL",
                id.toString(),
                ClientIpResolver.resolve(req),
                Map.of("actorEmail", principal.getEmail()));
        return ResponseEntity.ok(link);
    }

    @GetMapping("/api/v1/crm/proposals/{id}/pdf")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'VIEWER')")
    public ResponseEntity<byte[]> downloadProposalPdf(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        byte[] pdf = crmService.renderProposalPdf(id, principal.getEmail());
        crmService.recordCrmAudit(
                principal.getUserId(),
                "CRM_PROPOSAL_PDF_EXPORTED",
                "CRM_PROPOSAL",
                id.toString(),
                ClientIpResolver.resolve(req),
                Map.of("actorEmail", principal.getEmail()));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ratvic-proposal-" + id + ".pdf\"")
                .contentType(MediaType.APPLICATION_PDF)
                .body(pdf);
    }

    // ---- Reports & Analytics ----

    @GetMapping("/api/v1/crm/reports")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> reports(
            @RequestParam(required = false) Integer rangeDays,
            @RequestParam(required = false) String ownerEmail) {
        return ResponseEntity.ok(crmService.getCrmReports(rangeDays, ownerEmail));
    }

    @GetMapping("/api/v1/crm/reports/export")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'SALES_REP', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<String> exportReports(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam(required = false) Integer rangeDays,
            @RequestParam(required = false) String ownerEmail,
            HttpServletRequest req) {
        String csv = crmService.exportReportsCsv(rangeDays, ownerEmail);
        crmService.recordCrmAudit(
                principal.getUserId(),
                "CRM_REPORTS_EXPORTED",
                "CRM_REPORT",
                "export",
                ClientIpResolver.resolve(req),
                Map.of("actorEmail", principal.getEmail()));
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"ratvic-crm-reports.csv\"")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv);
    }

    // ---- Email Marketing (Templates, Segments, Campaigns, Deliveries, Suppressions) ----

    @GetMapping("/api/v1/crm/email/templates")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<EmailTemplateEntity>> templates() {
        return ResponseEntity.ok(crmService.listTemplates());
    }

    @PostMapping("/api/v1/crm/email/templates")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailTemplateEntity> createTemplate(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createTemplate(body));
    }

    @PatchMapping("/api/v1/crm/email/templates/{id}")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailTemplateEntity> updateTemplate(@PathVariable UUID id, @RequestBody Map<String, Object> body) {
        return ResponseEntity.ok(crmService.updateTemplate(id, body));
    }

    @GetMapping("/api/v1/crm/email/segments")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<Map<String, Object>>> segments() {
        return ResponseEntity.ok(crmService.listSegments());
    }

    @PostMapping("/api/v1/crm/email/segments")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<Map<String, Object>> createSegment(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createSegment(body));
    }

    @GetMapping("/api/v1/crm/email/segments/{id}/recipients")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<CrmContactEntity>> segmentRecipients(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.getSegmentRecipientsPreview(id));
    }

    @GetMapping("/api/v1/crm/email/campaigns")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<EmailCampaignEntity>> campaigns() {
        return ResponseEntity.ok(crmService.listCampaigns());
    }

    @PostMapping("/api/v1/crm/email/campaigns")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> createCampaign(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(HttpStatus.CREATED).body(crmService.createCampaign(body));
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/schedule")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> scheduleCampaign(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        Instant when = Instant.parse(body.getOrDefault("scheduledFor", Instant.now().plusSeconds(3600).toString()));
        return ResponseEntity.ok(crmService.scheduleCampaign(id, when, principal.getEmail()));
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/pause")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> pauseCampaign(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id) {
        return ResponseEntity.ok(crmService.pauseCampaign(id, principal.getEmail()));
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/test")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<Map<String, Object>> sendTestCampaign(
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        return ResponseEntity.ok(crmService.sendTestCampaignEmail(id, body.getOrDefault("email", "")));
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/send")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> sendCampaign(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(crmService.dispatchCampaign(principal.getUserId(), id, ClientIpResolver.resolve(req)));
    }

    @GetMapping("/api/v1/crm/email/campaigns/{id}/deliveries")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<EmailDeliveryEntity>> campaignDeliveries(@PathVariable UUID id) {
        return ResponseEntity.ok(crmService.listCampaignDeliveries(id));
    }

    @GetMapping("/api/v1/crm/email/deliveries/{deliveryId}/events")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> deliveryEvents(@PathVariable UUID deliveryId) {
        return ResponseEntity.ok(crmService.getDeliveryTimeline(deliveryId));
    }

    @GetMapping("/api/v1/crm/email/diagnostics")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<Map<String, Object>> emailDiagnostics() {
        return ResponseEntity.ok(crmService.getEmailDiagnostics());
    }

    @PostMapping("/api/v1/crm/email/campaigns/{id}/retry-failed")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailCampaignEntity> retryFailed(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        return ResponseEntity.ok(crmService.retryFailedDeliveries(principal.getUserId(), id, ClientIpResolver.resolve(req)));
    }

    @PostMapping("/api/v1/crm/email/deliveries/{deliveryId}/bounce")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailDeliveryEntity> recordBounce(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID deliveryId,
            @RequestBody Map<String, Object> body,
            HttpServletRequest req) {
        String reason = String.valueOf(body.getOrDefault("reason", "HARD_BOUNCE"));
        boolean complaint = Boolean.parseBoolean(String.valueOf(body.getOrDefault("complaint", "false")));
        EmailDeliveryEntity res = crmService.recordBounceOrComplaint(deliveryId, reason, complaint);
        crmService.recordCrmAudit(
                principal.getUserId(),
                complaint ? "EMAIL_DELIVERY_COMPLAINT_RECORDED" : "EMAIL_DELIVERY_BOUNCE_RECORDED",
                "EMAIL_DELIVERY",
                deliveryId.toString(),
                ClientIpResolver.resolve(req),
                Map.of("reason", reason, "actorEmail", principal.getEmail()));
        return ResponseEntity.ok(res);
    }

    @GetMapping("/api/v1/crm/email/suppressions")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER', 'VIEWER')")
    public ResponseEntity<List<EmailSuppressionEntity>> suppressions() {
        return ResponseEntity.ok(crmService.listSuppressions());
    }

    @PostMapping("/api/v1/crm/email/suppressions")
    @PreAuthorize("hasAnyRole('ADMIN', 'CRM_MANAGER', 'MARKETING_MANAGER')")
    public ResponseEntity<EmailSuppressionEntity> addSuppression(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        String email = body.getOrDefault("email", "");
        String reason = body.getOrDefault("reason", "MANUAL");
        EmailSuppressionEntity saved = crmService.suppressEmail(email, reason);
        crmService.recordCrmAudit(
                principal.getUserId(),
                "EMAIL_SUPPRESSION_ADDED",
                "EMAIL_SUPPRESSION",
                saved.getId().toString(),
                ClientIpResolver.resolve(req),
                Map.of("reason", reason, "actorEmail", principal.getEmail()));
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }
}
