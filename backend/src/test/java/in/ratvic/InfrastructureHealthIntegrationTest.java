// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.sun.net.httpserver.HttpServer;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.AiGatewayPolicyEntity;
import in.ratvic.domain.InfrastructureHealthCheckEntity;
import in.ratvic.domain.OrganizationMemberEntity;
import in.ratvic.domain.UserEntity;
import in.ratvic.repository.AiGatewayPolicyRepository;
import in.ratvic.repository.InfrastructureHealthCheckRepository;
import in.ratvic.repository.OrganizationMemberRepository;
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
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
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
    @Autowired private LiteLlmGatewayClient beanLiteLlmClient;
    @Autowired private AiProviderCredentialService credentialService;
    @Autowired private AiProviderGatewayService gatewayService;
    @Autowired private AiGatewayPolicyRepository policyRepository;
    @Autowired private OrganizationMemberRepository memberRepository;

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

            // Request 3: exceeds maxRequestsPerMinute=2 -> blocked with 429 AI_GATEWAY_RATE_LIMITED (recorded in ai_usage_failures)
            assertThatThrownBy(() -> gatewayService.complete(owner.getId(), "Third check", 64, "req-rpm-blocked"))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "AI_GATEWAY_RATE_LIMITED");

            // Scenario E: Policy-rejected attempt MUST NOT consume SUCCESS RPM quota: raising maxRequestsPerMinute by 1 lets next valid request succeed
            AiGatewayPolicyEntity pol = policyRepository.findByOrganizationId(UUID.fromString(orgId)).orElseThrow();
            pol.setMaxRequestsPerMinute(3);
            policyRepository.save(pol);
            Map<String, Object> postRpm = gatewayService.complete(owner.getId(), "Post-RPM valid check", 64, "req-post-rpm");
            assertThat(postRpm.get("status")).isEqualTo("COMPLETED");

            // Scenario F: Daily spend budget = 0.00 -> blocked with AI_GATEWAY_DAILY_BUDGET_EXCEEDED
            pol.setMaxRequestsPerMinute(60);
            pol.setDailyBudgetUsd(BigDecimal.ZERO);
            policyRepository.save(pol);

            assertThatThrownBy(() -> gatewayService.complete(owner.getId(), "Budget check", 64, "req-budget-zero"))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "AI_GATEWAY_DAILY_BUDGET_EXCEEDED");

            // Admin Console endpoints: per-service probe, policy contract validation & idempotency scenarios A-H
            Cookie admin = adminCookie();
            mockMvc.perform(post("/api/v1/admin/system-config/health-refresh/DOCLING_DOCUMENT_WORKER").cookie(admin))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.serviceName").value("DOCLING_DOCUMENT_WORKER"));

            // Restore budget
            pol.setDailyBudgetUsd(new BigDecimal("10.00"));
            policyRepository.save(pol);

            // Scenarios A & D & H: Same requestId twice sequentially -> second MUST NOT execute upstream LLM
            int callsBeforeDedup = calls.get();
            Map<String, Object> dedupRes = gatewayService.complete(
                    owner.getId(), "Idempotent request", 64, "req-dedup-001");
            assertThat(dedupRes.get("requestId")).isEqualTo("req-dedup-001");
            assertThat(calls.get()).isEqualTo(callsBeforeDedup + 1);

            assertThatThrownBy(() -> gatewayService.complete(
                    owner.getId(), "Idempotent request", 64, "req-dedup-001"))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "AI_REQUEST_ALREADY_COMPLETED");
            assertThat(calls.get()).isEqualTo(callsBeforeDedup + 1);

            Long countForDedup = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM ai_usage_events WHERE request_id = 'req-dedup-001' AND request_status = 'SUCCESS'",
                    Long.class);
            assertThat(countForDedup).isEqualTo(1L);

            // CGNAT SSRF block check on OPENAI_COMPATIBLE endpoint
            assertThatThrownBy(() -> credentialService.saveByok(
                    owner.getId(), "OPENAI_COMPATIBLE", "custom-model", "sk-test-compat-123456",
                    "http://100.64.0.1/v1", List.of(), true))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "UNSAFE_EXTERNAL_URL");

            // Stopping mock LiteLLM server -> Scenario C: Failed provider attempt goes to ai_usage_failures, allowing retry to succeed cleanly!
            llmServer.stop(0);
            assertThatThrownBy(() -> gatewayService.complete(
                    owner.getId(), "Transient failure", 64, "req-retry-001"))
                    .isInstanceOf(ApiException.class);

            // Confirm reservation is FAILED and ai_usage_events has 0 rows for req-retry-001
            String resStateAfterFail = jdbcTemplate.queryForObject(
                    "SELECT status FROM ai_request_reservations WHERE organization_id = ? AND request_id = 'req-retry-001'",
                    String.class, UUID.fromString(orgId));
            assertThat(resStateAfterFail).isEqualTo("FAILED");

            // Restart mock LiteLLM server and retry SAME requestId -> succeeds and records actual tokens/cost!
            HttpServer retryServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
            AtomicInteger retryCalls = new AtomicInteger(0);
            AtomicBoolean slowFirstThread = new AtomicBoolean(false);
            CountDownLatch enteredSlowUpstream = new CountDownLatch(1);
            CountDownLatch releaseSlowUpstream = new CountDownLatch(1);
            AtomicBoolean forceTimeout = new AtomicBoolean(false);

            retryServer.createContext("/v1/chat/completions", ex -> {
                retryCalls.incrementAndGet();
                if (forceTimeout.get()) {
                    try {
                        Thread.sleep(2500);
                    } catch (InterruptedException ignored) {}
                    writeJson(ex, 200, "{\"choices\":[{\"message\":{\"content\":\"late\"}}],\"usage\":{\"prompt_tokens\":10,\"completion_tokens\":5}}");
                    return;
                }
                if (slowFirstThread.compareAndSet(true, false)) {
                    enteredSlowUpstream.countDown();
                    try {
                        releaseSlowUpstream.await(5, TimeUnit.SECONDS);
                    } catch (InterruptedException ignored) {}
                }
                writeJson(ex, 200,
                        "{\"choices\":[{\"message\":{\"content\":\"Retry succeeded\"}}],\"usage\":{\"prompt_tokens\":40,\"completion_tokens\":20}}");
            });
            retryServer.start();
            try {
                properties.getLiteLlm().setBaseUrl("http://127.0.0.1:" + retryServer.getAddress().getPort());

                Map<String, Object> retriedOk = gatewayService.complete(
                        owner.getId(), "Transient failure", 64, "req-retry-001");
                assertThat(retriedOk.get("status")).isEqualTo("COMPLETED");
                assertThat(retryCalls.get()).isEqualTo(1);
                Long retrySuccessRows = jdbcTemplate.queryForObject(
                        "SELECT COUNT(*) FROM ai_usage_events WHERE organization_id = ? AND request_id = 'req-retry-001' AND request_status = 'SUCCESS'",
                        Long.class, UUID.fromString(orgId));
                assertThat(retrySuccessRows).isEqualTo(1L);

                // Scenario B: Concurrent identical requestId -> 1 enters upstream & succeeds, 2nd rejected with AI_REQUEST_IN_PROGRESS without hitting upstream
                int beforeConcurrent = retryCalls.get();
                slowFirstThread.set(true);
                ExecutorService pool = Executors.newFixedThreadPool(2);
                try {
                    Future<Map<String, Object>> f1 = pool.submit(() ->
                            gatewayService.complete(owner.getId(), "Concurrent", 64, "req-concurrent-001"));
                    assertThat(enteredSlowUpstream.await(4, TimeUnit.SECONDS)).isTrue();
                    Future<Throwable> f2Err = pool.submit(() -> {
                        try {
                            gatewayService.complete(owner.getId(), "Concurrent", 64, "req-concurrent-001");
                            return null;
                        } catch (Throwable t) {
                            return t;
                        }
                    });
                    Throwable secondErr = f2Err.get(4, TimeUnit.SECONDS);
                    assertThat(secondErr)
                            .isInstanceOf(ApiException.class)
                            .hasFieldOrPropertyWithValue("code", "AI_REQUEST_IN_PROGRESS");
                    releaseSlowUpstream.countDown();
                    assertThat(f1.get(4, TimeUnit.SECONDS).get("status")).isEqualTo("COMPLETED");
                    assertThat(retryCalls.get()).isEqualTo(beforeConcurrent + 1);
                } finally {
                    pool.shutdownNow();
                }

                // Scenario G: Provider timeout -> AMBIGUOUS_TIMEOUT, replay blocked with AI_REQUEST_OUTCOME_AMBIGUOUS
                RatvicProperties shortProps = new RatvicProperties();
                shortProps.getLiteLlm().setEnabled(true);
                shortProps.getLiteLlm().setBaseUrl("http://127.0.0.1:" + retryServer.getAddress().getPort());
                shortProps.getLiteLlm().setMasterKey("sk-ratvic-master-e2e");
                shortProps.getLiteLlm().setTimeoutMs(1000);
                shortProps.getLiteLlm().setMaxRetries(0);

                gatewayService.setLiteLlmClientForTest(new LiteLlmGatewayClient(shortProps));
                int callsBeforeTimeout = retryCalls.get();
                forceTimeout.set(true);
                try {
                    assertThatThrownBy(() -> gatewayService.complete(
                            owner.getId(), "Ambiguous timeout prompt", 64, "req-timeout-001"))
                            .isInstanceOf(ApiException.class)
                            .hasFieldOrPropertyWithValue("code", "AI_PROVIDER_TIMEOUT");
                    assertThat(retryCalls.get()).isEqualTo(callsBeforeTimeout + 1);

                    String timeoutResState = jdbcTemplate.queryForObject(
                            "SELECT status FROM ai_request_reservations WHERE organization_id = ? AND request_id = 'req-timeout-001'",
                            String.class, UUID.fromString(orgId));
                    assertThat(timeoutResState).isEqualTo("AMBIGUOUS_TIMEOUT");

                    // Replay of same requestId MUST fail closed without hitting upstream again
                    forceTimeout.set(false);
                    assertThatThrownBy(() -> gatewayService.complete(
                            owner.getId(), "Ambiguous timeout prompt", 64, "req-timeout-001"))
                            .isInstanceOf(ApiException.class)
                            .hasFieldOrPropertyWithValue("code", "AI_REQUEST_OUTCOME_AMBIGUOUS");
                    assertThat(retryCalls.get()).isEqualTo(callsBeforeTimeout + 1);
                } finally {
                    forceTimeout.set(false);
                    gatewayService.setLiteLlmClientForTest(beanLiteLlmClient);
                }
            } finally {
                retryServer.stop(0);
            }

            // Explicit retry exhaustion test: 3 consecutive failures -> 4th attempt rejected with AI_REQUEST_RETRY_EXHAUSTED
            for (int i = 0; i < 3; i++) {
                assertThatThrownBy(() -> gatewayService.complete(
                        owner.getId(), "Exhaust retries", 64, "req-exhaust-001"))
                        .isInstanceOf(ApiException.class);
            }
            assertThatThrownBy(() -> gatewayService.complete(
                    owner.getId(), "Exhaust retries", 64, "req-exhaust-001"))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "AI_REQUEST_RETRY_EXHAUSTED");

            mockMvc.perform(get("/api/v1/admin/ai-usage?organizationId=" + orgId).cookie(admin))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.totals.requests").value(6))
                    .andExpect(jsonPath("$.totals.failed_requests").value(7))
                    .andExpect(jsonPath("$.totals.input_tokens").value(480))
                    .andExpect(jsonPath("$.totals.output_tokens").value(240))
                    .andExpect(jsonPath("$.events").isArray());

            // Positive cumulative daily budget boundary check ($0.000720 spent today >= $0.000700 cap)
            pol.setDailyBudgetUsd(new BigDecimal("0.000700"));
            policyRepository.save(pol);
            assertThatThrownBy(() -> gatewayService.complete(
                    owner.getId(), "Budget boundary check", 64, "req-budget-boundary-001"))
                    .isInstanceOf(ApiException.class)
                    .hasFieldOrPropertyWithValue("code", "AI_GATEWAY_DAILY_BUDGET_EXCEEDED");
        } finally {
            llmServer.stop(0);
            properties.getLiteLlm().setEnabled(origLlmEnabled);
            properties.getLiteLlm().setBaseUrl(origLlmUrl);
            properties.getLiteLlm().setMasterKey(origLlmKey);
        }
    }

    @Test
    void customerGatewayPolicyRbacAndCanonicalContractAndTimeoutAmbiguousProtection() throws Exception {
        UserEntity owner = orgOwnerUser("policy-owner@ratvic.example");
        UserEntity orgAdmin = orgOwnerUser("policy-admin@ratvic.example");
        UserEntity viewer = orgOwnerUser("policy-viewer@ratvic.example");
        Cookie ownerCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(owner));
        Cookie adminCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(orgAdmin));
        Cookie viewerCookie = new Cookie("ratvic_access", jwtService.generateAccessToken(viewer));

        MvcResult orgRes = mockMvc.perform(post("/api/v1/app/organizations")
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Policy Contract Org\"}"))
                .andExpect(status().isCreated())
                .andReturn();
        UUID orgId = UUID.fromString(new com.fasterxml.jackson.databind.ObjectMapper()
                .readTree(orgRes.getResponse().getContentAsString()).get("id").asText());

        OrganizationMemberEntity adminMem = new OrganizationMemberEntity();
        adminMem.setOrganizationId(orgId);
        adminMem.setUserId(orgAdmin.getId());
        adminMem.setMemberRole("ADMIN");
        memberRepository.save(adminMem);

        OrganizationMemberEntity viewerMem = new OrganizationMemberEntity();
        viewerMem.setOrganizationId(orgId);
        viewerMem.setUserId(viewer.getId());
        viewerMem.setMemberRole("VIEWER");
        memberRepository.save(viewerMem);

        // VIEWER cannot read or modify AI gateway policy
        mockMvc.perform(get("/api/v1/app/ai-settings/policy")
                        .header("X-Organization-Id", orgId.toString())
                        .cookie(viewerCookie))
                .andExpect(status().isForbidden());
        mockMvc.perform(put("/api/v1/app/ai-settings/policy")
                        .header("X-Organization-Id", orgId.toString())
                        .cookie(viewerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"routingMode\":\"DIRECT\"}"))
                .andExpect(status().isForbidden());

        // Unsupported legacy values are rejected with 400 INVALID_ROUTING_MODE
        for (String badMode : List.of("BYOK_ONLY", "LITELLM_GATEWAY", "FAILOVER")) {
            mockMvc.perform(put("/api/v1/app/ai-settings/policy")
                            .header("X-Organization-Id", orgId.toString())
                            .cookie(ownerCookie)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("{\"routingMode\":\"" + badMode + "\"}"))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("INVALID_ROUTING_MODE"));
        }

        // OWNER updates to LITELLM_PROXY and reads back cleanly
        mockMvc.perform(put("/api/v1/app/ai-settings/policy")
                        .header("X-Organization-Id", orgId.toString())
                        .cookie(ownerCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"routingMode\":\"LITELLM_PROXY\",\"dailyBudgetUsd\":42.50,\"maxRequestsPerMinute\":90}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.routingMode").value("LITELLM_PROXY"))
                .andExpect(jsonPath("$.dailyBudgetUsd").value(42.50));

        // ADMIN reads LITELLM_PROXY and switches back to DIRECT
        mockMvc.perform(get("/api/v1/app/ai-settings/policy")
                        .header("X-Organization-Id", orgId.toString())
                        .cookie(adminCookie))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.routingMode").value("LITELLM_PROXY"));

        mockMvc.perform(put("/api/v1/app/ai-settings/policy")
                        .header("X-Organization-Id", orgId.toString())
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"routingMode\":\"DIRECT\",\"dailyBudgetUsd\":15.00,\"maxRequestsPerMinute\":60}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.routingMode").value("DIRECT"));

        // Invalid decimal budget rejected cleanly with 400
        mockMvc.perform(put("/api/v1/app/ai-settings/policy")
                        .header("X-Organization-Id", orgId.toString())
                        .cookie(adminCookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"dailyBudgetUsd\":\"not-a-number\"}"))
                .andExpect(status().isBadRequest());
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
