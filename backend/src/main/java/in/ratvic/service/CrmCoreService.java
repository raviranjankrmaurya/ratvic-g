// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import static in.ratvic.service.CrmSupport.*;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmCoreService {

    public static final Set<String> LEAD_STAGES = Set.of(
            "INBOUND_NEW", "NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "CONVERTED", "SPAM");
    public static final Set<String> LEAD_PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH", "URGENT");
    public static final Set<String> COMPANY_STATUSES = Set.of(
            "PROSPECT", "QUALIFIED_PROSPECT", "CUSTOMER", "PARTNER", "INACTIVE");
    public static final Set<String> LIFECYCLE_STAGES = Set.of(
            "SUBSCRIBER", "LEAD", "OPPORTUNITY", "CUSTOMER", "EVANGELIST");

    private final CrmLeadRepository leadRepo;
    private final CrmLeadStatusHistoryRepository leadHistoryRepo;
    private final CrmCompanyRepository companyRepo;
    private final CrmContactRepository contactRepo;
    private final CrmContactConsentRecordRepository consentRepo;
    private final CrmDealRepository dealRepo;
    private final CrmDealStageHistoryRepository dealHistoryRepo;
    private final CrmTaskRepository taskRepo;
    private final CrmActivityRepository activityRepo;
    private final CrmProposalRepository proposalRepo;
    private final EmailCampaignRepository campaignRepo;
    private final EmailDeliveryRepository deliveryRepo;
    private final EmailSuppressionRepository suppressionRepo;
    private final AuditLogRepository auditLogRepo;
    private final AuditService auditService;

    public CrmCoreService(
            CrmLeadRepository leadRepo,
            CrmLeadStatusHistoryRepository leadHistoryRepo,
            CrmCompanyRepository companyRepo,
            CrmContactRepository contactRepo,
            CrmContactConsentRecordRepository consentRepo,
            CrmDealRepository dealRepo,
            CrmDealStageHistoryRepository dealHistoryRepo,
            CrmTaskRepository taskRepo,
            CrmActivityRepository activityRepo,
            CrmProposalRepository proposalRepo,
            EmailCampaignRepository campaignRepo,
            EmailDeliveryRepository deliveryRepo,
            EmailSuppressionRepository suppressionRepo,
            AuditLogRepository auditLogRepo,
            AuditService auditService) {
        this.leadRepo = leadRepo;
        this.leadHistoryRepo = leadHistoryRepo;
        this.companyRepo = companyRepo;
        this.contactRepo = contactRepo;
        this.consentRepo = consentRepo;
        this.dealRepo = dealRepo;
        this.dealHistoryRepo = dealHistoryRepo;
        this.taskRepo = taskRepo;
        this.activityRepo = activityRepo;
        this.proposalRepo = proposalRepo;
        this.campaignRepo = campaignRepo;
        this.deliveryRepo = deliveryRepo;
        this.suppressionRepo = suppressionRepo;
        this.auditLogRepo = auditLogRepo;
        this.auditService = auditService;
    }

    public Map<String, Object> getOverview(Integer rangeDays, String ownerEmail) {
        Instant cutoff = (rangeDays != null && rangeDays > 0)
                ? Instant.now().minus(rangeDays, ChronoUnit.DAYS)
                : null;
        String ownerFilter = nullableStr(ownerEmail);

        List<CrmLeadEntity> allLeads = leadRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(l -> cutoff == null || !l.getCreatedAt().isBefore(cutoff))
                .filter(l -> ownerFilter == null || ownerFilter.equalsIgnoreCase(str(l.getOwnerEmail())))
                .toList();
        List<CrmContactEntity> allContacts = contactRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(c -> cutoff == null || !c.getCreatedAt().isBefore(cutoff))
                .toList();
        List<CrmCompanyEntity> allCompanies = companyRepo.findAllByOrderByCreatedAtDesc();
        List<CrmDealEntity> allDeals = dealRepo.findByArchivedFalseOrderByCreatedAtDesc().stream()
                .filter(d -> cutoff == null || !d.getCreatedAt().isBefore(cutoff))
                .filter(d -> ownerFilter == null || ownerFilter.equalsIgnoreCase(d.getOwnerEmail()))
                .toList();
        List<CrmTaskEntity> allTasks = taskRepo.findAllByOrderByCreatedAtDesc();
        List<CrmProposalEntity> allProposals = proposalRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(p -> cutoff == null || !p.getCreatedAt().isBefore(cutoff))
                .toList();
        List<EmailCampaignEntity> allCampaigns = campaignRepo.findAllByOrderByCreatedAtDesc();
        List<EmailDeliveryEntity> allDeliveries = deliveryRepo.findAll();

        long qualifiedLeads = allLeads.stream().filter(l -> "QUALIFIED".equals(l.getQualificationStage())).count();
        long convertedLeads = allLeads.stream().filter(l -> "CONVERTED".equals(l.getQualificationStage())).count();
        long consentedContacts = allContacts.stream().filter(c -> c.isMarketingConsent() && !c.isSuppressed()).count();
        long customerCompanies = allCompanies.stream().filter(c -> "CUSTOMER".equals(c.getRelationshipStatus())).count();

        BigDecimal openPipeline = allDeals.stream()
                .filter(d -> !"CLOSED_WON".equals(d.getStage()) && !"CLOSED_LOST".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal weightedPipeline = allDeals.stream()
                .filter(d -> !"CLOSED_WON".equals(d.getStage()) && !"CLOSED_LOST".equals(d.getStage()))
                .map(d -> d.getAmountUsd().multiply(BigDecimal.valueOf(d.getProbability()))
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal closedWonValue = allDeals.stream()
                .filter(d -> "CLOSED_WON".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long openDealsCount = allDeals.stream()
                .filter(d -> !"CLOSED_WON".equals(d.getStage()) && !"CLOSED_LOST".equals(d.getStage()))
                .count();

        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        long overdueTasks = allTasks.stream()
                .filter(t -> !"DONE".equals(t.getStatus()) && !"CANCELLED".equals(t.getStatus()))
                .filter(t -> t.getDueDate() != null && t.getDueDate().isBefore(today))
                .count();
        long openTasks = allTasks.stream()
                .filter(t -> !"DONE".equals(t.getStatus()) && !"CANCELLED".equals(t.getStatus()))
                .count();

        BigDecimal acceptedProposalValue = allProposals.stream()
                .filter(p -> "ACCEPTED".equals(p.getStatus()))
                .map(CrmProposalEntity::getTotalValueUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long pendingProposalsCount = allProposals.stream()
                .filter(p -> Set.of("SENT", "VIEWED", "IN_REVIEW").contains(p.getStatus()))
                .count();

        double conversionRate = allLeads.isEmpty() ? 0.0
                : Math.round((convertedLeads * 1000.0) / allLeads.size()) / 10.0;

        long acceptedEmails = allDeliveries.stream()
                .filter(d -> Set.of("ACCEPTED", "SENT", "DELIVERED").contains(d.getStatus()))
                .count();
        long deliveredEmails = allDeliveries.stream()
                .filter(d -> "DELIVERED".equals(d.getStatus()))
                .count();
        long bouncedEmails = allDeliveries.stream()
                .filter(d -> "BOUNCED".equals(d.getStatus()) || "FAILED".equals(d.getStatus()))
                .count();
        long complainedEmails = allDeliveries.stream()
                .filter(d -> "COMPLAINED".equals(d.getStatus()))
                .count();
        double emailBounceRatePct = acceptedEmails == 0 ? 0.0
                : Math.round((bouncedEmails * 1000.0) / acceptedEmails) / 10.0;

        List<String> stageOrder = List.of(
                "DISCOVERY", "ARCHITECTURE_REVIEW", "PROPOSAL", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST");
        List<Map<String, Object>> funnel = new ArrayList<>();
        for (String stage : stageOrder) {
            List<CrmDealEntity> matching = allDeals.stream().filter(d -> stage.equals(d.getStage())).toList();
            BigDecimal sum = matching.stream().map(CrmDealEntity::getAmountUsd).reduce(BigDecimal.ZERO, BigDecimal::add);
            funnel.add(Map.of("stage", stage, "count", matching.size(), "valueUsd", sum));
        }

        Map<String, Map<String, Object>> ownerStats = new LinkedHashMap<>();
        for (CrmDealEntity d : allDeals) {
            String owner = str(d.getOwnerEmail()).isEmpty() ? "unassigned" : d.getOwnerEmail();
            ownerStats.computeIfAbsent(owner, k -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("ownerEmail", k);
                m.put("dealCount", 0L);
                m.put("pipelineUsd", BigDecimal.ZERO);
                m.put("closedWonUsd", BigDecimal.ZERO);
                m.put("wonCount", 0L);
                return m;
            });
            Map<String, Object> m = ownerStats.get(owner);
            m.put("dealCount", ((Long) m.get("dealCount")) + 1L);
            if ("CLOSED_WON".equals(d.getStage())) {
                m.put("wonCount", ((Long) m.get("wonCount")) + 1L);
                m.put("closedWonUsd", ((BigDecimal) m.get("closedWonUsd")).add(d.getAmountUsd()));
            } else if (!"CLOSED_LOST".equals(d.getStage())) {
                m.put("pipelineUsd", ((BigDecimal) m.get("pipelineUsd")).add(d.getAmountUsd()));
            }
        }

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalLeads", allLeads.size());
        kpis.put("qualifiedLeads", qualifiedLeads);
        kpis.put("convertedLeads", convertedLeads);
        kpis.put("leadConversionRatePct", conversionRate);
        kpis.put("totalContacts", allContacts.size());
        kpis.put("consentedContacts", consentedContacts);
        kpis.put("suppressedContacts", suppressionRepo.count());
        long activeCompanies = allCompanies.stream().filter(c -> !"INACTIVE".equals(c.getRelationshipStatus())).count();
        kpis.put("totalCompanies", allCompanies.size());
        kpis.put("activeCompanies", activeCompanies);
        kpis.put("customerCompanies", customerCompanies);
        kpis.put("openDealsCount", openDealsCount);
        kpis.put("openPipelineUsd", openPipeline);
        kpis.put("weightedPipelineUsd", weightedPipeline);
        kpis.put("closedWonContractValueUsd", closedWonValue);
        kpis.put("overdueTasksCount", overdueTasks);
        kpis.put("openTasksCount", openTasks);
        kpis.put("pendingProposalsCount", pendingProposalsCount);
        kpis.put("acceptedProposalsUsd", acceptedProposalValue);
        kpis.put("totalCampaigns", allCampaigns.size());
        kpis.put("totalEmailsAccepted", acceptedEmails);
        kpis.put("totalEmailsDelivered", deliveredEmails);
        kpis.put("totalEmailsBounced", bouncedEmails);
        kpis.put("totalEmailsComplained", complainedEmails);
        kpis.put("emailBounceRatePct", emailBounceRatePct);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("kpis", kpis);
        result.put("pipelineFunnel", funnel);
        result.put("ownerPerformance", ownerStats.values());
        result.put("recentLeads", allLeads.stream().limit(6).toList());
        result.put("upcomingTasks", allTasks.stream()
                .filter(t -> !"DONE".equals(t.getStatus()) && !"CANCELLED".equals(t.getStatus()))
                .limit(6)
                .toList());
        result.put("recentActivities", activityRepo.findTop100ByOrderByCreatedAtDesc().stream().limit(8).toList());
        result.put("recentDeals", allDeals.stream().limit(6).toList());
        result.put("recentProposals", allProposals.stream().limit(5).toList());
        result.put("recentCampaigns", allCampaigns.stream().limit(4).toList());
        return result;
    }

    public List<Map<String, Object>> search(String rawQuery) {
        String q = str(rawQuery).toLowerCase();
        if (q.length() < 2) {
            return List.of();
        }
        List<Map<String, Object>> hits = new ArrayList<>();
        for (CrmLeadEntity l : leadRepo.findAllByOrderByCreatedAtDesc()) {
            if (matches(q, l.getFullName(), l.getEmail(), l.getCompanyName(), l.getLeadSource())) {
                hits.add(Map.of(
                        "category", "LEAD",
                        "id", l.getId(),
                        "title", l.getFullName(),
                        "subtitle", l.getCompanyName() + " • " + l.getEmail(),
                        "status", l.getQualificationStage(),
                        "route", "/leads?focus=" + l.getId()
                ));
            }
            if (hits.size() >= 25) break;
        }
        for (CrmContactEntity c : contactRepo.findAllByOrderByCreatedAtDesc()) {
            if (matches(q, c.getFullName(), c.getEmail(), c.getCompanyName(), c.getJobTitle())) {
                hits.add(Map.of(
                        "category", "CONTACT",
                        "id", c.getId(),
                        "title", c.getFullName(),
                        "subtitle", str(c.getCompanyName()) + " • " + c.getEmail(),
                        "status", c.getConsentStatus(),
                        "route", "/contacts?focus=" + c.getId()
                ));
            }
            if (hits.size() >= 25) break;
        }
        for (CrmCompanyEntity co : companyRepo.findAllByOrderByCreatedAtDesc()) {
            if (matches(q, co.getName(), co.getDomain(), co.getIndustry(), co.getCountry())) {
                hits.add(Map.of(
                        "category", "COMPANY",
                        "id", co.getId(),
                        "title", co.getName(),
                        "subtitle", (str(co.getDomain()).isEmpty() ? "No domain" : co.getDomain()) + " • " + str(co.getIndustry()),
                        "status", co.getRelationshipStatus(),
                        "route", "/companies/" + co.getId()
                ));
            }
            if (hits.size() >= 25) break;
        }
        for (CrmDealEntity d : dealRepo.findByArchivedFalseOrderByCreatedAtDesc()) {
            if (matches(q, d.getTitle(), d.getCompanyName(), d.getOwnerEmail())) {
                hits.add(Map.of(
                        "category", "DEAL",
                        "id", d.getId(),
                        "title", d.getTitle(),
                        "subtitle", d.getCompanyName() + " • " + d.getCurrency() + " " + d.getAmountUsd(),
                        "status", d.getStage(),
                        "route", "/deals?focus=" + d.getId()
                ));
            }
            if (hits.size() >= 25) break;
        }
        for (CrmProposalEntity p : proposalRepo.findAllByOrderByCreatedAtDesc()) {
            if (matches(q, p.getTitle(), p.getProposalNumber())) {
                hits.add(Map.of(
                        "category", "PROPOSAL",
                        "id", p.getId(),
                        "title", p.getTitle(),
                        "subtitle", str(p.getProposalNumber()) + " • " + p.getCurrency() + " " + p.getTotalValueUsd(),
                        "status", p.getStatus(),
                        "route", "/proposals?focus=" + p.getId()
                ));
            }
            if (hits.size() >= 25) break;
        }
        return hits;
    }

    private boolean matches(String q, String... values) {
        for (String v : values) {
            if (v != null && v.toLowerCase().contains(q)) {
                return true;
            }
        }
        return false;
    }

    public List<CrmLeadEntity> listLeads(String q, String stage, String source, String priority, String owner) {
        String ql = str(q).toLowerCase();
        String s = str(stage).toUpperCase();
        String src = str(source).toUpperCase();
        String pri = str(priority).toUpperCase();
        String own = str(owner).toLowerCase();
        return leadRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(l -> ql.isEmpty() || matches(ql, l.getFullName(), l.getEmail(), l.getCompanyName(), l.getPhone()))
                .filter(l -> s.isEmpty() || s.equals(l.getQualificationStage()))
                .filter(l -> src.isEmpty() || src.equalsIgnoreCase(l.getLeadSource()))
                .filter(l -> pri.isEmpty() || pri.equals(l.getPriority()))
                .filter(l -> own.isEmpty() || own.equals(str(l.getOwnerEmail()).toLowerCase()))
                .toList();
    }

    @Transactional
    public CrmLeadEntity createLead(Map<String, Object> body, String actorEmail) {
        String email = str(body.get("email")).toLowerCase();
        String fullName = str(body.get("fullName"));
        String companyName = str(body.get("companyName"));
        if (email.isEmpty() || !email.contains("@") || fullName.isEmpty() || companyName.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LEAD_INPUT",
                    "Full name, valid work email, and company name are required.");
        }
        String stage = str(body.get("qualificationStage")).toUpperCase();
        if (stage.isEmpty()) stage = "NEW";
        if (!LEAD_STAGES.contains(stage)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LEAD_STAGE", "Unsupported lead stage: " + stage);
        }
        String priority = str(body.get("priority")).toUpperCase();
        if (priority.isEmpty()) priority = "MEDIUM";
        if (!LEAD_PRIORITIES.contains(priority)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PRIORITY", "Unsupported priority: " + priority);
        }

        CrmLeadEntity lead = new CrmLeadEntity();
        lead.setEmail(email);
        lead.setFullName(fullName);
        lead.setCompanyName(companyName);
        lead.setPhone(validatePhone(nullableStr(body.get("phone"))));
        lead.setJobTitle(nullableStr(body.get("jobTitle")));
        lead.setIndustry(nullableStr(body.get("industry")));
        lead.setCountry(nullableStr(body.get("country")));
        lead.setCity(nullableStr(body.get("city")));
        lead.setLeadSource(str(body.get("leadSource")).isEmpty() ? "MANUAL_CRM" : str(body.get("leadSource")).toUpperCase());
        lead.setReferenceType(str(body.get("referenceType")).isEmpty() ? "CRM_MANUAL" : str(body.get("referenceType")).toUpperCase());
        lead.setReferenceId(UUID.randomUUID());
        lead.setQualificationStage(stage);
        lead.setPriority(priority);
        lead.setOwnerEmail(nullableStr(body.get("ownerEmail")) != null ? nullableStr(body.get("ownerEmail")) : actorEmail);
        lead.setNextFollowupAt(instant(body.get("nextFollowupAt")));
        lead.setEstimatedValueUsd(decimal(body.get("estimatedValueUsd"), null));
        lead.setCurrency(str(body.get("currency")).isEmpty() ? "USD" : str(body.get("currency")).toUpperCase());
        lead.setNotes(nullableStr(body.get("notes")));
        lead = leadRepo.save(lead);

        recordLeadHistory(lead.getId(), null, stage, actorEmail, "Lead created");
        recordActivity("LEAD_CREATED", "Created lead " + fullName + " (" + companyName + ")", actorEmail, "LEAD", lead.getId(), fullName);
        return lead;
    }

    public Map<String, Object> getLeadDetail(UUID leadId) {
        CrmLeadEntity lead = leadRepo.findById(leadId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LEAD_NOT_FOUND", "Lead not found."));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("lead", lead);
        out.put("history", leadHistoryRepo.findByLeadIdOrderByCreatedAtDesc(leadId));
        out.put("activities", activityRepo.findByRelatedIdOrderByCreatedAtDesc(leadId));
        out.put("tasks", taskRepo.findByRelatedIdOrderByCreatedAtDesc(leadId));
        out.put("duplicateContact", contactRepo.findByEmailIgnoreCase(lead.getEmail()).orElse(null));
        out.put("matchingCompany", companyRepo.findFirstByNameIgnoreCase(lead.getCompanyName()).orElse(null));
        return out;
    }

    @Transactional
    public CrmLeadEntity updateLead(UUID leadId, Map<String, Object> body, String actorEmail) {
        CrmLeadEntity lead = leadRepo.findById(leadId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LEAD_NOT_FOUND", "Lead not found."));
        String previousStage = lead.getQualificationStage();

        if (body.containsKey("fullName") && !str(body.get("fullName")).isEmpty()) lead.setFullName(str(body.get("fullName")));
        if (body.containsKey("companyName") && !str(body.get("companyName")).isEmpty()) lead.setCompanyName(str(body.get("companyName")));
        if (body.containsKey("phone")) lead.setPhone(validatePhone(nullableStr(body.get("phone"))));
        if (body.containsKey("jobTitle")) lead.setJobTitle(nullableStr(body.get("jobTitle")));
        if (body.containsKey("industry")) lead.setIndustry(nullableStr(body.get("industry")));
        if (body.containsKey("country")) lead.setCountry(nullableStr(body.get("country")));
        if (body.containsKey("city")) lead.setCity(nullableStr(body.get("city")));
        if (body.containsKey("priority")) {
            String p = str(body.get("priority")).toUpperCase();
            if (!LEAD_PRIORITIES.contains(p)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PRIORITY", "Unsupported priority: " + p);
            }
            lead.setPriority(p);
        }
        if (body.containsKey("ownerEmail")) lead.setOwnerEmail(nullableStr(body.get("ownerEmail")));
        if (body.containsKey("nextFollowupAt")) lead.setNextFollowupAt(instant(body.get("nextFollowupAt")));
        if (body.containsKey("estimatedValueUsd")) lead.setEstimatedValueUsd(decimal(body.get("estimatedValueUsd"), null));
        if (body.containsKey("currency") && !str(body.get("currency")).isEmpty()) {
            lead.setCurrency(str(body.get("currency")).toUpperCase());
        }
        if (body.containsKey("notes")) lead.setNotes(nullableStr(body.get("notes")));
        if (body.containsKey("qualificationStage")) {
            String nextStage = str(body.get("qualificationStage")).toUpperCase();
            if (!LEAD_STAGES.contains(nextStage)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LEAD_STAGE", "Unsupported lead stage: " + nextStage);
            }
            if ("CONVERTED".equals(nextStage) && lead.getConvertedContactId() == null) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "USE_LEAD_CONVERSION",
                        "Use the Lead Conversion workflow to convert a lead into a Contact, Company, and Deal.");
            }
            lead.setQualificationStage(nextStage);
        }
        lead = leadRepo.save(lead);

        if (!previousStage.equals(lead.getQualificationStage())) {
            recordLeadHistory(lead.getId(), previousStage, lead.getQualificationStage(), actorEmail,
                    nullableStr(body.get("stageNote")));
            recordActivity("LEAD_STAGE_CHANGED",
                    lead.getFullName() + " moved from " + previousStage + " to " + lead.getQualificationStage(),
                    actorEmail, "LEAD", lead.getId(), lead.getFullName());
        }
        return lead;
    }

    @Transactional
    public Map<String, Object> bulkUpdateLeads(List<UUID> ids, String action, String value, String actorEmail) {
        if (ids == null || ids.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "LEAD_IDS_REQUIRED", "Select at least one lead.");
        }
        int updated = 0;
        for (UUID id : ids) {
            Optional<CrmLeadEntity> opt = leadRepo.findById(id);
            if (opt.isEmpty()) continue;
            CrmLeadEntity lead = opt.get();
            if ("STAGE".equalsIgnoreCase(action)) {
                String nextStage = str(value).toUpperCase();
                if (!LEAD_STAGES.contains(nextStage) || "CONVERTED".equals(nextStage)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BULK_STAGE", "Unsupported bulk stage: " + nextStage);
                }
                String prev = lead.getQualificationStage();
                lead.setQualificationStage(nextStage);
                leadRepo.save(lead);
                recordLeadHistory(lead.getId(), prev, nextStage, actorEmail, "Bulk stage update");
                updated++;
            } else if ("OWNER".equalsIgnoreCase(action)) {
                lead.setOwnerEmail(nullableStr(value));
                leadRepo.save(lead);
                updated++;
            }
        }
        return Map.of("updated", updated);
    }

    @Transactional
    public Map<String, Object> convertLeadDetailed(UUID leadId, Map<String, Object> body, String actorEmail) {
        CrmLeadEntity lead = leadRepo.findById(leadId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LEAD_NOT_FOUND", "Lead not found."));
        if (lead.getConvertedContactId() != null || "CONVERTED".equals(lead.getQualificationStage())) {
            throw new ApiException(HttpStatus.CONFLICT, "LEAD_ALREADY_CONVERTED",
                    "This lead has already been converted and cannot be duplicated.");
        }
        if ("SPAM".equals(lead.getQualificationStage()) || "UNQUALIFIED".equals(lead.getQualificationStage())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "LEAD_NOT_ELIGIBLE",
                    "Spam or unqualified leads must be re-qualified before conversion.");
        }

        final CrmLeadEntity sourceLead = lead;

        // 1. Resolve or create Company
        CrmCompanyEntity company = null;
        UUID requestedCompanyId = uuid(body.get("companyId"));
        if (requestedCompanyId != null) {
            company = companyRepo.findById(requestedCompanyId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMPANY_NOT_FOUND", "Selected company not found."));
        } else {
            boolean linkOrCreateCompany = !Boolean.FALSE.equals(body.get("createOrLinkCompany"));
            if (linkOrCreateCompany && !str(sourceLead.getCompanyName()).isEmpty()) {
                company = companyRepo.findFirstByNameIgnoreCase(sourceLead.getCompanyName()).orElseGet(() -> {
                    CrmCompanyEntity c = new CrmCompanyEntity();
                    c.setName(sourceLead.getCompanyName());
                    c.setIndustry(sourceLead.getIndustry());
                    c.setCountry(sourceLead.getCountry());
                    c.setRelationshipStatus("QUALIFIED_PROSPECT");
                    c.setOwnerEmail(sourceLead.getOwnerEmail() != null ? sourceLead.getOwnerEmail() : actorEmail);
                    String emailDomain = sourceLead.getEmail().contains("@") ? sourceLead.getEmail().substring(sourceLead.getEmail().indexOf('@') + 1) : null;
                    if (emailDomain != null && !Set.of("gmail.com", "outlook.com", "yahoo.com", "icloud.com").contains(emailDomain)) {
                        c.setDomain(emailDomain);
                    }
                    return companyRepo.save(c);
                });
            }
        }

        // 2. Resolve or create Contact (NEVER implicitly grants marketingConsent!)
        final CrmCompanyEntity finalCompany = company;
        boolean explicitMarketingConsent = Boolean.TRUE.equals(body.get("marketingConsent"))
                && !suppressionRepo.existsByEmailIgnoreCase(sourceLead.getEmail());
        CrmContactEntity contact = contactRepo.findByEmailIgnoreCase(sourceLead.getEmail()).orElseGet(() -> {
            CrmContactEntity c = new CrmContactEntity();
            c.setEmail(sourceLead.getEmail());
            c.setFullName(sourceLead.getFullName());
            c.setPhone(sourceLead.getPhone());
            c.setJobTitle(sourceLead.getJobTitle());
            c.setCountry(sourceLead.getCountry());
            c.setCity(sourceLead.getCity());
            c.setOwnerEmail(sourceLead.getOwnerEmail() != null ? sourceLead.getOwnerEmail() : actorEmail);
            c.setCompanyId(finalCompany != null ? finalCompany.getId() : null);
            c.setCompanyName(finalCompany != null ? finalCompany.getName() : sourceLead.getCompanyName());
            c.setLifecycleStage("OPPORTUNITY");
            c.setSuppressed(suppressionRepo.existsByEmailIgnoreCase(sourceLead.getEmail()));
            if (explicitMarketingConsent) {
                c.setMarketingConsent(true);
                c.setConsentStatus("CONSENTED");
                c.setConsentSource(str(body.get("consentSource")).isEmpty() ? "LEAD_CONVERSION_OPT_IN" : str(body.get("consentSource")));
                c.setConsentCapturedAt(Instant.now());
            } else {
                c.setMarketingConsent(false);
                c.setConsentStatus("NOT_CONSENTED");
            }
            return contactRepo.save(c);
        });
        if (company != null && contact.getCompanyId() == null) {
            contact.setCompanyId(company.getId());
            contact.setCompanyName(company.getName());
            contact = contactRepo.save(contact);
        }
        if (explicitMarketingConsent) {
            saveConsentRecord(contact, "GRANTED", contact.getConsentSource(), "v1", actorEmail, null, "Captured on lead conversion");
        }

        // 3. Optionally create Deal
        CrmDealEntity deal = null;
        if (Boolean.TRUE.equals(body.get("createDeal"))) {
            deal = new CrmDealEntity();
            String dealTitle = str(body.get("dealTitle"));
            deal.setTitle(dealTitle.isEmpty() ? lead.getCompanyName() + " — Automation Engagement" : dealTitle);
            deal.setCompanyId(company != null ? company.getId() : null);
            deal.setCompanyName(company != null ? company.getName() : lead.getCompanyName());
            deal.setContactId(contact.getId());
            deal.setStage("DISCOVERY");
            deal.setProbability(20);
            BigDecimal dealAmt = decimal(body.get("dealAmountUsd"),
                    lead.getEstimatedValueUsd() != null ? lead.getEstimatedValueUsd() : BigDecimal.valueOf(25000));
            deal.setAmountUsd(dealAmt.max(BigDecimal.ZERO));
            deal.setCurrency(str(body.get("currency")).isEmpty() ? lead.getCurrency() : str(body.get("currency")).toUpperCase());
            deal.setOwnerEmail(lead.getOwnerEmail() != null ? lead.getOwnerEmail() : actorEmail);
            deal = dealRepo.save(deal);

            CrmDealStageHistoryEntity dh = new CrmDealStageHistoryEntity();
            dh.setDealId(deal.getId());
            dh.setFromStage(null);
            dh.setToStage("DISCOVERY");
            dh.setChangedByEmail(actorEmail);
            dealHistoryRepo.save(dh);
        }

        // 4. Mark Lead converted cleanly
        String prevStage = lead.getQualificationStage();
        lead.setQualificationStage("CONVERTED");
        lead.setConvertedContactId(contact.getId());
        lead.setConvertedCompanyId(company != null ? company.getId() : null);
        lead.setConvertedDealId(deal != null ? deal.getId() : null);
        lead.setConvertedAt(Instant.now());
        lead = leadRepo.save(lead);

        recordLeadHistory(lead.getId(), prevStage, "CONVERTED", actorEmail, "Converted into contact & account");
        recordActivity("LEAD_CONVERTED",
                "Converted lead " + lead.getFullName() + " (" + lead.getCompanyName() + ")",
                actorEmail, "LEAD", lead.getId(), lead.getFullName());
        auditService.record(null, "CRM_LEAD_CONVERTED", "CRM_LEAD", lead.getId().toString(),
                "SUCCESS", actorEmail, Map.of("contactId", contact.getId().toString()));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("lead", lead);
        out.put("contact", contact);
        out.put("company", company);
        out.put("deal", deal);
        return out;
    }

    public String exportLeadsCsv(String q, String stage, String source, String priority, String owner) {
        StringBuilder sb = new StringBuilder("Full Name,Email,Phone,Company,Source,Stage,Priority,Owner,Estimated Value,Currency,Created At\n");
        for (CrmLeadEntity l : listLeads(q, stage, source, priority, owner)) {
            sb.append(csvCell(l.getFullName())).append(',')
              .append(csvCell(l.getEmail())).append(',')
              .append(csvCell(l.getPhone())).append(',')
              .append(csvCell(l.getCompanyName())).append(',')
              .append(csvCell(l.getLeadSource())).append(',')
              .append(csvCell(l.getQualificationStage())).append(',')
              .append(csvCell(l.getPriority())).append(',')
              .append(csvCell(l.getOwnerEmail())).append(',')
              .append(csvCell(l.getEstimatedValueUsd())).append(',')
              .append(csvCell(l.getCurrency())).append(',')
              .append(csvCell(l.getCreatedAt())).append('\n');
        }
        return sb.toString();
    }

    @Transactional
    public Map<String, Object> importLeadsCsv(String csvText, String actorEmail) {
        List<String[]> rows = parseCsvRows(csvText);
        if (rows.size() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_CSV", "CSV must include a header row and at least one data row.");
        }
        int created = 0;
        int skippedDuplicates = 0;
        for (int i = 1; i < rows.size(); i++) {
            String[] r = rows.get(i);
            String fullName = r.length > 0 ? r[0] : "";
            String email = r.length > 1 ? r[1].toLowerCase() : "";
            String company = r.length > 2 ? r[2] : "";
            String source = r.length > 3 && !r[3].isBlank() ? r[3].toUpperCase() : "CSV_IMPORT";
            if (email.isBlank() || !email.contains("@") || fullName.isBlank() || company.isBlank()) continue;
            if (leadRepo.findFirstByEmailIgnoreCaseOrderByCreatedAtDesc(email).isPresent()) {
                skippedDuplicates++;
                continue;
            }
            createLead(Map.of(
                    "fullName", fullName,
                    "email", email,
                    "companyName", company,
                    "leadSource", source
            ), actorEmail);
            created++;
        }
        return Map.of("created", created, "skippedDuplicates", skippedDuplicates);
    }

    public List<CrmContactEntity> listContacts(String q, String consentStatus, Boolean suppressed, String lifecycleStage, UUID companyId) {
        String ql = str(q).toLowerCase();
        String cs = str(consentStatus).toUpperCase();
        String ls = str(lifecycleStage).toUpperCase();
        return contactRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(c -> ql.isEmpty() || matches(ql, c.getFullName(), c.getEmail(), c.getCompanyName(), c.getJobTitle()))
                .filter(c -> cs.isEmpty() || cs.equals(c.getConsentStatus()))
                .filter(c -> suppressed == null || c.isSuppressed() == suppressed)
                .filter(c -> ls.isEmpty() || ls.equals(c.getLifecycleStage()))
                .filter(c -> companyId == null || companyId.equals(c.getCompanyId()))
                .toList();
    }

    public Map<String, Object> getContactDetail(UUID contactId) {
        CrmContactEntity contact = contactRepo.findById(contactId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONTACT_NOT_FOUND", "Contact not found."));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("contact", contact);
        out.put("company", contact.getCompanyId() != null ? companyRepo.findById(contact.getCompanyId()).orElse(null) : null);
        out.put("consentHistory", consentRepo.findByContactIdOrderByCreatedAtDesc(contactId));
        out.put("activities", activityRepo.findByRelatedIdOrderByCreatedAtDesc(contactId));
        out.put("tasks", taskRepo.findByRelatedIdOrderByCreatedAtDesc(contactId));
        out.put("deals", dealRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(d -> contactId.equals(d.getContactId()))
                .toList());
        return out;
    }

    @Transactional
    public CrmContactEntity createContact(Map<String, Object> body, String actorEmail) {
        String email = str(body.get("email")).toLowerCase();
        String fullName = str(body.get("fullName"));
        if (email.isEmpty() || !email.contains("@") || fullName.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONTACT", "Full name and valid email are required.");
        }
        if (contactRepo.findByEmailIgnoreCase(email).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "CONTACT_EXISTS", "Contact with this email already exists.");
        }
        boolean isSuppressed = suppressionRepo.existsByEmailIgnoreCase(email);
        boolean explicitConsent = Boolean.TRUE.equals(body.get("marketingConsent")) && !isSuppressed;

        CrmContactEntity c = new CrmContactEntity();
        c.setFullName(fullName);
        c.setEmail(email);
        c.setCompanyId(uuid(body.get("companyId")));
        c.setCompanyName(nullableStr(body.get("companyName")));
        if (c.getCompanyId() != null && c.getCompanyName() == null) {
            companyRepo.findById(c.getCompanyId()).ifPresent(co -> c.setCompanyName(co.getName()));
        }
        c.setPhone(nullableStr(body.get("phone")));
        c.setJobTitle(nullableStr(body.get("jobTitle")));
        c.setCountry(nullableStr(body.get("country")));
        c.setCity(nullableStr(body.get("city")));
        c.setOwnerEmail(nullableStr(body.get("ownerEmail")) != null ? nullableStr(body.get("ownerEmail")) : actorEmail);
        String lc = str(body.get("lifecycleStage")).toUpperCase();
        c.setLifecycleStage(LIFECYCLE_STAGES.contains(lc) ? lc : "LEAD");
        c.setSuppressed(isSuppressed);
        c.setMarketingConsent(explicitConsent);
        c.setConsentStatus(explicitConsent ? "CONSENTED" : "NOT_CONSENTED");
        if (explicitConsent) {
            c.setConsentSource(str(body.get("consentSource")).isEmpty() ? "CRM_MANUAL_EXPLICIT" : str(body.get("consentSource")));
            c.setConsentCapturedAt(Instant.now());
            c.setConsentPolicyVersion(str(body.get("policyVersion")).isEmpty() ? "v1" : str(body.get("policyVersion")));
        }
        c.setNotes(nullableStr(body.get("notes")));
        CrmContactEntity saved = contactRepo.save(c);

        if (explicitConsent) {
            saveConsentRecord(saved, "GRANTED", saved.getConsentSource(), saved.getConsentPolicyVersion(),
                    actorEmail, null, "Granted upon contact creation");
        }
        recordActivity("CONTACT_CREATED", "Added contact " + saved.getFullName(), actorEmail, "CONTACT", saved.getId(), saved.getFullName());
        return saved;
    }

    @Transactional
    public CrmContactEntity updateContact(UUID id, Map<String, Object> body, String actorEmail) {
        CrmContactEntity c = contactRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONTACT_NOT_FOUND", "Contact not found."));
        if (body.containsKey("fullName") && !str(body.get("fullName")).isEmpty()) c.setFullName(str(body.get("fullName")));
        if (body.containsKey("phone")) c.setPhone(nullableStr(body.get("phone")));
        if (body.containsKey("jobTitle")) c.setJobTitle(nullableStr(body.get("jobTitle")));
        if (body.containsKey("country")) c.setCountry(nullableStr(body.get("country")));
        if (body.containsKey("city")) c.setCity(nullableStr(body.get("city")));
        if (body.containsKey("ownerEmail")) c.setOwnerEmail(nullableStr(body.get("ownerEmail")));
        if (body.containsKey("notes")) c.setNotes(nullableStr(body.get("notes")));
        if (body.containsKey("companyId")) {
            UUID cid = uuid(body.get("companyId"));
            c.setCompanyId(cid);
            if (cid != null) {
                companyRepo.findById(cid).ifPresent(co -> c.setCompanyName(co.getName()));
            }
        }
        if (body.containsKey("companyName") && !body.containsKey("companyId")) {
            c.setCompanyName(nullableStr(body.get("companyName")));
        }
        if (body.containsKey("lifecycleStage")) {
            String ls = str(body.get("lifecycleStage")).toUpperCase();
            if (!LIFECYCLE_STAGES.contains(ls)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LIFECYCLE_STAGE", "Unsupported lifecycle stage: " + ls);
            }
            c.setLifecycleStage(ls);
        }
        CrmContactEntity saved = contactRepo.save(c);
        recordActivity("CONTACT_UPDATED", "Updated contact profile for " + saved.getFullName(),
                actorEmail, "CONTACT", saved.getId(), saved.getFullName());
        return saved;
    }

    @Transactional
    public CrmContactEntity updateConsent(
            UUID contactId,
            boolean marketingConsent,
            String source,
            String policyVersion,
            String actorEmail,
            String ipAddress,
            String notes) {
        CrmContactEntity contact = contactRepo.findById(contactId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONTACT_NOT_FOUND", "Contact not found."));
        if (marketingConsent && (contact.isSuppressed() || suppressionRepo.existsByEmailIgnoreCase(contact.getEmail()))) {
            throw new ApiException(HttpStatus.CONFLICT, "CONTACT_SUPPRESSED",
                    "Contact is on the suppression list and cannot be opted into marketing campaigns.");
        }
        contact.setMarketingConsent(marketingConsent);
        if (marketingConsent) {
            contact.setConsentStatus("CONSENTED");
            contact.setConsentCapturedAt(Instant.now());
            contact.setConsentWithdrawnAt(null);
            contact.setConsentSource(str(source).isEmpty() ? "CRM_EXPLICIT_CONSENT" : str(source));
            contact.setConsentPolicyVersion(str(policyVersion).isEmpty() ? "v1" : str(policyVersion));
        } else {
            contact.setConsentStatus("WITHDRAWN");
            contact.setConsentWithdrawnAt(Instant.now());
            if (!str(source).isEmpty()) contact.setConsentSource(str(source));
        }
        contact = contactRepo.save(contact);

        saveConsentRecord(
                contact,
                marketingConsent ? "GRANTED" : "WITHDRAWN",
                contact.getConsentSource(),
                contact.getConsentPolicyVersion(),
                actorEmail,
                ipAddress,
                notes);
        recordActivity(marketingConsent ? "CONSENT_GRANTED" : "CONSENT_WITHDRAWN",
                (marketingConsent ? "Marketing consent granted for " : "Marketing consent withdrawn for ") + contact.getEmail(),
                actorEmail != null ? actorEmail : "system",
                "CONTACT", contact.getId(), contact.getFullName());
        return contact;
    }

    public String exportContactsCsv(String q, String consentStatus, Boolean suppressed, String lifecycleStage, UUID companyId) {
        StringBuilder sb = new StringBuilder("Full Name,Email,Phone,Job Title,Company,Country,Lifecycle,Consent Status,Suppressed,Created At\n");
        for (CrmContactEntity c : listContacts(q, consentStatus, suppressed, lifecycleStage, companyId)) {
            sb.append(csvCell(c.getFullName())).append(',')
              .append(csvCell(c.getEmail())).append(',')
              .append(csvCell(c.getPhone())).append(',')
              .append(csvCell(c.getJobTitle())).append(',')
              .append(csvCell(c.getCompanyName())).append(',')
              .append(csvCell(c.getCountry())).append(',')
              .append(csvCell(c.getLifecycleStage())).append(',')
              .append(csvCell(c.getConsentStatus())).append(',')
              .append(csvCell(c.isSuppressed())).append(',')
              .append(csvCell(c.getCreatedAt())).append('\n');
        }
        return sb.toString();
    }

    @Transactional
    public Map<String, Object> importContactsCsv(String csvText, String actorEmail) {
        List<String[]> rows = parseCsvRows(csvText);
        if (rows.size() < 2) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMPTY_CSV", "CSV must include a header row and at least one data row.");
        }
        int created = 0;
        int skippedDuplicates = 0;
        for (int i = 1; i < rows.size(); i++) {
            String[] r = rows.get(i);
            String fullName = r.length > 0 ? r[0] : "";
            String email = r.length > 1 ? r[1].toLowerCase() : "";
            String company = r.length > 2 ? r[2] : "";
            String jobTitle = r.length > 3 ? r[3] : "";
            String phone = r.length > 4 ? r[4] : "";
            if (email.isBlank() || !email.contains("@") || fullName.isBlank()) continue;
            if (contactRepo.findByEmailIgnoreCase(email).isPresent()) {
                skippedDuplicates++;
                continue;
            }
            // Policy: Imported CSV contacts NEVER auto-receive marketingConsent = true
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("fullName", fullName);
            body.put("email", email);
            body.put("companyName", company);
            body.put("jobTitle", jobTitle);
            body.put("phone", phone);
            body.put("marketingConsent", false);
            createContact(body, actorEmail);
            created++;
        }
        return Map.of("created", created, "skippedDuplicates", skippedDuplicates);
    }

    public List<CrmCompanyEntity> listCompanies(String q, String industry, String relationshipStatus, String country) {
        String ql = str(q).toLowerCase();
        String ind = str(industry).toLowerCase();
        String rs = str(relationshipStatus).toUpperCase();
        String ctry = str(country).toLowerCase();
        return companyRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(c -> ql.isEmpty() || matches(ql, c.getName(), c.getDomain(), c.getBusinessEmail()))
                .filter(c -> ind.isEmpty() || str(c.getIndustry()).toLowerCase().contains(ind))
                .filter(c -> rs.isEmpty() || rs.equals(c.getRelationshipStatus()))
                .filter(c -> ctry.isEmpty() || str(c.getCountry()).toLowerCase().contains(ctry))
                .toList();
    }

    public Map<String, Object> getCompanyDetail(UUID companyId) {
        CrmCompanyEntity company = companyRepo.findById(companyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMPANY_NOT_FOUND", "Company not found."));
        List<CrmContactEntity> contacts = contactRepo.findByCompanyIdOrderByCreatedAtDesc(companyId);
        List<CrmLeadEntity> leads = leadRepo.findByCompanyNameIgnoreCaseOrderByCreatedAtDesc(company.getName());
        List<CrmDealEntity> deals = dealRepo.findByCompanyIdOrderByCreatedAtDesc(companyId);
        List<CrmProposalEntity> proposals = proposalRepo.findByCompanyIdOrderByCreatedAtDesc(companyId);
        List<CrmActivityEntity> activities = activityRepo.findByRelatedIdOrderByCreatedAtDesc(companyId);
        List<CrmTaskEntity> tasks = taskRepo.findByRelatedIdOrderByCreatedAtDesc(companyId);

        BigDecimal openPipeline = deals.stream()
                .filter(d -> !d.isArchived() && !"CLOSED_WON".equals(d.getStage()) && !"CLOSED_LOST".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal wonValue = deals.stream()
                .filter(d -> !d.isArchived() && "CLOSED_WON".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("company", company);
        out.put("contacts", contacts);
        out.put("leads", leads);
        out.put("deals", deals);
        out.put("proposals", proposals);
        out.put("activities", activities);
        out.put("tasks", tasks);
        out.put("auditLogs", auditLogRepo.findAll().stream()
                .filter(a -> companyId.toString().equals(a.getResourceId()))
                .limit(25)
                .toList());
        out.put("stats", Map.of(
                "contactsCount", contacts.size(),
                "dealsCount", deals.size(),
                "openPipelineUsd", openPipeline,
                "closedWonUsd", wonValue
        ));
        return out;
    }

    @Transactional
    public CrmCompanyEntity createCompany(Map<String, Object> body, String actorEmail) {
        String name = str(body.get("name"));
        if (name.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "COMPANY_NAME_REQUIRED", "Company name is required.");
        }
        String domain = nullableStr(body.get("domain"));
        if (companyRepo.findFirstByNameIgnoreCase(name).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "COMPANY_EXISTS", "A company with this name already exists.");
        }
        if (domain != null && companyRepo.findFirstByDomainIgnoreCase(domain).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "COMPANY_DOMAIN_EXISTS", "A company with this domain already exists.");
        }
        String rel = str(body.get("relationshipStatus")).toUpperCase();
        if (rel.isEmpty()) rel = "PROSPECT";
        if (!COMPANY_STATUSES.contains(rel)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RELATIONSHIP_STATUS", "Unsupported relationship status: " + rel);
        }

        CrmCompanyEntity c = new CrmCompanyEntity();
        c.setName(name);
        c.setDomain(normalizeAndValidateDomain(domain));
        c.setIndustry(nullableStr(body.get("industry")));
        c.setCountry(normalizeCountry(nullableStr(body.get("country"))));
        c.setEmployeeBand(nullableStr(body.get("employeeBand")));
        c.setRelationshipStatus(rel);
        c.setWebsite(validateWebsite(nullableStr(body.get("website"))));
        c.setBusinessEmail(validateEmailOptional(nullableStr(body.get("businessEmail"))));
        c.setPhone(validatePhone(nullableStr(body.get("phone"))));
        c.setAddress(nullableStr(body.get("address")));
        c.setTaxId(nullableStr(body.get("taxId")));
        c.setOwnerEmail(nullableStr(body.get("ownerEmail")) != null ? nullableStr(body.get("ownerEmail")) : actorEmail);
        c.setDescription(nullableStr(body.get("description")));
        CrmCompanyEntity saved = companyRepo.save(c);
        recordActivity("COMPANY_CREATED", "Created account " + saved.getName(),
                actorEmail != null ? actorEmail : "system", "COMPANY", saved.getId(), saved.getName());
        return saved;
    }

    @Transactional
    public CrmCompanyEntity updateCompany(UUID id, Map<String, Object> body, String actorEmail) {
        CrmCompanyEntity c = companyRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMPANY_NOT_FOUND", "Company not found."));
        if (body.containsKey("name") && !str(body.get("name")).isEmpty()) {
            String nextName = str(body.get("name"));
            companyRepo.findFirstByNameIgnoreCase(nextName).ifPresent(other -> {
                if (!other.getId().equals(id)) {
                    throw new ApiException(HttpStatus.CONFLICT, "COMPANY_EXISTS", "A company with this name already exists.");
                }
            });
            c.setName(nextName);
        }
        if (body.containsKey("domain")) {
            String nextDomain = normalizeAndValidateDomain(nullableStr(body.get("domain")));
            if (nextDomain != null) {
                companyRepo.findFirstByDomainIgnoreCase(nextDomain).ifPresent(other -> {
                    if (!other.getId().equals(id)) {
                        throw new ApiException(HttpStatus.CONFLICT, "COMPANY_DOMAIN_EXISTS", "A company with this domain already exists.");
                    }
                });
            }
            c.setDomain(nextDomain);
        }
        if (body.containsKey("industry")) c.setIndustry(nullableStr(body.get("industry")));
        if (body.containsKey("country")) c.setCountry(normalizeCountry(nullableStr(body.get("country"))));
        if (body.containsKey("employeeBand")) c.setEmployeeBand(nullableStr(body.get("employeeBand")));
        if (body.containsKey("website")) c.setWebsite(validateWebsite(nullableStr(body.get("website"))));
        if (body.containsKey("businessEmail")) c.setBusinessEmail(validateEmailOptional(nullableStr(body.get("businessEmail"))));
        if (body.containsKey("phone")) c.setPhone(validatePhone(nullableStr(body.get("phone"))));
        if (body.containsKey("address")) c.setAddress(nullableStr(body.get("address")));
        if (body.containsKey("taxId")) c.setTaxId(nullableStr(body.get("taxId")));
        if (body.containsKey("ownerEmail")) c.setOwnerEmail(nullableStr(body.get("ownerEmail")));
        if (body.containsKey("description")) c.setDescription(nullableStr(body.get("description")));
        if (body.containsKey("relationshipStatus")) {
            String rel = str(body.get("relationshipStatus")).toUpperCase();
            if (!COMPANY_STATUSES.contains(rel)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RELATIONSHIP_STATUS", "Unsupported relationship status: " + rel);
            }
            c.setRelationshipStatus(rel);
        }
        CrmCompanyEntity saved = companyRepo.save(c);
        recordActivity("COMPANY_UPDATED", "Updated account " + saved.getName(), actorEmail, "COMPANY", saved.getId(), saved.getName());
        return saved;
    }

    public Map<String, Object> findDuplicateCandidates() {
        List<CrmLeadEntity> leads = leadRepo.findAllByOrderByCreatedAtDesc();
        Map<String, List<CrmLeadEntity>> leadsByEmail = new LinkedHashMap<>();
        for (CrmLeadEntity l : leads) {
            if (!"CONVERTED".equals(l.getQualificationStage())) {
                leadsByEmail.computeIfAbsent(l.getEmail().toLowerCase(), k -> new ArrayList<>()).add(l);
            }
        }
        List<Map<String, Object>> duplicateLeadClusters = leadsByEmail.entrySet().stream()
                .filter(e -> e.getValue().size() > 1)
                .map(e -> Map.<String, Object>of("email", e.getKey(), "count", e.getValue().size(), "leads", e.getValue()))
                .toList();

        List<CrmCompanyEntity> companies = companyRepo.findAllByOrderByCreatedAtDesc();
        Map<String, List<CrmCompanyEntity>> companiesByKey = new LinkedHashMap<>();
        for (CrmCompanyEntity co : companies) {
            String norm = co.getName().toLowerCase().replaceAll("[^a-z0-9]+", "");
            if (!norm.isEmpty()) {
                companiesByKey.computeIfAbsent(norm, k -> new ArrayList<>()).add(co);
            }
        }
        List<Map<String, Object>> duplicateCompanyClusters = companiesByKey.entrySet().stream()
                .filter(e -> e.getValue().size() > 1)
                .map(e -> Map.<String, Object>of("normalizedKey", e.getKey(), "count", e.getValue().size(), "companies", e.getValue()))
                .toList();

        return Map.of(
                "duplicateLeads", duplicateLeadClusters,
                "duplicateCompanies", duplicateCompanyClusters,
                "policyNote", "Safe review and explicit merge only; suspected duplicates are never automatically deleted.");
    }

    @Transactional
    public Map<String, Object> mergeCompanies(UUID primaryCompanyId, UUID duplicateCompanyId, String actorEmail) {
        if (primaryCompanyId == null || duplicateCompanyId == null || primaryCompanyId.equals(duplicateCompanyId)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_MERGE_TARGET", "Provide two distinct company IDs to merge.");
        }
        CrmCompanyEntity primary = companyRepo.findById(primaryCompanyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMPANY_NOT_FOUND", "Primary company not found."));
        CrmCompanyEntity duplicate = companyRepo.findById(duplicateCompanyId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "COMPANY_NOT_FOUND", "Duplicate company not found."));

        int movedContacts = 0;
        for (CrmContactEntity contact : contactRepo.findByCompanyIdOrderByCreatedAtDesc(duplicate.getId())) {
            contact.setCompanyId(primary.getId());
            contact.setCompanyName(primary.getName());
            contactRepo.save(contact);
            movedContacts++;
        }
        int movedDeals = 0;
        for (CrmDealEntity deal : dealRepo.findByCompanyIdOrderByCreatedAtDesc(duplicate.getId())) {
            deal.setCompanyId(primary.getId());
            deal.setCompanyName(primary.getName());
            dealRepo.save(deal);
            movedDeals++;
        }
        int movedProposals = 0;
        for (CrmProposalEntity prop : proposalRepo.findByCompanyIdOrderByCreatedAtDesc(duplicate.getId())) {
            prop.setCompanyId(primary.getId());
            proposalRepo.save(prop);
            movedProposals++;
        }
        if (primary.getDomain() == null && duplicate.getDomain() != null) primary.setDomain(duplicate.getDomain());
        if (primary.getIndustry() == null && duplicate.getIndustry() != null) primary.setIndustry(duplicate.getIndustry());
        if (primary.getCountry() == null && duplicate.getCountry() != null) primary.setCountry(duplicate.getCountry());
        companyRepo.save(primary);

        // Non-destructive merge: mark duplicate INACTIVE rather than deleting historical records
        duplicate.setRelationshipStatus("INACTIVE");
        duplicate.setDescription((duplicate.getDescription() == null ? "" : duplicate.getDescription() + "\n")
                + "[MERGED INTO " + primary.getId() + " by " + actorEmail + "]");
        companyRepo.save(duplicate);

        recordActivity("COMPANIES_MERGED",
                "Merged " + duplicate.getName() + " into " + primary.getName(),
                actorEmail, "COMPANY", primary.getId(), primary.getName());
        auditService.record(null, "CRM_COMPANIES_MERGED", "CRM_COMPANY", primary.getId().toString(),
                "SUCCESS", actorEmail, Map.of(
                        "duplicateCompanyId", duplicate.getId().toString(),
                        "movedContacts", movedContacts,
                        "movedDeals", movedDeals,
                        "movedProposals", movedProposals));
        return Map.of(
                "primaryCompany", primary,
                "archivedDuplicate", duplicate,
                "movedContacts", movedContacts,
                "movedDeals", movedDeals,
                "movedProposals", movedProposals);
    }

    private String validatePhone(String phone) {
        if (phone == null) return null;
        if (!phone.matches("^[+0-9()\\-\\s.]{7,24}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PHONE", "Phone number format is invalid.");
        }
        return phone;
    }

    private String validateEmailOptional(String email) {
        if (email == null) return null;
        String norm = email.toLowerCase();
        if (!norm.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]{2,}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_EMAIL", "Email address format is invalid.");
        }
        return norm;
    }

    private String normalizeAndValidateDomain(String domain) {
        if (domain == null) return null;
        String clean = domain.toLowerCase().replaceFirst("^https?://", "").replaceAll("/.*$", "").trim();
        if (clean.isEmpty()) return null;
        if (!clean.matches("^[a-z0-9][a-z0-9.-]*\\.[a-z]{2,}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DOMAIN", "Company domain must be a valid hostname (e.g. company.com).");
        }
        return clean;
    }

    private String validateWebsite(String website) {
        if (website == null) return null;
        if (!website.matches("^https?://[^\\s]{3,250}$")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_WEBSITE_URL", "Website URL must begin with https:// or http://.");
        }
        return website;
    }

    private String normalizeCountry(String country) {
        if (country == null) return null;
        if ("in".equalsIgnoreCase(country)) return "India";
        if ("us".equalsIgnoreCase(country) || "usa".equalsIgnoreCase(country)) return "United States";
        if ("uk".equalsIgnoreCase(country) || "gb".equalsIgnoreCase(country)) return "United Kingdom";
        return country;
    }

    public void saveConsentRecord(
            CrmContactEntity contact,
            String action,
            String source,
            String policyVersion,
            String actorEmail,
            String ipAddress,
            String notes) {
        CrmContactConsentRecordEntity rec = new CrmContactConsentRecordEntity();
        rec.setContactId(contact.getId());
        rec.setEmail(contact.getEmail());
        rec.setAction(action);
        rec.setConsentSource(source);
        rec.setPolicyVersion(policyVersion);
        rec.setActorEmail(actorEmail);
        rec.setIpAddress(ipAddress);
        rec.setNotes(notes);
        consentRepo.save(rec);
    }

    public void recordLeadHistory(UUID leadId, String fromStage, String toStage, String actorEmail, String note) {
        CrmLeadStatusHistoryEntity h = new CrmLeadStatusHistoryEntity();
        h.setLeadId(leadId);
        h.setFromStage(fromStage);
        h.setToStage(toStage);
        h.setChangedByEmail(actorEmail != null ? actorEmail : "system");
        h.setNote(note);
        leadHistoryRepo.save(h);
    }

    public CrmActivityEntity recordActivity(
            String activityType,
            String summary,
            String actorEmail,
            String relatedType,
            UUID relatedId,
            String relatedLabel) {
        CrmActivityEntity a = new CrmActivityEntity();
        a.setActivityType(activityType);
        a.setSummary(summary);
        a.setActorEmail(actorEmail != null ? actorEmail : "system");
        a.setRelatedType(relatedType);
        a.setRelatedId(relatedId);
        a.setRelatedLabel(relatedLabel);
        return activityRepo.save(a);
    }
}
