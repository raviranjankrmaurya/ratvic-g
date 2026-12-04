package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmAndEmailService {

    private final CrmLeadRepository leadRepo;
    private final CrmCompanyRepository companyRepo;
    private final CrmContactRepository contactRepo;
    private final CrmDealRepository dealRepo;
    private final CrmTaskRepository taskRepo;
    private final CrmActivityRepository activityRepo;
    private final CrmProposalRepository proposalRepo;
    private final EmailTemplateRepository templateRepo;
    private final AudienceSegmentRepository segmentRepo;
    private final EmailCampaignRepository campaignRepo;
    private final EmailDeliveryRepository deliveryRepo;
    private final EmailSuppressionRepository suppressionRepo;
    private final EmailService emailService;
    private final AuditService auditService;

    public CrmAndEmailService(
            CrmLeadRepository leadRepo,
            CrmCompanyRepository companyRepo,
            CrmContactRepository contactRepo,
            CrmDealRepository dealRepo,
            CrmTaskRepository taskRepo,
            CrmActivityRepository activityRepo,
            CrmProposalRepository proposalRepo,
            EmailTemplateRepository templateRepo,
            AudienceSegmentRepository segmentRepo,
            EmailCampaignRepository campaignRepo,
            EmailDeliveryRepository deliveryRepo,
            EmailSuppressionRepository suppressionRepo,
            EmailService emailService,
            AuditService auditService) {
        this.leadRepo = leadRepo;
        this.companyRepo = companyRepo;
        this.contactRepo = contactRepo;
        this.dealRepo = dealRepo;
        this.taskRepo = taskRepo;
        this.activityRepo = activityRepo;
        this.proposalRepo = proposalRepo;
        this.templateRepo = templateRepo;
        this.segmentRepo = segmentRepo;
        this.campaignRepo = campaignRepo;
        this.deliveryRepo = deliveryRepo;
        this.suppressionRepo = suppressionRepo;
        this.emailService = emailService;
        this.auditService = auditService;
    }

    @Transactional
    public CrmContactEntity convertLead(UUID leadId) {
        CrmLeadEntity lead = leadRepo.findById(leadId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LEAD_NOT_FOUND", "Lead not found."));
        lead.setQualificationStage("CONVERTED");
        leadRepo.save(lead);

        CrmContactEntity contact = contactRepo.findByEmailIgnoreCase(lead.getEmail()).orElseGet(() -> {
            CrmContactEntity c = new CrmContactEntity();
            c.setFullName(lead.getFullName());
            c.setEmail(lead.getEmail());
            c.setCompanyName(lead.getCompanyName());
            c.setMarketingConsent(false);
            c.setConsentSource(lead.getLeadSource());
            return contactRepo.save(c);
        });
        recordActivity("LEAD_CONVERTED", "Converted lead " + lead.getFullName() + " (" + lead.getCompanyName() + ") to contact",
                lead.getEmail(), contact.getId());
        return contact;
    }

    @Transactional
    public CrmContactEntity createContact(Map<String, Object> body) {
        String email = String.valueOf(body.getOrDefault("email", "")).trim().toLowerCase(Locale.ROOT);
        if (email.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMAIL_REQUIRED", "Contact email is required.");
        }
        boolean consent = Boolean.parseBoolean(String.valueOf(body.getOrDefault("marketingConsent", "false")));
        CrmContactEntity c = new CrmContactEntity();
        c.setFullName(String.valueOf(body.getOrDefault("fullName", "")));
        c.setEmail(email);
        c.setCompanyName(String.valueOf(body.getOrDefault("companyName", "")));
        c.setJobTitle(body.get("jobTitle") != null ? String.valueOf(body.get("jobTitle")) : null);
        c.setPhone(body.get("phone") != null ? String.valueOf(body.get("phone")) : null);
        c.setMarketingConsent(consent);
        if (consent) {
            c.setConsentSource(String.valueOf(body.getOrDefault("consentSource", "crm-manual-verified")));
            c.setConsentCapturedAt(Instant.now());
        }
        c.setSuppressed(suppressionRepo.existsByEmailIgnoreCase(email));
        return contactRepo.save(c);
    }

    @Transactional
    public CrmContactEntity updateConsent(UUID contactId, boolean consent) {
        CrmContactEntity c = contactRepo.findById(contactId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONTACT_NOT_FOUND", "Contact not found."));
        c.setMarketingConsent(consent);
        if (consent) {
            c.setConsentCapturedAt(Instant.now());
            c.setConsentSource("crm-consent-update");
        }
        return contactRepo.save(c);
    }

    @Transactional
    public CrmDealEntity createDeal(Map<String, Object> body, String ownerEmail) {
        CrmDealEntity d = new CrmDealEntity();
        d.setTitle(String.valueOf(body.getOrDefault("title", "Enterprise Engagement")));
        d.setCompanyName(String.valueOf(body.getOrDefault("companyName", "Prospect Org")));
        d.setStage(String.valueOf(body.getOrDefault("stage", "DISCOVERY")));
        d.setAmountUsd(new BigDecimal(String.valueOf(body.getOrDefault("amountUsd", "0.00"))));
        d.setOwnerEmail(ownerEmail);
        if (body.get("expectedCloseDate") != null && !String.valueOf(body.get("expectedCloseDate")).isBlank()) {
            d.setExpectedCloseDate(LocalDate.parse(String.valueOf(body.get("expectedCloseDate"))));
        }
        d = dealRepo.save(d);
        recordActivity("DEAL_CREATED", "Created deal " + d.getTitle() + " (" + d.getCompanyName() + ")", ownerEmail, d.getId());
        return d;
    }

    @Transactional
    public CrmDealEntity updateDealStage(UUID id, String stage, String actorEmail) {
        CrmDealEntity d = dealRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEAL_NOT_FOUND", "Deal not found."));
        d.setStage(stage);
        d = dealRepo.save(d);
        recordActivity("DEAL_STAGE_CHANGED", "Moved " + d.getTitle() + " to " + stage, actorEmail, d.getId());
        return d;
    }

    public List<CrmActivityEntity> listActivities() {
        return activityRepo.findTop100ByOrderByCreatedAtDesc();
    }

    @Transactional
    public CrmActivityEntity createActivity(Map<String, Object> body, String actorEmail) {
        String type = String.valueOf(body.getOrDefault("activityType", "NOTE"));
        String summary = String.valueOf(body.getOrDefault("summary", "")).trim();
        if (summary.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ACTIVITY_SUMMARY_REQUIRED", "Activity summary is required.");
        }
        UUID relatedId = body.get("relatedId") != null && !String.valueOf(body.get("relatedId")).isBlank()
                ? UUID.fromString(String.valueOf(body.get("relatedId")))
                : null;
        return recordActivity(type, summary, actorEmail, relatedId);
    }

    private CrmActivityEntity recordActivity(String type, String summary, String actorEmail, UUID relatedId) {
        CrmActivityEntity a = new CrmActivityEntity();
        a.setActivityType(type);
        a.setSummary(summary);
        a.setActorEmail(actorEmail);
        a.setRelatedId(relatedId);
        return activityRepo.save(a);
    }

    public List<CrmProposalEntity> listProposals() {
        return proposalRepo.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public CrmProposalEntity createProposal(Map<String, Object> body, String actorEmail) {
        String title = String.valueOf(body.getOrDefault("title", "")).trim();
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PROPOSAL_TITLE_REQUIRED", "Proposal title is required.");
        }
        CrmProposalEntity p = new CrmProposalEntity();
        if (body.get("dealId") != null && !String.valueOf(body.get("dealId")).isBlank()) {
            p.setDealId(UUID.fromString(String.valueOf(body.get("dealId"))));
        }
        p.setTitle(title);
        p.setStatus(String.valueOf(body.getOrDefault("status", "DRAFT")));
        p.setTotalValueUsd(new BigDecimal(String.valueOf(body.getOrDefault("totalValueUsd", "0.00"))));
        p = proposalRepo.save(p);
        recordActivity("PROPOSAL_CREATED", "Drafted proposal: " + p.getTitle(), actorEmail, p.getId());
        return p;
    }

    @Transactional
    public CrmProposalEntity updateProposalStatus(UUID id, String status, String actorEmail) {
        CrmProposalEntity p = proposalRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND", "Proposal not found."));
        p.setStatus(status);
        p = proposalRepo.save(p);
        recordActivity("PROPOSAL_STATUS_UPDATED", "Proposal " + p.getTitle() + " marked " + status, actorEmail, p.getId());
        return p;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getCrmReports() {
        List<CrmLeadEntity> leads = leadRepo.findAllByOrderByCreatedAtDesc();
        List<CrmContactEntity> contacts = contactRepo.findAllByOrderByCreatedAtDesc();
        List<CrmDealEntity> deals = dealRepo.findAllByOrderByCreatedAtDesc();
        List<CrmProposalEntity> proposals = proposalRepo.findAllByOrderByCreatedAtDesc();
        List<EmailCampaignEntity> campaigns = campaignRepo.findAllByOrderByCreatedAtDesc();

        long convertedLeads = leads.stream().filter(l -> "CONVERTED".equals(l.getQualificationStage())).count();
        long consentedContacts = contacts.stream().filter(c -> c.isMarketingConsent() && !c.isSuppressed()).count();
        long suppressedContacts = contacts.stream().filter(CrmContactEntity::isSuppressed).count();

        BigDecimal openPipelineUsd = deals.stream()
                .filter(d -> !"CLOSED_LOST".equals(d.getStage()) && !"CLOSED_WON".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal closedWonUsd = deals.stream()
                .filter(d -> "CLOSED_WON".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal acceptedProposalsUsd = proposals.stream()
                .filter(p -> "ACCEPTED".equals(p.getStatus()))
                .map(CrmProposalEntity::getTotalValueUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        int totalEmailsSent = campaigns.stream().mapToInt(EmailCampaignEntity::getSentCount).sum();
        int totalDelivered = campaigns.stream().mapToInt(EmailCampaignEntity::getDeliveredCount).sum();
        int totalBounced = campaigns.stream().mapToInt(EmailCampaignEntity::getBouncedCount).sum();

        Map<String, Object> report = new LinkedHashMap<>();
        report.put("totalLeads", leads.size());
        report.put("convertedLeads", convertedLeads);
        report.put("totalContacts", contacts.size());
        report.put("consentedContacts", consentedContacts);
        report.put("suppressedContacts", suppressedContacts);
        report.put("totalCompanies", companyRepo.count());
        report.put("totalDeals", deals.size());
        report.put("openPipelineUsd", openPipelineUsd);
        report.put("closedWonUsd", closedWonUsd);
        report.put("totalProposals", proposals.size());
        report.put("acceptedProposalsUsd", acceptedProposalsUsd);
        report.put("totalCampaigns", campaigns.size());
        report.put("totalEmailsSent", totalEmailsSent);
        report.put("totalEmailsDelivered", totalDelivered);
        report.put("totalEmailsBounced", totalBounced);
        return report;
    }

    @Scheduled(fixedDelay = 60_000)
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
        c.setScheduledFor(scheduledFor);
        c.setStatus("SCHEDULED");
        c = campaignRepo.save(c);
        recordActivity("CAMPAIGN_SCHEDULED", "Scheduled campaign " + c.getName() + " for " + scheduledFor, actorEmail, c.getId());
        return c;
    }

    @Transactional
    public EmailCampaignEntity dispatchCampaign(UUID actorUserId, UUID campaignId, String ip) {
        EmailCampaignEntity campaign = campaignRepo.findById(campaignId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CAMPAIGN_NOT_FOUND", "Campaign not found."));

        // Enforce strict consent and suppression rules: NEVER send without marketing_consent=true & suppressed=false
        List<CrmContactEntity> recipients = contactRepo.findByMarketingConsentTrueAndSuppressedFalse();
        int sent = 0;
        int delivered = 0;
        int bounced = 0;

        for (CrmContactEntity contact : recipients) {
            if (suppressionRepo.existsByEmailIgnoreCase(contact.getEmail())) {
                continue;
            }
            EmailDeliveryEntity delivery = new EmailDeliveryEntity();
            delivery.setCampaignId(campaign.getId());
            delivery.setContactId(contact.getId());
            delivery.setRecipientEmail(contact.getEmail());

            String unsubscribeFooter = "<p style='font-size:11px;color:#94A3B8;margin-top:24px;'>"
                    + "<a href='https://api.ratvic.in/api/v1/public/unsubscribe?email=" + contact.getEmail()
                    + "' style='color:#94A3B8;'>Unsubscribe</a></p>";

            String providerId = emailService.sendMarketingEmail(
                    contact.getEmail(),
                    campaign.getSubject(),
                    campaign.getHtmlBody() + unsubscribeFooter);

            sent++;
            if (providerId != null) {
                delivered++;
                delivery.setStatus("DELIVERED");
                delivery.setProviderMessageId(providerId);
            } else {
                bounced++;
                delivery.setStatus("FAILED");
                delivery.setErrorMessage("Delivery provider rejected or unavailable");
            }
            deliveryRepo.save(delivery);
        }

        campaign.setStatus("SENT");
        campaign.setSentCount(campaign.getSentCount() + sent);
        campaign.setDeliveredCount(campaign.getDeliveredCount() + delivered);
        campaign.setBouncedCount(campaign.getBouncedCount() + bounced);
        campaign = campaignRepo.save(campaign);

        auditService.record(actorUserId, "EMAIL_CAMPAIGN_DISPATCHED", "EMAIL_CAMPAIGN",
                campaign.getId().toString(), "SUCCESS", ip, Map.of("sent", sent, "delivered", delivered));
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

        int retriedSuccess = 0;
        for (EmailDeliveryEntity d : failed) {
            Optional<CrmContactEntity> contactOpt = contactRepo.findByEmailIgnoreCase(d.getRecipientEmail());
            if (contactOpt.isEmpty() || !contactOpt.get().isMarketingConsent()
                    || contactOpt.get().isSuppressed()
                    || suppressionRepo.existsByEmailIgnoreCase(d.getRecipientEmail())) {
                continue;
            }
            String providerId = emailService.sendMarketingEmail(d.getRecipientEmail(), campaign.getSubject(), campaign.getHtmlBody());
            if (providerId != null) {
                retriedSuccess++;
                d.setStatus("DELIVERED");
                d.setProviderMessageId(providerId);
                d.setErrorMessage(null);
                deliveryRepo.save(d);
            }
        }

        campaign.setDeliveredCount(campaign.getDeliveredCount() + retriedSuccess);
        campaign.setBouncedCount(Math.max(0, campaign.getBouncedCount() - retriedSuccess));
        campaign = campaignRepo.save(campaign);

        auditService.record(actorUserId, "EMAIL_CAMPAIGN_RETRY", "EMAIL_CAMPAIGN",
                campaignId.toString(), "SUCCESS", ip, Map.of("retriedDelivered", retriedSuccess));
        return campaign;
    }

    @Transactional
    public EmailDeliveryEntity recordBounceOrComplaint(UUID deliveryId, String reason, boolean isComplaint) {
        EmailDeliveryEntity d = deliveryRepo.findById(deliveryId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DELIVERY_NOT_FOUND", "Delivery record not found."));
        d.setStatus(isComplaint ? "COMPLAINT" : "BOUNCED");
        d.setErrorMessage(reason);
        d = deliveryRepo.save(d);

        suppressEmail(d.getRecipientEmail(), isComplaint ? "COMPLAINT" : "HARD_BOUNCE");

        campaignRepo.findById(d.getCampaignId()).ifPresent(c -> {
            if (isComplaint) {
                c.setUnsubscribedCount(c.getUnsubscribedCount() + 1);
            } else {
                c.setBouncedCount(c.getBouncedCount() + 1);
            }
            campaignRepo.save(c);
        });
        return d;
    }

    @Transactional
    public void handleResendWebhook(Map<String, Object> payload) {
        String type = String.valueOf(payload.getOrDefault("type", ""));
        Object dataObj = payload.get("data");
        if (!(dataObj instanceof Map<?, ?> data)) {
            return;
        }
        String emailId = data.get("email_id") != null ? String.valueOf(data.get("email_id")) : null;
        if ("email.bounced".equals(type) || "email.complained".equals(type)) {
            if (emailId != null) {
                deliveryRepo.findByProviderMessageId(emailId).ifPresent(d ->
                        recordBounceOrComplaint(d.getId(), type, "email.complained".equals(type)));
            }
        }
    }

    @Transactional
    public EmailSuppressionEntity suppressEmail(String email, String reason) {
        String norm = email.trim().toLowerCase(Locale.ROOT);
        contactRepo.findByEmailIgnoreCase(norm).ifPresent(c -> {
            c.setSuppressed(true);
            c.setMarketingConsent(false);
            contactRepo.save(c);
        });
        if (suppressionRepo.existsByEmailIgnoreCase(norm)) {
            return suppressionRepo.findAllByOrderByCreatedAtDesc().stream()
                    .filter(s -> s.getEmail().equalsIgnoreCase(norm))
                    .findFirst()
                    .orElseThrow();
        }
        EmailSuppressionEntity s = new EmailSuppressionEntity();
        s.setEmail(norm);
        s.setReason(reason);
        return suppressionRepo.save(s);
    }

    public List<CrmLeadEntity> listLeads() { return leadRepo.findAllByOrderByCreatedAtDesc(); }
    public List<CrmCompanyEntity> listCompanies() { return companyRepo.findAllByOrderByCreatedAtDesc(); }
    public CrmCompanyEntity createCompany(Map<String, Object> body) {
        CrmCompanyEntity c = new CrmCompanyEntity();
        c.setName(String.valueOf(body.getOrDefault("name", "")));
        c.setDomain(body.get("domain") != null ? String.valueOf(body.get("domain")) : null);
        c.setIndustry(body.get("industry") != null ? String.valueOf(body.get("industry")) : null);
        c.setCountry(body.get("country") != null ? String.valueOf(body.get("country")) : null);
        c.setEmployeeBand(body.get("employeeBand") != null ? String.valueOf(body.get("employeeBand")) : null);
        return companyRepo.save(c);
    }
    public List<CrmContactEntity> listContacts() { return contactRepo.findAllByOrderByCreatedAtDesc(); }
    public List<CrmDealEntity> listDeals() { return dealRepo.findAllByOrderByCreatedAtDesc(); }
    public List<CrmTaskEntity> listTasks() { return taskRepo.findAllByOrderByCreatedAtDesc(); }
    public CrmTaskEntity createTask(Map<String, Object> body, String assignee) {
        CrmTaskEntity t = new CrmTaskEntity();
        t.setTitle(String.valueOf(body.getOrDefault("title", "Follow-up")));
        t.setRelatedType(body.get("relatedType") != null ? String.valueOf(body.get("relatedType")) : "DEAL");
        t.setAssigneeEmail(assignee);
        t.setStatus("OPEN");
        return taskRepo.save(t);
    }
    public CrmTaskEntity toggleTask(UUID id) {
        CrmTaskEntity t = taskRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "Task not found."));
        t.setStatus("DONE".equals(t.getStatus()) ? "OPEN" : "DONE");
        return taskRepo.save(t);
    }
    public List<EmailTemplateEntity> listTemplates() { return templateRepo.findAllByOrderByCreatedAtDesc(); }
    public EmailTemplateEntity createTemplate(Map<String, Object> body) {
        EmailTemplateEntity t = new EmailTemplateEntity();
        t.setName(String.valueOf(body.getOrDefault("name", "Template")));
        t.setSubject(String.valueOf(body.getOrDefault("subject", "Update")));
        t.setHtmlBody(String.valueOf(body.getOrDefault("htmlBody", "<p>Update</p>")));
        t.setCategory(String.valueOf(body.getOrDefault("category", "PRODUCT_UPDATE")));
        return templateRepo.save(t);
    }
    public List<Map<String, Object>> listSegments() {
        long count = contactRepo.countByMarketingConsentTrueAndSuppressedFalse();
        return segmentRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(s -> Map.<String, Object>of(
                        "id", s.getId(),
                        "name", s.getName(),
                        "filterDescription", s.getFilterDescription(),
                        "consentedCount", count,
                        "createdAt", s.getCreatedAt()
                ))
                .toList();
    }
    @Transactional
    public Map<String, Object> createSegment(Map<String, String> body) {
        String name = body.getOrDefault("name", "").trim();
        if (name.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SEGMENT_NAME_REQUIRED", "Segment name is required.");
        }
        AudienceSegmentEntity seg = new AudienceSegmentEntity();
        seg.setName(name);
        seg.setFilterDescription(body.getOrDefault("filterDescription", "Consented non-suppressed contacts"));
        seg = segmentRepo.save(seg);
        return Map.of(
                "id", seg.getId(),
                "name", seg.getName(),
                "filterDescription", seg.getFilterDescription(),
                "consentedCount", contactRepo.countByMarketingConsentTrueAndSuppressedFalse(),
                "createdAt", seg.getCreatedAt()
        );
    }
    public List<EmailCampaignEntity> listCampaigns() { return campaignRepo.findAllByOrderByCreatedAtDesc(); }
    public EmailCampaignEntity createCampaign(Map<String, Object> body) {
        EmailCampaignEntity c = new EmailCampaignEntity();
        c.setName(String.valueOf(body.getOrDefault("name", "Campaign")));
        c.setSubject(String.valueOf(body.getOrDefault("subject", "RATVIC Update")));
        c.setHtmlBody(String.valueOf(body.getOrDefault("htmlBody", "<p>Update</p>")));
        if (body.get("templateId") != null && !String.valueOf(body.get("templateId")).isBlank()) {
            c.setTemplateId(UUID.fromString(String.valueOf(body.get("templateId"))));
        }
        if (body.get("segmentId") != null && !String.valueOf(body.get("segmentId")).isBlank()) {
            c.setSegmentId(UUID.fromString(String.valueOf(body.get("segmentId"))));
        }
        if (body.get("scheduledFor") != null && !String.valueOf(body.get("scheduledFor")).isBlank()) {
            c.setScheduledFor(Instant.parse(String.valueOf(body.get("scheduledFor"))));
            c.setStatus("SCHEDULED");
        } else {
            c.setStatus("DRAFT");
        }
        return campaignRepo.save(c);
    }
    public List<EmailSuppressionEntity> listSuppressions() { return suppressionRepo.findAllByOrderByCreatedAtDesc(); }
}
