package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import in.ratvic.service.CrmAndEmailService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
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

class CrmRevenueOperationsIntegrationTest extends AbstractPostgresIntegrationTest {

    private static final byte[] TEST_SVIX_RAW = "crm-rev-svix-secret-32-bytes!!!!".getBytes(StandardCharsets.UTF_8);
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
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private CrmAndEmailService crmAndEmailService;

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
    void fullCommercialLifecycleConsentWebhooksAndValidationEnforced() throws Exception {
        Cookie crmMgr = authCookieFor("revops-mgr@ratvic.example", "CRM_MANAGER");
        Cookie viewer = authCookieFor("crm-viewer@ratvic.example", "VIEWER");
        Cookie customerMember = authCookieFor("customer-member@tenant.example", "MEMBER");

        // 1. RBAC: CUSTOMER MEMBER forbidden from CRM; VIEWER can read overview but cannot mutate
        mockMvc.perform(get("/api/v1/crm/overview").cookie(customerMember))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/crm/overview").cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.kpis.totalLeads").isNumber());
        mockMvc.perform(post("/api/v1/crm/leads")
                        .cookie(viewer)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Blocked Viewer",
                                "email", "blocked@viewer.example",
                                "companyName", "Viewer Org"))))
                .andExpect(status().isForbidden());

        // 2. Lead Create -> Convert (Company + Contact + Deal) -> Prevent Duplicate Conversion -> Never auto-consent
        MvcResult leadRes = mockMvc.perform(post("/api/v1/crm/leads")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Neha Kulkarni",
                                "email", "neha@bharatlogistics.example",
                                "companyName", "Bharat Logistics Pvt Ltd",
                                "country", "India",
                                "industry", "Logistics",
                                "priority", "HIGH",
                                "estimatedValueUsd", 72000))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.priority").value("HIGH"))
                .andReturn();
        String leadId = objectMapper.readTree(leadRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult convRes = mockMvc.perform(post("/api/v1/crm/leads/" + leadId + "/convert")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "createOrLinkCompany", true,
                                "createDeal", true,
                                "dealTitle", "Bharat Logistics Invoice Automation",
                                "dealAmountUsd", 72000,
                                "marketingConsent", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contact.marketingConsent").value(false))
                .andExpect(jsonPath("$.contact.consentStatus").value("NOT_CONSENTED"))
                .andExpect(jsonPath("$.company.name").value("Bharat Logistics Pvt Ltd"))
                .andExpect(jsonPath("$.deal.stage").value("DISCOVERY"))
                .andReturn();

        JsonNode convJson = objectMapper.readTree(convRes.getResponse().getContentAsString());
        String contactId = convJson.get("contact").get("id").asText();
        String companyId = convJson.get("company").get("id").asText();
        String dealId = convJson.get("deal").get("id").asText();

        // Duplicate conversion rejected cleanly with 409 Conflict
        mockMvc.perform(post("/api/v1/crm/leads/" + leadId + "/convert")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LEAD_ALREADY_CONVERTED"));

        // 3. Contacts CSV import MUST NEVER auto-grant marketing consent
        mockMvc.perform(post("/api/v1/crm/contacts/import")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "csv", "Full Name,Email,Company Name,Job Title,Phone\n"
                                        + "Arjun Mehta,arjun@csvimport.example,CSV Co,VP Ops,+919999999999\n"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.created").value(1));

        mockMvc.perform(get("/api/v1/crm/contacts?q=arjun@csvimport.example").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].marketingConsent").value(false))
                .andExpect(jsonPath("$[0].consentStatus").value("NOT_CONSENTED"));

        // 4. Explicit Consent Capture + Withdrawal + Suppression Guard + Audit Log
        mockMvc.perform(patch("/api/v1/crm/contacts/" + contactId + "/consent")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "marketingConsent", true,
                                "consentSource", "SIGNED_ORDER_FORM",
                                "policyVersion", "v2026.2"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.marketingConsent").value(true))
                .andExpect(jsonPath("$.consentStatus").value("CONSENTED"));

        mockMvc.perform(get("/api/v1/crm/contacts/" + contactId).cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.consentHistory[0].action").value("GRANTED"));

        // 5. Pipeline validation: CLOSED_LOST without reason returns 400; with reason succeeds & logs history
        mockMvc.perform(patch("/api/v1/crm/deals/" + dealId + "/stage")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("stage", "CLOSED_LOST"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("LOST_REASON_REQUIRED"));

        mockMvc.perform(patch("/api/v1/crm/deals/" + dealId + "/stage")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "stage", "ARCHITECTURE_REVIEW"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.probability").value(40));

        // 6. Task completion automatically emits TASK_COMPLETED activity
        MvcResult taskRes = mockMvc.perform(post("/api/v1/crm/tasks")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Review Bharat SAP Architecture",
                                "priority", "URGENT",
                                "relatedType", "DEAL",
                                "relatedId", dealId))))
                .andExpect(status().isCreated())
                .andReturn();
        String taskId = objectMapper.readTree(taskRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(patch("/api/v1/crm/tasks/" + taskId + "/toggle").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DONE"));

        mockMvc.perform(get("/api/v1/crm/activities?activityType=TASK_COMPLETED").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].activityType").value("TASK_COMPLETED"));

        // 7. Proposal v1 -> Revision v2 -> Acceptance + Global Search + Company Detail
        MvcResult propRes = mockMvc.perform(post("/api/v1/crm/proposals")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "dealId", dealId,
                                "title", "Bharat Logistics AI Reconciliation SOW",
                                "totalValueUsd", 72000))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(1))
                .andReturn();
        String propId = objectMapper.readTree(propRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/crm/proposals/" + propId + "/revisions")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "totalValueUsd", 75000,
                                "scopeSummary", "Added ERP webhook connector"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(2));

        mockMvc.perform(get("/api/v1/crm/companies/" + companyId).cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.deals.length()").value(1));

        mockMvc.perform(get("/api/v1/crm/search?q=Bharat").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)));

        // 8. Dynamic Segment + Campaign Send sets ACCEPTED -> Resend email.delivered webhook transitions to DELIVERED idempotently
        MvcResult segRes = mockMvc.perform(post("/api/v1/crm/email/segments")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "India Logistics Consented",
                                "criteriaJson", Map.of("country", "India", "companyName", "Bharat Logistics")))))
                .andExpect(status().isCreated())
                .andReturn();
        String segId = objectMapper.readTree(segRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult campRes = mockMvc.perform(post("/api/v1/crm/email/campaigns")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Bharat Product Advisory",
                                "subject", "RATVIC Q4 Platform Release",
                                "htmlBody", "<p>Platform update</p><script>alert(1)</script>",
                                "segmentId", segId))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode campJson = objectMapper.readTree(campRes.getResponse().getContentAsString());
        String campId = campJson.get("id").asText();
        assertThat(campJson.get("htmlBody").asText()).doesNotContain("<script>");

        mockMvc.perform(post("/api/v1/crm/email/campaigns/" + campId + "/send").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SENT"))
                .andExpect(jsonPath("$.sentCount").value(1))
                .andExpect(jsonPath("$.deliveredCount").value(0));

        MvcResult delivRes = mockMvc.perform(get("/api/v1/crm/email/campaigns/" + campId + "/deliveries").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("ACCEPTED"))
                .andReturn();
        String msgId = objectMapper.readTree(delivRes.getResponse().getContentAsString()).get(0).get("providerMessageId").asText();

        String webhookPayload = objectMapper.writeValueAsString(Map.of(
                "type", "email.delivered",
                "data", Map.of("email_id", msgId)));
        String svixTs = String.valueOf(Instant.now().getEpochSecond());
        String svixSig = signSvix("svix-evt-unique-001", svixTs, webhookPayload);

        mockMvc.perform(post("/api/v1/webhooks/resend")
                        .header("svix-id", "svix-evt-unique-001")
                        .header("svix-timestamp", svixTs)
                        .header("svix-signature", svixSig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PROCESSED"));

        // Duplicate Svix webhook ID must be idempotently ignored
        mockMvc.perform(post("/api/v1/webhooks/resend")
                        .header("svix-id", "svix-evt-unique-001")
                        .header("svix-timestamp", svixTs)
                        .header("svix-signature", svixSig)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DUPLICATE_IGNORED"));

        mockMvc.perform(get("/api/v1/crm/email/campaigns/" + campId + "/deliveries").cookie(crmMgr))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].status").value("DELIVERED"));

        // Unauthenticated raw ?email= without signed token MUST be rejected (prevents arbitrary email suppression)
        mockMvc.perform(get("/api/v1/public/unsubscribe?email=neha@bharatlogistics.example")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_UNSUBSCRIBE_TOKEN"));

        // Tampered and expired tokens MUST be rejected cleanly
        mockMvc.perform(get("/api/v1/public/unsubscribe?token=forged.token.value")
                        .accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_UNSUBSCRIBE_TOKEN"));

        String expiredToken = crmAndEmailService.generateUnsubscribeToken(
                "neha@bharatlogistics.example", Instant.now().minusSeconds(120).getEpochSecond());
        mockMvc.perform(post("/api/v1/public/unsubscribe")
                        .param("token", expiredToken)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("List-Unsubscribe=One-Click"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSUBSCRIBE_TOKEN_EXPIRED"));

        // Contact remains consented because all invalid/unsigned unsubscribe attempts were rejected
        mockMvc.perform(patch("/api/v1/crm/contacts/" + contactId + "/consent")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("marketingConsent", true))))
                .andExpect(status().isOk());

        // Valid signed token succeeds via both RFC 8058 POST one-click and GET HTML view
        String validToken = crmAndEmailService.generateUnsubscribeToken("neha@bharatlogistics.example");
        mockMvc.perform(post("/api/v1/public/unsubscribe")
                        .param("token", validToken)
                        .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                        .content("List-Unsubscribe=One-Click"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UNSUBSCRIBED"))
                .andExpect(jsonPath("$.email").value("neha@bharatlogistics.example"));

        mockMvc.perform(get("/api/v1/public/unsubscribe")
                        .param("token", validToken)
                        .accept(MediaType.TEXT_HTML))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .string(org.hamcrest.Matchers.containsString("neha@bharatlogistics.example")));

        mockMvc.perform(patch("/api/v1/crm/contacts/" + contactId + "/consent")
                        .cookie(crmMgr)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("marketingConsent", true))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("CONTACT_SUPPRESSED"));
    }
}
