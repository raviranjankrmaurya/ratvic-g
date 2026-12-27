// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import static in.ratvic.service.CrmSupport.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmAndEmailService {

    private final CrmCoreService coreService;
    private final CrmRevenueService revenueService;
    private final CrmContactRepository contactRepo;
    private final CrmCompanyRepository companyRepo;
    private final EmailTemplateRepository templateRepo;
    private final AudienceSegmentRepository segmentRepo;
    private final EmailCampaignRepository campaignRepo;
    private final EmailDeliveryRepository deliveryRepo;
    private final EmailDeliveryEventRepository deliveryEventRepo;
    private final EmailSuppressionRepository suppressionRepo;
    private final EmailService emailService;
    private final AuditService auditService;
    private final RatvicProperties properties;
    private final ObjectMapper objectMapper;

    public CrmAndEmailService(
            CrmCoreService coreService,
            CrmRevenueService revenueService,
            CrmContactRepository contactRepo,
            CrmCompanyRepository companyRepo,
            EmailTemplateRepository templateRepo,
            AudienceSegmentRepository segmentRepo,
            EmailCampaignRepository campaignRepo,
            EmailDeliveryRepository deliveryRepo,
            EmailDeliveryEventRepository deliveryEventRepo,
            EmailSuppressionRepository suppressionRepo,
            EmailService emailService,
            AuditService auditService,
            RatvicProperties properties,
            ObjectMapper objectMapper) {
        this.coreService = coreService;
        this.revenueService = revenueService;
        this.contactRepo = contactRepo;
        this.companyRepo = companyRepo;
        this.templateRepo = templateRepo;
        this.segmentRepo = segmentRepo;
        this.campaignRepo = campaignRepo;
        this.deliveryRepo = deliveryRepo;
        this.deliveryEventRepo = deliveryEventRepo;
        this.suppressionRepo = suppressionRepo;
        this.emailService = emailService;
        this.auditService = auditService;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    // ---- Facade methods delegating cleanly to Core & Revenue services ----

    public Map<String, Object> getOverview(Integer rangeDays, String ownerEmail) {
        return coreService.getOverview(rangeDays, ownerEmail);
    }

    public void recordCrmAudit(
            UUID actorUserId,
            String eventType,
            String resourceType,
            String resourceId,
            String ip,
            Map<String, Object> metadata) {
        auditService.record(actorUserId, eventType, resourceType, resourceId, "SUCCESS", ip, metadata);
    }

    public List<Map<String, Object>> search(String q) {
        return coreService.search(q);
    }

    public List<CrmLeadEntity> listLeads() {
        return coreService.listLeads(null, null, null, null, null);
    }

    public List<CrmLeadEntity> listLeads(String q, String stage, String source, String priority, String owner) {
        return coreService.listLeads(q, stage, source, priority, owner);
    }

    public CrmLeadEntity createLead(Map<String, Object> body, String actorEmail) {
        return coreService.createLead(body, actorEmail);
    }

    public Map<String, Object> getLeadDetail(UUID id) {
        return coreService.getLeadDetail(id);
    }

    public CrmLeadEntity updateLead(UUID id, Map<String, Object> body, String actorEmail) {
        return coreService.updateLead(id, body, actorEmail);
    }

    public Map<String, Object> bulkUpdateLeads(List<UUID> ids, String action, String value, String actorEmail) {
        return coreService.bulkUpdateLeads(ids, action, value, actorEmail);
    }

    public CrmContactEntity convertLead(UUID leadId) {
        return (CrmContactEntity) coreService.convertLeadDetailed(leadId, Map.of(), "system").get("contact");
    }

    public Map<String, Object> convertLeadDetailed(UUID leadId, Map<String, Object> body, String actorEmail) {
        return coreService.convertLeadDetailed(leadId, body, actorEmail);
    }

    public String exportLeadsCsv(String q, String stage, String source, String priority, String owner) {
        return coreService.exportLeadsCsv(q, stage, source, priority, owner);
    }

    public Map<String, Object> importLeadsCsv(String csvText, String actorEmail) {
        return coreService.importLeadsCsv(csvText, actorEmail);
    }

    public List<CrmCompanyEntity> listCompanies() {
        return coreService.listCompanies(null, null, null, null);
    }

    public List<CrmCompanyEntity> listCompanies(String q, String industry, String relationshipStatus, String country) {
        return coreService.listCompanies(q, industry, relationshipStatus, country);
    }

    public Map<String, Object> getCompanyDetail(UUID id) {
        return coreService.getCompanyDetail(id);
    }

    public CrmCompanyEntity createCompany(Map<String, Object> body) {
        return coreService.createCompany(body, "system");
    }

    public CrmCompanyEntity createCompany(Map<String, Object> body, String actorEmail) {
        return coreService.createCompany(body, actorEmail);
    }

    public CrmCompanyEntity updateCompany(UUID id, Map<String, Object> body, String actorEmail) {
        return coreService.updateCompany(id, body, actorEmail);
    }

    public Map<String, Object> findDuplicateCandidates() {
        return coreService.findDuplicateCandidates();
    }

    public Map<String, Object> mergeCompanies(UUID primaryCompanyId, UUID duplicateCompanyId, String actorEmail) {
        return coreService.mergeCompanies(primaryCompanyId, duplicateCompanyId, actorEmail);
    }

    public List<CrmContactEntity> listContacts() {
        return coreService.listContacts(null, null, null, null, null);
    }

    public List<CrmContactEntity> listContacts(String q, String consentStatus, Boolean suppressed, String lifecycleStage, UUID companyId) {
        return coreService.listContacts(q, consentStatus, suppressed, lifecycleStage, companyId);
    }

    public Map<String, Object> getContactDetail(UUID id) {
        return coreService.getContactDetail(id);
    }

    public CrmContactEntity createContact(Map<String, Object> body) {
        return coreService.createContact(body, "system");
    }

    public CrmContactEntity createContact(Map<String, Object> body, String actorEmail) {
        return coreService.createContact(body, actorEmail);
    }

    public CrmContactEntity updateContact(UUID id, Map<String, Object> body, String actorEmail) {
        return coreService.updateContact(id, body, actorEmail);
    }

    public CrmContactEntity updateConsent(UUID contactId, boolean marketingConsent) {
        return coreService.updateConsent(contactId, marketingConsent, "CRM_TOGGLE", "v1", "system", null, null);
    }

    public CrmContactEntity updateConsent(UUID contactId, boolean marketingConsent, String source, String policyVersion, String actorEmail, String ip, String notes) {
        return coreService.updateConsent(contactId, marketingConsent, source, policyVersion, actorEmail, ip, notes);
    }

    public String exportContactsCsv(String q, String consentStatus, Boolean suppressed, String lifecycleStage, UUID companyId) {
        return coreService.exportContactsCsv(q, consentStatus, suppressed, lifecycleStage, companyId);
    }

    public Map<String, Object> importContactsCsv(String csvText, String actorEmail) {
        return coreService.importContactsCsv(csvText, actorEmail);
    }

    public List<CrmDealEntity> listDeals() {
        return revenueService.listDeals(null, null, null, false);
    }

    public List<CrmDealEntity> listDeals(String q, String stage, String owner, boolean includeArchived) {
        return revenueService.listDeals(q, stage, owner, includeArchived);
    }

    public Map<String, Object> getDealDetail(UUID id) {
        return revenueService.getDealDetail(id);
    }

    public CrmDealEntity createDeal(Map<String, Object> body, String ownerEmail) {
        return revenueService.createDeal(body, ownerEmail);
    }

    public CrmDealEntity updateDeal(UUID id, Map<String, Object> body, String actorEmail) {
        return revenueService.updateDeal(id, body, actorEmail);
    }

    public CrmDealEntity updateDealStage(UUID dealId, String stage, String actorEmail) {
        return revenueService.updateDealStage(dealId, stage, null, actorEmail);
    }

    public CrmDealEntity updateDealStage(UUID dealId, String stage, String lostReason, String actorEmail) {
        return revenueService.updateDealStage(dealId, stage, lostReason, actorEmail);
    }

    public Map<String, Object> getPipelineBoard(String ownerEmail) {
        return revenueService.getPipelineBoard(ownerEmail);
    }

    public List<CrmTaskEntity> listTasks() {
        return revenueService.listTasks(null, null, null, false);
    }

    public List<CrmTaskEntity> listTasks(String status, String priority, String assignee, boolean overdueOnly) {
        return revenueService.listTasks(status, priority, assignee, overdueOnly);
    }

    public CrmTaskEntity createTask(Map<String, Object> body, String actorEmail) {
        return revenueService.createTask(body, actorEmail);
    }

    public CrmTaskEntity updateTask(UUID id, Map<String, Object> body, String actorEmail) {
        return revenueService.updateTask(id, body, actorEmail);
    }

    public CrmTaskEntity toggleTask(UUID id) {
        return revenueService.toggleTask(id, "system");
    }

    public CrmTaskEntity toggleTask(UUID id, String actorEmail) {
        return revenueService.toggleTask(id, actorEmail);
    }

    public List<CrmTaskEntity> listTaskReminders() {
        return revenueService.listTaskReminders();
    }

    public CrmTaskEntity triggerTaskReminder(UUID id, String actorEmail) {
        return revenueService.triggerTaskReminder(id, actorEmail);
    }

    public List<CrmActivityEntity> listActivities() {
        return revenueService.listActivities(null, null, null);
    }

    public List<CrmActivityEntity> listActivities(String relatedType, UUID relatedId, String activityType) {
        return revenueService.listActivities(relatedType, relatedId, activityType);
    }

    public CrmActivityEntity createActivity(Map<String, Object> body, String actorEmail) {
        return revenueService.createActivity(body, actorEmail);
    }

    public List<CrmProposalEntity> listProposals() {
        return revenueService.listProposals(null, null, null);
    }

    public List<CrmProposalEntity> listProposals(String status, UUID dealId, UUID companyId) {
        return revenueService.listProposals(status, dealId, companyId);
    }

    public Map<String, Object> getProposalDetail(UUID id) {
        return revenueService.getProposalDetail(id);
    }

    public CrmProposalEntity createProposal(Map<String, Object> body, String actorEmail) {
        return revenueService.createProposal(body, actorEmail);
    }

    public CrmProposalEntity createProposalRevision(UUID id, Map<String, Object> body, String actorEmail) {
        return revenueService.createProposalRevision(id, body, actorEmail);
    }

    public CrmProposalEntity updateProposalStatus(UUID id, String status, String actorEmail) {
        return revenueService.updateProposalStatus(id, status, null, actorEmail);
    }

    public CrmProposalEntity updateProposalStatus(UUID id, String status, String rejectedReason, String actorEmail) {
        return revenueService.updateProposalStatus(id, status, rejectedReason, actorEmail);
    }

    public CrmProposalEntity approveProposal(UUID id, String actorEmail) {
        return revenueService.approveProposal(id, actorEmail);
    }

    public Map<String, Object> generateProposalShareLink(UUID id, String actorEmail) {
        Map<String, Object> res = new LinkedHashMap<>(revenueService.generateShareLink(id, actorEmail));
        String base = properties.getPublicApiUrl();
        if (base == null || base.isBlank()) base = "https://ratvic-g.onrender.com";
        if (base.endsWith("/")) base = base.substring(0, base.length() - 1);
        res.put("shareUrl", base + "/api/v1/public/proposals/view?token="
                + URLEncoder.encode(String.valueOf(res.get("shareToken")), StandardCharsets.UTF_8));
        return res;
    }

    public Map<String, Object> viewProposalByShareToken(String rawToken) {
        return revenueService.viewProposalByShareToken(rawToken);
    }

    public byte[] renderProposalPdf(UUID id, String actorEmail) {
        return revenueService.renderProposalPdf(id, actorEmail);
    }

    public Map<String, Object> getCrmReports() {
        return revenueService.getCrmReports(null, null);
    }

    public Map<String, Object> getCrmReports(Integer rangeDays, String ownerEmail) {
        return revenueService.getCrmReports(rangeDays, ownerEmail);
    }

    public String exportReportsCsv(Integer rangeDays, String ownerEmail) {
        return revenueService.exportReportsCsv(rangeDays, ownerEmail);
    }

    // ---- Email Marketing, Consent Segments, Sanitized Templates, Resend Dispatch & Webhooks ----

    public List<EmailTemplateEntity> listTemplates() {
        return templateRepo.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public EmailTemplateEntity createTemplate(Map<String, Object> body) {
        EmailTemplateEntity t = new EmailTemplateEntity();
        t.setName(str(body.get("name")).isEmpty() ? "Template" : str(body.get("name")));
        t.setSubject(str(body.get("subject")).isEmpty() ? "Update" : str(body.get("subject")));
        t.setHtmlBody(sanitizeEmailHtml(str(body.get("htmlBody")).isEmpty() ? "<p>Update</p>" : String.valueOf(body.get("htmlBody"))));
        t.setPlainTextBody(nullableStr(body.get("plainTextBody")));
        t.setCategory(str(body.get("category")).isEmpty() ? "PRODUCT_UPDATE" : str(body.get("category")));
        return templateRepo.save(t);
    }

    @Transactional
    public EmailTemplateEntity updateTemplate(UUID id, Map<String, Object> body) {
        EmailTemplateEntity t = templateRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TEMPLATE_NOT_FOUND", "Email template not found."));
        if (body.containsKey("name") && !str(body.get("name")).isEmpty()) t.setName(str(body.get("name")));
        if (body.containsKey("subject") && !str(body.get("subject")).isEmpty()) t.setSubject(str(body.get("subject")));
        if (body.containsKey("htmlBody")) t.setHtmlBody(sanitizeEmailHtml(String.valueOf(body.get("htmlBody"))));
        if (body.containsKey("plainTextBody")) t.setPlainTextBody(nullableStr(body.get("plainTextBody")));
        if (body.containsKey("category") && !str(body.get("category")).isEmpty()) t.setCategory(str(body.get("category")));
        return templateRepo.save(t);
    }

    public List<CrmContactEntity> evaluateSegmentRecipients(AudienceSegmentEntity segment) {
        Map<String, Object> criteria = segment != null && segment.getCriteriaJson() != null
                ? segment.getCriteriaJson() : Map.of();
        String countryFilter = str(criteria.get("country")).toLowerCase();
        String industryFilter = str(criteria.get("industry")).toLowerCase();
        String companyFilter = str(criteria.get("companyName")).toLowerCase();
        String lifecycleFilter = str(criteria.get("lifecycleStage")).toUpperCase();
        String consentSourceFilter = str(criteria.get("consentSource")).toLowerCase();
        Integer createdAfterDays = integer(criteria.get("createdAfterDays"), null);
        Instant createdCutoff = createdAfterDays != null && createdAfterDays > 0
                ? Instant.now().minus(createdAfterDays, ChronoUnit.DAYS) : null;

        Map<UUID, CrmCompanyEntity> companyMap = new HashMap<>();
        if (!industryFilter.isEmpty() || !countryFilter.isEmpty()) {
            companyRepo.findAll().forEach(co -> companyMap.put(co.getId(), co));
        }

        return contactRepo.findByMarketingConsentTrueAndSuppressedFalse().stream()
                .filter(c -> !suppressionRepo.existsByEmailIgnoreCase(c.getEmail()))
                .filter(c -> {
                    if (!countryFilter.isEmpty()) {
                        String contactCountry = str(c.getCountry()).toLowerCase();
                        String compCountry = c.getCompanyId() != null && companyMap.get(c.getCompanyId()) != null
                                ? str(companyMap.get(c.getCompanyId()).getCountry()).toLowerCase() : "";
                        if (!contactCountry.contains(countryFilter) && !compCountry.contains(countryFilter)) return false;
                    }
                    if (!industryFilter.isEmpty()) {
                        String compIndustry = c.getCompanyId() != null && companyMap.get(c.getCompanyId()) != null
                                ? str(companyMap.get(c.getCompanyId()).getIndustry()).toLowerCase() : "";
                        if (!compIndustry.contains(industryFilter)) return false;
                    }
                    if (!companyFilter.isEmpty() && !str(c.getCompanyName()).toLowerCase().contains(companyFilter)) {
                        return false;
                    }
                    if (!lifecycleFilter.isEmpty() && !lifecycleFilter.equalsIgnoreCase(c.getLifecycleStage())) {
                        return false;
                    }
                    if (!consentSourceFilter.isEmpty() && !str(c.getConsentSource()).toLowerCase().contains(consentSourceFilter)) {
                        return false;
                    }
                    if (createdCutoff != null && c.getCreatedAt().isBefore(createdCutoff)) {
                        return false;
                    }
                    return true;
                })
                .toList();
    }

    public List<Map<String, Object>> listSegments() {
        return segmentRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(s -> Map.<String, Object>of(
                        "id", s.getId(),
                        "name", s.getName(),
                        "filterDescription", s.getFilterDescription(),
                        "criteriaJson", s.getCriteriaJson(),
                        "consentedCount", (long) evaluateSegmentRecipients(s).size(),
                        "createdAt", s.getCreatedAt()
                ))
                .toList();
    }

    public List<CrmContactEntity> getSegmentRecipientsPreview(UUID segmentId) {
        AudienceSegmentEntity seg = segmentRepo.findById(segmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SEGMENT_NOT_FOUND", "Audience segment not found."));
        return evaluateSegmentRecipients(seg);
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> createSegment(Map<String, Object> body) {
        String name = str(body.get("name"));
        if (name.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SEGMENT_NAME_REQUIRED", "Segment name is required.");
        }
        AudienceSegmentEntity seg = new AudienceSegmentEntity();
        seg.setName(name);
        seg.setFilterDescription(str(body.get("filterDescription")).isEmpty()
                ? "Consented non-suppressed contacts" : str(body.get("filterDescription")));
        if (body.get("criteriaJson") instanceof Map<?, ?> rawMap) {
            seg.setCriteriaJson((Map<String, Object>) rawMap);
        } else {
            Map<String, Object> autoCriteria = new LinkedHashMap<>();
            for (String key : List.of("country", "industry", "companyName", "lifecycleStage", "consentSource", "createdAfterDays")) {
                if (!str(body.get(key)).isEmpty()) autoCriteria.put(key, body.get(key));
            }
            seg.setCriteriaJson(autoCriteria);
        }
        seg = segmentRepo.save(seg);
        return Map.of(
                "id", seg.getId(),
                "name", seg.getName(),
                "filterDescription", seg.getFilterDescription(),
                "criteriaJson", seg.getCriteriaJson(),
                "consentedCount", (long) evaluateSegmentRecipients(seg).size(),
                "createdAt", seg.getCreatedAt()
        );
    }

    public List<EmailCampaignEntity> listCampaigns() {
        return campaignRepo.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public EmailCampaignEntity createCampaign(Map<String, Object> body) {
        EmailCampaignEntity c = new EmailCampaignEntity();
        c.setName(str(body.get("name")).isEmpty() ? "Campaign" : str(body.get("name")));
        c.setSubject(str(body.get("subject")).isEmpty() ? "RATVIC Update" : str(body.get("subject")));
        c.setHtmlBody(sanitizeEmailHtml(str(body.get("htmlBody")).isEmpty() ? "<p>Update</p>" : String.valueOf(body.get("htmlBody"))));
        c.setPlainTextBody(nullableStr(body.get("plainTextBody")));
        c.setFromName(str(body.get("fromName")).isEmpty() ? "RATVIC Operations" : str(body.get("fromName")));
        String defaultReply = properties.getResend().getNotifyEmail();
        c.setReplyTo(str(body.get("replyTo")).isEmpty()
                ? (defaultReply != null && !defaultReply.isBlank() ? defaultReply : "operations@ratvic.in")
                : str(body.get("replyTo")));
        c.setTemplateId(uuid(body.get("templateId")));
        c.setSegmentId(uuid(body.get("segmentId")));
        if (!str(body.get("scheduledFor")).isEmpty()) {
            c.setScheduledFor(Instant.parse(str(body.get("scheduledFor"))));
            c.setStatus("SCHEDULED");
        } else {
            c.setStatus("DRAFT");
        }
        return campaignRepo.save(c);
    }

    @Scheduled(fixedDelay = 60000)
    @Transactional
    public void processDueScheduledCampaigns() {
        List<EmailCampaignEntity> due = campaignRepo.findByStatusAndScheduledForBefore("SCHEDULED", Instant.now());
        for (EmailCampaignEntity c : due) {
            dispatchCampaign(null, c.getId(), "scheduler");
        }
    }

    @Transactional
    public EmailCampaignEntity scheduleCampaign(UUID id, Instant scheduledFor, String actorEmail) {
        EmailCampaignEntity c = campaignRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Campaign not found."));
        if (scheduledFor.isBefore(Instant.now().minusSeconds(60))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SCHEDULE_TIME", "Scheduled time cannot be in the past.");
        }
        c.setScheduledFor(scheduledFor);
        c.setStatus("SCHEDULED");
        c = campaignRepo.save(c);
        coreService.recordActivity("CAMPAIGN_SCHEDULED",
                "Scheduled campaign " + c.getName() + " for " + scheduledFor,
                actorEmail, "CAMPAIGN", c.getId(), c.getName());
        return c;
    }

    @Transactional
    public EmailCampaignEntity pauseCampaign(UUID id, String actorEmail) {
        EmailCampaignEntity c = campaignRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Campaign not found."));
        c.setStatus("PAUSED");
        c = campaignRepo.save(c);
        coreService.recordActivity("CAMPAIGN_PAUSED", "Paused campaign " + c.getName(),
                actorEmail, "CAMPAIGN", c.getId(), c.getName());
        return c;
    }

    @Transactional
    public Map<String, Object> sendTestCampaignEmail(UUID id, String toEmail) {
        String target = str(toEmail).toLowerCase();
        if (target.isEmpty() || !target.contains("@")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TEST_EMAIL", "Valid test email is required.");
        }
        EmailCampaignEntity campaign = campaignRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Campaign not found."));
        String providerId = emailService.sendMarketingEmail(
                target,
                "[TEST] " + campaign.getSubject(),
                campaign.getHtmlBody(),
                campaign.getPlainTextBody(),
                campaign.getReplyTo(),
                campaign.getFromName(),
                null);
        return Map.of("status", providerId != null ? "TEST_SENT" : "TEST_FAILED", "providerMessageId", str(providerId));
    }

    private static final Duration UNSUBSCRIBE_TOKEN_TTL = Duration.ofDays(90);

    public String generateUnsubscribeToken(String email) {
        return generateUnsubscribeToken(email, Instant.now().plus(UNSUBSCRIBE_TOKEN_TTL).getEpochSecond());
    }

    public String generateUnsubscribeToken(String email, long expiresAtEpochSeconds) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        if (normalized.isBlank() || !normalized.contains("@")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "Valid email address required for unsubscribe token.");
        }
        String payloadRaw = normalized + "|" + expiresAtEpochSeconds;
        String payloadB64 = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payloadRaw.getBytes(StandardCharsets.UTF_8));
        String signatureB64 = signUnsubscribePayload(payloadB64);
        return payloadB64 + "." + signatureB64;
    }

    public String verifyAndExtractUnsubscribeEmail(String token) {
        if (token == null || token.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNSUBSCRIBE_TOKEN",
                    "This unsubscribe link is missing or invalid.");
        }
        String trimmed = token.trim();
        int dotIdx = trimmed.indexOf('.');
        if (dotIdx <= 0 || dotIdx >= trimmed.length() - 1 || trimmed.indexOf('.', dotIdx + 1) >= 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNSUBSCRIBE_TOKEN",
                    "This unsubscribe link is malformed or invalid.");
        }
        String payloadB64 = trimmed.substring(0, dotIdx);
        String providedSigB64 = trimmed.substring(dotIdx + 1);
        String expectedSigB64 = signUnsubscribePayload(payloadB64);

        boolean sigValid = MessageDigest.isEqual(
                providedSigB64.getBytes(StandardCharsets.UTF_8),
                expectedSigB64.getBytes(StandardCharsets.UTF_8));
        if (!sigValid) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNSUBSCRIBE_TOKEN",
                    "This unsubscribe link failed verification or was modified.");
        }
        try {
            String decoded = new String(Base64.getUrlDecoder().decode(payloadB64), StandardCharsets.UTF_8);
            int sep = decoded.lastIndexOf('|');
            if (sep <= 0 || sep >= decoded.length() - 1) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNSUBSCRIBE_TOKEN",
                        "This unsubscribe link payload is invalid.");
            }
            String email = decoded.substring(0, sep).trim().toLowerCase(Locale.ROOT);
            long expiresAt = Long.parseLong(decoded.substring(sep + 1));
            if (Instant.now().getEpochSecond() > expiresAt) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUBSCRIBE_TOKEN_EXPIRED",
                        "This unsubscribe link has expired. Reply to the email or contact operations@ratvic.in to opt out.");
            }
            if (email.isBlank() || !email.contains("@")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNSUBSCRIBE_TOKEN",
                        "This unsubscribe link contains an invalid email address.");
            }
            return email;
        } catch (ApiException ex) {
            throw ex;
        } catch (RuntimeException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_UNSUBSCRIBE_TOKEN",
                    "This unsubscribe link could not be decoded.");
        }
    }

    private String signUnsubscribePayload(String payloadB64) {
        try {
            String rootSecret = properties.getJwt().getSecret();
            if (rootSecret == null || rootSecret.isBlank()) {
                throw new IllegalStateException("Signing secret is not configured.");
            }
            byte[] keyMaterial = MessageDigest.getInstance("SHA-256")
                    .digest(("ratvic-unsubscribe-v1:" + rootSecret).getBytes(StandardCharsets.UTF_8));
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(keyMaterial, "HmacSHA256"));
            byte[] rawSig = mac.doFinal(payloadB64.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(rawSig);
        } catch (Exception ex) {
            throw new IllegalStateException("Unable to compute unsubscribe token signature.", ex);
        }
    }

    private String buildUnsubscribeUrl(String email) {
        String base = properties.getPublicApiUrl();
        if (base == null || base.isBlank()) base = "https://ratvic-g.onrender.com";
        if (base.endsWith("/")) base = base.substring(0, base.length() - 1);
        String token = generateUnsubscribeToken(email);
        return base + "/api/v1/public/unsubscribe?token=" + URLEncoder.encode(token, StandardCharsets.UTF_8);
    }

    @Transactional
    public EmailCampaignEntity dispatchCampaign(UUID actorUserId, UUID campaignId, String ip) {
        EmailCampaignEntity campaign = campaignRepo.findById(campaignId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Campaign not found."));

        // Evaluate targeted segment if assigned, strictly intersected with consent & non-suppression
        List<CrmContactEntity> candidates;
        if (campaign.getSegmentId() != null) {
            AudienceSegmentEntity seg = segmentRepo.findById(campaign.getSegmentId()).orElse(null);
            candidates = evaluateSegmentRecipients(seg);
        } else {
            candidates = contactRepo.findByMarketingConsentTrueAndSuppressedFalse();
        }

        int accepted = 0;
        int failed = 0;
        int skipped = 0;

        for (CrmContactEntity contact : candidates) {
            // Re-check suppression & consent immediately at dispatch time
            if (!contact.isMarketingConsent() || contact.isSuppressed()
                    || suppressionRepo.existsByEmailIgnoreCase(contact.getEmail())) {
                skipped++;
                continue;
            }
            String unsubscribeUrl = buildUnsubscribeUrl(contact.getEmail());
            String unsubscribeFooter = "<p style='font-size:11px;color:#94A3B8;margin-top:24px;border-top:1px solid #26313B;padding-top:12px;'>"
                    + "Sent by RATVIC AI Operations • <a href='" + unsubscribeUrl
                    + "' style='color:#3DDC97;'>Unsubscribe from marketing updates</a></p>";

            EmailDeliveryEntity delivery = new EmailDeliveryEntity();
            delivery.setCampaignId(campaign.getId());
            delivery.setContactId(contact.getId());
            delivery.setRecipientEmail(contact.getEmail());

            EmailService.SendEmailResult res = emailService.sendMarketingEmailDetailed(
                    contact.getEmail(),
                    campaign.getSubject(),
                    sanitizeEmailHtml(campaign.getHtmlBody()) + unsubscribeFooter,
                    campaign.getPlainTextBody(),
                    campaign.getReplyTo(),
                    campaign.getFromName(),
                    unsubscribeUrl);

            if (res.accepted() && res.providerMessageId() != null) {
                accepted++;
                delivery.setStatus("ACCEPTED");
                delivery.setAcceptedAt(Instant.now());
                delivery.setProviderMessageId(res.providerMessageId());
                delivery.setLastEventType("resend.accepted");
            } else {
                failed++;
                delivery.setStatus("FAILED");
                delivery.setErrorMessage(res.errorDetail() != null
                        ? res.errorDetail() : "Delivery provider rejected or unavailable");
                delivery.setLastEventType("resend.submit_failed");
            }
            deliveryRepo.save(delivery);

            EmailDeliveryEventEntity submitEvt = new EmailDeliveryEventEntity();
            submitEvt.setProviderMessageId(delivery.getProviderMessageId());
            submitEvt.setEventType(res.accepted() ? "email.accepted" : "email.submit_failed");
            submitEvt.setPayloadJson(Map.of(
                    "campaignId", campaign.getId().toString(),
                    "recipientEmail", contact.getEmail(),
                    "status", delivery.getStatus()));
            deliveryEventRepo.save(submitEvt);
        }

        campaign.setStatus("SENT");
        campaign.setSentAt(Instant.now());
        campaign.setSentCount(campaign.getSentCount() + accepted);
        campaign.setFailedCount(campaign.getFailedCount() + failed);
        campaign.setSuppressedSkippedCount(campaign.getSuppressedSkippedCount() + skipped);
        campaign = campaignRepo.save(campaign);

        auditService.record(actorUserId, "EMAIL_CAMPAIGN_DISPATCHED", "EMAIL_CAMPAIGN",
                campaign.getId().toString(), "SUCCESS", ip,
                Map.of("accepted", accepted, "failed", failed, "skippedSuppressed", skipped));
        return campaign;
    }

    public List<EmailDeliveryEntity> listCampaignDeliveries(UUID campaignId) {
        return deliveryRepo.findByCampaignIdOrderByCreatedAtDesc(campaignId);
    }

    @Transactional
    public EmailCampaignEntity retryFailedDeliveries(UUID actorUserId, UUID campaignId, String ip) {
        EmailCampaignEntity campaign = campaignRepo.findById(campaignId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Campaign not found."));

        List<EmailDeliveryEntity> failed = deliveryRepo.findByCampaignIdOrderByCreatedAtDesc(campaignId).stream()
                .filter(d -> "FAILED".equals(d.getStatus()))
                .toList();

        int retriedAccepted = 0;
        for (EmailDeliveryEntity d : failed) {
            Optional<CrmContactEntity> contactOpt = contactRepo.findByEmailIgnoreCase(d.getRecipientEmail());
            if (contactOpt.isEmpty() || !contactOpt.get().isMarketingConsent()
                    || contactOpt.get().isSuppressed()
                    || suppressionRepo.existsByEmailIgnoreCase(d.getRecipientEmail())) {
                d.setStatus("SUPPRESSED");
                deliveryRepo.save(d);
                continue;
            }
            String unsubscribeUrl = buildUnsubscribeUrl(d.getRecipientEmail());
            String unsubscribeFooter = "<p style='font-size:11px;color:#94A3B8;margin-top:24px;border-top:1px solid #26313B;padding-top:12px;'>"
                    + "Sent by RATVIC AI Operations • <a href='" + unsubscribeUrl
                    + "' style='color:#3DDC97;'>Unsubscribe from marketing updates</a></p>";
            String providerId = emailService.sendMarketingEmail(
                    d.getRecipientEmail(),
                    campaign.getSubject(),
                    sanitizeEmailHtml(campaign.getHtmlBody()) + unsubscribeFooter,
                    campaign.getPlainTextBody(),
                    campaign.getReplyTo(),
                    campaign.getFromName(),
                    unsubscribeUrl);
            if (providerId != null) {
                retriedAccepted++;
                d.setStatus("ACCEPTED");
                d.setAcceptedAt(Instant.now());
                d.setProviderMessageId(providerId);
                d.setErrorMessage(null);
                deliveryRepo.save(d);
            }
        }

        campaign.setSentCount(campaign.getSentCount() + retriedAccepted);
        campaign.setFailedCount(Math.max(0, campaign.getFailedCount() - retriedAccepted));
        campaign = campaignRepo.save(campaign);

        auditService.record(actorUserId, "EMAIL_CAMPAIGN_RETRY", "EMAIL_CAMPAIGN",
                campaign.getId().toString(), "SUCCESS", ip, Map.of("retriedAccepted", retriedAccepted));
        return campaign;
    }

    @Transactional
    public EmailDeliveryEntity recordBounceOrComplaint(UUID deliveryId, String reason, boolean complaint) {
        EmailDeliveryEntity d = deliveryRepo.findById(deliveryId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DELIVERY_NOT_FOUND", "Delivery record not found."));
        String targetStatus = complaint ? "COMPLAINED" : "BOUNCED";
        if (targetStatus.equals(d.getStatus())) {
            return d;
        }
        d.setStatus(targetStatus);
        d.setErrorMessage(reason);
        if (complaint) {
            d.setComplainedAt(Instant.now());
        } else {
            d.setBouncedAt(Instant.now());
        }
        d = deliveryRepo.save(d);

        EmailCampaignEntity c = campaignRepo.findById(d.getCampaignId()).orElse(null);
        if (c != null) {
            if (complaint) {
                c.setComplainedCount(c.getComplainedCount() + 1);
                c.setUnsubscribedCount(c.getUnsubscribedCount() + 1);
            } else {
                c.setBouncedCount(c.getBouncedCount() + 1);
            }
            campaignRepo.save(c);
        }

        suppressEmail(d.getRecipientEmail(), complaint ? "SPAM_COMPLAINT" : reason);
        if (complaint) {
            contactRepo.findByEmailIgnoreCase(d.getRecipientEmail()).ifPresent(contact -> {
                if (contact.isMarketingConsent()) {
                    coreService.updateConsent(contact.getId(), false, "RESEND_COMPLAINT", "v1", "webhook", null, reason);
                }
            });
        }
        return d;
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, String> handleResendWebhookRaw(
            String rawPayload,
            String svixId,
            String svixTimestamp,
            String svixSignature) {
        String webhookSecret = properties.getResend().getWebhookSecret();
        if (!verifySvixSignature(webhookSecret, svixId, svixTimestamp, svixSignature, rawPayload)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_WEBHOOK_SIGNATURE",
                    "Invalid Resend webhook signature.");
        }
        if (svixId != null && !svixId.isBlank() && deliveryEventRepo.findBySvixId(svixId).isPresent()) {
            return Map.of("status", "DUPLICATE_IGNORED");
        }
        try {
            Map<String, Object> payload = objectMapper.readValue(rawPayload, Map.class);
            String eventType = str(payload.get("type")).toLowerCase();
            Map<String, Object> data = payload.get("data") instanceof Map<?, ?> m
                    ? (Map<String, Object>) m : Map.of();
            String msgId = nullableStr(data.get("email_id"));

            EmailDeliveryEventEntity evt = new EmailDeliveryEventEntity();
            evt.setSvixId(nullableStr(svixId));
            evt.setProviderMessageId(msgId);
            evt.setEventType(eventType.isEmpty() ? "unknown" : eventType);
            evt.setPayloadJson(payload);
            deliveryEventRepo.save(evt);

            applyResendEvent(eventType, msgId, data);
            return Map.of("status", "PROCESSED", "eventType", eventType);
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_WEBHOOK_PAYLOAD", "Malformed webhook JSON payload.");
        }
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public Map<String, Object> handleResendWebhookLegacyOrVerified(
            String rawPayload,
            String svixId,
            String svixTimestamp,
            String svixSignature) {
        String webhookSecret = properties.getResend().getWebhookSecret();
        if (webhookSecret != null && !webhookSecret.isBlank()) {
            Map<String, String> verified = handleResendWebhookRaw(rawPayload, svixId, svixTimestamp, svixSignature);
            return new LinkedHashMap<>(verified);
        }
        try {
            Map<String, Object> payload = objectMapper.readValue(rawPayload, Map.class);
            handleResendWebhook(payload);
            return Map.of("status", "PROCESSED");
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_WEBHOOK_PAYLOAD", "Malformed webhook JSON payload.");
        }
    }

    @Transactional
    @SuppressWarnings("unchecked")
    public void handleResendWebhook(Map<String, Object> payload) {
        if (payload == null) return;
        String eventType = str(payload.get("type")).toLowerCase();
        Map<String, Object> data = payload.get("data") instanceof Map<?, ?> d ? (Map<String, Object>) d : Map.of();
        String msgId = nullableStr(data.get("email_id"));
        EmailDeliveryEventEntity evt = new EmailDeliveryEventEntity();
        evt.setProviderMessageId(msgId);
        evt.setEventType(eventType.isEmpty() ? "unknown" : eventType);
        evt.setPayloadJson(payload);
        deliveryEventRepo.save(evt);

        applyResendEvent(eventType, msgId, data);
    }

    private void applyResendEvent(String eventType, String msgId, Map<String, Object> data) {
        if (msgId == null || msgId.isBlank()) return;
        Optional<EmailDeliveryEntity> deliveryOpt = deliveryRepo.findByProviderMessageId(msgId);
        if (deliveryOpt.isEmpty()) return;

        EmailDeliveryEntity d = deliveryOpt.get();
        d.setLastEventType(eventType);
        if ("email.sent".equals(eventType)) {
            if (d.getSentAt() == null) d.setSentAt(Instant.now());
            if ("ACCEPTED".equals(d.getStatus())) {
                d.setStatus("SENT");
            }
            deliveryRepo.save(d);
        } else if ("email.delivered".equals(eventType)) {
            if (!"DELIVERED".equals(d.getStatus()) && !"BOUNCED".equals(d.getStatus()) && !"COMPLAINED".equals(d.getStatus())) {
                d.setStatus("DELIVERED");
                d.setDeliveredAt(Instant.now());
                d.setErrorMessage(null);
                deliveryRepo.save(d);
                campaignRepo.findById(d.getCampaignId()).ifPresent(c -> {
                    c.setDeliveredCount(c.getDeliveredCount() + 1);
                    campaignRepo.save(c);
                });
            } else {
                deliveryRepo.save(d);
            }
        } else if ("email.bounced".equals(eventType)) {
            String bounceMsg = extractBounceReason(data);
            recordBounceOrComplaint(d.getId(), bounceMsg, false);
        } else if ("email.complained".equals(eventType)) {
            recordBounceOrComplaint(d.getId(), "RESEND_WEBHOOK_COMPLAINT", true);
        } else if ("email.delivery_delayed".equals(eventType)) {
            d.setDelayedAt(Instant.now());
            d.setErrorMessage("Delivery delayed by remote MX");
            deliveryRepo.save(d);
        } else {
            deliveryRepo.save(d);
        }
    }

    private String extractBounceReason(Map<String, Object> data) {
        if (data != null && data.get("bounce") instanceof Map<?, ?> b && b.get("message") != null) {
            return String.valueOf(b.get("message"));
        }
        return data != null && data.get("reason") != null
                ? String.valueOf(data.get("reason"))
                : "RESEND_WEBHOOK_BOUNCE";
    }

    public Map<String, Object> getDeliveryTimeline(UUID deliveryId) {
        EmailDeliveryEntity d = deliveryRepo.findById(deliveryId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DELIVERY_NOT_FOUND", "Delivery record not found."));
        List<EmailDeliveryEventEntity> events = d.getProviderMessageId() == null
                ? List.of()
                : deliveryEventRepo.findByProviderMessageIdOrderByProcessedAtDesc(d.getProviderMessageId());
        return Map.of("delivery", d, "events", events);
    }

    public Map<String, Object> getEmailDiagnostics() {
        String apiKey = properties.getResend().getApiKey();
        String webhookSecret = properties.getResend().getWebhookSecret();
        boolean resendConfigured = apiKey != null && !apiKey.isBlank() && !apiKey.startsWith("re_test_placeholder");
        boolean webhookConfigured = webhookSecret != null && !webhookSecret.isBlank();

        Map<String, Long> statusCounts = new LinkedHashMap<>();
        for (EmailDeliveryEntity d : deliveryRepo.findAll()) {
            statusCounts.merge(d.getStatus(), 1L, Long::sum);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("resendConfigured", resendConfigured);
        out.put("webhookSecretConfigured", webhookConfigured);
        out.put("fromEmail", properties.getResend().getFromEmail());
        out.put("defaultReplyTo", properties.getResend().getNotifyEmail());
        out.put("deliveryStatusCounts", statusCounts);
        out.put("recentWebhookEvents", deliveryEventRepo.findTop50ByOrderByProcessedAtDesc());
        return out;
    }

    @Transactional
    public EmailSuppressionEntity suppressEmail(String email, String reason) {
        String cleanEmail = str(email).toLowerCase();
        if (cleanEmail.isEmpty() || !cleanEmail.contains("@")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "Valid email address required.");
        }
        EmailSuppressionEntity saved = suppressionRepo.findByEmailIgnoreCase(cleanEmail).orElseGet(() -> {
            EmailSuppressionEntity sup = new EmailSuppressionEntity();
            sup.setEmail(cleanEmail);
            sup.setReason(str(reason).isEmpty() ? "UNSUBSCRIBED" : str(reason));
            return suppressionRepo.save(sup);
        });
        contactRepo.findByEmailIgnoreCase(cleanEmail).ifPresent(c -> {
            c.setSuppressed(true);
            if ("USER_UNSUBSCRIBED".equalsIgnoreCase(reason)) {
                c.setMarketingConsent(false);
                c.setConsentStatus("WITHDRAWN");
                c.setConsentWithdrawnAt(Instant.now());
            }
            contactRepo.save(c);
            coreService.saveConsentRecord(
                    c,
                    "USER_UNSUBSCRIBED".equalsIgnoreCase(reason) ? "WITHDRAWN" : "SUPPRESSED",
                    "PUBLIC_UNSUBSCRIBE",
                    "v1",
                    cleanEmail,
                    null,
                    reason);
        });
        return saved;
    }

    public List<EmailSuppressionEntity> listSuppressions() {
        return suppressionRepo.findAllByOrderByCreatedAtDesc();
    }
}
