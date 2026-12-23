// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import static in.ratvic.service.CrmSupport.*;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.JwtService;
import in.ratvic.web.exception.ApiException;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Year;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CrmRevenueService {

    public static final Map<String, Integer> DEAL_STAGE_PROBABILITY = Map.of(
            "DISCOVERY", 20,
            "ARCHITECTURE_REVIEW", 40,
            "PROPOSAL", 60,
            "NEGOTIATION", 80,
            "CLOSED_WON", 100,
            "CLOSED_LOST", 0
    );
    public static final Set<String> TASK_STATUSES = Set.of("OPEN", "IN_PROGRESS", "DONE", "CANCELLED");
    public static final Set<String> TASK_PRIORITIES = Set.of("LOW", "MEDIUM", "HIGH", "URGENT");
    public static final Set<String> PROPOSAL_STATUSES = Set.of(
            "DRAFT", "IN_REVIEW", "SENT", "VIEWED", "ACCEPTED", "REJECTED", "DECLINED", "EXPIRED", "CANCELLED");
    public static final Set<String> SUPPORTED_CURRENCIES = Set.of("USD", "INR", "EUR", "GBP");

    private final CrmDealRepository dealRepo;
    private final CrmDealStageHistoryRepository dealHistoryRepo;
    private final CrmCompanyRepository companyRepo;
    private final CrmContactRepository contactRepo;
    private final CrmTaskRepository taskRepo;
    private final CrmActivityRepository activityRepo;
    private final CrmProposalRepository proposalRepo;
    private final CrmProposalVersionRepository proposalVersionRepo;
    private final CrmLeadRepository leadRepo;
    private final EmailCampaignRepository campaignRepo;
    private final EmailDeliveryRepository deliveryRepo;
    private final EmailSuppressionRepository suppressionRepo;
    private final AuditService auditService;

    public CrmRevenueService(
            CrmDealRepository dealRepo,
            CrmDealStageHistoryRepository dealHistoryRepo,
            CrmCompanyRepository companyRepo,
            CrmContactRepository contactRepo,
            CrmTaskRepository taskRepo,
            CrmActivityRepository activityRepo,
            CrmProposalRepository proposalRepo,
            CrmProposalVersionRepository proposalVersionRepo,
            CrmLeadRepository leadRepo,
            EmailCampaignRepository campaignRepo,
            EmailDeliveryRepository deliveryRepo,
            EmailSuppressionRepository suppressionRepo,
            AuditService auditService) {
        this.dealRepo = dealRepo;
        this.dealHistoryRepo = dealHistoryRepo;
        this.companyRepo = companyRepo;
        this.contactRepo = contactRepo;
        this.taskRepo = taskRepo;
        this.activityRepo = activityRepo;
        this.proposalRepo = proposalRepo;
        this.proposalVersionRepo = proposalVersionRepo;
        this.leadRepo = leadRepo;
        this.campaignRepo = campaignRepo;
        this.deliveryRepo = deliveryRepo;
        this.suppressionRepo = suppressionRepo;
        this.auditService = auditService;
    }

    public List<CrmDealEntity> listDeals(String q, String stage, String owner, boolean includeArchived) {
        String ql = str(q).toLowerCase();
        String s = str(stage).toUpperCase();
        String own = str(owner).toLowerCase();
        List<CrmDealEntity> base = includeArchived
                ? dealRepo.findAllByOrderByCreatedAtDesc()
                : dealRepo.findByArchivedFalseOrderByCreatedAtDesc();
        return base.stream()
                .filter(d -> ql.isEmpty() || d.getTitle().toLowerCase().contains(ql) || d.getCompanyName().toLowerCase().contains(ql))
                .filter(d -> s.isEmpty() || s.equals(d.getStage()))
                .filter(d -> own.isEmpty() || own.equalsIgnoreCase(d.getOwnerEmail()))
                .toList();
    }

    public Map<String, Object> getDealDetail(UUID id) {
        CrmDealEntity deal = dealRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEAL_NOT_FOUND", "Deal not found."));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("deal", deal);
        out.put("stageHistory", dealHistoryRepo.findByDealIdOrderByCreatedAtDesc(id));
        out.put("proposals", proposalRepo.findByDealIdOrderByCreatedAtDesc(id));
        out.put("tasks", taskRepo.findByRelatedIdOrderByCreatedAtDesc(id));
        out.put("activities", activityRepo.findByRelatedIdOrderByCreatedAtDesc(id));
        return out;
    }

    @Transactional
    public CrmDealEntity createDeal(Map<String, Object> body, String ownerEmail) {
        String title = str(body.get("title"));
        String companyName = str(body.get("companyName"));
        UUID companyId = uuid(body.get("companyId"));
        if (companyId != null && companyName.isEmpty()) {
            companyName = companyRepo.findById(companyId).map(CrmCompanyEntity::getName).orElse("");
        }
        if (title.isEmpty() || companyName.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DEAL", "Deal title and company name are required.");
        }
        String stage = str(body.get("stage")).toUpperCase();
        if (stage.isEmpty()) stage = "DISCOVERY";
        if (!DEAL_STAGE_PROBABILITY.containsKey(stage)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DEAL_STAGE", "Unsupported deal stage: " + stage);
        }
        BigDecimal amount = decimal(body.get("amountUsd"), BigDecimal.ZERO);
        if (amount.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DEAL_AMOUNT", "Deal amount cannot be negative.");
        }
        String currency = str(body.get("currency")).toUpperCase();
        if (currency.isEmpty()) currency = "USD";
        if (!SUPPORTED_CURRENCIES.contains(currency)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_CURRENCY", "Unsupported currency: " + currency);
        }

        CrmDealEntity d = new CrmDealEntity();
        d.setTitle(title);
        d.setCompanyId(companyId);
        d.setContactId(uuid(body.get("contactId")));
        d.setCompanyName(companyName);
        d.setStage(stage);
        d.setAmountUsd(amount);
        d.setCurrency(currency);
        Integer prob = integer(body.get("probability"), DEAL_STAGE_PROBABILITY.get(stage));
        d.setProbability(Math.max(0, Math.min(100, prob)));
        d.setOwnerEmail(str(body.get("ownerEmail")).isEmpty() ? ownerEmail : str(body.get("ownerEmail")));
        d.setExpectedCloseDate(localDate(body.get("expectedCloseDate")));
        d.setNotes(nullableStr(body.get("notes")));
        if ("CLOSED_WON".equals(stage) || "CLOSED_LOST".equals(stage)) {
            d.setClosedAt(Instant.now());
        }
        d = dealRepo.save(d);

        CrmDealStageHistoryEntity h = new CrmDealStageHistoryEntity();
        h.setDealId(d.getId());
        h.setFromStage(null);
        h.setToStage(stage);
        h.setChangedByEmail(ownerEmail);
        dealHistoryRepo.save(h);

        logActivity("DEAL_CREATED", "Created deal " + d.getTitle() + " (" + d.getCurrency() + " " + d.getAmountUsd() + ")",
                ownerEmail, "DEAL", d.getId(), d.getTitle());
        return d;
    }

    @Transactional
    public CrmDealEntity updateDeal(UUID id, Map<String, Object> body, String actorEmail) {
        CrmDealEntity d = dealRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEAL_NOT_FOUND", "Deal not found."));
        if (body.containsKey("title") && !str(body.get("title")).isEmpty()) d.setTitle(str(body.get("title")));
        if (body.containsKey("companyId")) {
            UUID cid = uuid(body.get("companyId"));
            d.setCompanyId(cid);
            if (cid != null) {
                Optional<CrmCompanyEntity> coOpt = companyRepo.findById(cid);
                if (coOpt.isPresent()) d.setCompanyName(coOpt.get().getName());
            }
        }
        if (body.containsKey("contactId")) d.setContactId(uuid(body.get("contactId")));
        if (body.containsKey("amountUsd")) {
            BigDecimal amt = decimal(body.get("amountUsd"), d.getAmountUsd());
            if (amt.compareTo(BigDecimal.ZERO) < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DEAL_AMOUNT", "Deal amount cannot be negative.");
            }
            d.setAmountUsd(amt);
        }
        if (body.containsKey("currency") && !str(body.get("currency")).isEmpty()) {
            String cur = str(body.get("currency")).toUpperCase();
            if (!SUPPORTED_CURRENCIES.contains(cur)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_CURRENCY", "Unsupported currency: " + cur);
            }
            d.setCurrency(cur);
        }
        if (body.containsKey("probability")) {
            int p = integer(body.get("probability"), d.getProbability());
            d.setProbability(Math.max(0, Math.min(100, p)));
        }
        if (body.containsKey("ownerEmail") && !str(body.get("ownerEmail")).isEmpty()) d.setOwnerEmail(str(body.get("ownerEmail")));
        if (body.containsKey("expectedCloseDate")) d.setExpectedCloseDate(localDate(body.get("expectedCloseDate")));
        if (body.containsKey("notes")) d.setNotes(nullableStr(body.get("notes")));
        if (body.containsKey("archived")) d.setArchived(Boolean.TRUE.equals(body.get("archived")));
        d = dealRepo.save(d);
        logActivity("DEAL_UPDATED", "Updated deal details for " + d.getTitle(), actorEmail, "DEAL", d.getId(), d.getTitle());
        return d;
    }

    @Transactional
    public CrmDealEntity updateDealStage(UUID dealId, String nextStageRaw, String lostReason, String actorEmail) {
        String nextStage = str(nextStageRaw).toUpperCase();
        if (!DEAL_STAGE_PROBABILITY.containsKey(nextStage)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DEAL_STAGE", "Unsupported pipeline stage: " + nextStage);
        }
        CrmDealEntity deal = dealRepo.findById(dealId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "DEAL_NOT_FOUND", "Deal not found."));
        String previousStage = deal.getStage();
        if (previousStage.equals(nextStage)) {
            return deal;
        }
        if ("CLOSED_LOST".equals(nextStage) && str(lostReason).isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "LOST_REASON_REQUIRED",
                    "A lost reason is required when marking a deal as Closed Lost.");
        }

        deal.setStage(nextStage);
        deal.setProbability(DEAL_STAGE_PROBABILITY.get(nextStage));
        if ("CLOSED_LOST".equals(nextStage)) {
            deal.setLostReason(str(lostReason));
            deal.setClosedAt(Instant.now());
        } else if ("CLOSED_WON".equals(nextStage)) {
            deal.setLostReason(null);
            deal.setClosedAt(Instant.now());
        } else {
            deal.setLostReason(null);
            deal.setClosedAt(null);
        }
        deal = dealRepo.save(deal);

        CrmDealStageHistoryEntity h = new CrmDealStageHistoryEntity();
        h.setDealId(deal.getId());
        h.setFromStage(previousStage);
        h.setToStage(nextStage);
        h.setChangedByEmail(actorEmail);
        h.setLostReason("CLOSED_LOST".equals(nextStage) ? deal.getLostReason() : null);
        dealHistoryRepo.save(h);

        logActivity("DEAL_STAGE_CHANGED",
                "Deal " + deal.getTitle() + " moved from " + previousStage + " to " + nextStage,
                actorEmail, "DEAL", deal.getId(), deal.getTitle());
        auditService.record(null, "CRM_DEAL_STAGE_CHANGED", "CRM_DEAL", deal.getId().toString(),
                "SUCCESS", actorEmail, Map.of("from", previousStage, "to", nextStage));
        return deal;
    }

    public Map<String, Object> getPipelineBoard(String ownerEmail) {
        List<CrmDealEntity> deals = listDeals(null, null, ownerEmail, false);
        List<String> order = List.of("DISCOVERY", "ARCHITECTURE_REVIEW", "PROPOSAL", "NEGOTIATION", "CLOSED_WON", "CLOSED_LOST");
        List<Map<String, Object>> columns = new ArrayList<>();
        for (String stage : order) {
            List<CrmDealEntity> cards = deals.stream().filter(d -> stage.equals(d.getStage())).toList();
            BigDecimal sum = cards.stream().map(CrmDealEntity::getAmountUsd).reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal weighted = cards.stream()
                    .map(d -> d.getAmountUsd().multiply(BigDecimal.valueOf(d.getProbability()))
                            .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP))
                    .reduce(BigDecimal.ZERO, BigDecimal::add);
            columns.add(Map.of(
                    "stage", stage,
                    "count", cards.size(),
                    "totalUsd", sum,
                    "weightedUsd", weighted,
                    "deals", cards
            ));
        }
        long won = deals.stream().filter(d -> "CLOSED_WON".equals(d.getStage())).count();
        long lost = deals.stream().filter(d -> "CLOSED_LOST".equals(d.getStage())).count();
        double winRate = (won + lost) == 0 ? 0.0 : Math.round((won * 1000.0) / (won + lost)) / 10.0;
        return Map.of("columns", columns, "winRatePct", winRate, "totalDeals", deals.size());
    }

    public List<CrmTaskEntity> listTasks(String status, String priority, String assignee, boolean overdueOnly) {
        String st = str(status).toUpperCase();
        String pri = str(priority).toUpperCase();
        String asg = str(assignee).toLowerCase();
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        return taskRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(t -> enrichTaskOverdue(t, today))
                .filter(t -> st.isEmpty() || st.equals(t.getStatus()))
                .filter(t -> pri.isEmpty() || pri.equals(t.getPriority()))
                .filter(t -> asg.isEmpty() || asg.equalsIgnoreCase(t.getAssigneeEmail()))
                .filter(t -> !overdueOnly || t.isOverdue())
                .toList();
    }

    public List<CrmTaskEntity> listTaskReminders() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate soonCutoff = today.plusDays(3);
        return taskRepo.findAllByOrderByCreatedAtDesc().stream()
                .map(t -> enrichTaskOverdue(t, today))
                .filter(t -> !"DONE".equals(t.getStatus()) && !"CANCELLED".equals(t.getStatus()))
                .filter(t -> t.isOverdue() || (t.getDueDate() != null && !t.getDueDate().isAfter(soonCutoff)))
                .toList();
    }

    @Transactional
    public CrmTaskEntity triggerTaskReminder(UUID id, String actorEmail) {
        CrmTaskEntity t = taskRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "Task not found."));
        if ("DONE".equals(t.getStatus()) || "CANCELLED".equals(t.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "TASK_ALREADY_CLOSED",
                    "Cannot send a reminder for a completed or cancelled task.");
        }
        t.setReminderSentAt(Instant.now());
        t.setReminderCount(t.getReminderCount() + 1);
        t = taskRepo.save(t);
        enrichTaskOverdue(t, LocalDate.now(ZoneOffset.UTC));
        logActivity("TASK_REMINDER_SENT",
                "Dispatched reminder #" + t.getReminderCount() + " to " + t.getAssigneeEmail() + " for: " + t.getTitle(),
                actorEmail, t.getRelatedType(), t.getRelatedId(), t.getTitle());
        auditService.record(null, "CRM_TASK_REMINDER_SENT", "CRM_TASK", t.getId().toString(),
                "SUCCESS", actorEmail, Map.of("assignee", t.getAssigneeEmail(), "reminderCount", t.getReminderCount()));
        return t;
    }

    private CrmTaskEntity enrichTaskOverdue(CrmTaskEntity t, LocalDate today) {
        boolean closed = "DONE".equals(t.getStatus()) || "CANCELLED".equals(t.getStatus());
        if (!closed && t.getDueDate() != null && t.getDueDate().isBefore(today)) {
            t.setOverdue(true);
            t.setDaysOverdue(ChronoUnit.DAYS.between(t.getDueDate(), today));
        } else {
            t.setOverdue(false);
            t.setDaysOverdue(0);
        }
        return t;
    }

    @Transactional
    public CrmTaskEntity createTask(Map<String, Object> body, String actorEmail) {
        String title = str(body.get("title"));
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TASK_TITLE_REQUIRED", "Task title is required.");
        }
        String pri = str(body.get("priority")).toUpperCase();
        if (pri.isEmpty()) pri = "MEDIUM";
        if (!TASK_PRIORITIES.contains(pri)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PRIORITY", "Unsupported task priority: " + pri);
        }
        CrmTaskEntity t = new CrmTaskEntity();
        t.setTitle(title);
        t.setDescription(nullableStr(body.get("description")));
        t.setPriority(pri);
        t.setRelatedType(nullableStr(body.get("relatedType")));
        t.setRelatedId(uuid(body.get("relatedId")));
        t.setRelatedLabel(nullableStr(body.get("relatedLabel")));
        t.setAssigneeEmail(str(body.get("assigneeEmail")).isEmpty() ? actorEmail : str(body.get("assigneeEmail")));
        t.setDueDate(localDate(body.get("dueDate")));
        t.setStatus("OPEN");
        CrmTaskEntity saved = enrichTaskOverdue(taskRepo.save(t), LocalDate.now(ZoneOffset.UTC));
        logActivity("TASK_CREATED", "Assigned task: " + saved.getTitle(), actorEmail,
                saved.getRelatedType(), saved.getRelatedId(), saved.getTitle());
        return saved;
    }

    @Transactional
    public CrmTaskEntity updateTask(UUID id, Map<String, Object> body, String actorEmail) {
        CrmTaskEntity t = taskRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "Task not found."));
        String prevStatus = t.getStatus();
        if (body.containsKey("title") && !str(body.get("title")).isEmpty()) t.setTitle(str(body.get("title")));
        if (body.containsKey("description")) t.setDescription(nullableStr(body.get("description")));
        if (body.containsKey("priority")) {
            String pri = str(body.get("priority")).toUpperCase();
            if (!TASK_PRIORITIES.contains(pri)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PRIORITY", "Unsupported task priority: " + pri);
            }
            t.setPriority(pri);
        }
        if (body.containsKey("assigneeEmail") && !str(body.get("assigneeEmail")).isEmpty()) {
            t.setAssigneeEmail(str(body.get("assigneeEmail")));
        }
        if (body.containsKey("dueDate")) t.setDueDate(localDate(body.get("dueDate")));
        if (body.containsKey("status")) {
            String nextStatus = str(body.get("status")).toUpperCase();
            if (!TASK_STATUSES.contains(nextStatus)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TASK_STATUS", "Unsupported task status: " + nextStatus);
            }
            t.setStatus(nextStatus);
            t.setCompletedAt("DONE".equals(nextStatus) ? Instant.now() : null);
        }
        t = enrichTaskOverdue(taskRepo.save(t), LocalDate.now(ZoneOffset.UTC));
        if (!"DONE".equals(prevStatus) && "DONE".equals(t.getStatus())) {
            logActivity("TASK_COMPLETED", "Completed task: " + t.getTitle(), actorEmail,
                    t.getRelatedType(), t.getRelatedId(), t.getTitle());
        }
        return t;
    }

    @Transactional
    public CrmTaskEntity toggleTask(UUID id, String actorEmail) {
        CrmTaskEntity t = taskRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TASK_NOT_FOUND", "Task not found."));
        boolean markingDone = !"DONE".equals(t.getStatus());
        t.setStatus(markingDone ? "DONE" : "OPEN");
        t.setCompletedAt(markingDone ? Instant.now() : null);
        t = enrichTaskOverdue(taskRepo.save(t), LocalDate.now(ZoneOffset.UTC));
        if (markingDone) {
            logActivity("TASK_COMPLETED", "Completed task: " + t.getTitle(),
                    actorEmail != null ? actorEmail : t.getAssigneeEmail(),
                    t.getRelatedType(), t.getRelatedId(), t.getTitle());
        }
        return t;
    }

    public List<CrmActivityEntity> listActivities(String relatedType, UUID relatedId, String activityType) {
        List<CrmActivityEntity> base = relatedId != null
                ? activityRepo.findByRelatedIdOrderByCreatedAtDesc(relatedId)
                : activityRepo.findTop100ByOrderByCreatedAtDesc();
        String rt = str(relatedType).toUpperCase();
        String at = str(activityType).toUpperCase();
        return base.stream()
                .filter(a -> rt.isEmpty() || rt.equalsIgnoreCase(str(a.getRelatedType())))
                .filter(a -> at.isEmpty() || at.equalsIgnoreCase(a.getActivityType()))
                .toList();
    }

    @Transactional
    public CrmActivityEntity createActivity(Map<String, Object> body, String actorEmail) {
        String type = str(body.get("activityType")).toUpperCase();
        if (type.isEmpty()) type = "NOTE";
        String summary = str(body.get("summary"));
        if (summary.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ACTIVITY_SUMMARY_REQUIRED", "Activity summary is required.");
        }
        CrmActivityEntity a = new CrmActivityEntity();
        a.setActivityType(type);
        a.setSummary(summary);
        a.setActorEmail(actorEmail);
        a.setRelatedType(nullableStr(body.get("relatedType")));
        a.setRelatedId(uuid(body.get("relatedId")));
        a.setRelatedLabel(nullableStr(body.get("relatedLabel")));
        a.setNotes(nullableStr(body.get("notes")));
        a.setOutcome(nullableStr(body.get("outcome")));
        return activityRepo.save(a);
    }

    public List<CrmProposalEntity> listProposals(String status, UUID dealId, UUID companyId) {
        String st = str(status).toUpperCase();
        return proposalRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(p -> st.isEmpty() || st.equals(p.getStatus()))
                .filter(p -> dealId == null || dealId.equals(p.getDealId()))
                .filter(p -> companyId == null || companyId.equals(p.getCompanyId()))
                .toList();
    }

    public Map<String, Object> getProposalDetail(UUID id) {
        CrmProposalEntity p = proposalRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND", "Proposal not found."));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("proposal", p);
        out.put("versions", proposalVersionRepo.findByProposalIdOrderByVersionDesc(id));
        out.put("deal", p.getDealId() != null ? dealRepo.findById(p.getDealId()).orElse(null) : null);
        out.put("company", p.getCompanyId() != null ? companyRepo.findById(p.getCompanyId()).orElse(null) : null);
        out.put("contact", p.getContactId() != null ? contactRepo.findById(p.getContactId()).orElse(null) : null);
        return out;
    }

    @Transactional
    public CrmProposalEntity createProposal(Map<String, Object> body, String actorEmail) {
        String title = str(body.get("title"));
        if (title.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "PROPOSAL_TITLE_REQUIRED", "Proposal title is required.");
        }
        String status = str(body.get("status")).toUpperCase();
        if (status.isEmpty()) status = "DRAFT";
        if (!PROPOSAL_STATUSES.contains(status)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROPOSAL_STATUS", "Unsupported proposal status: " + status);
        }
        BigDecimal value = decimal(body.get("totalValueUsd"), BigDecimal.ZERO);
        if (value.compareTo(BigDecimal.ZERO) < 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROPOSAL_VALUE", "Proposal value cannot be negative.");
        }
        String currency = str(body.get("currency")).toUpperCase();
        if (currency.isEmpty()) currency = "USD";

        CrmProposalEntity p = new CrmProposalEntity();
        p.setProposalNumber("PROP-" + Year.now().getValue() + "-" + String.format("%04d", proposalRepo.count() + 1));
        p.setDealId(uuid(body.get("dealId")));
        p.setCompanyId(uuid(body.get("companyId")));
        p.setContactId(uuid(body.get("contactId")));
        if (p.getDealId() != null && p.getCompanyId() == null) {
            Optional<CrmDealEntity> dealOpt = dealRepo.findById(p.getDealId());
            if (dealOpt.isPresent()) p.setCompanyId(dealOpt.get().getCompanyId());
        }
        p.setTitle(title);
        p.setStatus(status);
        p.setCurrency(currency);
        p.setVersion(1);
        p.setValidUntil(localDate(body.get("validUntil")));
        p.setScopeSummary(nullableStr(body.get("scopeSummary")));
        p.setDeliverables(nullableStr(body.get("deliverables")));
        p.setPaymentTerms(nullableStr(body.get("paymentTerms")));
        p.setOwnerEmail(str(body.get("ownerEmail")).isEmpty() ? actorEmail : str(body.get("ownerEmail")));
        applyProposalPricing(p, body.get("lineItems"), decimal(body.get("taxRatePct"), p.getTaxRatePct()), value);
        p.setApprovalStatus("ACCEPTED".equals(status) || "SENT".equals(status) ? "APPROVED" : "DRAFT");
        if ("SENT".equals(status)) p.setSentAt(Instant.now());
        if ("ACCEPTED".equals(status)) p.setAcceptedAt(Instant.now());
        p = proposalRepo.save(p);

        saveProposalVersion(p, actorEmail);
        logActivity("PROPOSAL_CREATED", "Created proposal " + p.getProposalNumber() + ": " + p.getTitle(),
                actorEmail, "PROPOSAL", p.getId(), p.getTitle());
        return p;
    }

    @Transactional
    public CrmProposalEntity createProposalRevision(UUID id, Map<String, Object> body, String actorEmail) {
        CrmProposalEntity p = proposalRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND", "Proposal not found."));
        if (body.containsKey("title") && !str(body.get("title")).isEmpty()) p.setTitle(str(body.get("title")));
        if (body.containsKey("scopeSummary")) p.setScopeSummary(nullableStr(body.get("scopeSummary")));
        if (body.containsKey("deliverables")) p.setDeliverables(nullableStr(body.get("deliverables")));
        if (body.containsKey("paymentTerms")) p.setPaymentTerms(nullableStr(body.get("paymentTerms")));
        if (body.containsKey("validUntil")) p.setValidUntil(localDate(body.get("validUntil")));
        BigDecimal explicitVal = body.containsKey("totalValueUsd") ? decimal(body.get("totalValueUsd"), p.getTotalValueUsd()) : p.getTotalValueUsd();
        BigDecimal taxPct = body.containsKey("taxRatePct") ? decimal(body.get("taxRatePct"), p.getTaxRatePct()) : p.getTaxRatePct();
        applyProposalPricing(p, body.get("lineItems"), taxPct, explicitVal);
        p.setVersion(p.getVersion() + 1);
        p.setStatus("DRAFT");
        p.setApprovalStatus("DRAFT");
        p.setApprovedByEmail(null);
        p.setApprovedAt(null);
        p.setRejectedReason(null);
        p = proposalRepo.save(p);

        saveProposalVersion(p, actorEmail);
        logActivity("PROPOSAL_REVISED", "Created v" + p.getVersion() + " of " + p.getTitle(),
                actorEmail, "PROPOSAL", p.getId(), p.getTitle());
        return p;
    }

    @Transactional
    public CrmProposalEntity approveProposal(UUID id, String actorEmail) {
        CrmProposalEntity p = proposalRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND", "Proposal not found."));
        p.setApprovalStatus("APPROVED");
        p.setApprovedByEmail(actorEmail);
        p.setApprovedAt(Instant.now());
        p = proposalRepo.save(p);
        logActivity("PROPOSAL_APPROVED", "Approved proposal " + p.getProposalNumber() + " v" + p.getVersion(),
                actorEmail, "PROPOSAL", p.getId(), p.getTitle());
        auditService.record(null, "CRM_PROPOSAL_APPROVED", "CRM_PROPOSAL", p.getId().toString(),
                "SUCCESS", actorEmail, Map.of("version", p.getVersion(), "totalValueUsd", p.getTotalValueUsd()));
        return p;
    }

    @Transactional
    public Map<String, Object> generateShareLink(UUID id, String actorEmail) {
        CrmProposalEntity p = proposalRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND", "Proposal not found."));
        byte[] rnd = new byte[24];
        new SecureRandom().nextBytes(rnd);
        String rawToken = Base64.getUrlEncoder().withoutPadding().encodeToString(rnd);
        p.setShareTokenHash(JwtService.sha256Hex(rawToken));
        proposalRepo.save(p);
        logActivity("PROPOSAL_SHARE_LINK_ISSUED", "Generated external review link for " + p.getProposalNumber(),
                actorEmail, "PROPOSAL", p.getId(), p.getTitle());
        auditService.record(null, "CRM_PROPOSAL_LINK_ISSUED", "CRM_PROPOSAL", p.getId().toString(),
                "SUCCESS", actorEmail, Map.of("version", p.getVersion()));
        return Map.of("proposalId", p.getId(), "shareToken", rawToken);
    }

    @Transactional
    public Map<String, Object> viewProposalByShareToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SHARE_TOKEN", "Proposal link token is missing.");
        }
        String hash = JwtService.sha256Hex(rawToken.trim());
        CrmProposalEntity p = proposalRepo.findByShareTokenHash(hash)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_LINK_NOT_FOUND",
                        "Proposal share link is invalid or expired."));
        Instant now = Instant.now();
        p.setViewedCount(p.getViewedCount() + 1);
        p.setLastViewedAt(now);
        if (p.getViewedAt() == null) p.setViewedAt(now);
        // Opening a link records VIEWED only (NEVER auto-accepts!)
        if ("SENT".equals(p.getStatus())) {
            p.setStatus("VIEWED");
        }
        p = proposalRepo.save(p);
        logActivity("PROPOSAL_VIEWED", "External viewer inspected " + p.getProposalNumber() + " (view #" + p.getViewedCount() + ")",
                "external-viewer", "PROPOSAL", p.getId(), p.getTitle());
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("proposalNumber", p.getProposalNumber());
        dto.put("title", p.getTitle());
        dto.put("status", p.getStatus());
        dto.put("version", p.getVersion());
        dto.put("currency", p.getCurrency());
        dto.put("subtotalAmount", p.getSubtotalAmount());
        dto.put("taxRatePct", p.getTaxRatePct());
        dto.put("taxAmount", p.getTaxAmount());
        dto.put("totalValueUsd", p.getTotalValueUsd());
        dto.put("validUntil", p.getValidUntil());
        dto.put("scopeSummary", p.getScopeSummary());
        dto.put("deliverables", p.getDeliverables());
        dto.put("paymentTerms", p.getPaymentTerms());
        dto.put("lineItemsJson", p.getLineItemsJson());
        dto.put("viewedCount", p.getViewedCount());
        return dto;
    }

    public byte[] renderProposalPdf(UUID id, String actorEmail) {
        CrmProposalEntity p = proposalRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND", "Proposal not found."));
        String companyName = p.getCompanyId() != null
                ? companyRepo.findById(p.getCompanyId()).map(CrmCompanyEntity::getName).orElse("Enterprise Client")
                : "Enterprise Client";
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            PDType1Font bold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);
            PDType1Font regular = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                cs.beginText();
                cs.setFont(bold, 16);
                cs.newLineAtOffset(50, 740);
                cs.showText(safePdf("RATVIC COMMERCIAL PROPOSAL & STATEMENT OF WORK"));
                cs.setFont(regular, 10);
                cs.newLineAtOffset(0, -24);
                cs.showText(safePdf("Proposal: " + str(p.getProposalNumber()) + "  |  Version: v" + p.getVersion() + "  |  Status: " + p.getStatus()));
                cs.newLineAtOffset(0, -18);
                cs.showText(safePdf("Title: " + p.getTitle()));
                cs.newLineAtOffset(0, -18);
                cs.showText(safePdf("Client: " + companyName + "  |  Owner: " + str(p.getOwnerEmail())));
                cs.newLineAtOffset(0, -18);
                cs.showText(safePdf("Valid Until: " + (p.getValidUntil() != null ? p.getValidUntil().toString() : "30 Days from Issue")
                        + "  |  Approval: " + str(p.getApprovalStatus())));
                cs.newLineAtOffset(0, -24);
                cs.setFont(bold, 11);
                cs.showText(safePdf("Commercial Totals (" + p.getCurrency() + ")"));
                cs.setFont(regular, 10);
                cs.newLineAtOffset(0, -16);
                cs.showText(safePdf("Subtotal: " + p.getSubtotalAmount() + "   |   Tax (" + p.getTaxRatePct() + "%): "
                        + p.getTaxAmount() + "   |   Grand Total: " + p.getTotalValueUsd()));
                if (!p.getLineItemsJson().isEmpty()) {
                    cs.newLineAtOffset(0, -22);
                    cs.setFont(bold, 10);
                    cs.showText(safePdf("Line Items:"));
                    cs.setFont(regular, 9);
                    for (Map<String, Object> item : p.getLineItemsJson()) {
                        cs.newLineAtOffset(0, -14);
                        cs.showText(safePdf(" - " + str(item.get("description"))
                                + " | Qty: " + str(item.get("quantity"))
                                + " x Unit: " + str(item.get("unitPrice"))
                                + " = " + str(item.get("lineTotal"))));
                    }
                }
                if (p.getScopeSummary() != null) {
                    cs.newLineAtOffset(0, -22);
                    cs.setFont(bold, 10);
                    cs.showText(safePdf("Scope Summary:"));
                    cs.setFont(regular, 9);
                    cs.newLineAtOffset(0, -14);
                    cs.showText(safePdf(p.getScopeSummary().length() > 110 ? p.getScopeSummary().substring(0, 110) + "..." : p.getScopeSummary()));
                }
                if (p.getPaymentTerms() != null) {
                    cs.newLineAtOffset(0, -20);
                    cs.setFont(bold, 10);
                    cs.showText(safePdf("Payment Terms: " + p.getPaymentTerms()));
                }
                cs.endText();
            }
            doc.save(baos);
            auditService.record(null, "CRM_PROPOSAL_PDF_EXPORTED", "CRM_PROPOSAL", p.getId().toString(),
                    "SUCCESS", actorEmail, Map.of("version", p.getVersion()));
            return baos.toByteArray();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "PDF_RENDER_FAILED", "Could not generate proposal PDF.");
        }
    }

    private String safePdf(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("[^\\x20-\\x7E]", " ");
    }

    @SuppressWarnings("unchecked")
    private void applyProposalPricing(CrmProposalEntity p, Object rawLineItems, BigDecimal rawTaxPct, BigDecimal fallbackTotal) {
        BigDecimal taxPct = rawTaxPct != null ? rawTaxPct.max(BigDecimal.ZERO) : BigDecimal.ZERO;
        List<Map<String, Object>> normalizedItems = new ArrayList<>();
        BigDecimal subtotal = BigDecimal.ZERO;

        if (rawLineItems instanceof List<?> list && !list.isEmpty()) {
            for (Object itemObj : list) {
                if (itemObj instanceof Map<?, ?> m) {
                    String desc = str(m.get("description"));
                    if (desc.isEmpty()) continue;
                    BigDecimal qty = decimal(m.get("quantity"), BigDecimal.ONE).max(BigDecimal.ZERO);
                    Object rawUnit = m.get("unitPrice") != null ? m.get("unitPrice") : m.get("unitPriceUsd");
                    BigDecimal unit = decimal(rawUnit, BigDecimal.ZERO).max(BigDecimal.ZERO);
                    BigDecimal lineTotal = qty.multiply(unit).setScale(2, RoundingMode.HALF_UP);
                    subtotal = subtotal.add(lineTotal);
                    Map<String, Object> entry = new LinkedHashMap<>();
                    entry.put("description", desc);
                    entry.put("quantity", qty);
                    entry.put("unitPrice", unit);
                    entry.put("lineTotal", lineTotal);
                    normalizedItems.add(entry);
                }
            }
        }
        if (!normalizedItems.isEmpty()) {
            p.setLineItemsJson(normalizedItems);
            p.setSubtotalAmount(subtotal.setScale(2, RoundingMode.HALF_UP));
        } else {
            BigDecimal base = fallbackTotal != null ? fallbackTotal.max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO;
            p.setSubtotalAmount(base);
        }
        p.setTaxRatePct(taxPct.setScale(2, RoundingMode.HALF_UP));
        BigDecimal taxAmt = p.getSubtotalAmount()
                .multiply(p.getTaxRatePct())
                .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        p.setTaxAmount(taxAmt);
        p.setTotalValueUsd(p.getSubtotalAmount().add(taxAmt).setScale(2, RoundingMode.HALF_UP));
    }

    @Transactional
    public CrmProposalEntity updateProposalStatus(UUID id, String nextStatusRaw, String rejectedReason, String actorEmail) {
        String nextStatus = str(nextStatusRaw).toUpperCase();
        if (!PROPOSAL_STATUSES.contains(nextStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROPOSAL_STATUS", "Unsupported proposal status: " + nextStatus);
        }
        CrmProposalEntity p = proposalRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "PROPOSAL_NOT_FOUND", "Proposal not found."));
        if ("ACCEPTED".equals(nextStatus)) {
            if (Set.of("EXPIRED", "CANCELLED", "REJECTED", "DECLINED").contains(p.getStatus())) {
                throw new ApiException(HttpStatus.CONFLICT, "INVALID_PROPOSAL_TRANSITION",
                        "Cannot accept a proposal in status " + p.getStatus() + ". Create a new revision first.");
            }
            if (p.getValidUntil() != null && p.getValidUntil().isBefore(LocalDate.now())) {
                throw new ApiException(HttpStatus.CONFLICT, "PROPOSAL_EXPIRED",
                        "Proposal validity date has passed. Update validUntil before accepting.");
            }
            p.setAcceptedAt(Instant.now());
        }
        if ("SENT".equals(nextStatus) && p.getSentAt() == null) {
            p.setSentAt(Instant.now());
        }
        if ("REJECTED".equals(nextStatus) || "DECLINED".equals(nextStatus)) {
            p.setRejectedReason(nullableStr(rejectedReason));
        }
        p.setStatus(nextStatus);
        p = proposalRepo.save(p);
        logActivity("PROPOSAL_" + nextStatus, "Proposal " + p.getTitle() + " marked " + nextStatus,
                actorEmail, "PROPOSAL", p.getId(), p.getTitle());
        return p;
    }

    public Map<String, Object> getCrmReports(Integer rangeDays, String ownerEmail) {
        Instant cutoff = (rangeDays != null && rangeDays > 0)
                ? Instant.now().minus(rangeDays, ChronoUnit.DAYS)
                : null;
        String ownerFilter = nullableStr(ownerEmail);

        List<CrmLeadEntity> leads = leadRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(l -> cutoff == null || !l.getCreatedAt().isBefore(cutoff))
                .filter(l -> ownerFilter == null || ownerFilter.equalsIgnoreCase(str(l.getOwnerEmail())))
                .toList();
        List<CrmContactEntity> contacts = contactRepo.findAllByOrderByCreatedAtDesc();
        List<CrmDealEntity> deals = dealRepo.findByArchivedFalseOrderByCreatedAtDesc().stream()
                .filter(d -> cutoff == null || !d.getCreatedAt().isBefore(cutoff))
                .filter(d -> ownerFilter == null || ownerFilter.equalsIgnoreCase(d.getOwnerEmail()))
                .toList();
        List<CrmProposalEntity> proposals = proposalRepo.findAllByOrderByCreatedAtDesc().stream()
                .filter(p -> cutoff == null || !p.getCreatedAt().isBefore(cutoff))
                .toList();
        List<EmailCampaignEntity> campaigns = campaignRepo.findAllByOrderByCreatedAtDesc();
        List<EmailDeliveryEntity> deliveries = deliveryRepo.findAll();

        BigDecimal openPipeline = deals.stream()
                .filter(d -> !"CLOSED_WON".equals(d.getStage()) && !"CLOSED_LOST".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal weightedPipeline = deals.stream()
                .filter(d -> !"CLOSED_WON".equals(d.getStage()) && !"CLOSED_LOST".equals(d.getStage()))
                .map(d -> d.getAmountUsd().multiply(BigDecimal.valueOf(d.getProbability()))
                        .divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP))
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal closedWon = deals.stream()
                .filter(d -> "CLOSED_WON".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal closedLost = deals.stream()
                .filter(d -> "CLOSED_LOST".equals(d.getStage()))
                .map(CrmDealEntity::getAmountUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long wonCount = deals.stream().filter(d -> "CLOSED_WON".equals(d.getStage())).count();
        long lostCount = deals.stream().filter(d -> "CLOSED_LOST".equals(d.getStage())).count();
        double winRatePct = (wonCount + lostCount) == 0 ? 0.0
                : Math.round((wonCount * 1000.0) / (wonCount + lostCount)) / 10.0;
        BigDecimal avgDealSize = deals.isEmpty() ? BigDecimal.ZERO
                : deals.stream().map(CrmDealEntity::getAmountUsd).reduce(BigDecimal.ZERO, BigDecimal::add)
                        .divide(BigDecimal.valueOf(deals.size()), 2, RoundingMode.HALF_UP);

        List<CrmDealEntity> closedWonDeals = deals.stream()
                .filter(d -> "CLOSED_WON".equals(d.getStage()) && d.getClosedAt() != null)
                .toList();
        double avgSalesCycleDays = closedWonDeals.isEmpty() ? 0.0
                : closedWonDeals.stream()
                        .mapToLong(d -> Math.max(1L, ChronoUnit.DAYS.between(d.getCreatedAt(), d.getClosedAt())))
                        .average().orElse(0.0);

        BigDecimal acceptedProposalVal = proposals.stream()
                .filter(p -> "ACCEPTED".equals(p.getStatus()))
                .map(CrmProposalEntity::getTotalValueUsd)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        long acceptedProps = proposals.stream().filter(p -> "ACCEPTED".equals(p.getStatus())).count();
        double propAcceptancePct = proposals.isEmpty() ? 0.0
                : Math.round((acceptedProps * 1000.0) / proposals.size()) / 10.0;

        long convertedLeads = leads.stream().filter(l -> "CONVERTED".equals(l.getQualificationStage())).count();
        double leadConversionRatePct = leads.isEmpty() ? 0.0
                : Math.round((convertedLeads * 1000.0) / leads.size()) / 10.0;

        long acceptedEmails = deliveries.stream().filter(d -> Set.of("ACCEPTED", "SENT", "DELIVERED").contains(d.getStatus())).count();
        long deliveredEmails = deliveries.stream().filter(d -> "DELIVERED".equals(d.getStatus())).count();
        long bouncedEmails = deliveries.stream().filter(d -> "BOUNCED".equals(d.getStatus()) || "FAILED".equals(d.getStatus())).count();
        long complainedEmails = deliveries.stream().filter(d -> "COMPLAINED".equals(d.getStatus())).count();
        double emailBounceRatePct = acceptedEmails == 0 ? 0.0
                : Math.round((bouncedEmails * 1000.0) / acceptedEmails) / 10.0;
        long activeCompanies = companyRepo.findAll().stream()
                .filter(c -> !"INACTIVE".equals(c.getRelationshipStatus())).count();
        long pendingProposalsCount = proposals.stream()
                .filter(p -> Set.of("SENT", "VIEWED", "IN_REVIEW").contains(p.getStatus())).count();

        Map<String, Long> leadsBySource = new LinkedHashMap<>();
        for (CrmLeadEntity l : leads) {
            leadsBySource.merge(l.getLeadSource(), 1L, Long::sum);
        }

        Map<String, Object> r = new LinkedHashMap<>();
        r.put("totalLeads", leads.size());
        r.put("convertedLeads", convertedLeads);
        r.put("leadConversionRatePct", leadConversionRatePct);
        r.put("totalContacts", contacts.size());
        r.put("consentedContacts", contacts.stream().filter(c -> c.isMarketingConsent() && !c.isSuppressed()).count());
        r.put("suppressedContacts", suppressionRepo.count());
        r.put("totalCompanies", companyRepo.count());
        r.put("activeCompanies", activeCompanies);
        r.put("totalDeals", deals.size());
        r.put("openPipelineUsd", openPipeline);
        r.put("weightedPipelineUsd", weightedPipeline);
        r.put("closedWonUsd", closedWon);
        r.put("closedLostUsd", closedLost);
        r.put("winRatePct", winRatePct);
        r.put("averageDealSizeUsd", avgDealSize);
        r.put("avgSalesCycleDays", Math.round(avgSalesCycleDays * 10.0) / 10.0);
        r.put("totalProposals", proposals.size());
        r.put("pendingProposalsCount", pendingProposalsCount);
        r.put("acceptedProposalsUsd", acceptedProposalVal);
        r.put("proposalAcceptanceRatePct", propAcceptancePct);
        r.put("totalCampaigns", campaigns.size());
        r.put("totalEmailsSent", acceptedEmails);
        r.put("totalEmailsAccepted", acceptedEmails);
        r.put("totalEmailsDelivered", deliveredEmails);
        r.put("totalEmailsBounced", bouncedEmails);
        r.put("totalEmailsComplained", complainedEmails);
        r.put("emailBounceRatePct", emailBounceRatePct);
        r.put("leadsBySource", leadsBySource);
        return r;
    }

    public String exportReportsCsv(Integer rangeDays, String ownerEmail) {
        Map<String, Object> r = getCrmReports(rangeDays, ownerEmail);
        StringBuilder sb = new StringBuilder("Metric,Value\n");
        for (Map.Entry<String, Object> e : r.entrySet()) {
            if (e.getValue() instanceof Map<?, ?>) continue;
            sb.append(csvCell(e.getKey())).append(',').append(csvCell(e.getValue())).append('\n');
        }
        return sb.toString();
    }

    private void saveProposalVersion(CrmProposalEntity p, String actorEmail) {
        CrmProposalVersionEntity v = new CrmProposalVersionEntity();
        v.setProposalId(p.getId());
        v.setVersion(p.getVersion());
        v.setTitle(p.getTitle());
        v.setLineItemsJson(p.getLineItemsJson());
        v.setSubtotalAmount(p.getSubtotalAmount());
        v.setTaxRatePct(p.getTaxRatePct());
        v.setTaxAmount(p.getTaxAmount());
        v.setTotalValueUsd(p.getTotalValueUsd());
        v.setScopeSummary(p.getScopeSummary());
        v.setDeliverables(p.getDeliverables());
        v.setPaymentTerms(p.getPaymentTerms());
        v.setCreatedByEmail(actorEmail);
        proposalVersionRepo.save(v);
    }

    private void logActivity(
            String type, String summary, String actorEmail,
            String relatedType, UUID relatedId, String relatedLabel) {
        CrmActivityEntity a = new CrmActivityEntity();
        a.setActivityType(type);
        a.setSummary(summary);
        a.setActorEmail(actorEmail != null ? actorEmail : "system");
        a.setRelatedType(relatedType);
        a.setRelatedId(relatedId);
        a.setRelatedLabel(relatedLabel);
        activityRepo.save(a);
    }
}
