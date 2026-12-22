package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

class RustEngineIntegrationTest extends AbstractPostgresIntegrationTest {

    private static final HttpServer RUST_STUB;
    private static final AtomicBoolean HEALTHY = new AtomicBoolean(true);
    private static final AtomicInteger TRANSIENT_FAILS_REMAINING = new AtomicInteger(0);
    private static final AtomicInteger RECONCILE_CALLS = new AtomicInteger(0);

    static {
        try {
            RUST_STUB = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            RUST_STUB.createContext("/health", exchange -> {
                if (!HEALTHY.get()) {
                    byte[] err = "{\"status\":\"DOWN\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(503, err.length);
                    try (OutputStream os = exchange.getResponseBody()) {
                        os.write(err);
                    }
                    return;
                }
                byte[] ok = "{\"status\":\"UP\",\"service\":\"ratvic-rust-engine\",\"version\":\"1.0.0\"}"
                        .getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, ok.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(ok);
                }
            });
            RUST_STUB.createContext("/api/v1/reconcile", exchange -> {
                RECONCILE_CALLS.incrementAndGet();
                if (!HEALTHY.get() || TRANSIENT_FAILS_REMAINING.getAndUpdate(v -> v > 0 ? v - 1 : 0) > 0) {
                    byte[] err = "{\"error\":\"ENGINE_UNAVAILABLE\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(503, err.length);
                    try (OutputStream os = exchange.getResponseBody()) {
                        os.write(err);
                    }
                    return;
                }
                String ok = """
                        {
                          "purchaseOrderNumber": "PO-RUST-100",
                          "invoiceNumber": "INV-RUST-200",
                          "currency": "INR",
                          "decision": "AUTO_APPROVE",
                          "poSubtotal": 1000.00,
                          "invoiceSubtotal": 1000.00,
                          "poTaxTotal": 180.00,
                          "invoiceTaxTotal": 180.00,
                          "poGrandTotal": 1180.00,
                          "invoiceGrandTotal": 1180.00,
                          "totalVariance": 0.00,
                          "exceptions": [],
                          "lineComparisons": [
                            {
                              "sku": "VALVE-SS316",
                              "description": "Steel Valve",
                              "poQuantity": 10,
                              "invoiceQuantity": 10,
                              "poUnitPrice": 100.00,
                              "invoiceUnitPrice": 100.00,
                              "poLineTotal": 1000.00,
                              "invoiceLineTotal": 1000.00,
                              "varianceAmount": 0.00,
                              "status": "MATCHED",
                              "exceptionReason": null
                            }
                          ],
                          "auditDigestSha256": "abc123rustdigest000000000000000000000000000000000000000000000001",
                          "evaluatedAtUtc": "2026-12-12T16:40:00Z",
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
            RUST_STUB.createContext("/api/v1/batch-reconcile", exchange -> {
                if (!HEALTHY.get()) {
                    byte[] err = "{\"error\":\"ENGINE_UNAVAILABLE\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(503, err.length);
                    try (OutputStream os = exchange.getResponseBody()) {
                        os.write(err);
                    }
                    return;
                }
                String ok = """
                        {
                          "totalItems": 1,
                          "autoApprovedCount": 1,
                          "approveWithinToleranceCount": 0,
                          "holdForHumanApprovalCount": 0,
                          "totalPoGrandSum": 1180.00,
                          "totalInvoiceGrandSum": 1180.00,
                          "totalNetVarianceSum": 0.00,
                          "currencies": ["INR"],
                          "results": [{
                            "purchaseOrderNumber": "PO-RUST-100",
                            "invoiceNumber": "INV-RUST-200",
                            "currency": "INR",
                            "decision": "AUTO_APPROVE",
                            "poSubtotal": 1000.00,
                            "invoiceSubtotal": 1000.00,
                            "poTaxTotal": 180.00,
                            "invoiceTaxTotal": 180.00,
                            "poGrandTotal": 1180.00,
                            "invoiceGrandTotal": 1180.00,
                            "totalVariance": 0.00,
                            "exceptions": [],
                            "lineComparisons": [],
                            "auditDigestSha256": "abc123rustdigest000000000000000000000000000000000000000000000001",
                            "evaluatedAtUtc": "2026-12-12T16:40:00Z",
                            "engineVersion": "1.0.0"
                          }],
                          "batchDigestSha256": "batchrustdigest0000000000000000000000000000000000000000000000001",
                          "evaluatedAtUtc": "2026-12-12T16:40:00Z",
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
            RUST_STUB.createContext("/api/v1/document-checksum", exchange -> {
                if (!HEALTHY.get()) {
                    byte[] err = "{\"error\":\"ENGINE_UNAVAILABLE\"}".getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(503, err.length);
                    try (OutputStream os = exchange.getResponseBody()) {
                        os.write(err);
                    }
                    return;
                }
                String ok = """
                        {
                          "documentNumber": "INV-CHK-100",
                          "documentType": "VENDOR_INVOICE",
                          "currency": "INR",
                          "arithmeticValid": true,
                          "lineCount": 1,
                          "computedSubtotal": 1000.00,
                          "claimedSubtotal": 1000.00,
                          "subtotalDelta": 0.00,
                          "computedTaxFromLines": 180.00,
                          "claimedTaxTotal": 180.00,
                          "taxDelta": 0.00,
                          "computedGrandTotal": 1180.00,
                          "claimedGrandTotal": 1180.00,
                          "grandTotalDelta": 0.00,
                          "warnings": [],
                          "canonicalSha256": "checksumdigest00000000000000000000000000000000000000000000000001",
                          "evaluatedAtUtc": "2026-12-12T16:40:00Z",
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
        } catch (IOException e) {
            throw new RuntimeException(e);
        }
    }

    @AfterAll
    static void tearDownStub() {
        RUST_STUB.stop(0);
    }

    @DynamicPropertySource
    static void registerRustStubProperties(DynamicPropertyRegistry registry) {
        registry.add("ratvic.rust-engine.base-url",
                () -> "http://127.0.0.1:" + RUST_STUB.getAddress().getPort());
        registry.add("ratvic.rust-engine.timeout-ms", () -> 1500);
        registry.add("ratvic.rust-engine.local-fallback-enabled", () -> false);
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;

    private Cookie authCookie;

    @BeforeEach
    void setupUser() {
        HEALTHY.set(true);
        TRANSIENT_FAILS_REMAINING.set(0);
        RECONCILE_CALLS.set(0);

        UserEntity user = userRepository.findByEmailIgnoreCase("rust-test@ratvic.example").orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail("rust-test@ratvic.example");
            u.setPasswordHash(passwordEncoder.encode("RatvicRustTest#2026"));
            u.setFullName("Rust Test Ops");
            u.setRole("MEMBER");
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            return userRepository.save(u);
        });
        authCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(user));
    }

    @Test
    void healthAndReconciliationReportRealRustStatusBoundedRetryDegradedAndRecovery() throws Exception {
        String payload = objectMapper.writeValueAsString(Map.of(
                "tenantId", "org-rust-test",
                "purchaseOrderNumber", "PO-RUST-100",
                "invoiceNumber", "INV-RUST-200",
                "currency", "INR",
                "poLines", List.of(Map.of("sku", "VALVE-SS316", "description", "Steel Valve", "quantity", 10, "unitPrice", 100.00)),
                "invoiceLines", List.of(Map.of("sku", "VALVE-SS316", "description", "Steel Valve", "quantity", 10, "unitPrice", 100.00)),
                "poTaxTotal", 180.00,
                "invoiceTaxTotal", 180.00
        ));

        // 0. Public lightweight uptime ping succeeds unauthenticated without touching Rust/DB/Redis
        mockMvc.perform(get("/api/v1/health/ping"))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.service").value("ratvic-backend"))
                .andExpect(jsonPath("$.timestamp").isNotEmpty());

        // 1. Healthy Rust engine -> UP + RUST_ENGINE executionMode
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.rustEngineUp").value(true))
                .andExpect(jsonPath("$.rustEngineStatus").value("HEALTHY"));

        mockMvc.perform(post("/api/v1/reconcile")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE"))
                .andExpect(jsonPath("$.engineVersion").value("1.0.0"))
                .andExpect(jsonPath("$.decision").value("AUTO_APPROVE"));

        // 2. Single transient 503 recovers cleanly via bounded retry
        TRANSIENT_FAILS_REMAINING.set(1);
        int callsBeforeRetry = RECONCILE_CALLS.get();
        mockMvc.perform(post("/api/v1/reconcile")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE"));
        assertThat(RECONCILE_CALLS.get() - callsBeforeRetry).isEqualTo(2);

        // 3. Rust down -> DEGRADED health, strict /api/v1/reconcile returns 502 (never fakes RUST_ENGINE),
        // and public preview explicitly returns JAVA_FALLBACK
        HEALTHY.set(false);
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("DEGRADED"))
                .andExpect(jsonPath("$.rustEngineUp").value(false))
                .andExpect(jsonPath("$.rustEngineStatus").value("UNREACHABLE"))
                .andExpect(jsonPath("$.degradedReason").isNotEmpty());

        mockMvc.perform(post("/api/v1/reconcile")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isBadGateway())
                .andExpect(jsonPath("$.code").value("RECONCILIATION_ENGINE_UNAVAILABLE"));

        mockMvc.perform(post("/api/v1/public/reconcile-preview")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.executionMode").value("JAVA_FALLBACK"))
                .andExpect(jsonPath("$.engineVersion").value("1.0.0-fallback"));

        // 4. Rust recovers -> /api/v1/health returns UP and /api/v1/reconcile resumes using RUST_ENGINE
        HEALTHY.set(true);
        mockMvc.perform(get("/api/v1/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.rustEngineUp").value(true));

        mockMvc.perform(post("/api/v1/reconcile")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE"));

        String batchPayload = "{\"items\":[" + payload + "]}";
        mockMvc.perform(post("/api/v1/reconcile/batch")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(batchPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE"))
                .andExpect(jsonPath("$.totalItems").value(1));

        String checksumPayload = objectMapper.writeValueAsString(Map.of(
                "documentNumber", "INV-CHK-100",
                "documentType", "VENDOR_INVOICE",
                "currency", "INR",
                "claimedSubtotal", 1000.00,
                "claimedTaxTotal", 180.00,
                "claimedGrandTotal", 1180.00,
                "lines", List.of(Map.of(
                        "sku", "VALVE-SS316", "description", "Steel Valve",
                        "quantity", 10, "unitPrice", 100.00, "taxRatePct", 18.0))));
        mockMvc.perform(post("/api/v1/reconcile/document-checksum")
                        .cookie(authCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(checksumPayload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.executionMode").value("RUST_ENGINE"))
                .andExpect(jsonPath("$.arithmeticValid").value(true));
    }
}
