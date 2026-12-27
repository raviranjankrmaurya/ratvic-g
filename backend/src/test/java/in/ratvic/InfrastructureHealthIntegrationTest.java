// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.sun.net.httpserver.HttpServer;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.AiGatewayPolicyEntity;
import in.ratvic.domain.InfrastructureHealthCheckEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.AiGatewayPolicyRepository;
import in.ratvic.repository.InfrastructureHealthCheckRepository;
import in.ratvic.repository.UserRepository;
import in.ratvic.security.JwtService;
import in.ratvic.service.AdminSystemHealthService;
import in.ratvic.service.AgentOrchestratorClient;
import in.ratvic.service.AiProviderCredentialService;
import in.ratvic.service.AiProviderGatewayService;
import in.ratvic.service.DoclingClient;
import in.ratvic.service.LiteLlmGatewayClient;
import in.ratvic.service.RustEngineClient;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.http.Cookie;
import java.io.OutputStream;
import java.math.BigDecimal;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

class InfrastructureHealthIntegrationTest extends AbstractPostgresIntegrationTest {

    @DynamicPropertySource
    static void cryptoKey(DynamicPropertyRegistry registry) {
        byte[] testAesKey = new byte[32];
        for (int i = 0; i < testAesKey.length; i++) testAesKey[i] = (byte) (i + 7);
        registry.add("ratvic.ai.credential-encryption-key", () -> Base64.getEncoder().encodeToString(testAesKey));
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbcTemplate;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private JwtService jwtService;
    @Autowired private InfrastructureHealthCheckRepository healthRepo;
    @Autowired private AdminSystemHealthService adminSystemHealthService;
    @Autowired private RatvicProperties properties;
    @Autowired private RustEngineClient rustEngineClient;
    @Autowired private AiProviderCredentialService credentialService;
    @Autowired private AiProviderGatewayService gatewayService;
    @Autowired private AiGatewayPolicyRepository policyRepository;

    private Cookie adminCookie() {
        UserEntity admin = userRepository.findByEmailIgnoreCase("infra-admin@ratvic.example").orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail("infra-admin@ratvic.example");
            u.setFullName("Infra Admin");
            u.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
            u.setRole("ADMIN");
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            return userRepository.save(u);
        });
        return new Cookie("ratvic_access", jwtService.generateAccessToken(admin));
    }

    private UserEntity orgOwnerUser(String email) {
        return userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity u = new UserEntity();
            u.setEmail(email);
            u.setFullName("Gateway Owner");
            u.setPasswordHash(passwordEncoder.encode("StrongPass#2026"));
            u.setRole("MEMBER");
            u.setAccountStatus("ACTIVE");
            u.setEmailVerified(true);
            u.setEmailVerifiedAt(Instant.now());
            return userRepository.save(u);
        });
    }

    @Test
    void systemConfigReportsAccurateDisabledStateAndPersistsTransitionsInPostgres() throws Exception {
        // Default test config has Docling, LangGraph, LiteLLM disabled -> must report DISABLED (not DEGRADED or HEALTHY)
        Cookie admin = adminCookie();
        mockMvc.perform(post("/api/v1/admin/system-config/health-refresh").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.serviceName == 'DOCLING_DOCUMENT_WORKER')].status").value("DISABLED"))
                .andExpect(jsonPath("$[?(@.serviceName == 'DOCLING_DOCUMENT_WORKER')].configurationStatus").value("DISABLED_BY_FLAG"))
                .andExpect(jsonPath("$[?(@.serviceName == 'LANGGRAPH_AGENT_ORCHESTRATOR')].status").value("DISABLED"))
                .andExpect(jsonPath("$[?(@.serviceName == 'LITELLM_AI_GATEWAY')].status").value("DISABLED"));

        mockMvc.perform(get("/api/v1/admin/system-config").cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.healthChecks[?(@.serviceName == 'DOCLING_DOCUMENT_WORKER')].reason").isNotEmpty());

        // Verify live transition: HEALTHY -> UNAVAILABLE (preserving lastSuccessAt & setting lastFailureAt)
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/health", ex -> writeJson(ex, 200,
                "{\"status\":\"UP\",\"doclingReady\":true,\"authConfigured\":true}"));
        server.start();
        int port = server.getAddress().getPort();

        boolean origDocEnabled = properties.getDocling().isEnabled();
        String origDocUrl = properties.getDocling().getBaseUrl();
        String origDocSecret = properties.getDocling().getInternalSecret();
        try {
            properties.getDocling().setEnabled(true);
            properties.getDocling().setBaseUrl("http://127.0.0.1:" + port);
            properties.getDocling().setInternalSecret("doc-live-secret");

            adminSystemHealthService.setAiStackClients(
                    new DoclingClient(properties),
                    new AgentOrchestratorClient(properties),
                    new LiteLlmGatewayClient(properties));
            adminSystemHealthService.runHealthProbes();

            InfrastructureHealthCheckEntity healthyRow = healthRepo.findById("DOCLING_DOCUMENT_WORKER").orElseThrow();
            assertThat(healthyRow.getStatus()).isEqualTo("HEALTHY");
            assertThat(healthyRow.getLastSuccessAt()).isNotNull();
            assertThat(healthyRow.getConfigurationStatus()).isEqualTo("CONFIGURED");
            Instant recordedSuccess = healthyRow.getLastSuccessAt();

            // Stop server -> becomes UNAVAILABLE, sets lastFailureAt while preserving lastSuccessAt
            server.stop(0);
            adminSystemHealthService.runHealthProbes();
            InfrastructureHealthCheckEntity downRow = healthRepo.findById("DOCLING_DOCUMENT_WORKER").orElseThrow();
            assertThat(downRow.getStatus()).isEqualTo("UNAVAILABLE");
            assertThat(downRow.getLastSuccessAt()).isEqualTo(recordedSuccess);
            assertThat(downRow.getLastFailureAt()).isNotNull();
        } finally {
            server.stop(0);
            properties.getDocling().setEnabled(origDocEnabled);
            properties.getDocling().setBaseUrl(origDocUrl);
            properties.getDocling().setInternalSecret(origDocSecret);
            adminSystemHealthService.setAiStackClients(
                    new DoclingClient(properties),
                    new AgentOrchestratorClient(properties),
                    new LiteLlmGatewayClient(properties));
        }
    }

    @Test
    void liteLlmGatewayEnforcesRateSpendAndFallbackPolicyInEndToEndFlow() throws Exception {
        UserEntity owner = orgOwnerUser("gateway-e2e@tenant.example");
        Cookie ownerCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(owner));
        MvcResult orgRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Gateway Policy Org\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        String orgId = new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(orgRes.getResponse().getContentAsString()).get("id").asText();

        // Save encrypted tenant BYOK credential cleanly (key stays in backend memory only)
        credentialService.saveByok(owner.getId(), "OPENAI", "gpt-4o-mini", "sk-test-tenant-key-12345678");
        jdbcTemplate.update("UPDATE ai_provider_credentials SET status = 'ACTIVE' WHERE organization_id = ?",
                UUID.fromString(orgId));

        gatewayService.updateGatewayPolicy(owner.getId(), Map.of(
                "routingMode", "LITELLM_PROXY",
                "preferredModel", "gpt-4o-mini",
                "fallbackModel", "gpt-4.1-mini",
                "allowFallbackModels", true,
                "dailyBudgetUsd", "10.00",
                "maxRequestsPerMinute", 2));

        HttpServer llmServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        AtomicInteger calls = new AtomicInteger(0);
        llmServer.createContext("/v1/chat/completions", ex -> {
            String reqBody = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            int c = calls.incrementAndGet();
            if (c <= 2 && reqBody.contains("openai/gpt-4o-mini")) {
                writeJson(ex, 503, "{\"error\":\"upstream overload\"}");
                return;
            }
            writeJson(ex, 200,
                    "{\"choices\":[{\"message\":{\"content\":\"Verified via fallback\"}}],\"usage\":{\"prompt_tokens\":100,\"completion_tokens\":50}}");
        });
        llmServer.start();

        boolean origLlmEnabled = properties.getLiteLlm().isEnabled();
        String origLlmUrl = properties.getLiteLlm().getBaseUrl();
        String origLlmKey = properties.getLiteLlm().getMasterKey();
        try {
            properties.getLiteLlm().setEnabled(true);
            properties.getLiteLlm().setBaseUrl("http://127.0.0.1:" + llmServer.getAddress().getPort());
            properties.getLiteLlm().setMasterKey("sk-ratvic-master-e2e");

            // Request 1: primary 503 triggers fallbackModel gpt-4.1-mini -> succeeds and logs usage + fallbackUsed
            Map<String, Object> r1 = gatewayService.complete(owner.getId(), "Verify invoice line", 64);
            assertThat(r1.get("gatewayRoute")).isEqualTo("LITELLM_PROXY");
            assertThat(r1.get("fallbackUsed")).isEqualTo(true);
            assertThat(r1.get("model")).isEqualTo("gpt-4.1-mini");

            // Request 2: within RPM=2
            Map<String, Object> r2 = gatewayService.complete(owner.getId(), "Second check", 64);
            assertThat(r2.get("fallbackUsed")).isEqualTo(false);

            // Request 3: exceeds maxRequestsPerMinute=2 -> blocked with 429 AI_GATEWAY_RATE_LIMITED
            assertThatThrownBy(() -> gatewayService.complete(owner.getId(), "Third check", 64))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "AI_GATEWAY_RATE_LIMITED");

            // Daily spend budget = 0.00 -> blocked with AI_GATEWAY_DAILY_BUDGET_EXCEEDED
            AiGatewayPolicyEntity pol = policyRepository.findByOrganizationId(UUID.fromString(orgId)).orElseThrow();
            pol.setMaxRequestsPerMinute(60);
            pol.setDailyBudgetUsd(BigDecimal.ZERO);
            policyRepository.save(pol);

            assertThatThrownBy(() -> gatewayService.complete(owner.getId(), "Budget check", 64))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "AI_GATEWAY_DAILY_BUDGET_EXCEEDED");

            // Admin Console endpoints: per-service probe, AI credential verify failure persistence, request_id deduplication & admin usage
            Cookie admin = adminCookie();
            mockMvc.perform(post("/api/v1/admin/system-config/health-refresh/DOCLING_DOCUMENT_WORKER").cookie(admin))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.serviceName").value("DOCLING_DOCUMENT_WORKER"));

            // Restore budget so duplicate-requestId and failed-request tests can run
            pol.setDailyBudgetUsd(new BigDecimal("10.00"));
            policyRepository.save(pol);

            // Idempotent requestId deduplication (calling with identical requestId must insert only 1 event)
            Map<String, Object> dedupRes = gatewayService.complete(
                    owner.getId(), "Idempotent request", 64, "req-dedup-001");
            assertThat(dedupRes.get("requestId")).isEqualTo("req-dedup-001");
            Map<String, Object> second = gatewayService.complete(
                    owner.getId(), "Idempotent request", 64, "req-dedup-001");
            assertThat(second.get("requestId")).isEqualTo("req-dedup-001");

            Long countForDedup = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM ai_usage_events WHERE request_id = 'req-dedup-001'", Long.class);
            assertThat(countForDedup).isEqualTo(1L);

            // CGNAT SSRF block check on OPENAI_COMPATIBLE endpoint
            assertThatThrownBy(() -> credentialService.saveByok(
                    owner.getId(), "OPENAI_COMPATIBLE", "custom-model", "sk-test-compat-123456",
                    "http://100.64.0.1/v1", List.of(), true))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "UNSAFE_EXTERNAL_URL");

            // Stopping mock LiteLLM server verifies FAILED usage events increment failed_requests without inflating requests
            llmServer.stop(0);
            assertThatThrownBy(() -> gatewayService.complete(
                    owner.getId(), "Should fail when gateway unreachable", 64, "req-failed-001"))
                    .isInstanceOf(ApiException.class);

            mockMvc.perform(get("/api/v1/admin/ai-usage?organizationId=" + orgId).cookie(admin))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.totals.requests").value(3))
                    .andExpect(jsonPath("$.totals.failed_requests").value(3))
                    .andExpect(jsonPath("$.totals.input_tokens").value(300))
                    .andExpect(jsonPath("$.totals.output_tokens").value(150))
                    .andExpect(jsonPath("$.events").isArray());
        } finally {
            llmServer.stop(0);
            properties.getLiteLlm().setEnabled(origLlmEnabled);
            properties.getLiteLlm().setBaseUrl(origLlmUrl);
            properties.getLiteLlm().setMasterKey(origLlmKey);
        }
    }

    private static void writeJson(com.sun.net.httpserver.HttpExchange ex, int status, String body)
            throws java.io.IOException {
        byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().add("Content-Type", "application/json");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }
}
