package in.ratvic.service;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmAndEmailService {

    private final CrmLeadRepository leadRepo;
    private final CrmCompanyRepository companyRepo;
    private final CrmContactRepository contactRepo;
    private final CrmDealRepository dealRepo;
    private final CrmTaskRepository taskRepo;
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

        return contactRepo.findByEmailIgnoreCase(lead.getEmail()).orElseGet(() -> {
            CrmContactEntity c = new CrmContactEntity();
            c.setFullName(lead.getFullName());
            c.setEmail(lead.getEmail());
            c.setCompanyName(lead.getCompanyName());
            c.setMarketingConsent(false);
            c.setConsentSource(lead.getLeadSource());
            return contactRepo.save(c);
        });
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
        return dealRepo.save(d);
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
    public CrmDealEntity updateDealStage(UUID id, String stage) {
        CrmDealEntity d = dealRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEAL_NOT_FOUND", "Deal not found."));
        d.setStage(stage);
        return dealRepo.save(d);
    }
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
    public List<EmailCampaignEntity> listCampaigns() { return campaignRepo.findAllByOrderByCreatedAtDesc(); }
    public EmailCampaignEntity createCampaign(Map<String, Object> body) {
        EmailCampaignEntity c = new EmailCampaignEntity();
        c.setName(String.valueOf(body.getOrDefault("name", "Campaign")));
        c.setSubject(String.valueOf(body.getOrDefault("subject", "RATVIC Update")));
        c.setHtmlBody(String.valueOf(body.getOrDefault("htmlBody", "<p>Update</p>")));
        c.setStatus("DRAFT");
        return campaignRepo.save(c);
    }
    public List<EmailSuppressionEntity> listSuppressions() { return suppressionRepo.findAllByOrderByCreatedAtDesc(); }
}
