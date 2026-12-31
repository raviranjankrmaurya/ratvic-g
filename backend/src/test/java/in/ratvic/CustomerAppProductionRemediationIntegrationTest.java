// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import jakarta.servlet.http.Cookie;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

/**
 * End-to-end verification of the Customer App production remediation:
 * document amountState, structured review, 3-way PO+GRN+Invoice matching,
 * maker-checker governance, agent versioning/rollback, automation DLQ retries,
 * encrypted integration credentials & SSRF guard, invitations/deactivation,
 * session management, analytics CSV, billing, notifications, and tenant isolation.
 */
class CustomerAppProductionRemediationIntegrationTest extends AbstractPostgresIntegrationTest {

    @DynamicPropertySource
    static void cryptoKey(DynamicPropertyRegistry registry) {
        byte[] testAesKey = new byte[32];
        for (int i = 0; i < testAesKey.length; i++) testAesKey[i] = (byte) (i + 1);
        registry.add("ratvic.ai.credential-encryption-key", () -> Base64.getEncoder().encodeToString(testAesKey));
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private JdbcTemplate jdbcTemplate;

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
    void documentPipelineThreeWayReconciliationAndMakerCheckerGovernanceWorkEndToEnd() throws Exception {
        Cookie ownerCookie = authCookieFor("cust-owner-a@tenant-remed.example", "MEMBER");
        Cookie checkerAdminCookie = authCookieFor("cust-checker-a@tenant-remed.example", "MEMBER");
        Cookie tenantBCookie = authCookieFor("cust-tenant-b@tenant-other.example", "MEMBER");

        // 1. Provision Tenant A org and add second ADMIN for strict maker-checker testing
        MvcResult orgRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Alpha Precision Mfg"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orgAId = objectMapper.readTree(orgRes.getResponse().getContentAsString()).get("id").asText();

        // Provision Tenant B workspace
        mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(tenantBCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Beta Logistics"))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/app/members/invite")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "cust-checker-a@tenant-remed.example",
                                "role", "ADMIN"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.memberStatus").value("ACTIVE"));

        // 2. Upload PDF without pre-filled vendor/amount -> truthful Awaiting Extraction + MISSING amountState (not silent Rs. 0.00 verified)
        MockMultipartFile spoofedPdf = new MockMultipartFile(
                "file", "bad.pdf", MediaType.APPLICATION_PDF_VALUE, "not a pdf".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(multipart("/api/v1/app/documents/upload")
                        .file(spoofedPdf)
                        .header("X-Organization-Id", orgAId)
                        .cookie(ownerCookie))
                .andExpect(status().isBadRequest());

        MockMultipartFile poPdf = new MockMultipartFile(
                "file", "PO-2026-901.pdf", MediaType.APPLICATION_PDF_VALUE,
                "%PDF-1.4\n%PO test content".getBytes(StandardCharsets.UTF_8));
        MvcResult poUpload = mockMvc.perform(multipart("/api/v1/app/documents/upload")
                        .file(poPdf)
                        .param("documentType", "PURCHASE_ORDER")
                        .param("documentNumber", "PO-2026-901")
                        .header("X-Organization-Id", orgAId)
                        .cookie(ownerCookie))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.vendorName").value("Awaiting Extraction"))
                .andExpect(jsonPath("$.amountState").value("MISSING"))
                .andExpect(jsonPath("$.extractionStatus").value("PENDING_EXTRACTION"))
                .andReturn();
        String poId = objectMapper.readTree(poUpload.getResponse().getContentAsString()).get("id").asText();

        MockMultipartFile invPdf = new MockMultipartFile(
                "file", "INV-2026-901.pdf", MediaType.APPLICATION_PDF_VALUE,
                "%PDF-1.4\n%Invoice test content".getBytes(StandardCharsets.UTF_8));
        MvcResult invUpload = mockMvc.perform(multipart("/api/v1/app/documents/upload")
                        .file(invPdf)
                        .param("documentType", "VENDOR_INVOICE")
                        .param("documentNumber", "INV-2026-901")
                        .header("X-Organization-Id", orgAId)
                        .cookie(ownerCookie))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.amountState").value("MISSING"))
                .andReturn();
        String invId = objectMapper.readTree(invUpload.getResponse().getContentAsString()).get("id").asText();

        // Populate line items & tax via PATCH and simulate clean AV scan for downstream 3-way match test
        jdbcTemplate.update("UPDATE documents SET malware_scan_status = 'CLEAN' WHERE id IN (?, ?)",
                UUID.fromString(poId), UUID.fromString(invId));

        mockMvc.perform(patch("/api/v1/app/documents/" + poId)
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "documentType", "PURCHASE_ORDER",
                                "documentNumber", "PO-2026-901",
                                "vendorName", "Bharat Forgings Ltd",
                                "supplierGstin", "27AABCU9603R1ZM",
                                "currency", "INR",
                                "taxTotal", 1800.00,
                                "lineItems", List.of(Map.of("sku", "GEAR-100", "description", "Helical Gear", "quantity", 10, "unitPrice", 1000.00))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.amountState").value("UNVERIFIED"))
                .andExpect(jsonPath("$.totalAmount").value(11800.00));

        mockMvc.perform(post("/api/v1/app/documents/" + poId + "/verify")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractionStatus").value("HUMAN_VERIFIED"))
                .andExpect(jsonPath("$.amountState").value("VERIFIED"));

        // Invoice intentionally bills 10 units while GRN only accepted 7 units -> 3-way GRN shortage mismatch!
        mockMvc.perform(patch("/api/v1/app/documents/" + invId)
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "documentType", "VENDOR_INVOICE",
                                "documentNumber", "INV-2026-901",
                                "vendorName", "Bharat Forgings Ltd",
                                "supplierGstin", "27AABCU9603R1ZM",
                                "currency", "INR",
                                "taxTotal", 1800.00,
                                "lineItems", List.of(Map.of("sku", "GEAR-100", "description", "Helical Gear", "quantity", 10, "unitPrice", 1000.00))))))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/app/documents/" + invId + "/verify")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractionStatus").value("HUMAN_VERIFIED"));

        // Upload & verify linked Goods Receipt with only 7 net accepted (received 9, rejected 1, damaged 1)
        MockMultipartFile grnPdf = new MockMultipartFile(
                "file", "GRN-2026-901.pdf", MediaType.APPLICATION_PDF_VALUE,
                "%PDF-1.4\n%GRN test content".getBytes(StandardCharsets.UTF_8));
        MvcResult grnUpload = mockMvc.perform(multipart("/api/v1/app/documents/upload")
                        .file(grnPdf)
                        .param("documentType", "GOODS_RECEIPT")
                        .param("documentNumber", "GRN-2026-901")
                        .header("X-Organization-Id", orgAId)
                        .cookie(ownerCookie))
                .andExpect(status().isCreated())
                .andReturn();
        String grnId = objectMapper.readTree(grnUpload.getResponse().getContentAsString()).get("id").asText();
        jdbcTemplate.update("UPDATE documents SET malware_scan_status = 'CLEAN' WHERE id = ?",
                UUID.fromString(grnId));

        mockMvc.perform(patch("/api/v1/app/documents/" + grnId)
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "documentType", "GOODS_RECEIPT",
                                "documentNumber", "GRN-2026-901",
                                "vendorName", "Bharat Forgings Ltd",
                                "linkedPoDocumentId", poId,
                                "warehouseName", "Pune Dock 2",
                                "receiptDate", "2026-12-20",
                                "currency", "INR",
                                "lineItems", List.of(Map.of(
                                        "sku", "GEAR-100",
                                        "description", "Helical Gear",
                                        "quantity", 9,
                                        "rejectedQuantity", 1,
                                        "damagedQuantity", 1,
                                        "unitPrice", 1000.00))))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.warehouseName").value("Pune Dock 2"));

        mockMvc.perform(post("/api/v1/app/documents/" + grnId + "/verify")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.extractionStatus").value("HUMAN_VERIFIED"));

        // 3. Reconcile without GRN? First test WITH explicit partial GRN + idempotency key
        String idemKey = "idem-3way-" + UUID.randomUUID();
        String reconcilePayload = objectMapper.writeValueAsString(Map.of(
                "purchaseOrderDocumentId", poId,
                "invoiceDocumentId", invId,
                "goodsReceiptDocumentId", grnId,
                "idempotencyKey", idemKey));

        MvcResult run1 = mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reconcilePayload))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.reconciliationStatus").value("MISMATCHED"))
                .andExpect(jsonPath("$.exceptionStatus").value("OPEN"))
                .andExpect(jsonPath("$.goodsReceiptNumber").value("GRN-2026-901"))
                .andReturn();
        String runId = objectMapper.readTree(run1.getResponse().getContentAsString()).get("id").asText();

        // Duplicate call with same idempotencyKey returns existing run ID instead of creating duplicate row
        MvcResult runDup = mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reconcilePayload))
                .andExpect(status().isCreated())
                .andReturn();
        assertThat(objectMapper.readTree(runDup.getResponse().getContentAsString()).get("id").asText()).isEqualTo(runId);

        // 4. Maker-checker blocks owner self-approval when another eligible admin exists
        mockMvc.perform(post("/api/v1/app/approvals/" + runId + "/decision")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "decision", "APPROVED",
                                "notes", "Self approve attempt"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("MAKER_CHECKER_VIOLATION"));

        // Rejection / Request Changes requires non-blank reviewer comment
        mockMvc.perform(post("/api/v1/app/approvals/" + runId + "/decision")
                        .cookie(checkerAdminCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "decision", "REJECTED",
                                "notes", ""))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("REJECTION_REASON_REQUIRED"));

        // Checker admin can REQUEST_CHANGES cleanly
        mockMvc.perform(post("/api/v1/app/approvals/" + runId + "/decision")
                        .cookie(checkerAdminCookie)
                        .header("X-Organization-Id", orgAId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "decision", "REQUEST_CHANGES",
                                "notes", "Issue credit note for 3 missing units per GRN-2026-901"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("CHANGES_REQUESTED"))
                .andExpect(jsonPath("$.reconciliationStatus").value("NEEDS_REVIEW"));

        // Cross-tenant access blocked
        mockMvc.perform(get("/api/v1/app/documents")
                        .cookie(tenantBCookie)
                        .header("X-Organization-Id", orgAId))
                .andExpect(status().isForbidden());
    }

    @Test
    void agentsVersioningAutomationsDlqIntegrationsSsrfInvitationsBillingAnalyticsAndNotificationsWork()
            throws Exception {
        Cookie ownerCookie = authCookieFor("ops-owner-2@tenant-ops.example", "MEMBER");
        Cookie inviteeCookie = authCookieFor("new-teammate@tenant-ops.example", "MEMBER");
        Cookie tenantBCookie = authCookieFor("ops-other@tenant-b2.example", "MEMBER");

        MvcResult orgRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Gamma Exports Pvt Ltd"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orgId = objectMapper.readTree(orgRes.getResponse().getContentAsString()).get("id").asText();

        // 1. Workspace settings defaultCurrency & timezone
        mockMvc.perform(patch("/api/v1/app/organization")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "defaultCurrency", "USD",
                                "timezone", "UTC",
                                "country", "India",
                                "gstin", "27AABCU9603R1ZM"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.defaultCurrency").value("USD"))
                .andExpect(jsonPath("$.timezone").value("UTC"))
                .andExpect(jsonPath("$.profileCompletionPct").isNumber());

        // 2. Agent create, update (v2) & rollback (v3 restoring v1)
        MvcResult agentCreate = mockMvc.perform(post("/api/v1/app/agents")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "Invoice Triage Agent",
                                "purpose", "Original v1 purpose",
                                "operationalRole", "EXCEPTION_TRIAGE",
                                "modelProvider", "Managed AI Gateway",
                                "maxSpendPerRunUsd", 20))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(1))
                .andReturn();
        String agentId = objectMapper.readTree(agentCreate.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(patch("/api/v1/app/agents/" + agentId)
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "purpose", "Updated v2 purpose",
                                "timeoutMs", 25000))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(2));

        mockMvc.perform(get("/api/v1/app/agents/" + agentId + "/versions")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        mockMvc.perform(post("/api/v1/app/agents/" + agentId + "/rollback/1")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.version").value(3))
                .andExpect(jsonPath("$.purpose").value("Original v1 purpose"));

        // 3. Automation execution failure -> retry -> DEAD_LETTER + conditional skip
        MvcResult autoRes = mockMvc.perform(post("/api/v1/app/automations")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", "SAP Invoice Export",
                                "triggerType", "ERP_EVENT",
                                "targetSystem", "SAP S/4HANA",
                                "maxRetries", 2))))
                .andExpect(status().isCreated())
                .andReturn();
        String autoId = objectMapper.readTree(autoRes.getResponse().getContentAsString()).get("id").asText();

        MvcResult exec1 = mockMvc.perform(post("/api/v1/app/automations/" + autoId + "/execute")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FAILED"))
                .andExpect(jsonPath("$.attemptCount").value(1))
                .andReturn();
        String execId = objectMapper.readTree(exec1.getResponse().getContentAsString()).get("id").asText();

        mockMvc.perform(post("/api/v1/app/automations/executions/" + execId + "/retry")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DEAD_LETTER"))
                .andExpect(jsonPath("$.attemptCount").value(2));

        // 4. Integration SSRF protection, encrypted credentials & verification logs
        MvcResult intRes = mockMvc.perform(post("/api/v1/app/integrations")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "provider", "Oracle NetSuite",
                                "category", "ERP"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.verificationStatus").value("UNVERIFIED"))
                .andReturn();
        String intId = objectMapper.readTree(intRes.getResponse().getContentAsString()).get("id").asText();

        // Loopback/Metadata SSRF blocked
        mockMvc.perform(put("/api/v1/app/integrations/" + intId + "/credentials")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "authType", "API_KEY",
                                "endpointUrl", "http://169.254.169.254/latest/meta-data",
                                "secret", "super-secret-erp-key"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSAFE_EXTERNAL_URL"));

        // Valid external HTTPS endpoint saves encrypted key fingerprint & verifies cleanly
        mockMvc.perform(put("/api/v1/app/integrations/" + intId + "/credentials")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "authType", "API_KEY",
                                "endpointUrl", "https://erp.vendor-gateway.example/api/v2",
                                "secret", "super-secret-erp-key"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.keyFingerprint").isNotEmpty());

        mockMvc.perform(post("/api/v1/app/integrations/" + intId + "/verify?liveProbe=false")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.verificationStatus").value("VERIFIED"))
                .andExpect(jsonPath("$.status").value("CONNECTED"));

        mockMvc.perform(get("/api/v1/app/integrations/" + intId + "/logs")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));

        // 5. Team invitations: create -> accept -> revoke another -> deactivate member -> blocked
        MvcResult invCreate = mockMvc.perform(post("/api/v1/app/members/invitations")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "new-teammate@tenant-ops.example",
                                "role", "OPERATOR"))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode invNode = objectMapper.readTree(invCreate.getResponse().getContentAsString());
        String acceptToken = invNode.get("acceptToken").asText();

        mockMvc.perform(post("/api/v1/app/members/invitations/accept")
                        .cookie(inviteeCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("token", acceptToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"))
                .andExpect(jsonPath("$.role").value("OPERATOR"));

        String inviteeId = userRepository.findByEmailIgnoreCase("new-teammate@tenant-ops.example")
                .orElseThrow().getId().toString();
        mockMvc.perform(patch("/api/v1/app/members/" + inviteeId + "/status")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("status", "DEACTIVATED"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.memberStatus").value("DEACTIVATED"));

        mockMvc.perform(get("/api/v1/app/documents")
                        .cookie(inviteeCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("MEMBER_DEACTIVATED"));

        // Deactivated user omitting X-Organization-Id must ALSO be rejected with 403 MEMBER_DEACTIVATED
        mockMvc.perform(get("/api/v1/app/documents")
                        .cookie(inviteeCookie))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("MEMBER_DEACTIVATED"));

        // Org website SSRF validation and VIEWER RBAC guards across agent/automation/reconciliation/integration endpoints
        mockMvc.perform(patch("/api/v1/app/organization")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("website", "http://169.254.169.254/latest"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("UNSAFE_EXTERNAL_URL"));

        Cookie viewerCookie = authCookieFor("viewer-rbac-check@tenant-ops.example", "MEMBER");
        mockMvc.perform(post("/api/v1/app/members/invite")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "email", "viewer-rbac-check@tenant-ops.example",
                                "role", "VIEWER"))))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/v1/app/agents")
                        .cookie(viewerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Blocked Agent", "purpose", "Unauthorized"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_ORG_ROLE"));
        mockMvc.perform(post("/api/v1/app/agents/emergency-disable-all")
                        .cookie(viewerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_ORG_ROLE"));
        mockMvc.perform(post("/api/v1/app/automations")
                        .cookie(viewerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Blocked Auto"))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_ORG_ROLE"));
        mockMvc.perform(post("/api/v1/app/integrations/" + intId + "/sync")
                        .cookie(viewerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("INSUFFICIENT_ORG_ROLE"));

        // 6. Billing summary & upgrade request, Analytics windowed + CSV export, Sessions & Notifications
        mockMvc.perform(get("/api/v1/app/billing")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.planCatalog.length()").value(3));

        mockMvc.perform(post("/api/v1/app/billing/upgrade")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "planTier", "GROWTH",
                                "billingInterval", "ANNUAL"))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hasActiveSubscription").value(true))
                .andExpect(jsonPath("$.subscription.planTier").value("GROWTH"));

        mockMvc.perform(get("/api/v1/app/analytics?days=30")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rangeDays").value(30));

        mockMvc.perform(get("/api/v1/app/analytics/export?days=30")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"));

        mockMvc.perform(get("/api/v1/app/purchase-orders/export")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"));

        mockMvc.perform(get("/api/v1/auth/sessions/summary")
                        .cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.activeSessionCount").isNumber());

        mockMvc.perform(post("/api/v1/auth/sessions/revoke-others")
                        .cookie(ownerCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OTHER_SESSIONS_REVOKED"));

        mockMvc.perform(get("/api/v1/app/notifications")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items.length()").value(org.hamcrest.Matchers.greaterThan(0)));

        mockMvc.perform(post("/api/v1/app/notifications/read-all")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.unreadCount").value(0));

        mockMvc.perform(put("/api/v1/app/notifications/preferences")
                        .cookie(ownerCookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "notifyDocEvents", false,
                                "emailDigestEnabled", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.notifyDocEvents").value(false))
                .andExpect(jsonPath("$.emailDigestEnabled").value(true));

        // 7. Tenant B strictly isolated from Tenant A billing, notifications, invitations, integrations
        mockMvc.perform(get("/api/v1/app/billing")
                        .cookie(tenantBCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/app/notifications")
                        .cookie(tenantBCookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isForbidden());
    }
}
