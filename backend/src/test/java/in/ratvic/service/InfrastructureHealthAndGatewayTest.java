// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import in.ratvic.config.AiStackStartupValidator;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.InfrastructureHealthCheckEntity;
import in.ratvic.domain.OrganizationMemberEntity;
import in.ratvic.repository.ConfigurationChangeHistoryRepository;
import in.ratvic.repository.InfrastructureHealthCheckRepository;
import in.ratvic.repository.OrganizationMemberRepository;
import in.ratvic.repository.SystemConfigurationRepository;
import in.ratvic.security.CorrelationIdFilter;
import in.ratvic.service.AiStackProbeSupport.ProbeSnapshot;
import in.ratvic.service.AiStackProbeSupport.ServiceCircuitBreaker;
import in.ratvic.web.exception.ApiException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.env.MockEnvironment;

class InfrastructureHealthAndGatewayTest {

    @Test
    void doclingOrchestratorAndLiteLlmReportDisabledMisconfiguredUnavailableDegradedAndHealthyAccurately()
            throws Exception {
        // 1. DISABLED when enabled=false
        RatvicProperties props = new RatvicProperties();
        assertThat(new DoclingClient(props).probeHealth(false))
                .satisfies(p -> {
                    assertThat(p.status()).isEqualTo(AiStackProbeSupport.STATUS_DISABLED);
                    assertThat(p.configurationStatus()).isEqualTo("DISABLED_BY_FLAG");
                    assertThat(p.reason()).contains("RATVIC_DOCLING_ENABLED=false");
                });
        assertThat(new AgentOrchestratorClient(props).probeHealth(false))
                .satisfies(p -> {
                    assertThat(p.status()).isEqualTo(AiStackProbeSupport.STATUS_DISABLED);
                    assertThat(p.configurationStatus()).isEqualTo("DISABLED_BY_FLAG");
                });
        assertThat(new LiteLlmGatewayClient(props).probeHealth(false))
                .satisfies(p -> {
                    assertThat(p.status()).isEqualTo(AiStackProbeSupport.STATUS_DISABLED);
                    assertThat(p.configurationStatus()).isEqualTo("DISABLED_BY_FLAG");
                });

        // 2. MISCONFIGURED when enabled=true with localhost in production OR missing secrets OR bad URL
        RatvicProperties prodLocalhost = new RatvicProperties();
        prodLocalhost.getDocling().setEnabled(true);
        prodLocalhost.getDocling().setBaseUrl("http://localhost:8091");
        prodLocalhost.getDocling().setInternalSecret("doc-sec");
        assertThat(new DoclingClient(prodLocalhost).probeHealth(true))
                .satisfies(p -> {
                    assertThat(p.status()).isEqualTo(AiStackProbeSupport.STATUS_MISCONFIGURED);
                    assertThat(p.configurationStatus()).isEqualTo("LOCALHOST_INVALID_IN_PROD");
                });

        RatvicProperties missingSecret = new RatvicProperties();
        missingSecret.getDocling().setEnabled(true);
        missingSecret.getDocling().setBaseUrl("https://docling.internal:8091");
        missingSecret.getDocling().setInternalSecret("");
        assertThat(new DoclingClient(missingSecret).probeHealth(true))
                .satisfies(p -> {
                    assertThat(p.status()).isEqualTo(AiStackProbeSupport.STATUS_MISCONFIGURED);
                    assertThat(p.configurationStatus()).isEqualTo("MISSING_SECRET");
                });

        RatvicProperties badUrl = new RatvicProperties();
        badUrl.getLiteLlm().setEnabled(true);
        badUrl.getLiteLlm().setBaseUrl("not-a-valid-url");
        badUrl.getLiteLlm().setMasterKey("sk-master");
        assertThat(new LiteLlmGatewayClient(badUrl).probeHealth(true))
                .satisfies(p -> {
                    assertThat(p.status()).isEqualTo(AiStackProbeSupport.STATUS_MISCONFIGURED);
                    assertThat(p.configurationStatus()).isEqualTo("INVALID_URL");
                });

        // 3. UNAVAILABLE when validly configured but nothing is listening
        HttpServer closedServer = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        int unusedPort = closedServer.getAddress().getPort();
        closedServer.stop(0);

        RatvicProperties unreachableProps = new RatvicProperties();
        unreachableProps.getDocling().setEnabled(true);
        unreachableProps.getDocling().setBaseUrl("http://127.0.0.1:" + unusedPort);
        unreachableProps.getDocling().setInternalSecret("doc-sec");
        unreachableProps.getDocling().setMaxRetries(1);
        ProbeSnapshot unavail = new DoclingClient(unreachableProps).probeHealth(false);
        assertThat(unavail.status()).isEqualTo(AiStackProbeSupport.STATUS_UNAVAILABLE);
        assertThat(unavail.configurationStatus()).isEqualTo("CONFIGURED");

        // 4. DEGRADED, MISCONFIGURED (remote auth), and HEALTHY against real loopback HttpServer
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        AtomicInteger doclingMode = new AtomicInteger(0); // 0=healthy, 1=not ready (DEGRADED), 2=no auth (MISCONFIGURED)
        AtomicInteger orchMode = new AtomicInteger(0); // 0=healthy, 1=db down (DEGRADED)
        AtomicInteger llmMode = new AtomicInteger(0); // 0=healthy, 1=empty routes (DEGRADED), 2=401 (MISCONFIGURED)

        server.createContext("/docling/health", ex -> {
            int m = doclingMode.get();
            String json = switch (m) {
                case 1 -> "{\"status\":\"DEGRADED\",\"doclingReady\":false,\"authConfigured\":true}";
                case 2 -> "{\"status\":\"UP\",\"doclingReady\":true,\"authConfigured\":false}";
                default -> "{\"status\":\"UP\",\"doclingReady\":true,\"authConfigured\":true,\"supportedMimeTypes\":[\"application/pdf\",\"image/png\"]}";
            };
            writeJson(ex, 200, json);
        });
        AtomicInteger extractAttempts = new AtomicInteger(0);
        server.createContext("/docling/api/v1/extract", ex -> {
            int attempt = extractAttempts.incrementAndGet();
            if (attempt == 1) {
                writeJson(ex, 503, "{\"error\":\"cold start\"}");
                return;
            }
            writeJson(ex, 200, "{\"pageCount\":1,\"extractedText\":\"Invoice INV-9\",\"ocrUsed\":true,\"engine\":\"DOCLING_OCR\",\"pageSpans\":[{\"page\":1}],\"tables\":[],\"metadata\":{}}");
        });
        server.createContext("/orch/health", ex -> {
            int m = orchMode.get();
            String json = m == 1
                    ? "{\"status\":\"DEGRADED\",\"authConfigured\":true,\"langgraphCompiled\":true,\"databaseHealthy\":false,\"checkpointerBackend\":\"POSTGRES_SAVER\"}"
                    : "{\"status\":\"UP\",\"authConfigured\":true,\"langgraphCompiled\":true,\"databaseHealthy\":true,\"checkpointerBackend\":\"POSTGRES_SAVER\"}";
            writeJson(ex, 200, json);
        });
        server.createContext("/llm/health/liveliness", ex -> writeJson(ex, 200, "I'm alive!"));
        server.createContext("/llm/v1/models", ex -> {
            int m = llmMode.get();
            String auth = ex.getRequestHeaders().getFirst("Authorization");
            if (m == 2 || !"Bearer sk-master-ok".equals(auth)) {
                writeJson(ex, 401, "{\"error\":\"unauthorized\"}");
                return;
            }
            if (m == 1) {
                writeJson(ex, 200, "{\"data\":[]}");
                return;
            }
            writeJson(ex, 200, "{\"data\":[{\"id\":\"openai/*\"},{\"id\":\"gemini/*\"}]}");
        });
        server.start();
        try {
            int port = server.getAddress().getPort();
            RatvicProperties live = new RatvicProperties();
            live.getDocling().setEnabled(true);
            live.getDocling().setBaseUrl("http://127.0.0.1:" + port + "/docling");
            live.getDocling().setInternalSecret("doc-sec");
            live.getAgentOrchestrator().setEnabled(true);
            live.getAgentOrchestrator().setBaseUrl("http://127.0.0.1:" + port + "/orch");
            live.getAgentOrchestrator().setInternalSecret("orch-sec");
            live.getLiteLlm().setEnabled(true);
            live.getLiteLlm().setBaseUrl("http://127.0.0.1:" + port + "/llm");
            live.getLiteLlm().setMasterKey("sk-master-ok");

            DoclingClient docClient = new DoclingClient(live);
            AgentOrchestratorClient orchClient = new AgentOrchestratorClient(live);
            LiteLlmGatewayClient llmClient = new LiteLlmGatewayClient(live);

            assertThat(docClient.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_HEALTHY);
            assertThat(orchClient.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_HEALTHY);
            assertThat(llmClient.probeHealth(false)).satisfies(p -> {
                assertThat(p.status()).isEqualTo(AiStackProbeSupport.STATUS_HEALTHY);
                assertThat(p.details().get("configuredModelRoutes")).isEqualTo(2);
            });

            // Docling extract retries once on transient 503 and succeeds
            var extracted = docClient.extract(UUID.randomUUID(), UUID.randomUUID(), "inv.pdf", "application/pdf", "%PDF-1.4 ok".getBytes(StandardCharsets.UTF_8));
            assertThat(extracted.extractedText()).isEqualTo("Invoice INV-9");
            assertThat(extractAttempts.get()).isEqualTo(2);

            doclingMode.set(1);
            assertThat(docClient.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_DEGRADED);
            doclingMode.set(2);
            assertThat(docClient.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_MISCONFIGURED);

            orchMode.set(1);
            assertThat(orchClient.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_DEGRADED);

            llmMode.set(1);
            assertThat(llmClient.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_DEGRADED);
            llmMode.set(2);
            assertThat(llmClient.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_MISCONFIGURED);
        } finally {
            server.stop(0);
        }
    }

    @Test
    void structuredExtractionAndReviewNeverSilentlyZeroOutMissingFields() throws Exception {
        StructuredDocumentExtractionService extractor =
                new StructuredDocumentExtractionService(null, new ObjectMapper());
        String source = "Invoice No INV-88\nTax: N/A\nTotal: INR 500.00";
        String aiJson = """
                {
                  "documentType":"INVOICE",
                  "fields":{
                    "invoiceNumber":{"value":"INV-88","confidence":0.95,"evidence":"Invoice No INV-88"},
                    "taxAmount":{"value":"N/A","confidence":0.95,"evidence":"Tax: N/A"},
                    "totalAmount":{"value":"500.00","confidence":0.96,"evidence":"Total: INR 500.00"}
                  },
                  "lineItems":[]
                }
                """;
        var filtered = extractor.validateAndFilter(aiJson, source);
        assertThat(filtered.path("fields").has("invoiceNumber")).isTrue();
        assertThat(filtered.path("fields").has("taxAmount")).isFalse();

        UUID userId = UUID.randomUUID();
        UUID orgId = UUID.randomUUID();
        TenantContextService tenantContext = mock(TenantContextService.class);
        when(tenantContext.resolveAndBindOrganization(userId)).thenReturn(orgId);
        OrganizationMemberRepository memberRepo = mock(OrganizationMemberRepository.class);
        OrganizationMemberEntity member = new OrganizationMemberEntity();
        member.setMemberRole("OWNER");
        when(memberRepo.findByOrganizationIdAndUserId(orgId, userId)).thenReturn(Optional.of(member));
        JdbcTemplate jdbc = mock(JdbcTemplate.class);
        when(jdbc.queryForList(anyString(), any(UUID.class), any(UUID.class))).thenReturn(List.of(Map.of(
                "candidate_id", UUID.randomUUID(),
                "storage_key", "k1",
                "review_status", "PENDING",
                "current_storage_key", "k1",
                "malware_scan_status", "CLEAN",
                "file_size_bytes", 120L)));

        StructuredDocumentReviewService review = new StructuredDocumentReviewService(
                tenantContext, memberRepo, jdbc, mock(AuditService.class), new ObjectMapper());
        assertThatThrownBy(() -> review.approve(userId, UUID.randomUUID(), Map.of("fields", Map.of(
                "documentType", "VENDOR_INVOICE",
                "documentNumber", "INV-88",
                "vendorName", "Acme",
                "currency", "INR",
                "totalAmount", "500.00")), "127.0.0.1"))
                .isInstanceOf(ApiException.class)
                .hasFieldOrPropertyWithValue("code", "TAX_AMOUNT_REQUIRED");
    }

    @Test
    void startupValidatorRejectsMissingSecretLocalhostAndPlainPublicHttpInProdAndCircuitBreakerTrips()
            throws Exception {
        // Missing or default JWT secret is rejected in prod profile
        RatvicProperties missingJwtProps = new RatvicProperties();
        MockEnvironment prodEnv = new MockEnvironment()
                .withProperty("JWT_SECRET", "prod-test-strong-secret-minimum-32-characters-long");
        prodEnv.setActiveProfiles("prod");
        assertThatThrownBy(() -> new AiStackStartupValidator(missingJwtProps, prodEnv).afterSingletonsInstantiated())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("JWT_SECRET");

        // Default disabled flags pass cleanly when valid JWT secret is set in prod profile
        RatvicProperties disabledProps = new RatvicProperties();
        disabledProps.getJwt().setSecret("prod-test-strong-secret-minimum-32-characters-long");
        new AiStackStartupValidator(disabledProps, prodEnv).afterSingletonsInstantiated();

        // Public plain HTTP rejected in production
        RatvicProperties plainPublicHttp = new RatvicProperties();
        plainPublicHttp.getJwt().setSecret("prod-test-strong-secret-minimum-32-characters-long");
        plainPublicHttp.getDocling().setEnabled(true);
        plainPublicHttp.getDocling().setBaseUrl("http://ratvic-docling-worker-free.onrender.com");
        plainPublicHttp.getDocling().setInternalSecret("doc-secret-32");
        assertThatThrownBy(() -> new AiStackStartupValidator(plainPublicHttp, prodEnv).afterSingletonsInstantiated())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("TLS_REQUIRED_FOR_PUBLIC_URL");

        // Public HTTPS + single-label private hostnames pass
        RatvicProperties validProd = new RatvicProperties();
        validProd.getJwt().setSecret("prod-test-strong-secret-minimum-32-characters-long");
        validProd.getDocling().setEnabled(true);
        validProd.getDocling().setBaseUrl("https://ratvic-docling-worker-free.onrender.com");
        validProd.getDocling().setInternalSecret("doc-secret-32");
        validProd.getAgentOrchestrator().setEnabled(true);
        validProd.getAgentOrchestrator().setBaseUrl("http://ratvic-agent-orchestrator:8092");
        validProd.getAgentOrchestrator().setInternalSecret("orch-secret-32");
        new AiStackStartupValidator(validProd, prodEnv).afterSingletonsInstantiated();

        // Circuit breaker opens after failure threshold
        ServiceCircuitBreaker cb = new ServiceCircuitBreaker("TEST", 2, 10_000L);
        assertThat(cb.allowExecution()).isTrue();
        cb.recordFailure();
        assertThat(cb.isOpen()).isFalse();
        cb.recordFailure();
        assertThat(cb.isOpen()).isTrue();
        assertThat(cb.allowExecution()).isFalse();
        cb.recordSuccess();
        assertThat(cb.isOpen()).isFalse();

        // Correlation ID header is propagated on outbound Docling /health calls
        AtomicReference<String> seenCid = new AtomicReference<>();
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/health", ex -> {
            seenCid.set(ex.getRequestHeaders().getFirst(CorrelationIdFilter.CORRELATION_HEADER));
            writeJson(ex, 200, "{\"status\":\"UP\",\"doclingReady\":true,\"authConfigured\":true}");
        });
        server.start();
        try {
            RatvicProperties p = new RatvicProperties();
            p.getDocling().setEnabled(true);
            p.getDocling().setBaseUrl("http://127.0.0.1:" + server.getAddress().getPort());
            p.getDocling().setInternalSecret("sec");
            MDC.put(CorrelationIdFilter.MDC_KEY, "corr-test-trace-99");
            ProbeSnapshot snap = new DoclingClient(p).probeHealth(false);
            assertThat(snap.status()).isEqualTo(AiStackProbeSupport.STATUS_HEALTHY);
            assertThat(seenCid.get()).isEqualTo("corr-test-trace-99");
        } finally {
            MDC.remove(CorrelationIdFilter.MDC_KEY);
            server.stop(0);
        }
    }

    @Test
    void runSingleHealthProbeExecutesOnlyTargetServiceAndSkipsUnrelatedProbes() {
        SystemConfigurationRepository cfgRepo = mock(SystemConfigurationRepository.class);
        ConfigurationChangeHistoryRepository histRepo = mock(ConfigurationChangeHistoryRepository.class);
        InfrastructureHealthCheckRepository healthRepo = mock(InfrastructureHealthCheckRepository.class);
        when(healthRepo.findById(anyString())).thenReturn(Optional.empty());
        when(healthRepo.save(any(InfrastructureHealthCheckEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        RustEngineClient rustClient = mock(RustEngineClient.class);
        DoclingClient doclingClient = mock(DoclingClient.class);
        AgentOrchestratorClient orchClient = mock(AgentOrchestratorClient.class);
        LiteLlmGatewayClient llmClient = mock(LiteLlmGatewayClient.class);
        when(doclingClient.probeHealth(anyBoolean())).thenReturn(new ProbeSnapshot(
                "DISABLED", false, false, "http://localhost:8091", 0L,
                "DISABLED_BY_FLAG", "NOT_DEPLOYED_DISABLED", "Docling disabled.", Map.of()));

        AdminSystemHealthService service = new AdminSystemHealthService(
                cfgRepo,
                histRepo,
                healthRepo,
                rustClient,
                new RatvicProperties(),
                Optional.empty(),
                mock(JdbcTemplate.class),
                mock(AuditService.class),
                new ObjectMapper());
        service.setAiStackClients(doclingClient, orchClient, llmClient);

        Map<String, Object> result = service.runSingleHealthProbe("DOCLING_DOCUMENT_WORKER");
        assertThat(result.get("serviceName")).isEqualTo("DOCLING_DOCUMENT_WORKER");
        assertThat(result.get("status")).isEqualTo("DISABLED");

        verify(doclingClient, times(1)).probeHealth(anyBoolean());
        verify(orchClient, never()).probeHealth(anyBoolean());
        verify(llmClient, never()).probeHealth(anyBoolean());
        verify(rustClient, never()).probeHealth();

        assertThatThrownBy(() -> service.runSingleHealthProbe("NON_EXISTENT_SERVICE"))
                .isInstanceOf(ApiException.class)
                .hasFieldOrPropertyWithValue("code", "SERVICE_PROBE_NOT_FOUND");
    }

    @Test
    void circuitBreakerAllowsOnlyOneHalfOpenProbeAndProdDiagnosticsAvoidLocalhostRedis() throws Exception {
        // Half-open circuit breaker lets only one caller probe after cooldown
        ServiceCircuitBreaker cb = new ServiceCircuitBreaker("HALF_OPEN_TEST", 2, 5_000L);
        cb.recordFailure();
        cb.recordFailure();
        assertThat(cb.isOpen()).isTrue();
        org.springframework.test.util.ReflectionTestUtils.setField(
                cb, "openedAtEpochMs", System.currentTimeMillis() - 6_000L);
        assertThat(cb.allowExecution()).isTrue();
        assertThat(cb.allowExecution()).isFalse();
        cb.recordSuccess();
        assertThat(cb.isOpen()).isFalse();
        assertThat(cb.allowExecution()).isTrue();

        SystemConfigurationRepository cfgRepo = mock(SystemConfigurationRepository.class);
        ConfigurationChangeHistoryRepository histRepo = mock(ConfigurationChangeHistoryRepository.class);
        InfrastructureHealthCheckRepository healthRepo = mock(InfrastructureHealthCheckRepository.class);
        when(healthRepo.findById(anyString())).thenReturn(Optional.empty());
        when(healthRepo.save(any(InfrastructureHealthCheckEntity.class))).thenAnswer(inv -> inv.getArgument(0));

        var redisFactory = mock(org.springframework.data.redis.connection.RedisConnectionFactory.class);
        RatvicProperties props = new RatvicProperties();
        props.getResend().setApiKey("re_live_configured_only");
        props.getResend().setWebhookSecret("");

        AdminSystemHealthService service = new AdminSystemHealthService(
                cfgRepo,
                histRepo,
                healthRepo,
                mock(RustEngineClient.class),
                props,
                Optional.of(redisFactory),
                mock(JdbcTemplate.class),
                mock(AuditService.class),
                new ObjectMapper());
        MockEnvironment prodEnv = new MockEnvironment().withProperty("spring.data.redis.url", "redis://localhost:6379");
        prodEnv.setActiveProfiles("prod");
        service.setSpringEnvironment(prodEnv);

        Map<String, Object> redisResult = service.runSingleHealthProbe("REDIS_CACHE");
        assertThat(redisResult.get("status")).isEqualTo("DISABLED");
        assertThat(redisResult.get("deploymentMode")).isEqualTo("IN_MEMORY_FALLBACK");
        verify(redisFactory, never()).getConnection();

        Map<String, Object> resendResult = service.runSingleHealthProbe("EMAIL_PROVIDER_RESEND");
        assertThat(resendResult.get("status")).isEqualTo("DEGRADED");
        assertThat(resendResult.get("configurationStatus")).isEqualTo("MISSING_WEBHOOK_SECRET");

        // Unwired optional AI client returns DISABLED cleanly (never 404 SERVICE_PROBE_NOT_FOUND)
        Map<String, Object> unwiredDocling = service.runSingleHealthProbe("DOCLING_DOCUMENT_WORKER");
        assertThat(unwiredDocling.get("status")).isEqualTo("DISABLED");
        assertThat(unwiredDocling.get("deploymentMode")).isEqualTo("NOT_DEPLOYED_DISABLED");
    }

    @Test
    void halfOpenProbeReleasesOnNon5xxOrDegradedAndLiteLlmCompleteDoesNotRetryReadTimeoutAndLangfuseRequiresPublicKey()
            throws Exception {
        // 1. Docling 401/DEGRADED during HALF_OPEN must NOT permanently wedge circuit breaker
        AtomicInteger healthStep = new AtomicInteger(0);
        HttpServer doclingSrv = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        doclingSrv.createContext("/health", ex -> {
            int step = healthStep.incrementAndGet();
            if (step <= 2) {
                writeJson(ex, 503, "{\"status\":\"DOWN\"}");
            } else if (step == 3) {
                writeJson(ex, 401, "{\"status\":\"UNAUTHORIZED\"}");
            } else {
                writeJson(ex, 200, "{\"status\":\"UP\",\"doclingReady\":true,\"authConfigured\":true}");
            }
        });
        doclingSrv.start();
        try {
            RatvicProperties p = new RatvicProperties();
            p.getDocling().setEnabled(true);
            p.getDocling().setBaseUrl("http://127.0.0.1:" + doclingSrv.getAddress().getPort());
            p.getDocling().setInternalSecret("sec");
            p.getDocling().setMaxRetries(0);
            DoclingClient client = new DoclingClient(p);

            // Trip circuit breaker CLOSED -> OPEN
            assertThat(client.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_UNAVAILABLE);
            assertThat(client.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_UNAVAILABLE);
            // Force cooldown elapsed -> OPEN -> HALF_OPEN -> step 3 returns 401 MISCONFIGURED -> must release probe lock
            Object cb = org.springframework.test.util.ReflectionTestUtils.getField(client, "circuitBreaker");
            org.springframework.test.util.ReflectionTestUtils.setField(cb, "openedAtEpochMs", System.currentTimeMillis() - 35_000L);
            assertThat(client.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_MISCONFIGURED);
            // Next call step 4 MUST proceed and recover to HEALTHY (not wedged in HALF_OPEN)
            assertThat(client.probeHealth(false).status()).isEqualTo(AiStackProbeSupport.STATUS_HEALTHY);
        } finally {
            doclingSrv.stop(0);
        }

        // 2. LiteLLM complete() executes a single POST attempt (does not retry read timeouts even with maxRetries=2)
        AtomicInteger completionAttempts = new AtomicInteger(0);
        HttpServer slowLlm = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        slowLlm.createContext("/v1/chat/completions", ex -> {
            completionAttempts.incrementAndGet();
            try {
                Thread.sleep(600L);
            } catch (InterruptedException ignored) {
            }
            writeJson(ex, 200, "{\"choices\":[{\"message\":{\"content\":\"ok\"}}]}");
        });
        slowLlm.start();
        try {
            RatvicProperties lp = new RatvicProperties();
            lp.getLiteLlm().setEnabled(true);
            lp.getLiteLlm().setBaseUrl("http://127.0.0.1:" + slowLlm.getAddress().getPort());
            lp.getLiteLlm().setMasterKey("sk-master");
            lp.getLiteLlm().setTimeoutMs(150);
            lp.getLiteLlm().setMaxRetries(2);
            LiteLlmGatewayClient llm = new LiteLlmGatewayClient(lp);
            assertThatThrownBy(() -> llm.complete("OPENAI", "gpt-4o-mini", "sk-tenant", "hi", 16))
                    .isInstanceOf(RuntimeException.class);
            assertThat(completionAttempts.get()).isEqualTo(1);
        } finally {
            slowLlm.stop(0);
        }

        // 3. AiStackStartupValidator rejects enabled Langfuse missing LANGFUSE_PUBLIC_KEY in prod
        RatvicProperties badLangfuse = new RatvicProperties();
        badLangfuse.getCookies().setSecure(true);
        badLangfuse.getJwt().setSecret("prod-strong-jwt-secret-minimum-32-chars-ok");
        badLangfuse.getAi().setCredentialEncryptionKey("12345678901234567890123456789012");
        badLangfuse.getLangfuse().setEnabled(true);
        badLangfuse.getLangfuse().setBaseUrl("https://cloud.langfuse.com");
        badLangfuse.getLangfuse().setSecretKey("sk-lf-secret");
        badLangfuse.getLangfuse().setPublicKey("");
        MockEnvironment prodEnv = new MockEnvironment();
        prodEnv.setActiveProfiles("prod");
        assertThatThrownBy(() -> new AiStackStartupValidator(badLangfuse, prodEnv).afterSingletonsInstantiated())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("LANGFUSE_PUBLIC_KEY");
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
