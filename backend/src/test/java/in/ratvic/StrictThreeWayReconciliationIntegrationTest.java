// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import in.ratvic.domain.ReconciliationRunEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.ReconciliationRunRepository;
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
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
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

    private enum StubMode {
        OK,
        DOWN,
        TIMEOUT,
        MALFORMED_JSON
    }

    private static final HttpServer RUST_STUB;
    private static final ExecutorService STUB_EXECUTOR;
    private static final AtomicReference<StubMode> STUB_MODE = new AtomicReference<>(StubMode.OK);
    private static final AtomicReference<CountDownLatch> TIMEOUT_GATE = new AtomicReference<>(new CountDownLatch(0));
    private static final AtomicReference<CountDownLatch> TIMEOUT_ENTERED = new AtomicReference<>(new CountDownLatch(0));

    static {
        try {
            RUST_STUB = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            STUB_EXECUTOR = Executors.newCachedThreadPool(r -> {
                Thread t = new Thread(r, "rust-stub-worker");
                t.setDaemon(true);
                return t;
            });
            RUST_STUB.setExecutor(STUB_EXECUTOR);
            RUST_STUB.createContext("/health", exchange -> {
                boolean healthy = STUB_MODE.get() != StubMode.DOWN;
                byte[] payload = (healthy ? "{\"status\":\"UP\"}" : "{\"status\":\"DOWN\"}")
                        .getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(healthy ? 200 : 503, payload.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(payload);
                }
            });
            RUST_STUB.createContext("/api/v1/reconcile", exchange -> {
                StubMode mode = STUB_MODE.get();
                if (mode == StubMode.DOWN) {
                    byte[] err = "{\"error\":\"DOWN\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(503, err.length);
                    try (OutputStream os = exchange.getResponseBody()) {
                        os.write(err);
                    }
                    return;
                }
                if (mode == StubMode.TIMEOUT) {
                    TIMEOUT_ENTERED.get().countDown();
                    try {
                        TIMEOUT_GATE.get().await(5, TimeUnit.SECONDS);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                    }
                    exchange.close();
                    return;
                }
                if (mode == StubMode.MALFORMED_JSON) {
                    byte[] malformed = "{invalid-json-unclosed-payload".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(200, malformed.length);
                    try (OutputStream os = exchange.getResponseBody()) {
                        os.write(malformed);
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
        TIMEOUT_GATE.get().countDown();
        RUST_STUB.stop(0);
        STUB_EXECUTOR.shutdownNow();
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        byte[] aesKey = new byte[32];
        for (int i = 0; i < aesKey.length; i++) aesKey[i] = (byte) (i + 3);
        registry.add("ratvic.ai.credential-encryption-key", () -> Base64.getEncoder().encodeToString(aesKey));
        registry.add("ratvic.rust-engine.base-url", () -> "http://127.0.0.1:" + RUST_STUB.getAddress().getPort());
        registry.add("ratvic.rust-engine.timeout-ms", () -> 500);
        registry.add("ratvic.rust-engine.local-fallback-enabled", () -> false);
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ReconciliationRunRepository reconciliationRunRepository;
    @Autowired private JwtService jwtService;
    @Autowired private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void resetStub() {
        TIMEOUT_GATE.get().countDown();
        TIMEOUT_ENTERED.set(new CountDownLatch(0));
        TIMEOUT_GATE.set(new CountDownLatch(0));
        STUB_MODE.set(StubMode.OK);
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

        STUB_MODE.set(StubMode.DOWN);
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
        STUB_MODE.set(StubMode.OK);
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

    @Test
    void failsClosedAndPersistsHoldWhenRustEngineTimesOut() throws Exception {
        Cookie cookie = authCookieFor("strict-timeout-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in");
        MvcResult orgRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Timeout Test Corp"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orgId = objectMapper.readTree(orgRes.getResponse().getContentAsString()).get("id").asText();

        String poId = uploadAndVerifyDoc(cookie, orgId, "PURCHASE_ORDER", "PO-TO-1", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                1800.00);
        String invId = uploadAndVerifyDoc(cookie, orgId, "VENDOR_INVOICE", "INV-TO-1", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                1800.00);
        String grnId = uploadAndVerifyDoc(cookie, orgId, "GOODS_RECEIPT", "GRN-TO-1", "Precision Alloys", poId,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                0.00);

        CountDownLatch entered = new CountDownLatch(1);
        CountDownLatch releaseGate = new CountDownLatch(1);
        TIMEOUT_ENTERED.set(entered);
        TIMEOUT_GATE.set(releaseGate);
        STUB_MODE.set(StubMode.TIMEOUT);

        try {
            MvcResult res = mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                            .cookie(cookie)
                            .header("X-Organization-Id", orgId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "purchaseOrderDocumentId", poId,
                                    "invoiceDocumentId", invId,
                                    "goodsReceiptDocumentId", grnId))))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE_UNAVAILABLE"))
                    .andExpect(jsonPath("$.decision").value("HOLD_FOR_HUMAN_APPROVAL"))
                    .andExpect(jsonPath("$.approvalStatus").value("PENDING_APPROVAL"))
                    .andReturn();

            assertThat(entered.await(2, TimeUnit.SECONDS)).isTrue();
            UUID runId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());
            ReconciliationRunEntity persisted = reconciliationRunRepository.findById(runId).orElseThrow();
            assertThat(persisted.getExecutionMode()).isEqualTo("RUST_ENGINE_UNAVAILABLE");
            assertThat(persisted.getDecision()).isEqualTo("HOLD_FOR_HUMAN_APPROVAL");
            assertThat(persisted.getApprovalStatus()).isEqualTo("PENDING_APPROVAL");
            assertThat(persisted.getExceptions()).anyMatch(msg -> msg.contains("Rust verification engine was unavailable"));
        } finally {
            releaseGate.countDown();
            STUB_MODE.set(StubMode.OK);
        }
    }

    @Test
    void failsClosedAndPersistsHoldWhenRustReturnsMalformedJson() throws Exception {
        Cookie cookie = authCookieFor("strict-malformed-" + UUID.randomUUID().toString().substring(0, 6) + "@ratvic-test.in");
        MvcResult orgRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", "Malformed Payload Corp"))))
                .andExpect(status().isCreated())
                .andReturn();
        String orgId = objectMapper.readTree(orgRes.getResponse().getContentAsString()).get("id").asText();

        String poId = uploadAndVerifyDoc(cookie, orgId, "PURCHASE_ORDER", "PO-BAD-1", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                1800.00);
        String invId = uploadAndVerifyDoc(cookie, orgId, "VENDOR_INVOICE", "INV-BAD-1", "Precision Alloys", null,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                1800.00);
        String grnId = uploadAndVerifyDoc(cookie, orgId, "GOODS_RECEIPT", "GRN-BAD-1", "Precision Alloys", poId,
                List.of(Map.of("sku", "ALLOY-1", "description", "Alloy Plate", "quantity", 10, "unitPrice", 1000.00)),
                0.00);

        STUB_MODE.set(StubMode.MALFORMED_JSON);
        try {
            MvcResult res = mockMvc.perform(post("/api/v1/app/reconciliations/from-documents")
                            .cookie(cookie)
                            .header("X-Organization-Id", orgId)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "purchaseOrderDocumentId", poId,
                                    "invoiceDocumentId", invId,
                                    "goodsReceiptDocumentId", grnId))))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE_UNAVAILABLE"))
                    .andExpect(jsonPath("$.decision").value("HOLD_FOR_HUMAN_APPROVAL"))
                    .andExpect(jsonPath("$.approvalStatus").value("PENDING_APPROVAL"))
                    .andReturn();

            UUID runId = UUID.fromString(objectMapper.readTree(res.getResponse().getContentAsString()).get("id").asText());
            ReconciliationRunEntity persisted = reconciliationRunRepository.findById(runId).orElseThrow();
            assertThat(persisted.getExecutionMode()).isEqualTo("RUST_ENGINE_UNAVAILABLE");
            assertThat(persisted.getDecision()).isEqualTo("HOLD_FOR_HUMAN_APPROVAL");
            assertThat(persisted.getApprovalStatus()).isEqualTo("PENDING_APPROVAL");
            assertThat(persisted.getExceptions()).anyMatch(msg -> msg.contains("Rust verification engine was unavailable"));
        } finally {
            STUB_MODE.set(StubMode.OK);
        }
    }
}
