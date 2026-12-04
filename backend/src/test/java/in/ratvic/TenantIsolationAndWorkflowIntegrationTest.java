package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.EmailDeliveryRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import jakarta.servlet.http.Cookie;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class TenantIsolationAndWorkflowIntegrationTest extends AbstractPostgresIntegrationTest {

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
    private EmailDeliveryRepository deliveryRepository;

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
    void tenantIsolationAndApprovalWorkflowEnforced() throws Exception {
        Cookie tenantA = authCookieFor("ops-a@tenant-a.example", "MEMBER");
        Cookie tenantB = authCookieFor("ops-b@tenant-b.example", "MEMBER");

        // Tenant A runs a reconciliation with price variance -> PENDING_APPROVAL
        MvcResult createRun = mockMvc.perform(post("/api/v1/app/reconciliations")
                        .cookie(tenantA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tenantId", "org-a",
                                "purchaseOrderNumber", "PO-A-101",
                                "invoiceNumber", "INV-A-901",
                                "currency", "INR",
                                "poLines", List.of(Map.of("sku", "VALVE-1", "description", "Valve", "quantity", 10, "unitPrice", 100.00)),
                                "invoiceLines", List.of(Map.of("sku", "VALVE-1", "description", "Valve", "quantity", 10, "unitPrice", 115.00)),
                                "poTaxTotal", 180.00,
                                "invoiceTaxTotal", 207.00
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING_APPROVAL"))
                .andReturn();

        String runId = objectMapper.readTree(createRun.getResponse().getContentAsString()).get("id").asText();

        // Tenant B cannot see or approve Tenant A's reconciliation run
        mockMvc.perform(get("/api/v1/app/reconciliations").cookie(tenantB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mockMvc.perform(post("/api/v1/app/approvals/" + runId + "/decision")
                        .cookie(tenantB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("decision", "APPROVED", "notes", "Cross-tenant attempt"))))
                .andExpect(status().isNotFound());

        // Tenant A can approve its own reconciliation run
        mockMvc.perform(post("/api/v1/app/approvals/" + runId + "/decision")
                        .cookie(tenantA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("decision", "APPROVED", "notes", "Verified with vendor credit note"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("APPROVED"));
    }

    @Test
    void rbacProtectsAdminAndCrmAndCampaignEnforcesConsent() throws Exception {
        Cookie member = authCookieFor("member-only@ratvic.example", "MEMBER");
        Cookie admin = authCookieFor("platform-admin@ratvic.example", "ADMIN");

        mockMvc.perform(get("/api/v1/admin/organizations").cookie(member))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/crm/leads").cookie(member))
                .andExpect(status().isForbidden());

        mockMvc.perform(get("/api/v1/admin/organizations").cookie(admin))
                .andExpect(status().isOk());

        // Create and dispatch email campaign; only marketing_consent=true & suppressed=false contacts receive delivery
        MvcResult campRes = mockMvc.perform(post("/api/v1/crm/email/campaigns")
                        .cookie(admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Consent Verification Test",
                                "subject", "RATVIC Release Note",
                                "htmlBody", "<p>Deterministic update</p>"
                        ))))
                .andExpect(status().isCreated())
                .andReturn();

        JsonNode campJson = objectMapper.readTree(campRes.getResponse().getContentAsString());
        String campaignId = campJson.get("id").asText();

        long deliveriesBefore = deliveryRepository.count();
        mockMvc.perform(post("/api/v1/crm/email/campaigns/" + campaignId + "/send").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SENT"))
                .andExpect(jsonPath("$.sentCount").value(1));

        assertThat(deliveryRepository.count()).isEqualTo(deliveriesBefore + 1);
    }
}
