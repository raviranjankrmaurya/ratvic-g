// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.AuditLogRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import jakarta.servlet.http.Cookie;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class CrmProductionRemediationIntegrationTest extends AbstractPostgresIntegrationTest {

    private static final byte[] TEST_SVIX_RAW = "crm-remed-svix-secret-32-bytes!!".getBytes(StandardCharsets.UTF_8);
    private static final String TEST_SVIX_WHSEC = "whsec_" + Base64.getEncoder().encodeToString(TEST_SVIX_RAW);

    @DynamicPropertySource
    static void webhookSecret(DynamicPropertyRegistry registry) {
        registry.add("ratvic.resend.webhook-secret", () -> TEST_SVIX_WHSEC);
    }

    private static String signSvix(String id, String ts, String payload) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(TEST_SVIX_RAW, "HmacSHA256"));
        return "v1," + Base64.getEncoder().encodeToString(
                mac.doFinal((id + "." + ts + "." + payload).getBytes(StandardCharsets.UTF_8)));
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private AuditLogRepository auditLogRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    private Cookie authCookieFor(String email, String role) {
        UserEntity user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail(email);
            u.setFullName(email.split("@")[0]);
            u.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
            u.setRole(role);
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            return userRepository.save(u);
        });
        return new Cookie("ratvic_access", jwtService.generateAccessToken(user));
    }

    @Test
    void rbacExportAuditsEmailWebhooksPipelineMathTasksProposalsAndMergeWorkEndToEnd() throws Exception {
        Cookie crmMgr = authCookieFor("crm-remediation-mgr@ratvic.example", "CRM_MANAGER");
        Cookie salesRep = authCookieFor("crm-remediation-rep@ratvic.example", "SALES_REP");
        Cookie viewer = authCookieFor("crm-remediation-viewer@ratvic.example", "VIEWER");
        Cookie member = authCookieFor("crm-remediation-member@tenant.example", "MEMBER");

        // 1. Unauthenticated & Customer MEMBER blocked across CRM; SALES_REP blocked on admin-only merge
        mockMvc.perform(get("/api/v1/crm/duplicates")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/crm/email/diagnostics").cookie(member)).andExpect(status().isForbidden());
        mockMvc.perform(post("/api/v1/crm/companies/merge")
                        .cookie(salesRep)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"primaryCompanyId\":\"00000000-0000-0000-0000-000000000001\",\"duplicateCompanyId\":\"00000000-0000-0000-0000-000000000002\"}"))
                .andExpect(status().isForbidden());

        // 2. Data validation rejects malformed domain, phone, and website cleanly
        mockMvc.perform(post("/api/v1/crm/companies")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Bad Input Co",
                                "domain", "not valid domain!"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_DOMAIN"));

        mockMvc.perform(post("/api/v1/crm/leads")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Invalid Phone Lead",
                                "email", "valid@manufacturing.example",
                                "companyName", "Valid Mfg",
                                "phone", "abc"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_PHONE"));

        // 3. Weighted Pipeline BigDecimal Math ($48,000 * 40% + $32,000 * 80% = $44,800) & Overview/Reports KPI Parity
        MvcResult beforeOv = mockMvc.perform(get("/api/v1/crm/overview").cookie(crmMgr))
                .andExpect(status().isOk())
                .andReturn();
        BigDecimal baseOpen = new BigDecimal(objectMapper.readTree(beforeOv.getResponse().getContentAsString())
                .at("/kpis/openPipelineUsd").asText());
        BigDecimal baseWeighted = new BigDecimal(objectMapper.readTree(beforeOv.getResponse().getContentAsString())
                .at("/kpis/weightedPipelineUsd").asText());

        MvcResult coPrimaryRes = mockMvc.perform(post("/api/v1/crm/companies")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Kaveri Precision Exports",
                                "domain", "kaveri-exports.example",
                                "country", "India",
                                "industry", "Manufacturing"))))
                .andExpect(status().isCreated())
                .andReturn();
        String coPrimaryId = objectMapper.readTree(coPrimaryRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult coDupRes = mockMvc.perform(post("/api/v1/crm/companies")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Kaveri Precision Exports.",
                                "country", "India",
                                "industry", "Manufacturing"))))
                .andExpect(status().isCreated())
                .andReturn();
        String coDupId = objectMapper.readTree(coDupRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult deal1Res = mockMvc.perform(post("/api/v1/crm/deals")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Kaveri AP Reconciliation Phase 1",
                                "companyId", coPrimaryId,
                                "amountUsd", 48000,
                                "stage", "ARCHITECTURE_REVIEW"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.probability").value(40))
                .andReturn();
        String deal1Id = objectMapper.readTree(deal1Res.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/crm/deals")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Kaveri Export Customs Automation",
                                "companyId", coDupId,
                                "amountUsd", 32000,
                                "stage", "NEGOTIATION"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.probability").value(80));

        MvcResult afterOv = mockMvc.perform(get("/api/v1/crm/overview").cookie(crmMgr))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode afterOvJson = objectMapper.readTree(afterOv.getResponse().getContentAsString());
        BigDecimal afterOpen = new BigDecimal(afterOvJson.at("/kpis/openPipelineUsd").asText());
        BigDecimal afterWeighted = new BigDecimal(afterOvJson.at("/kpis/weightedPipelineUsd").asText());
        assertThat(afterOpen.subtract(baseOpen)).isEqualByComparingTo("80000.00");
        assertThat(afterWeighted.subtract(baseWeighted)).isEqualByComparingTo("44800.00");

        MvcResult reportsRes = mockMvc.perform(get("/api/v1/crm/reports").cookie(crmMgr))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode reportsJson = objectMapper.readTree(reportsRes.getResponse().getContentAsString());
        assertThat(new BigDecimal(reportsJson.get("openPipelineUsd").asText())).isEqualByComparingTo(afterOpen);
        assertThat(new BigDecimal(reportsJson.get("weightedPipelineUsd").asText())).isEqualByComparingTo(afterWeighted);

        // 4. Non-destructive duplicate detection & safe company merge
        mockMvc.perform(get("/api/v1/crm/duplicates").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.duplicateCompanies.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));

        mockMvc.perform(post("/api/v1/crm/companies/merge")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "primaryCompanyId", coPrimaryId,
                                "duplicateCompanyId", coDupId))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.archivedDuplicate.id").value(coDupId))
                .andExpect(jsonPath("$.archivedDuplicate.relationshipStatus").value("INACTIVE"))
                .andExpect(jsonPath("$.movedDeals").value(1));

        // 5. Tasks UTC Overdue + Reminders + Completed tasks NEVER overdue
        String yesterday = LocalDate.now(ZoneOffset.UTC).minusDays(1).toString();
        MvcResult taskRes = mockMvc.perform(post("/api/v1/crm/tasks")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Collect GST Compliance Docs",
                                "priority", "HIGH",
                                "dueDate", yesterday,
                                "relatedType", "DEAL",
                                "relatedId", deal1Id))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.overdue").value(true))
                .andExpect(jsonPath("$.daysOverdue").value(1))
                .andReturn();
        String taskId = objectMapper.readTree(taskRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/v1/crm/tasks/reminders").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id=='" + taskId + "')].title").value("Collect GST Compliance Docs"));

        mockMvc.perform(post("/api/v1/crm/tasks/" + taskId + "/remind").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.reminderCount").value(1))
                .andExpect(jsonPath("$.reminderSentAt").isNotEmpty());

        mockMvc.perform(patch("/api/v1/crm/tasks/" + taskId + "/toggle").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DONE"))
                .andExpect(jsonPath("$.overdue").value(false));

        // 6. Proposal Line Items, Tax Calculation, Approval, Public Share Link (VIEWED only, never auto-accepted) & PDFBox Export
        MvcResult propRes = mockMvc.perform(post("/api/v1/crm/proposals")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "dealId", deal1Id,
                                "title", "Kaveri SOW v1",
                                "taxRatePct", 18,
                                "lineItems", List.of(
                                        Map.of("description", "Core Engine License", "quantity", 1, "unitPriceUsd", 10000),
                                        Map.of("description", "ERP Connector Setup", "quantity", 2, "unitPriceUsd", 2500))))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.subtotalAmount").value(15000.0))
                .andExpect(jsonPath("$.taxAmount").value(2700.0))
                .andExpect(jsonPath("$.totalValueUsd").value(17700.0))
                .andReturn();
        String propId = objectMapper.readTree(propRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/crm/proposals/" + propId + "/approve").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("APPROVED"));

        mockMvc.perform(patch("/api/v1/crm/proposals/" + propId + "/status")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"SENT\"}"))
                .andExpect(status().isOk());

        MvcResult shareRes = mockMvc.perform(post("/api/v1/crm/proposals/" + propId + "/share-link").cookie(salesRep))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.shareToken").isNotEmpty())
                .andReturn();
        String shareToken = objectMapper.readTree(shareRes.getResponse().getContentAsString()).get("shareToken").asText();

        // Public link opens without auth -> transitions SENT to VIEWED only (NEVER ACCEPTED)
        mockMvc.perform(get("/api/v1/public/proposals/view").param("token", shareToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VIEWED"))
                .andExpect(jsonPath("$.viewedCount").value(1));

        MvcResult pdfRes = mockMvc.perform(get("/api/v1/crm/proposals/" + propId + "/pdf").cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andReturn();
        byte[] pdfBytes = pdfRes.getResponse().getContentAsByteArray();
        assertThat(new String(pdfBytes, 0, Math.min(5, pdfBytes.length))).isEqualTo("%PDF-");

        // 7. Email default reply_to, full webhook lifecycle (SENT -> DELIVERED / DELAYED / BOUNCED), timeline & diagnostics
        MvcResult contactRes = mockMvc.perform(post("/api/v1/crm/contacts")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Meera Nair",
                                "email", "meera.nair@kaveri-exports.example",
                                "companyId", coPrimaryId,
                                "marketingConsent", true,
                                "consentSource", "CRM_REMEDIATION_TEST"))))
                .andExpect(status().isCreated())
                .andReturn();
        assertThat(objectMapper.readTree(contactRes.getResponse().getContentAsString()).get("marketingConsent").asBoolean()).isTrue();

        MvcResult segRes = mockMvc.perform(post("/api/v1/crm/email/segments")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Kaveri Consented Segment",
                                "criteriaJson", Map.of("companyName", "Kaveri Precision")))))
                .andExpect(status().isCreated())
                .andReturn();
        String segId = objectMapper.readTree(segRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult campRes = mockMvc.perform(post("/api/v1/crm/email/campaigns")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Kaveri Release Advisory",
                                "subject", "RATVIC Telemetry Update",
                                "htmlBody", "<p>Release Notes</p>",
                                "segmentId", segId))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.replyTo").value("operations@ratvic.in"))
                .andReturn();
        String campId = objectMapper.readTree(campRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/crm/email/campaigns/" + campId + "/send").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sentCount").value(1));

        MvcResult deliveriesRes = mockMvc.perform(get("/api/v1/crm/email/campaigns/" + campId + "/deliveries").cookie(crmMgr))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode deliveryNode = objectMapper.readTree(deliveriesRes.getResponse().getContentAsString()).get(0);
        String deliveryId = deliveryNode.get("id").asText();
        String providerMsgId = deliveryNode.get("providerMessageId").asText();

        // Resend email.sent -> status SENT
        String sentPayload = objectMapper.writeValueAsString(Map.of("type", "email.sent", "data", Map.of("email_id", providerMsgId)));
        String ts1 = String.valueOf(Instant.now().getEpochSecond());
        mockMvc.perform(post("/api/v1/webhooks/resend")
                        .header("svix-id", "svix-remed-sent-1")
                        .header("svix-timestamp", ts1)
                        .header("svix-signature", signSvix("svix-remed-sent-1", ts1, sentPayload))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(sentPayload))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/crm/email/deliveries/" + deliveryId + "/events").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.delivery.status").value("SENT"))
                .andExpect(jsonPath("$.events.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)));

        // Resend email.bounced with diagnostic message -> BOUNCED + error message preserved
        String bouncePayload = objectMapper.writeValueAsString(Map.of(
                "type", "email.bounced",
                "data", Map.of("email_id", providerMsgId, "bounce", Map.of("message", "550 5.1.1 Mailbox unavailable"))));
        String ts2 = String.valueOf(Instant.now().getEpochSecond());
        mockMvc.perform(post("/api/v1/webhooks/resend")
                        .header("svix-id", "svix-remed-bounce-1")
                        .header("svix-timestamp", ts2)
                        .header("svix-signature", signSvix("svix-remed-bounce-1", ts2, bouncePayload))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bouncePayload))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/crm/email/deliveries/" + deliveryId + "/events").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.delivery.status").value("BOUNCED"))
                .andExpect(jsonPath("$.delivery.errorMessage").value("550 5.1.1 Mailbox unavailable"));

        mockMvc.perform(get("/api/v1/crm/email/diagnostics").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.defaultReplyTo").value("operations@ratvic.in"))
                .andExpect(jsonPath("$.deliveryStatusCounts.BOUNCED").isNumber());

        // 8. Audited CSV Exports across Leads, Contacts, Reports
        mockMvc.perform(get("/api/v1/crm/leads/export").cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"));
        mockMvc.perform(get("/api/v1/crm/contacts/export").cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"));
        mockMvc.perform(get("/api/v1/crm/reports/export").cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"));

        assertThat(auditLogRepository.findAll())
                .extracting("eventType")
                .contains("CRM_LEADS_EXPORTED", "CRM_CONTACTS_EXPORTED", "CRM_REPORTS_EXPORTED", "CRM_COMPANIES_MERGED", "CRM_PROPOSAL_APPROVED");

        // 9. Canonical and legacy Resend webhook routes both reject missing headers, invalid signatures, and expired timestamps without suppressing recipients
        String forgedPayload = objectMapper.writeValueAsString(Map.of(
                "type", "email.bounced",
                "data", Map.of("email_id", providerMsgId)));
        String freshTs = String.valueOf(Instant.now().getEpochSecond());
        String expiredTs = String.valueOf(Instant.now().minusSeconds(600).getEpochSecond());

        for (String webhookPath : List.of("/api/v1/webhooks/resend", "/api/v1/public/resend-webhook")) {
            // Missing headers
            mockMvc.perform(post(webhookPath)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(forgedPayload))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_WEBHOOK_SIGNATURE"));

            // Invalid signature
            mockMvc.perform(post(webhookPath)
                            .header("svix-id", "svix-bad-1")
                            .header("svix-timestamp", freshTs)
                            .header("svix-signature", "v1,invalid-signature")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(forgedPayload))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_WEBHOOK_SIGNATURE"));

            // Expired timestamp (> 300s) even with valid signature
            mockMvc.perform(post(webhookPath)
                            .header("svix-id", "svix-expired-1")
                            .header("svix-timestamp", expiredTs)
                            .header("svix-signature", signSvix("svix-expired-1", expiredTs, forgedPayload))
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(forgedPayload))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("INVALID_WEBHOOK_SIGNATURE"));
        }

        // Valid signed webhook on /api/v1/public/resend-webhook succeeds and duplicate svix-id is ignored
        String validLegPayload = objectMapper.writeValueAsString(Map.of("type", "email.delivered", "data", Map.of("email_id", providerMsgId)));
        mockMvc.perform(post("/api/v1/public/resend-webhook")
                        .header("svix-id", "svix-legacy-valid-1")
                        .header("svix-timestamp", freshTs)
                        .header("svix-signature", signSvix("svix-legacy-valid-1", freshTs, validLegPayload))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validLegPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PROCESSED"));

        mockMvc.perform(post("/api/v1/public/resend-webhook")
                        .header("svix-id", "svix-legacy-valid-1")
                        .header("svix-timestamp", freshTs)
                        .header("svix-signature", signSvix("svix-legacy-valid-1", freshTs, validLegPayload))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(validLegPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DUPLICATE_IGNORED"));

        // Malformed signed webhook JSON returns 400 INVALID_WEBHOOK_PAYLOAD cleanly instead of 500
        String badJson = "{not-valid-json";
        mockMvc.perform(post("/api/v1/webhooks/resend")
                        .header("svix-id", "svix-malformed-1")
                        .header("svix-timestamp", freshTs)
                        .header("svix-signature", signSvix("svix-malformed-1", freshTs, badJson))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_WEBHOOK_PAYLOAD"));
    }
}
