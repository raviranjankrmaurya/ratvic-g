// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.AiGatewayPolicyEntity;
import in.ratvic.domain.AiProviderCredentialEntity;
import in.ratvic.repository.AiGatewayPolicyRepository;
import in.ratvic.security.ExternalUrlSecurityValidator;
import in.ratvic.security.ExternalUrlSecurityValidator.PinnedHttpResponse;
import in.ratvic.web.exception.ApiException;
import java.io.IOException;
import java.math.BigDecimal;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpConnectTimeoutException;
import java.net.http.HttpTimeoutException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeoutException;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

/**
 * Governed AI execution gateway supporting BYOK encryption, LiteLLM routing, Langfuse telemetry,
 * concurrency-safe request-id reservation (at-most-once completion / retryable deterministic failure /
 * fail-closed ambiguous timeout), separated failure diagnostics, and DNS-pinned SSRF protection.
 */
@Service
public class AiProviderGatewayService {

    static {
        // Ensure HttpURLConnection does not strip Host headers if validated directly
        System.setProperty("sun.net.http.allowRestrictedHeaders", "true");
    }
    private static final Logger log = LoggerFactory.getLogger(AiProviderGatewayService.class);
    private static final int MAX_PROMPT_CHARS = 12_000;
    private static final int MAX_OUTPUT_TOKENS = 1_024;
    private static final int DEFAULT_MAX_RETRIES = 3;

    private final AiCredentialCryptoService crypto;
    private final TenantContextService tenantContext;
    private final in.ratvic.repository.AiProviderCredentialRepository repository;
    private final AiGatewayPolicyRepository policyRepository;
    private LiteLlmGatewayClient liteLlmClient;
    private final LangfuseTelemetryService langfuse;
    private final RestClient client;
    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    @Autowired(required = false)
    private AdminSystemHealthService adminSystemHealthService;

    @Autowired(required = false)
    private AiProviderCredentialService credentialService;

    @Autowired(required = false)
    private PlatformTransactionManager transactionManager;

    @Autowired(required = false)
    private ObjectMapper objectMapper;

    private volatile ExternalUrlSecurityValidator.DnsResolver customEndpointDnsResolver = java.net.InetAddress::getAllByName;

    public AiProviderGatewayService(AiCredentialCryptoService crypto, TenantContextService tenantContext,
            in.ratvic.repository.AiProviderCredentialRepository repository,
            AiGatewayPolicyRepository policyRepository,
            LiteLlmGatewayClient liteLlmClient,
            LangfuseTelemetryService langfuse,
            JdbcTemplate jdbc, AuditService auditService) {
        this.crypto = crypto;
        this.tenantContext = tenantContext;
        this.repository = repository;
        this.policyRepository = policyRepository;
        this.liteLlmClient = liteLlmClient;
        this.langfuse = langfuse;
        this.jdbc = jdbc;
        this.auditService = auditService;
        var httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(5))
                .followRedirects(HttpClient.Redirect.NEVER)
                .build();
        var requestFactory = new org.springframework.http.client.JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofSeconds(25));
        this.client = RestClient.builder().requestFactory(requestFactory).build();
    }

    /** Test hook for deterministic DNS-rebinding tests on custom OPENAI_COMPATIBLE endpoints. */
    public void setCustomEndpointDnsResolver(ExternalUrlSecurityValidator.DnsResolver dnsResolver) {
        this.customEndpointDnsResolver = dnsResolver != null ? dnsResolver : java.net.InetAddress::getAllByName;
    }

    /** Test hook for timeout simulation with custom LiteLLM client timeouts. */
    public void setLiteLlmClientForTest(LiteLlmGatewayClient override) {
        if (override != null) {
            this.liteLlmClient = override;
        }
    }

    public Map<String, Object> verify(UUID userId) {
        VerifySnapshot snap = inShortTx(() -> {
            var credential = loadCredential(userId);
            return new VerifySnapshot(
                    credential.getId(),
                    credential.getOrganizationId(),
                    credential.getProvider(),
                    credential.getModelId(),
                    credential.getCustomEndpoint(),
                    crypto.decrypt(credential.getEncryptedSecret()));
        });
        return executeVerify(snap, userId);
    }

    public Map<String, Object> verifyForOrganization(UUID orgId, UUID actorUserId) {
        if (orgId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORGANIZATION_REQUIRED", "Organization ID is required.");
        }
        VerifySnapshot snap = inShortTx(() -> {
            bindOrgRls(orgId);
            var credential = repository.findByOrganizationId(orgId).orElseThrow(() ->
                    new ApiException(HttpStatus.NOT_FOUND, "AI_PROVIDER_NOT_CONFIGURED",
                            "Configure an AI provider credential before verifying."));
            return new VerifySnapshot(
                    credential.getId(),
                    credential.getOrganizationId(),
                    credential.getProvider(),
                    credential.getModelId(),
                    credential.getCustomEndpoint(),
                    crypto.decrypt(credential.getEncryptedSecret()));
        });
        return executeVerify(snap, actorUserId);
    }

    private Map<String, Object> executeVerify(VerifySnapshot snap, UUID actorUserId) {
        UUID orgId = snap.organizationId();
        long startNs = System.nanoTime();
        Instant now = Instant.now();
        try {
            ProviderResult response = invoke(
                    snap.provider(),
                    snap.model(),
                    snap.customEndpoint(),
                    snap.decryptedKey(),
                    "Reply with exactly: RATVIC connection verified.",
                    16);
            if (response.text().isBlank()) throw providerFailure();
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            return inShortTx(() -> {
                bindOrgRls(orgId);
                AiProviderCredentialEntity credential = repository.findByOrganizationId(orgId).orElseThrow(() ->
                        new ApiException(HttpStatus.NOT_FOUND, "AI_PROVIDER_NOT_CONFIGURED",
                                "Credential was removed before verification completed."));
                credential.setStatus("ACTIVE");
                credential.setLastVerifiedAt(now);
                credential.setLastVerificationError(null);
                credential = repository.save(credential);
                auditService.record(orgId, actorUserId, "AI_PROVIDER_VERIFIED", "AI_PROVIDER_CREDENTIAL",
                        credential.getId().toString(), "SUCCESS", null,
                        Map.of("provider", credential.getProvider(), "model", credential.getModelId(),
                                "latencyMs", latencyMs));
                Map<String, Object> out = new LinkedHashMap<>();
                if (credentialService != null) {
                    out.putAll(credentialService.safeView(credential));
                }
                out.put("provider", credential.getProvider());
                out.put("model", credential.getModelId());
                out.put("status", "ACTIVE");
                out.put("connectionState", "VERIFIED");
                out.put("verified", true);
                out.put("lastVerifiedAt", credential.getLastVerifiedAt());
                out.put("latencyMs", latencyMs);
                return out;
            });
        } catch (ApiException ex) {
            inShortTx(() -> {
                bindOrgRls(orgId);
                repository.findByOrganizationId(orgId).ifPresent(credential -> {
                    credential.setLastVerifiedAt(now);
                    credential.setLastVerificationError(truncateSafeError(ex.getMessage()));
                    credential.setStatus("AI_PROVIDER_AUTH_FAILED".equals(ex.getCode())
                            ? "INVALID" : "VERIFICATION_FAILED");
                    repository.save(credential);
                    auditService.record(orgId, actorUserId, "AI_PROVIDER_VERIFICATION_FAILED",
                            "AI_PROVIDER_CREDENTIAL", credential.getId().toString(), "FAILURE", null,
                            Map.of("provider", credential.getProvider(), "model", credential.getModelId(),
                                    "errorCode", ex.getCode(), "reason", credential.getLastVerificationError()));
                });
                return null;
            });
            throw ex;
        }
    }

    public Map<String, Object> complete(UUID userId, String prompt, Integer requestedTokens) {
        return complete(userId, prompt, requestedTokens, null);
    }

    /**
     * User-authenticated completion entrypoint using a 3-phase concurrency-safe reservation lifecycle:
     * (1) Short atomic reservation + advisory-locked budget/RPM verification,
     * (2) External provider HTTP call outside DB locks/transactions,
     * (3) Short committed outcome finalization (SUCCESS -> billed ledger, TIMEOUT -> AMBIGUOUS_TIMEOUT,
     *     deterministic failure -> retryable FAILED in separated ai_usage_failures).
     */
    public Map<String, Object> complete(UUID userId, String prompt, Integer requestedTokens, String callerRequestId) {
        if (prompt == null || prompt.isBlank() || prompt.length() > MAX_PROMPT_CHARS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_PROMPT",
                    "Prompt must contain between 1 and 12000 characters.");
        }
        int tokens = requestedTokens == null ? 512 : requestedTokens;
        if (tokens < 1 || tokens > MAX_OUTPUT_TOKENS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_OUTPUT_LIMIT",
                    "maxOutputTokens must be between 1 and 1024.");
        }
        String requestId = normalizeRequestId(callerRequestId);

        ExecutionPlan plan = inShortTx(() -> {
            var credential = loadCredential(userId);
            return reserveAndBuildPlan(
                    credential.getOrganizationId(), credential, userId, requestId, tokens,
                    "ratvic.app.complete");
        });
        return executeReservedPlan(plan, prompt, tokens, true);
    }

    /**
     * Server-side worker entrypoint. Shares the identical reservation, budget, and failure lifecycle.
     */
    public Map<String, Object> completeForOrganization(UUID organizationId, String prompt, Integer requestedTokens) {
        if (organizationId == null || prompt == null || prompt.isBlank() || prompt.length() > MAX_PROMPT_CHARS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_PROMPT",
                    "The internal extraction prompt is empty or exceeds the allowed size.");
        }
        int tokens = requestedTokens == null ? 768 : requestedTokens;
        if (tokens < 1 || tokens > MAX_OUTPUT_TOKENS) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_OUTPUT_LIMIT",
                    "The internal extraction output limit is invalid.");
        }
        String requestId = normalizeRequestId(null);

        ExecutionPlan plan = inShortTx(() -> {
            bindOrgRls(organizationId);
            var credential = repository.findByOrganizationId(organizationId).orElseThrow(() ->
                    new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_CONFIGURED",
                            "Configure and verify a workspace AI provider before structured extraction."));
            return reserveAndBuildPlan(
                    organizationId, credential, null, requestId, tokens,
                    "ratvic.worker.structured_extraction");
        });
        return executeReservedPlan(plan, prompt, tokens, false);
    }

    private ExecutionPlan reserveAndBuildPlan(
            UUID orgId,
            AiProviderCredentialEntity credential,
            UUID actorUserId,
            String requestId,
            int maxTokens,
            String traceName) {
        if (!"ACTIVE".equals(credential.getStatus()) && !"VERIFIED".equals(credential.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_VERIFIED",
                    "Verify the saved provider credential before running AI requests.");
        }

        // Serialize per-organization reservation and budget/RPM admission checks cleanly inside TX #1.
        jdbc.execute((org.springframework.jdbc.core.ConnectionCallback<Void>) con -> {
            try (var ps = con.prepareStatement("SELECT pg_advisory_xact_lock(hashtext('ai_org_quota:' || ?))")) {
                ps.setString(1, orgId.toString());
                ps.execute();
            }
            return null;
        });

        // Guard against legacy V39 billed SUCCESS events that pre-dated ai_request_reservations.
        Long legacySuccess = jdbc.queryForObject("""
                SELECT COUNT(*) FROM ai_usage_events
                WHERE organization_id = ? AND request_id = ? AND request_status = 'SUCCESS'
                """, Long.class, orgId, requestId);
        if (legacySuccess != null && legacySuccess > 0) {
            throw new ApiException(HttpStatus.CONFLICT, "AI_REQUEST_ALREADY_COMPLETED",
                    "Request ID '" + requestId + "' already completed cleanly; generate a new requestId.");
        }

        AiGatewayPolicyEntity policy = policyRepository.findByOrganizationId(orgId).orElse(null);

        List<Map<String, Object>> existingRes = jdbc.queryForList("""
                SELECT id, status, attempt_count, max_attempts,
                       (expires_at <= NOW()) AS expired
                FROM ai_request_reservations
                WHERE organization_id = ? AND request_id = ?
                FOR UPDATE
                """, orgId, requestId);

        UUID reservationId;
        if (!existingRes.isEmpty()) {
            Map<String, Object> row = existingRes.get(0);
            reservationId = (UUID) row.get("id");
            String status = String.valueOf(row.get("status"));
            int attempts = ((Number) row.get("attempt_count")).intValue();
            int maxAttempts = ((Number) row.get("max_attempts")).intValue();
            boolean expired = Boolean.TRUE.equals(row.get("expired"));

            switch (status) {
                case "SUCCESS" -> throw new ApiException(HttpStatus.CONFLICT, "AI_REQUEST_ALREADY_COMPLETED",
                        "Request ID '" + requestId + "' already completed; duplicate execution blocked.");
                case "AMBIGUOUS_TIMEOUT" -> throw new ApiException(HttpStatus.CONFLICT, "AI_REQUEST_OUTCOME_AMBIGUOUS",
                        "Request ID '" + requestId + "' timed out after upstream dispatch; use a new requestId to avoid duplicate billing.");
                case "IN_PROGRESS" -> {
                    if (!expired) {
                        throw new ApiException(HttpStatus.CONFLICT, "AI_REQUEST_IN_PROGRESS",
                                "Request ID '" + requestId + "' is already in progress.");
                    }
                    // Stale reservation whose worker crashed mid-flight: fail closed so callers don't blindly double-bill.
                    jdbc.update("""
                            UPDATE ai_request_reservations
                            SET status = 'AMBIGUOUS_TIMEOUT',
                                last_error_code = 'AI_RESERVATION_EXPIRED',
                                last_error_message = 'Execution lease expired before completion; outcome ambiguous.',
                                completed_at = NOW(),
                                updated_at = NOW()
                            WHERE id = ?
                            """, reservationId);
                    insertFailureDiagnostic(orgId, credential.getId(), actorUserId, requestId,
                            credential.getProvider(), credential.getModelId(), "AMBIGUOUS_TIMEOUT",
                            "AI_RESERVATION_EXPIRED", "Execution lease expired before completion.", null, 0L);
                    return ExecutionPlan.rejected(new ApiException(HttpStatus.CONFLICT, "AI_REQUEST_OUTCOME_AMBIGUOUS",
                            "Previous attempt expired with an ambiguous upstream outcome; use a new requestId."));
                }
                case "FAILED" -> {
                    if (attempts >= maxAttempts) {
                        throw new ApiException(HttpStatus.CONFLICT, "AI_REQUEST_RETRY_EXHAUSTED",
                                "Request ID '" + requestId + "' exhausted its " + maxAttempts + " allowed retry attempts.");
                    }
                    ApiException limitRejection = enforceRateAndSpendLimits(
                            orgId, policy, credential, actorUserId, requestId, maxTokens);
                    if (limitRejection != null) {
                        return ExecutionPlan.rejected(limitRejection);
                    }
                    jdbc.update("""
                            UPDATE ai_request_reservations
                            SET status = 'IN_PROGRESS',
                                attempt_count = attempt_count + 1,
                                expires_at = NOW() + INTERVAL '2 minutes',
                                updated_at = NOW()
                            WHERE id = ?
                            """, reservationId);
                }
                default -> throw new ApiException(HttpStatus.CONFLICT, "AI_REQUEST_CONFLICT",
                        "Request ID cannot be executed from state: " + status);
            }
        } else {
            ApiException limitRejection = enforceRateAndSpendLimits(
                    orgId, policy, credential, actorUserId, requestId, maxTokens);
            if (limitRejection != null) {
                return ExecutionPlan.rejected(limitRejection);
            }
            reservationId = UUID.randomUUID();
            jdbc.update("""
                    INSERT INTO ai_request_reservations
                        (id, organization_id, request_id, user_id, provider, model_id, status,
                         attempt_count, max_attempts, reserved_at, expires_at)
                    VALUES (?, ?, ?, ?, ?, ?, 'IN_PROGRESS', 1, ?, NOW(), NOW() + INTERVAL '2 minutes')
                    """, reservationId, orgId, requestId, actorUserId, credential.getProvider(),
                    credential.getModelId(), DEFAULT_MAX_RETRIES);
        }

        return new ExecutionPlan(
                reservationId,
                orgId,
                credential.getId(),
                actorUserId,
                requestId,
                credential.getProvider(),
                credential.getModelId(),
                credential.getCustomEndpoint(),
                crypto.decrypt(credential.getEncryptedSecret()),
                policy,
                traceName,
                null);
    }

    private Map<String, Object> executeReservedPlan(
            ExecutionPlan plan, String prompt, int maxTokens, boolean userFacing) {
        if (plan.rejection() != null) {
            throw plan.rejection();
        }
        long startNs = System.nanoTime();
        String expectedRoute = resolveRoute(plan.provider(), plan.policy());
        try {
            ProviderResult result = invokeWithPlan(plan, prompt, maxTokens);
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            BigDecimal estimatedCostUsd = estimateCostUsd(result.inputTokens(), result.outputTokens());
            if (estimatedCostUsd == null) {
                int estIn = Math.max(1, prompt.length() / 4);
                int estOut = Math.max(1, Math.min(maxTokens, result.text().length() / 4));
                estimatedCostUsd = estimateCostUsd(estIn, estOut);
            }
            final BigDecimal billedEstimate = estimatedCostUsd;

            inShortTx(() -> {
                bindOrgRls(plan.organizationId());
                UUID eventId = recordSuccessUsageEvent(
                        plan.organizationId(), plan.credentialId(), plan.provider(),
                        result.effectiveModel(), result.inputTokens(), result.outputTokens(),
                        billedEstimate, result.route(), result.fallbackUsed(),
                        plan.requestId(), null, plan.actorUserId(), latencyMs);
                jdbc.update("""
                        UPDATE ai_request_reservations
                        SET status = 'SUCCESS',
                            usage_event_id = COALESCE(usage_event_id, ?),
                            last_error_code = NULL,
                            last_error_message = NULL,
                            completed_at = NOW(),
                            updated_at = NOW()
                        WHERE id = ?
                        """, eventId, plan.reservationId());
                auditService.record(
                        plan.organizationId(),
                        plan.actorUserId(),
                        userFacing ? "AI_REQUEST_COMPLETED" : "DOCUMENT_STRUCTURED_EXTRACTION_AI_COMPLETED",
                        "AI_PROVIDER_CREDENTIAL",
                        plan.credentialId().toString(),
                        "SUCCESS",
                        null,
                        Map.of("provider", plan.provider(), "model", result.effectiveModel(),
                                "inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                                "gatewayRoute", result.route(), "fallbackUsed", result.fallbackUsed(),
                                "latencyMs", latencyMs, "requestId", plan.requestId(), "traceId", result.traceId()));
                return null;
            });

            if (userFacing) {
                return Map.of(
                        "provider", plan.provider(),
                        "model", result.effectiveModel(),
                        "status", "COMPLETED",
                        "output", result.text(),
                        "requestId", plan.requestId(),
                        "latencyMs", latencyMs,
                        "gatewayRoute", result.route(),
                        "fallbackUsed", result.fallbackUsed(),
                        "traceId", result.traceId(),
                        "usage", Map.of(
                                "inputTokens", result.inputTokens(),
                                "outputTokens", result.outputTokens(),
                                "estimatedCostUsd", estimatedCostUsd == null ? 0 : estimatedCostUsd,
                                "measured", result.inputTokens() >= 0 && result.outputTokens() >= 0));
            }
            return Map.of(
                    "provider", plan.provider(),
                    "model", result.effectiveModel(),
                    "output", result.text(),
                    "inputTokens", result.inputTokens(),
                    "outputTokens", result.outputTokens(),
                    "gatewayRoute", result.route(),
                    "fallbackUsed", result.fallbackUsed(),
                    "latencyMs", latencyMs,
                    "requestId", plan.requestId(),
                    "traceId", result.traceId());
        } catch (ApiException ex) {
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            boolean ambiguousTimeout = "AI_PROVIDER_TIMEOUT".equals(ex.getCode());
            String nextState = ambiguousTimeout ? "AMBIGUOUS_TIMEOUT" : "FAILED";
            String safeErr = truncateSafeError(ex.getMessage());

            inShortTx(() -> {
                bindOrgRls(plan.organizationId());
                jdbc.update("""
                        UPDATE ai_request_reservations
                        SET status = ?,
                            last_error_code = ?,
                            last_error_message = ?,
                            completed_at = CASE WHEN ? THEN NOW() ELSE completed_at END,
                            updated_at = NOW()
                        WHERE id = ?
                        """, nextState, ex.getCode(), safeErr, ambiguousTimeout, plan.reservationId());
                insertFailureDiagnostic(
                        plan.organizationId(), plan.credentialId(), plan.actorUserId(), plan.requestId(),
                        plan.provider(), plan.model(), nextState, ex.getCode(), safeErr, expectedRoute, latencyMs);
                if ("AI_PROVIDER_AUTH_FAILED".equals(ex.getCode())) {
                    jdbc.update("""
                            UPDATE ai_provider_credentials
                            SET status = 'INVALID',
                                last_verification_error = ?,
                                updated_at = NOW()
                            WHERE id = ?
                            """, safeErr, plan.credentialId());
                }
                if (userFacing) {
                    auditService.record(plan.organizationId(), plan.actorUserId(), "AI_REQUEST_FAILED",
                            "AI_PROVIDER_CREDENTIAL", plan.credentialId().toString(), "FAILURE", null,
                            Map.of("provider", plan.provider(), "model", plan.model(),
                                    "errorCode", ex.getCode(), "failureStatus", nextState,
                                    "latencyMs", latencyMs, "requestId", plan.requestId()));
                }
                return null;
            });
            throw ex;
        } catch (RuntimeException ex) {
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            String safeErr = truncateSafeError(ex.getClass().getSimpleName());
            inShortTx(() -> {
                bindOrgRls(plan.organizationId());
                jdbc.update("""
                        UPDATE ai_request_reservations
                        SET status = 'FAILED',
                            last_error_code = 'AI_PROVIDER_INVALID_RESPONSE',
                            last_error_message = ?,
                            updated_at = NOW()
                        WHERE id = ?
                        """, safeErr, plan.reservationId());
                insertFailureDiagnostic(
                        plan.organizationId(), plan.credentialId(), plan.actorUserId(), plan.requestId(),
                        plan.provider(), plan.model(), "FAILED", "AI_PROVIDER_INVALID_RESPONSE",
                        safeErr, expectedRoute, latencyMs);
                return null;
            });
            throw providerFailure();
        }
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getGatewayPolicy(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return getGatewayPolicyForOrganization(orgId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getGatewayPolicyForOrganization(UUID orgId) {
        bindOrgRls(orgId);
        AiGatewayPolicyEntity policy = policyRepository.findByOrganizationId(orgId).orElseGet(() -> {
            AiGatewayPolicyEntity def = new AiGatewayPolicyEntity();
            def.setOrganizationId(orgId);
            return def;
        });
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("organizationId", orgId);
        res.put("routingMode", policy.getRoutingMode());
        res.put("preferredModel", policy.getPreferredModel() == null ? "" : policy.getPreferredModel());
        res.put("fallbackModel", policy.getFallbackModel() == null ? "" : policy.getFallbackModel());
        res.put("dailyBudgetUsd", policy.getDailyBudgetUsd());
        res.put("maxRequestsPerMinute", policy.getMaxRequestsPerMinute());
        res.put("allowFallbackModels", policy.isAllowFallbackModels());
        res.put("redactPiiInTraces", policy.isRedactPiiInTraces());
        res.put("liteLlmEnabled", liteLlmClient.isEnabled());
        res.put("langfuseEnabled", langfuse.isEnabled());
        return res;
    }

    @Transactional
    public Map<String, Object> updateGatewayPolicy(UUID userId, Map<String, Object> body) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return updateGatewayPolicyForOrganization(orgId, userId, body);
    }

    @Transactional
    public Map<String, Object> updateGatewayPolicyForOrganization(UUID orgId, UUID actorUserId, Map<String, Object> body) {
        if (body == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_REQUEST_BODY", "Gateway policy payload is required.");
        }
        bindOrgRls(orgId);
        AiGatewayPolicyEntity policy = policyRepository.findByOrganizationId(orgId).orElseGet(() -> {
            AiGatewayPolicyEntity created = new AiGatewayPolicyEntity();
            created.setOrganizationId(orgId);
            return created;
        });
        if (body.get("routingMode") != null) {
            String mode = String.valueOf(body.get("routingMode")).trim().toUpperCase(Locale.ROOT);
            if (!List.of("DIRECT", "LITELLM_PROXY").contains(mode)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROUTING_MODE",
                        "Routing mode must be DIRECT or LITELLM_PROXY.");
            }
            policy.setRoutingMode(mode);
        }
        if (body.containsKey("preferredModel")) {
            String m = body.get("preferredModel") == null ? "" : String.valueOf(body.get("preferredModel")).trim();
            if (m.length() > 120) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_MODEL", "preferredModel must be 120 characters or fewer.");
            }
            policy.setPreferredModel(m.isEmpty() ? null : m);
        }
        if (body.containsKey("fallbackModel")) {
            String f = body.get("fallbackModel") == null ? "" : String.valueOf(body.get("fallbackModel")).trim();
            if (f.length() > 120) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_MODEL", "fallbackModel must be 120 characters or fewer.");
            }
            policy.setFallbackModel(f.isEmpty() ? null : f);
        }
        if (body.get("dailyBudgetUsd") != null) {
            BigDecimal budget;
            try {
                budget = new BigDecimal(String.valueOf(body.get("dailyBudgetUsd")).trim());
            } catch (NumberFormatException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BUDGET", "dailyBudgetUsd must be a valid decimal amount.");
            }
            if (budget.signum() < 0) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_BUDGET", "Daily budget must be non-negative.");
            }
            policy.setDailyBudgetUsd(budget);
        }
        if (body.get("maxRequestsPerMinute") != null) {
            int rpm;
            try {
                rpm = Integer.parseInt(String.valueOf(body.get("maxRequestsPerMinute")).trim());
            } catch (NumberFormatException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RATE_LIMIT",
                        "maxRequestsPerMinute must be an integer between 1 and 5000.");
            }
            if (rpm < 1 || rpm > 5000) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RATE_LIMIT",
                        "maxRequestsPerMinute must be between 1 and 5000.");
            }
            policy.setMaxRequestsPerMinute(rpm);
        }
        if (body.containsKey("allowFallbackModels")) {
            policy.setAllowFallbackModels(Boolean.parseBoolean(String.valueOf(body.get("allowFallbackModels"))));
        }
        if (body.containsKey("redactPiiInTraces")) {
            policy.setRedactPiiInTraces(Boolean.parseBoolean(String.valueOf(body.get("redactPiiInTraces"))));
        }
        policy = policyRepository.save(policy);
        auditService.record(orgId, actorUserId, "AI_GATEWAY_POLICY_UPDATED", "AI_GATEWAY_POLICY",
                policy.getId().toString(), "SUCCESS", null,
                Map.of("routingMode", policy.getRoutingMode(), "dailyBudgetUsd", policy.getDailyBudgetUsd()));
        return getGatewayPolicyForOrganization(orgId);
    }

    private AiProviderCredentialEntity loadCredential(UUID userId) {
        var orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return repository.findByOrganizationId(orgId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "AI_PROVIDER_NOT_CONFIGURED",
                        "Configure a workspace BYOK provider before using AI."));
    }

    private ProviderResult invoke(
            String provider, String model, String customEndpoint, String key, String prompt, int maxTokens) {
        ExecutionPlan verifyPlan = new ExecutionPlan(
                null, null, null, null, null, provider, model, customEndpoint, key, null, "ratvic.ai.verify", null);
        return invokeWithPlan(verifyPlan, prompt, maxTokens);
    }

    private String resolveRoute(String provider, AiGatewayPolicyEntity policy) {
        boolean useLiteLlm = liteLlmClient.isEnabled()
                && List.of("OPENAI", "GEMINI", "ANTHROPIC").contains(provider)
                && (policy != null && "LITELLM_PROXY".equalsIgnoreCase(policy.getRoutingMode()));
        return useLiteLlm ? "LITELLM_PROXY" : "DIRECT_PROVIDER";
    }

    private ProviderResult invokeWithPlan(ExecutionPlan plan, String prompt, int maxTokens) {
        UUID orgId = plan.organizationId();
        String provider = plan.provider();
        AiGatewayPolicyEntity policy = plan.policy();
        boolean useLiteLlm = "LITELLM_PROXY".equals(resolveRoute(provider, policy));
        String route = useLiteLlm ? "LITELLM_PROXY" : "DIRECT_PROVIDER";
        String primaryModel = (policy != null && StringUtils.hasText(policy.getPreferredModel()))
                ? policy.getPreferredModel().trim()
                : plan.model();
        String effectiveModel = primaryModel;
        boolean fallbackUsed = false;

        try {
            JsonNode response;
            String parseProvider = "OPENAI_COMPATIBLE".equals(provider) ? "OPENAI" : provider;
            if (useLiteLlm) {
                try {
                    response = liteLlmClient.complete(provider, primaryModel, plan.decryptedKey(), prompt, maxTokens);
                } catch (RestClientResponseException | ResourceAccessException primaryEx) {
                    if (!shouldRetryWithFallback(policy, primaryModel, primaryEx)) {
                        throw primaryEx;
                    }
                    effectiveModel = policy.getFallbackModel().trim();
                    fallbackUsed = true;
                    response = liteLlmClient.complete(provider, effectiveModel, plan.decryptedKey(), prompt, maxTokens);
                }
                parseProvider = "OPENAI";
            } else {
                try {
                    response = invokeDirectProvider(
                            provider, primaryModel, plan.customEndpoint(), plan.decryptedKey(), prompt, maxTokens);
                } catch (RestClientResponseException | ResourceAccessException | ApiException primaryEx) {
                    if (!shouldRetryWithFallback(policy, primaryModel, primaryEx)) {
                        throw primaryEx;
                    }
                    effectiveModel = policy.getFallbackModel().trim();
                    fallbackUsed = true;
                    response = invokeDirectProvider(
                            provider, effectiveModel, plan.customEndpoint(), plan.decryptedKey(), prompt, maxTokens);
                }
            }
            String text = extractText(parseProvider, response);
            if (text.isBlank()) throw providerFailure();
            int inputTokens = switch (parseProvider) {
                case "OPENAI" -> response.path("usage").path("prompt_tokens").asInt(-1);
                case "GEMINI" -> response.path("usageMetadata").path("promptTokenCount").asInt(-1);
                case "ANTHROPIC" -> response.path("usage").path("input_tokens").asInt(-1);
                default -> -1;
            };
            int outputTokens = switch (parseProvider) {
                case "OPENAI" -> response.path("usage").path("completion_tokens").asInt(-1);
                case "GEMINI" -> response.path("usageMetadata").path("candidatesTokenCount").asInt(-1);
                case "ANTHROPIC" -> response.path("usage").path("output_tokens").asInt(-1);
                default -> -1;
            };
            boolean redactPii = policy == null || policy.isRedactPiiInTraces();
            String traceId = langfuse.recordAiSpan(
                    orgId, plan.traceName(), provider, effectiveModel, inputTokens, outputTokens, true, redactPii,
                    Map.of("gatewayRoute", route, "fallbackUsed", fallbackUsed));
            return new ProviderResult(text.length() > 60_000 ? text.substring(0, 60_000) : text,
                    inputTokens, outputTokens, route, effectiveModel, fallbackUsed, traceId);
        } catch (RestClientResponseException ex) {
            throw mapHttpFailure(ex.getStatusCode().value());
        } catch (ResourceAccessException ex) {
            if (isAmbiguousTimeout(ex)) {
                throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI_PROVIDER_TIMEOUT",
                        "The AI provider did not respond within the allowed timeout.");
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_UNAVAILABLE",
                    "The AI provider endpoint could not be reached.");
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            if (isAmbiguousTimeout(ex)) {
                throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI_PROVIDER_TIMEOUT",
                        "The AI provider did not respond within the allowed timeout.");
            }
            log.warn("Unexpected AI provider execution error ({}): {}",
                    ex.getClass().getName(), truncateSafeError(ex.getMessage()));
            throw providerFailure();
        }
    }

    private static boolean isAmbiguousTimeout(Throwable ex) {
        Throwable cur = ex;
        int depth = 0;
        while (cur != null && depth++ < 16) {
            if (cur instanceof HttpConnectTimeoutException) {
                return false;
            }
            if (cur instanceof SocketTimeoutException ste) {
                String msg = ste.getMessage();
                return msg == null || !msg.toLowerCase(Locale.ROOT).contains("connect timed out");
            }
            if (cur instanceof HttpTimeoutException || cur instanceof TimeoutException) {
                return true;
            }
            cur = cur.getCause();
        }
        return false;
    }

    private static ApiException mapHttpFailure(int status) {
        if (status == 401 || status == 403) {
            return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "AI_PROVIDER_AUTH_FAILED",
                    "The provider rejected this API key (HTTP " + status + "). Check key validity and permissions.");
        }
        if (status == 429) {
            return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_PROVIDER_RATE_LIMITED",
                    "The provider rate limit or account quota was reached. Try again later.");
        }
        if (status >= 500) {
            return new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_UNAVAILABLE",
                    "The AI provider returned HTTP " + status + " and is temporarily unavailable.");
        }
        return new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_REQUEST_REJECTED",
                "The AI provider rejected the request (HTTP " + status + "). Check the selected model and request settings.");
    }

    private static boolean shouldRetryWithFallback(AiGatewayPolicyEntity policy, String primaryModel, Exception primaryEx) {
        if (policy == null || !policy.isAllowFallbackModels()
                || !StringUtils.hasText(policy.getFallbackModel())
                || policy.getFallbackModel().trim().equalsIgnoreCase(primaryModel)) {
            return false;
        }
        if (isAmbiguousTimeout(primaryEx)) {
            return false;
        }
        if (primaryEx instanceof RestClientResponseException rce) {
            return rce.getStatusCode().value() == 429 || rce.getStatusCode().value() >= 500;
        }
        if (primaryEx instanceof ApiException apiEx) {
            return "AI_PROVIDER_RATE_LIMITED".equals(apiEx.getCode())
                    || "AI_PROVIDER_UNAVAILABLE".equals(apiEx.getCode());
        }
        return primaryEx instanceof ResourceAccessException;
    }

    private JsonNode invokeDirectProvider(
            String provider, String model, String customEndpoint, String key, String prompt, int maxTokens) {
        return switch (provider) {
            case "OPENAI" -> openAi(model, key, prompt, maxTokens);
            case "GEMINI" -> gemini(model, key, prompt, maxTokens);
            case "ANTHROPIC" -> anthropic(model, key, prompt, maxTokens);
            case "OPENAI_COMPATIBLE" -> openAiCompatible(customEndpoint, model, key, prompt, maxTokens);
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AI_PROVIDER",
                    "The configured AI provider is not supported.");
        };
    }

    private JsonNode openAiCompatible(
            String customEndpoint, String model, String key, String prompt, int maxTokens) {
        boolean prodEnv = adminSystemHealthService != null && adminSystemHealthService.isProductionEnvironment();
        URI validatedUri = ExternalUrlSecurityValidator.validatePublicUrl(customEndpoint, prodEnv, false);
        String base = validatedUri.toString().replaceAll("/+$", "");
        String targetUrl;
        if (base.endsWith("/chat/completions")) {
            targetUrl = base;
        } else if (base.endsWith("/v1")) {
            targetUrl = base + "/chat/completions";
        } else {
            targetUrl = base + "/v1/chat/completions";
        }

        try {
            ObjectMapper mapper = objectMapper != null ? objectMapper : new ObjectMapper();
            byte[] payload = mapper.writeValueAsBytes(Map.of(
                    "model", model,
                    "messages", List.of(Map.of("role", "user", "content", prompt)),
                    "max_tokens", maxTokens));
            PinnedHttpResponse res = ExternalUrlSecurityValidator.executePinnedRequest(
                    targetUrl,
                    prodEnv,
                    "POST",
                    Map.of(
                            HttpHeaders.CONTENT_TYPE, MediaType.APPLICATION_JSON_VALUE,
                            HttpHeaders.AUTHORIZATION, "Bearer " + key),
                    payload,
                    5000,
                    25_000,
                    customEndpointDnsResolver);
            if (res.statusCode() < 200 || res.statusCode() >= 300) {
                throw mapHttpFailure(res.statusCode());
            }
            return mapper.readTree(res.body());
        } catch (ApiException ex) {
            throw ex;
        } catch (SocketTimeoutException ex) {
            if (isAmbiguousTimeout(ex)) {
                throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI_PROVIDER_TIMEOUT",
                        "The AI provider did not respond within the allowed timeout.");
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_UNAVAILABLE",
                    "Unable to reach custom AI provider endpoint safely.");
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_UNAVAILABLE",
                    "Unable to reach custom AI provider endpoint safely.");
        }
    }

    private ApiException enforceRateAndSpendLimits(
            UUID orgId,
            AiGatewayPolicyEntity policy,
            AiProviderCredentialEntity credential,
            UUID actorUserId,
            String requestId,
            int maxTokens) {
        if (policy == null) {
            return null;
        }
        int maxRpm = Math.max(1, policy.getMaxRequestsPerMinute());
        Long succeededRecent = jdbc.queryForObject("""
                SELECT COUNT(*) FROM ai_usage_events
                WHERE organization_id = ?
                  AND request_status = 'SUCCESS'
                  AND created_at >= NOW() - INTERVAL '1 minute'
                """, Long.class, orgId);
        Long failedRecent = jdbc.queryForObject("""
                SELECT COUNT(*) FROM ai_usage_failures
                WHERE organization_id = ?
                  AND created_at >= NOW() - INTERVAL '1 minute'
                  AND COALESCE(error_category, '') NOT IN (
                        'AI_GATEWAY_RATE_LIMITED',
                        'AI_GATEWAY_DAILY_BUDGET_EXCEEDED',
                        'AI_RESERVATION_EXPIRED')
                """, Long.class, orgId);
        Long inFlightCount = jdbc.queryForObject("""
                SELECT COUNT(*) FROM ai_request_reservations
                WHERE organization_id = ?
                  AND status = 'IN_PROGRESS'
                  AND expires_at > NOW()
                """, Long.class, orgId);
        long activeCount = (succeededRecent == null ? 0L : succeededRecent)
                + (failedRecent == null ? 0L : failedRecent)
                + (inFlightCount == null ? 0L : inFlightCount);
        if (activeCount >= maxRpm) {
            insertFailureDiagnostic(orgId, credential.getId(), actorUserId, requestId,
                    credential.getProvider(), credential.getModelId(), "FAILED", "AI_GATEWAY_RATE_LIMITED",
                    "Workspace AI gateway rate limit (" + maxRpm + " requests/min) exceeded.",
                    resolveRoute(credential.getProvider(), policy), 0L);
            return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_GATEWAY_RATE_LIMITED",
                    "Workspace AI gateway rate limit (" + maxRpm + " requests/min) exceeded.");
        }

        BigDecimal dailyBudget = policy.getDailyBudgetUsd();
        if (dailyBudget != null) {
            if (dailyBudget.signum() <= 0) {
                insertFailureDiagnostic(orgId, credential.getId(), actorUserId, requestId,
                        credential.getProvider(), credential.getModelId(), "FAILED", "AI_GATEWAY_DAILY_BUDGET_EXCEEDED",
                        "Workspace AI daily spend limit is set to $0.00; requests are blocked by policy.",
                        resolveRoute(credential.getProvider(), policy), 0L);
                return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_GATEWAY_DAILY_BUDGET_EXCEEDED",
                        "Workspace AI daily spend limit is set to $0.00; requests are blocked by policy.");
            }
            BigDecimal spendToday = jdbc.queryForObject("""
                    SELECT COALESCE(SUM(estimated_cost_usd), 0) FROM ai_usage_events
                    WHERE organization_id = ?
                      AND request_status = 'SUCCESS'
                      AND created_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC')
                    """, BigDecimal.class, orgId);
            BigDecimal perInFlightEst = estimateCostUsd(Math.max(128, maxTokens / 2), maxTokens);
            long reserveSlots = 1L + (inFlightCount == null ? 0L : inFlightCount);
            BigDecimal inFlightReserve = perInFlightEst.multiply(BigDecimal.valueOf(reserveSlots));
            BigDecimal effectiveSpend = (spendToday == null ? BigDecimal.ZERO : spendToday).add(inFlightReserve);
            if (effectiveSpend.compareTo(dailyBudget) >= 0) {
                insertFailureDiagnostic(orgId, credential.getId(), actorUserId, requestId,
                        credential.getProvider(), credential.getModelId(), "FAILED", "AI_GATEWAY_DAILY_BUDGET_EXCEEDED",
                        "Workspace AI daily spend limit ($" + dailyBudget.toPlainString() + ") reached.",
                        resolveRoute(credential.getProvider(), policy), 0L);
                return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_GATEWAY_DAILY_BUDGET_EXCEEDED",
                        "Workspace AI daily spend limit ($" + dailyBudget.toPlainString() + ") reached.");
            }
        }
        return null;
    }

    private UUID recordSuccessUsageEvent(
            UUID orgId,
            UUID credentialId,
            String provider,
            String model,
            int inputTokens,
            int outputTokens,
            BigDecimal estimatedCostUsd,
            String route,
            boolean fallbackUsed,
            String requestId,
            UUID workspaceId,
            UUID userId,
            long latencyMs) {
        Integer inTok = inputTokens < 0 ? null : inputTokens;
        Integer outTok = outputTokens < 0 ? null : outputTokens;
        Integer totalTok = (inTok == null || outTok == null) ? null : inTok + outTok;
        UUID eventId = UUID.randomUUID();
        int inserted = jdbc.update("""
                INSERT INTO ai_usage_events
                    (id, organization_id, credential_id, provider, model_id, input_tokens, output_tokens, total_tokens,
                     estimated_cost_usd, gateway_route, fallback_used, request_id, workspace_id, user_id,
                     request_status, latency_ms, error_category)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUCCESS', ?, NULL)
                ON CONFLICT (organization_id, request_id)
                WHERE request_id IS NOT NULL AND request_status = 'SUCCESS'
                DO NOTHING
                """,
                eventId, orgId, credentialId, provider, model, inTok, outTok, totalTok,
                estimatedCostUsd, route, fallbackUsed, requestId, workspaceId, userId, latencyMs);
        if (inserted == 0 && requestId != null) {
            UUID existingId = jdbc.queryForObject("""
                    SELECT id FROM ai_usage_events
                    WHERE organization_id = ? AND request_id = ? AND request_status = 'SUCCESS'
                    LIMIT 1
                    """, UUID.class, orgId, requestId);
            if (existingId != null) {
                return existingId;
            }
        }
        return eventId;
    }

    private void insertFailureDiagnostic(
            UUID orgId,
            UUID credentialId,
            UUID userId,
            String requestId,
            String provider,
            String model,
            String failureStatus,
            String errorCategory,
            String errorMessage,
            String route,
            long latencyMs) {
        jdbc.update("""
                INSERT INTO ai_usage_failures
                    (organization_id, credential_id, user_id, request_id, provider, model_id,
                     failure_status, error_category, error_message, gateway_route, latency_ms)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                orgId, credentialId, userId, requestId, provider, model,
                failureStatus, errorCategory, truncateSafeError(errorMessage), route, latencyMs);
    }

    private static BigDecimal estimateCostUsd(int inputTokens, int outputTokens) {
        if (inputTokens < 0 || outputTokens < 0) {
            return null;
        }
        BigDecimal inCost = BigDecimal.valueOf(inputTokens).multiply(new BigDecimal("0.0000005"));
        BigDecimal outCost = BigDecimal.valueOf(outputTokens).multiply(new BigDecimal("0.0000020"));
        return inCost.add(outCost).setScale(6, java.math.RoundingMode.HALF_UP);
    }

    private JsonNode openAi(String model, String key, String prompt, int maxTokens) {
        return client.post().uri("https://api.openai.com/v1/chat/completions")
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + key)
                .body(Map.of("model", model, "messages", List.of(Map.of("role", "user", "content", prompt)),
                        "max_completion_tokens", maxTokens))
                .retrieve().body(JsonNode.class);
    }

    private JsonNode gemini(String model, String key, String prompt, int maxTokens) {
        if (!model.matches("[A-Za-z0-9._-]{1,120}")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_MODEL", "Invalid Gemini model identifier.");
        }
        return client.post().uri(URI.create("https://generativelanguage.googleapis.com/v1beta/models/"
                        + model + ":generateContent"))
                .contentType(MediaType.APPLICATION_JSON)
                .header("x-goog-api-key", key)
                .body(Map.of("contents", List.of(Map.of("role", "user",
                                "parts", List.of(Map.of("text", prompt)))),
                        "generationConfig", Map.of("maxOutputTokens", maxTokens)))
                .retrieve().body(JsonNode.class);
    }

    private JsonNode anthropic(String model, String key, String prompt, int maxTokens) {
        return client.post().uri("https://api.anthropic.com/v1/messages")
                .contentType(MediaType.APPLICATION_JSON)
                .header("x-api-key", key)
                .header("anthropic-version", "2023-06-01")
                .body(Map.of("model", model, "max_tokens", maxTokens,
                        "messages", List.of(Map.of("role", "user", "content", prompt))))
                .retrieve().body(JsonNode.class);
    }

    public static String extractText(String provider, JsonNode response) {
        if (response == null) return "";
        return switch (provider) {
            case "OPENAI", "OPENAI_COMPATIBLE" -> response.path("choices").path(0).path("message").path("content").asText("");
            case "GEMINI" -> response.path("candidates").path(0).path("content").path("parts")
                    .path(0).path("text").asText("");
            case "ANTHROPIC" -> response.path("content").path(0).path("text").asText("");
            default -> "";
        };
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUsage(UUID userId) {
        return getUsage(userId, null, null, 0, 20);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getUsage(UUID userId, Instant from, Instant to, int page, int size) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return queryUsage(orgId, from, to, page, size, false);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getPlatformUsageForAdmin(
            UUID organizationIdFilter, Instant from, Instant to, int page, int size) {
        if (organizationIdFilter != null) {
            bindOrgRls(organizationIdFilter);
        } else {
            jdbc.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
        }
        return queryUsage(organizationIdFilter, from, to, page, size, true);
    }

    private Map<String, Object> queryUsage(
            UUID orgId, Instant from, Instant to, int page, int size, boolean includeOrgInfo) {
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        Timestamp fromTs = from != null ? Timestamp.from(from) : null;
        Timestamp toTs = to != null ? Timestamp.from(to) : null;

        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (orgId != null) {
            where.append(" AND u.organization_id = ? ");
            params.add(orgId);
        }
        if (fromTs != null) {
            where.append(" AND u.created_at >= ? ");
            params.add(fromTs);
        }
        if (toTs != null) {
            where.append(" AND u.created_at <= ? ");
            params.add(toTs);
        }
        Object[] args = params.toArray();
        // Bind same filter args twice (events UNION ALL failures).
        List<Object> dualParams = new ArrayList<>(params);
        dualParams.addAll(params);
        Object[] dualArgs = dualParams.toArray();

        String combinedCte = """
                WITH unified_ai_events AS (
                    SELECT u.id, u.organization_id, u.workspace_id, u.user_id,
                           u.provider, u.model_id, u.request_id, u.request_status,
                           u.input_tokens, u.output_tokens, u.total_tokens,
                           u.estimated_cost_usd, u.latency_ms, u.error_category,
                           u.gateway_route, u.fallback_used, u.created_at
                    FROM ai_usage_events u
                    """ + where + """
                    UNION ALL
                    SELECT f.id, f.organization_id, NULL::uuid AS workspace_id, f.user_id,
                           f.provider, f.model_id, f.request_id, f.failure_status AS request_status,
                           NULL::bigint AS input_tokens, NULL::bigint AS output_tokens, NULL::bigint AS total_tokens,
                           NULL::numeric AS estimated_cost_usd, f.latency_ms, f.error_category,
                           f.gateway_route, FALSE AS fallback_used, f.created_at
                    FROM ai_usage_failures f
                    """ + where.toString().replace("u.", "f.") + """
                )
                """;

        Map<String, Object> totals = jdbc.queryForMap(combinedCte + """
                SELECT COUNT(*) FILTER (WHERE request_status = 'SUCCESS')::bigint AS requests,
                       COUNT(*) FILTER (WHERE request_status IN ('FAILED', 'AMBIGUOUS_TIMEOUT'))::bigint AS failed_requests,
                       COUNT(total_tokens) FILTER (WHERE request_status = 'SUCCESS')::bigint AS measured_requests,
                       COALESCE(SUM(input_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS input_tokens,
                       COALESCE(SUM(output_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS output_tokens,
                       COALESCE(SUM(total_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS total_tokens,
                       COALESCE(SUM(estimated_cost_usd) FILTER (WHERE request_status = 'SUCCESS'), 0)::numeric(12,6) AS estimated_cost_usd
                FROM unified_ai_events
                """, dualArgs);

        List<Map<String, Object>> byProvider = jdbc.queryForList(combinedCte + """
                SELECT provider, model_id AS model,
                       COUNT(*) FILTER (WHERE request_status = 'SUCCESS')::bigint AS requests,
                       COUNT(*) FILTER (WHERE request_status IN ('FAILED', 'AMBIGUOUS_TIMEOUT'))::bigint AS failed_requests,
                       COUNT(total_tokens) FILTER (WHERE request_status = 'SUCCESS')::bigint AS measured_requests,
                       COALESCE(SUM(input_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS input_tokens,
                       COALESCE(SUM(output_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS output_tokens,
                       COALESCE(SUM(total_tokens) FILTER (WHERE request_status = 'SUCCESS'), 0)::bigint AS total_tokens
                FROM unified_ai_events
                GROUP BY provider, model_id
                ORDER BY provider, model_id
                """, dualArgs);

        Long totalEvents = jdbc.queryForObject(
                combinedCte + " SELECT COUNT(*)::bigint FROM unified_ai_events ",
                Long.class, dualArgs);

        List<Object> pageParams = new ArrayList<>(dualParams);
        pageParams.add(safeSize);
        pageParams.add(safePage * safeSize);

        String selectOrg = includeOrgInfo
                ? " o.name AS organization_name, "
                : " '' AS organization_name, ";
        String joinOrg = includeOrgInfo
                ? " LEFT JOIN organizations o ON o.id = e.organization_id "
                : " ";

        List<Map<String, Object>> events = jdbc.queryForList(combinedCte + """
                SELECT e.id, e.organization_id, e.workspace_id, e.user_id,
                       """ + selectOrg + """
                       e.provider, e.model_id AS model, e.request_id, e.request_status,
                       e.input_tokens, e.output_tokens, e.total_tokens, e.latency_ms,
                       e.error_category, e.gateway_route, e.fallback_used, e.created_at
                FROM unified_ai_events e
                """ + joinOrg + " ORDER BY e.created_at DESC, e.id DESC LIMIT ? OFFSET ?",
                pageParams.toArray());

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("totals", totals);
        result.put("byProvider", byProvider);
        result.put("events", events);
        result.put("totalEvents", totalEvents == null ? 0L : totalEvents);
        result.put("page", safePage);
        result.put("size", safeSize);
        return result;
    }

    private void bindOrgRls(UUID orgId) {
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgId.toString());
    }

    private <T> T inShortTx(Supplier<T> work) {
        if (transactionManager == null) {
            return work.get();
        }
        TransactionTemplate tx = new TransactionTemplate(transactionManager);
        tx.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        return tx.execute(status -> work.get());
    }

    private static String normalizeRequestId(String raw) {
        if (StringUtils.hasText(raw)) {
            String trimmed = raw.trim();
            return trimmed.length() <= 120 ? trimmed : trimmed.substring(0, 120);
        }
        return "ai-" + UUID.randomUUID();
    }

    private static String truncateSafeError(String msg) {
        if (!StringUtils.hasText(msg)) return "Verification failed.";
        String cleaned = msg.replaceAll("sk-[A-Za-z0-9_-]{8,}", "[REDACTED]")
                .replaceAll("AIza[A-Za-z0-9_-]{8,}", "[REDACTED]");
        return cleaned.length() <= 480 ? cleaned : cleaned.substring(0, 480);
    }

    private ApiException providerFailure() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_INVALID_RESPONSE",
                "The AI provider returned an empty or unsupported response.");
    }

    private record VerifySnapshot(
            UUID credentialId, UUID organizationId, String provider, String model,
            String customEndpoint, String decryptedKey) {}

    private record ExecutionPlan(
            UUID reservationId, UUID organizationId, UUID credentialId, UUID actorUserId,
            String requestId, String provider, String model, String customEndpoint,
            String decryptedKey, AiGatewayPolicyEntity policy, String traceName, ApiException rejection) {
        static ExecutionPlan rejected(ApiException rejection) {
            return new ExecutionPlan(null, null, null, null, null, null, null, null, null, null, null, rejection);
        }
    }

    private record ProviderResult(
            String text, int inputTokens, int outputTokens, String route, String effectiveModel,
            boolean fallbackUsed, String traceId) {}
}
