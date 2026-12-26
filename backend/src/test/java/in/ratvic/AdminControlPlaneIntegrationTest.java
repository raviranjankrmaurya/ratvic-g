package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.AuditLogEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.AuditLogRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import in.ratvic.service.AuditService;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class AdminControlPlaneIntegrationTest extends AbstractPostgresIntegrationTest {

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
    private AuditService auditService;

    @Autowired
    private AuditLogRepository auditLogRepository;

    private UserEntity ensureUser(String email, String role) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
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
    }

    private Cookie authCookieFor(UserEntity user) {
        return new Cookie("ratvic_access", jwtService.generateAccessToken(user));
    }

    @Test
    void adminRbacSelfEscalationOrgSuspendAndAgentEmergencyEnforcement() throws Exception {
        UserEntity memberUser = ensureUser("ctrl-member@ratvic.example", "MEMBER");
        UserEntity crmUser = ensureUser("ctrl-crm@ratvic.example", "CRM_MANAGER");
        UserEntity adminUser = ensureUser("ctrl-admin@ratvic.example", "ADMIN");
        Cookie member = authCookieFor(memberUser);
        Cookie crm = authCookieFor(crmUser);
        Cookie admin = authCookieFor(adminUser);

        // Unauthenticated and non-ADMIN users must be denied access to /api/v1/admin/**
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(member)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(crm)).andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/admin/overview").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalOrganizations").isNumber())
                .andExpect(jsonPath("$.runtimeHealth").isArray());

        // Ensure at least one organization exists regardless of Surefire test execution order
        mockMvc.perform(get("/api/v1/app/overview").cookie(member)).andExpect(status().isOk());

        // Aggregate organization summary endpoint must return aggregated counts cleanly
        mockMvc.perform(get("/api/v1/admin/organizations").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray())
                .andExpect(jsonPath("$[0].memberCount").isNumber())
                .andExpect(jsonPath("$[0].agentCount").isNumber())
                .andExpect(jsonPath("$[0].integrationCount").isNumber());

        // Self-demotion & self-suspension must be blocked
        mockMvc.perform(patch("/api/v1/admin/users/" + adminUser.getId())
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("role", "MEMBER"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SELF_DEMOTION_DENIED"));

        mockMvc.perform(patch("/api/v1/admin/users/" + adminUser.getId())
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("accountStatus", "SUSPENDED"))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("SELF_SUSPENSION_DENIED"));

        // Customer creates an active AI agent -> Console emergency disable -> Customer agent policy check is immediately DENIED
        MvcResult agentRes = mockMvc.perform(post("/api/v1/app/agents")
                        .cookie(member)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Invoice Guard Agent",
                                "purpose", "Check PO tolerances",
                                "allowedTools", List.of("erp_read_po"),
                                "requireHumanApproval", false
                        ))))
                .andExpect(status().isCreated())
                .andReturn();
        String agentId = objectMapper.readTree(agentRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/admin/agents/" + agentId + "/emergency-disable")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("reason", "Incident #102"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DISABLED_EMERGENCY"));

        mockMvc.perform(post("/api/v1/app/agents/" + agentId + "/evaluate-policy")
                        .cookie(member)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "requestedTool", "erp_read_po",
                                "estimatedSpendUsd", 5.00,
                                "promptText", "Read PO 1001"
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verdict").value("DENY"));
    }

    @Test
    void cmsDraftIsolationSanitizedPreviewAndMediaValidation() throws Exception {
        UserEntity adminUser = ensureUser("cms-admin@ratvic.example", "ADMIN");
        Cookie admin = authCookieFor(adminUser);

        // Draft article created via Console MUST NOT appear on public /api/v1/public/articles
        MvcResult draftRes = mockMvc.perform(post("/api/v1/admin/cms/articles")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Confidential Pre-Release Brief",
                                "slug", "confidential-pre-release-brief",
                                "category", "Governance",
                                "status", "DRAFT",
                                "excerpt", "Not published yet.",
                                "bodyMarkdown", "## Draft\n\nStill in review."
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.published").value(false))
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andReturn();
        String articleId = objectMapper.readTree(draftRes.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(get("/api/v1/public/articles/confidential-pre-release-brief"))
                .andExpect(status().isNotFound());

        // Publish transition makes it visible on public route
        mockMvc.perform(patch("/api/v1/admin/cms/articles/" + articleId + "/status")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "PUBLISHED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.published").value(true));

        mockMvc.perform(get("/api/v1/public/articles/confidential-pre-release-brief"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Confidential Pre-Release Brief"));

        // Markdown preview escapes embedded script tags
        mockMvc.perform(post("/api/v1/admin/cms/preview")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "bodyMarkdown", "<script>alert(1)</script>\n## Safe Heading"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sanitizedHtml").value(org.hamcrest.Matchers.containsString("&lt;script&gt;")))
                .andExpect(jsonPath("$.sanitizedHtml").value(org.hamcrest.Matchers.containsString("<h2>Safe Heading</h2>")));

        // Unsafe SVG/javascript media registration rejected
        mockMvc.perform(post("/api/v1/admin/cms/media")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "title", "Bad SVG",
                                "fileName", "xss.svg",
                                "contentType", "image/svg+xml",
                                "storageUrl", "javascript:alert(1)"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void auditSecretRedactionAlertTriageNonMutationAndSystemConfigValidationRollback() throws Exception {
        UserEntity adminUser = ensureUser("sec-admin@ratvic.example", "ADMIN");
        Cookie admin = authCookieFor(adminUser);

        // Emit an event containing sensitive metadata keys + HIGH severity trigger
        auditService.record(
                adminUser.getId(),
                "LOGIN_FAILED",
                "USER",
                adminUser.getId().toString(),
                "FAILED",
                "127.0.0.1",
                Map.of("email", adminUser.getEmail(), "password", "SuperSecret123!", "apiKey", "sk_live_secret_999"));

        MvcResult ledgerRes = mockMvc.perform(get("/api/v1/admin/audit-ledger")
                        .param("eventType", "LOGIN_FAILED")
                        .cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].metadataJson.password").value("[REDACTED]"))
                .andExpect(jsonPath("$.items[0].metadataJson.apiKey").value("[REDACTED]"))
                .andReturn();

        JsonNode ledgerJson = objectMapper.readTree(ledgerRes.getResponse().getContentAsString());
        assertThat(ledgerJson.get("alerts").size()).isGreaterThan(0);
        String alertId = ledgerJson.get("alerts").get(0).get("id").asText();
        String linkedAuditId = ledgerJson.get("alerts").get(0).get("auditLogId").asText();
        AuditLogEntity originalAuditBefore = auditLogRepository.findById(UUID.fromString(linkedAuditId)).orElseThrow();

        // Resolving alert does NOT mutate underlying audit_logs row
        mockMvc.perform(patch("/api/v1/admin/security-alerts/" + alertId)
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "status", "RESOLVED",
                                "resolutionNote", "Verified test alert"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"));

        AuditLogEntity originalAuditAfter = auditLogRepository.findById(UUID.fromString(linkedAuditId)).orElseThrow();
        assertThat(originalAuditAfter.getOutcome()).isEqualTo(originalAuditBefore.getOutcome());
        assertThat(originalAuditAfter.getEventType()).isEqualTo(originalAuditBefore.getEventType());

        // Typed system configuration rejects out-of-range OTP expiry and logs valid change + rollback
        mockMvc.perform(put("/api/v1/admin/system-config/otp_expiry_minutes")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("configValue", "999", "reason", "Out of bounds"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("CONFIG_OUT_OF_RANGE"));

        mockMvc.perform(put("/api/v1/admin/system-config/otp_expiry_minutes")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("configValue", "20", "reason", "Extend OTP window"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.configValue").value("20"));

        MvcResult histRes = mockMvc.perform(get("/api/v1/admin/system-config/history")
                        .param("configKey", "otp_expiry_minutes")
                        .cookie(admin))
                .andExpect(status().isOk())
                .andReturn();
        String historyId = objectMapper.readTree(histRes.getResponse().getContentAsString()).get(0).get("id").asText();

        mockMvc.perform(post("/api/v1/admin/system-config/otp_expiry_minutes/rollback")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("historyId", historyId, "reason", "Restore 15m default"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.configValue").value("15"));
    }
}
