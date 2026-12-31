// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import jakarta.servlet.http.Cookie;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class StrictThreeWayReconciliationIntegrationTest extends AbstractPostgresIntegrationTest {

    private static final HttpServer RUST_STUB;
    private static final AtomicBoolean RUST_HEALTHY = new AtomicBoolean(true);

    static {
        try {
            RUST_STUB = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            RUST_STUB.createContext("/health", exchange -> {
                byte[] payload = (RUST_HEALTHY.get() ? "{\"status\":\"UP\"}" : "{\"status\":\"DOWN\"}")
                        .getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(RUST_HEALTHY.get() ? 200 : 503, payload.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(payload);
                }
            });
            RUST_STUB.createContext("/api/v1/reconcile", exchange -> {
                if (!RUST_HEALTHY.get()) {
                    byte[] err = "{\"error\":\"DOWN\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(503, err.length);
                    try (OutputStream os = exchange.getResponseBody()) {
                        os.write(err);
                    }
                    return;
                }
                String ok = """
                        {
                          "purchaseOrderNumber": "PO-STRICT-1",
                          "invoiceNumber": "INV-STRICT-1",
                          "currency": "INR",
                          "decision": "AUTO_APPROVE",
                          "poSubtotal": 10000.00,
                          "invoiceSubtotal": 10000.00,
                          "poTaxTotal": 1800.00,
                          "invoiceTaxTotal": 1800.00,
                          "poGrandTotal": 11800.00,
                          "invoiceGrandTotal": 11800.00,
                          "totalVariance": 0.00,
                          "exceptions": [],
                          "lineComparisons": [],
                          "auditDigestSha256": "strict3waydigest000000000000000000000000000000000000000000000001",
                          "evaluatedAtUtc": "2026-12-31T12:00:00Z",
                          "engineVersion": "1.0.0"
                        }
                        """;
                byte[] bytes = ok.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, bytes.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(bytes);
                }
            });
            RUST_STUB.start();
        } catch (IOException ex) {
            throw new IllegalStateException(ex);
        }
    }

    @AfterAll
    static void stopStub() {
        RUST_STUB.stop(0);
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        byte[] aesKey = new byte[32];
        for (int i = 0; i < aesKey.length; i++) aesKey[i] = (byte) (i + 3);
        registry.add("ratvic.ai.credential-encryption-key", () -> Base64.getEncoder().encodeToString(aesKey));
        registry.add("ratvic.rust-engine.base-url", () -> "http://127.0.0.1:" + RUST_STUB.getAddress().getPort());
        registry.add("ratvic.rust-engine.local-fallback-enabled", () -> false);
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private JwtService jwtService;
    @Autowired private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void resetStub() {
        RUST_HEALTHY.set(true);
    }

    private Cookie authCookieFor(String email) {
        UserEntity u = new UserEntity();
        u.setEmail(email);
        u.setFullName("Strict Auditor");
        u.setRole("MEMBER");
        u.setAccountStatus("ACTIVE");
        u.setEmailVerified(true);
        u.setEmailVerifiedAt(Instant.now());
        u = userRepository.save(u);
        return new Cookie("ratvic_access", jwtService.generateAccessToken(u));
    }

    private String uploadAndVerifyDoc(
            Cookie cookie,
            String orgId,
            String docType,
            String docNumber,
            String vendorName,
            String linkedPoId,
            List<Map<String, Object>> lineItems,
            double taxTotal) throws Exception {
        MockMultipartFile pdf = new MockMultipartFile(
                "file", docNumber + ".pdf", MediaType.APPLICATION_PDF_VALUE,
                ("%PDF-1.4\n%" + docNumber).getBytes(StandardCharsets.UTF_8));
        MvcResult up = mockMvc.perform(multipart("/api/v1/app/documents/upload")
                        .file(pdf)
                        .param("documentType", docType)
                        .param("documentNumber", docNumber)
                        .header("X-Organization-Id", orgId)
                        .cookie(cookie))
                .andExpect(status().isCreated())
                .andReturn();
        String docId = objectMapper.readTree(up.getResponse().getContentAsString()).get("id").asText();
        jdbcTemplate.update("UPDATE documents SET malware_scan_status = 'CLEAN' WHERE id = ?", UUID.fromString(docId));

        Map<String, Object> patchBody = new java.util.LinkedHashMap<>();
        patchBody.put("documentType", docType);
        patchBody.put("documentNumber", docNumber);
        patchBody.put("vendorName", vendorName);
        patchBody.put("currency", "INR");
        patchBody.put("taxTotal", taxTotal);
        patchBody.put("lineItems", lineItems);
        if (linkedPoId != null) {
            patchBody.put("linkedPoDocumentId", linkedPoId);
        }

        mockMvc.perform(patch("/api/v1/app/documents/" + docId)
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(patchBody)))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/app/documents/" + docId + "/verify")
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId))
                .andExpect(status().isOk());
        return docId;
    }

    @Test
    void enforcesRustAvailabilityStrictGrnLinkageMissingSkuAndHoldOnUnavailable() throws Exception {
        Cookie cookie = authCookieFor("strict-3way-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in");
        MvcResult orgRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Strict Manufacturing Corp"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orgId = objectMapper.readTree(orgRes.getResponse().getContentAsString()).get("id").asText();

        String poId = uploadAndVerifyDoc(cookie, orgId, "PURCHASE_ORDER", "PO-STRICT-1", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                1800.00);
        String otherPoId = uploadAndVerifyDoc(cookie, orgId, "PURCHASE_ORDER", "PO-OTHER-2", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 5, "unitPrice", 1000.00)),
                900.00);
        String invId = uploadAndVerifyDoc(cookie, orgId, "VENDOR_INVOICE", "INV-STRICT-1", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                1800.00);

        // 1. Missing GRN -> must hold for human review, never claim MATCHED or AUTO_APPROVE
        mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "purchaseOrderDocumentId", poId,
                                "invoiceDocumentId", invId))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.decision").value("HOLD_FOR_HUMAN_APPROVAL"))
                .andExpect(jsonPath("$.reconciliationStatus").value("NEEDS_REVIEW"))
                .andExpect(jsonPath("$.approvalStatus").value("PENDING_APPROVAL"));

        // 2. GRN linked to wrong PO rejected
        String wrongPoGrn = uploadAndVerifyDoc(cookie, orgId, "GOODS_RECEIPT", "GRN-WRONG-PO", "Precision Alloys", otherPoId,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                0.00);
        mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "purchaseOrderDocumentId", poId,
                                "invoiceDocumentId", invId,
                                "goodsReceiptDocumentId", wrongPoGrn))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("GRN_PO_LINK_MISMATCH"));

        // 3. GRN from wrong vendor rejected
        String wrongVendorGrn = uploadAndVerifyDoc(cookie, orgId, "GOODS_RECEIPT", "GRN-WRONG-VENDOR", "Different Supplier", poId,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                0.00);
        mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "purchaseOrderDocumentId", poId,
                                "invoiceDocumentId", invId,
                                "goodsReceiptDocumentId", wrongVendorGrn))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("VENDOR_MISMATCH"));

        // 4. GRN missing invoiced SKU -> MISMATCHED + HOLD_FOR_HUMAN_APPROVAL
        String missingSkuGrn = uploadAndVerifyDoc(cookie, orgId, "GOODS_RECEIPT", "GRN-MISSING-SKU", "Precision Alloys", poId,
                List.of(Map.of("sku", "OTHER-SKU", "description", "Different Part", "quantity", 10, "unitPrice", 1000.00)),
                0.00);
        mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "purchaseOrderDocumentId", poId,
                                "invoiceDocumentId", invId,
                                "goodsReceiptDocumentId", missingSkuGrn))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.decision").value("HOLD_FOR_HUMAN_APPROVAL"))
                .andExpect(jsonPath("$.reconciliationStatus").value("MISMATCHED"))
                .andExpect(jsonPath("$.exceptions", org.hamcrest.Matchers.hasItem(
                        org.hamcrest.Matchers.containsString("Missing SKU"))));

        // 5. Verified matching GRN + Rust DOWN -> RUST_ENGINE_UNAVAILABLE, NEVER AUTO_CLEARED or AUTO_APPROVE
        String validGrn = uploadAndVerifyDoc(cookie, orgId, "GOODS_RECEIPT", "GRN-VALID-1", "Precision Alloys", poId,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                0.00);

        RUST_HEALTHY.set(false);
        mockMvc.perform(post("/api/v1/app/reconciliations")
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tenantId", "strict",
                                "purchaseOrderNumber", "PO-STRICT-1",
                                "invoiceNumber", "INV-DOWN-1",
                                "currency", "INR",
                                "poLines", List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                                "invoiceLines", List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                                "poTaxTotal", 1800.00,
                                "invoiceTaxTotal", 1800.00))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE_UNAVAILABLE"))
                .andExpect(jsonPath("$.decision").value("HOLD_FOR_HUMAN_APPROVAL"))
                .andExpect(jsonPath("$.approvalStatus").value("PENDING_APPROVAL"));

        // 6. Rust UP + Verified matching GRN -> RUST_ENGINE, MATCHED, but human approval remains PENDING_APPROVAL
        RUST_HEALTHY.set(true);
        String invFresh = uploadAndVerifyDoc(cookie, orgId, "VENDOR_INVOICE", "INV-STRICT-FRESH", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                1800.00);
        mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                        .cookie(cookie)
                        .header("X-Organization-Id", orgId)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "purchaseOrderDocumentId", poId,
                                "invoiceDocumentId", invFresh,
                                "goodsReceiptDocumentId", validGrn))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE"))
                .andExpect(jsonPath("$.reconciliationStatus").value("MATCHED"))
                .andExpect(jsonPath("$.approvalStatus").value("PENDING_APPROVAL"));
    }
}
