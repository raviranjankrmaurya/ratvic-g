// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import in.ratvic.domain.AiGatewayPolicyEntity;
import in.ratvic.domain.AiProviderCredentialEntity;
import in.ratvic.repository.AiGatewayPolicyRepository;
import in.ratvic.security.ExternalUrlSecurityValidator;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

@Service
public class AiProviderGatewayService {
    private static final int MAX_PROMPT_CHARS = 12_000;
    private static final int MAX_OUTPUT_TOKENS = 1_024;
    private final AiCredentialCryptoService crypto;
    private final TenantContextService tenantContext;
    private final in.ratvic.repository.AiProviderCredentialRepository repository;
    private final AiGatewayPolicyRepository policyRepository;
    private final LiteLlmGatewayClient liteLlmClient;
    private final LangfuseTelemetryService langfuse;
    private final RestClient client;
    private final JdbcTemplate jdbc;
    private final AuditService auditService;

    @Autowired(required = false)
    private AdminSystemHealthService adminSystemHealthService;

    @Autowired(required = false)
    private AiProviderCredentialService credentialService;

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
        var httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        var requestFactory = new org.springframework.http.client.JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofSeconds(25));
        this.client = RestClient.builder().requestFactory(requestFactory).build();
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> verify(UUID userId) {
        var credential = loadCredential(userId);
        return executeVerify(credential, userId);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> verifyForOrganization(UUID orgId, UUID actorUserId) {
        if (orgId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORGANIZATION_REQUIRED", "Organization ID is required.");
        }
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgId.toString());
        var credential = repository.findByOrganizationId(orgId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "AI_PROVIDER_NOT_CONFIGURED",
                        "Configure an AI provider credential before verifying."));
        return executeVerify(credential, actorUserId);
    }

    private Map<String, Object> executeVerify(AiProviderCredentialEntity credential, UUID actorUserId) {
        UUID orgId = credential.getOrganizationId();
        long startNs = System.nanoTime();
        Instant now = Instant.now();
        try {
            ProviderResult response = invoke(
                    credential.getProvider(),
                    credential.getModelId(),
                    credential.getCustomEndpoint(),
                    crypto.decrypt(credential.getEncryptedSecret()),
                    "Reply with exactly: RATVIC connection verified.",
                    16);
            if (response.text().isBlank()) throw providerFailure();
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            credential.setStatus("ACTIVE");
            credential.setLastVerifiedAt(now);
            credential.setLastVerificationError(null);
            credential = repository.save(credential);
            auditService.record(orgId, actorUserId, "AI_PROVIDER_VERIFIED", "AI_PROVIDER_CREDENTIAL",
                    credential.getId().toString(), "SUCCESS", null,
                    Map.of("provider", credential.getProvider(), "model", credential.getModelId(), "latencyMs", latencyMs));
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
        } catch (ApiException ex) {
            credential.setLastVerifiedAt(now);
            credential.setLastVerificationError(truncateSafeError(ex.getMessage()));
            if ("AI_PROVIDER_AUTH_FAILED".equals(ex.getCode())) {
                credential.setStatus("INVALID");
            } else {
                credential.setStatus("VERIFICATION_FAILED");
            }
            repository.save(credential);
            auditService.record(orgId, actorUserId, "AI_PROVIDER_VERIFICATION_FAILED", "AI_PROVIDER_CREDENTIAL",
                    credential.getId().toString(), "FAILURE", null,
                    Map.of("provider", credential.getProvider(), "model", credential.getModelId(),
                            "errorCode", ex.getCode(), "reason", credential.getLastVerificationError()));
            throw ex;
        }
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Map<String, Object> complete(UUID userId, String prompt, Integer requestedTokens) {
        return complete(userId, prompt, requestedTokens, null);
    }

    @Transactional(noRollbackFor = ApiException.class)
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
        var credential = loadCredential(userId);
        if (!"ACTIVE".equals(credential.getStatus()) && !"VERIFIED".equals(credential.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_VERIFIED",
                    "Verify the saved provider credential before running AI requests.");
        }
        UUID orgId = credential.getOrganizationId();
        String requestId = normalizeRequestId(callerRequestId);
        long startNs = System.nanoTime();
        try {
            ProviderResult result = invokeForOrganization(orgId, credential.getProvider(), credential.getModelId(),
                    credential.getCustomEndpoint(), crypto.decrypt(credential.getEncryptedSecret()),
                    prompt, tokens, "ratvic.app.complete");
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            BigDecimal estimatedCostUsd = estimateCostUsd(result.inputTokens(), result.outputTokens());
            recordUsageEvent(orgId, credential.getId(), credential.getProvider(), result.effectiveModel(),
                    result.inputTokens(), result.outputTokens(), estimatedCostUsd, result.route(),
                    result.fallbackUsed(), requestId, null, userId, "SUCCESS", latencyMs, null);
            auditService.record(orgId, userId, "AI_REQUEST_COMPLETED", "AI_PROVIDER_CREDENTIAL", credential.getId().toString(),
                    "SUCCESS", null, Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                            "inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                            "gatewayRoute", result.route(), "fallbackUsed", result.fallbackUsed(),
                            "latencyMs", latencyMs, "requestId", requestId, "traceId", result.traceId()));
            return Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                    "status", "COMPLETED", "output", result.text(),
                    "requestId", requestId,
                    "latencyMs", latencyMs,
                    "gatewayRoute", result.route(),
                    "fallbackUsed", result.fallbackUsed(),
                    "traceId", result.traceId(),
                    "usage", Map.of("inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                            "estimatedCostUsd", estimatedCostUsd == null ? 0 : estimatedCostUsd,
                            "measured", result.inputTokens() >= 0 && result.outputTokens() >= 0));
        } catch (ApiException ex) {
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            recordUsageEvent(orgId, credential.getId(), credential.getProvider(), credential.getModelId(),
                    -1, -1, null, "DIRECT_PROVIDER", false, requestId, null, userId,
                    "FAILED", latencyMs, ex.getCode());
            auditService.record(orgId, userId, "AI_REQUEST_FAILED", "AI_PROVIDER_CREDENTIAL", credential.getId().toString(),
                    "FAILURE", null, Map.of("provider", credential.getProvider(), "model", credential.getModelId(),
                            "errorCode", ex.getCode(), "latencyMs", latencyMs, "requestId", requestId));
            throw ex;
        }
    }

    /**
     * Server-side worker entry point. The caller must already have established the
     * organization scope from a claimed tenant-scoped job; no browser can invoke this method.
     */
    @Transactional(noRollbackFor = ApiException.class)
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
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                organizationId.toString());
        var credential = repository.findByOrganizationId(organizationId).orElseThrow(() ->
                new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_CONFIGURED",
                        "Configure and verify a workspace AI provider before structured extraction."));
        if (!"ACTIVE".equals(credential.getStatus()) && !"VERIFIED".equals(credential.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_VERIFIED",
                    "Verify the workspace AI provider before structured extraction.");
        }
        String requestId = normalizeRequestId(null);
        long startNs = System.nanoTime();
        try {
            ProviderResult result = invokeForOrganization(organizationId, credential.getProvider(), credential.getModelId(),
                    credential.getCustomEndpoint(), crypto.decrypt(credential.getEncryptedSecret()),
                    prompt, tokens, "ratvic.worker.structured_extraction");
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            BigDecimal estimatedCostUsd = estimateCostUsd(result.inputTokens(), result.outputTokens());
            recordUsageEvent(organizationId, credential.getId(), credential.getProvider(), result.effectiveModel(),
                    result.inputTokens(), result.outputTokens(), estimatedCostUsd, result.route(),
                    result.fallbackUsed(), requestId, null, null, "SUCCESS", latencyMs, null);
            auditService.record(organizationId, null, "DOCUMENT_STRUCTURED_EXTRACTION_AI_COMPLETED",
                    "AI_PROVIDER_CREDENTIAL", credential.getId().toString(), "SUCCESS", null,
                    Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                            "inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                            "gatewayRoute", result.route(), "fallbackUsed", result.fallbackUsed(),
                            "latencyMs", latencyMs, "requestId", requestId, "traceId", result.traceId()));
            return Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                    "output", result.text(), "inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                    "gatewayRoute", result.route(), "fallbackUsed", result.fallbackUsed(),
                    "latencyMs", latencyMs, "requestId", requestId, "traceId", result.traceId());
        } catch (ApiException ex) {
            long latencyMs = Math.max(1L, (System.nanoTime() - startNs) / 1_000_000L);
            recordUsageEvent(organizationId, credential.getId(), credential.getProvider(), credential.getModelId(),
                    -1, -1, null, "DIRECT_PROVIDER", false, requestId, null, null,
                    "FAILED", latencyMs, ex.getCode());
            throw ex;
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
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgId.toString());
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
        jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgId.toString());
        AiGatewayPolicyEntity policy = policyRepository.findByOrganizationId(orgId).orElseGet(() -> {
            AiGatewayPolicyEntity created = new AiGatewayPolicyEntity();
            created.setOrganizationId(orgId);
            return created;
        });
        if (body.get("routingMode") != null) {
            String mode = String.valueOf(body.get("routingMode")).trim().toUpperCase(java.util.Locale.ROOT);
            if (!List.of("DIRECT", "LITELLM_PROXY").contains(mode)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROUTING_MODE",
                        "Routing mode must be DIRECT or LITELLM_PROXY.");
            }
            policy.setRoutingMode(mode);
        }
        if (body.containsKey("preferredModel")) {
            String m = body.get("preferredModel") == null ? "" : String.valueOf(body.get("preferredModel")).trim();
            policy.setPreferredModel(m.isEmpty() ? null : m.substring(0, Math.min(m.length(), 120)));
        }
        if (body.containsKey("fallbackModel")) {
            String f = body.get("fallbackModel") == null ? "" : String.valueOf(body.get("fallbackModel")).trim();
            policy.setFallbackModel(f.isEmpty() ? null : f.substring(0, Math.min(f.length(), 120)));
        }
        if (body.get("dailyBudgetUsd") != null) {
            BigDecimal budget = new BigDecimal(String.valueOf(body.get("dailyBudgetUsd")));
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
        return invokeForOrganization(null, provider, model, customEndpoint, key, prompt, maxTokens, "ratvic.ai.verify");
    }

    private ProviderResult invokeForOrganization(
            UUID orgId, String provider, String model, String customEndpoint, String key,
            String prompt, int maxTokens, String traceName) {
        AiGatewayPolicyEntity policy = orgId == null
                ? null
                : policyRepository.findByOrganizationId(orgId).orElse(null);

        if (orgId != null && policy != null) {
            enforceRateAndSpendLimits(orgId, policy);
        }

        boolean useLiteLlm = liteLlmClient.isEnabled()
                && List.of("OPENAI", "GEMINI", "ANTHROPIC").contains(provider)
                && (policy == null || "LITELLM_PROXY".equalsIgnoreCase(policy.getRoutingMode()));
        String route = useLiteLlm ? "LITELLM_PROXY" : "DIRECT_PROVIDER";
        String primaryModel = (policy != null && policy.getPreferredModel() != null && !policy.getPreferredModel().isBlank())
                ? policy.getPreferredModel().trim()
                : model;
        String effectiveModel = primaryModel;
        boolean fallbackUsed = false;

        try {
            JsonNode response;
            String parseProvider = "OPENAI_COMPATIBLE".equals(provider) ? "OPENAI" : provider;
            if (useLiteLlm) {
                try {
                    response = liteLlmClient.complete(provider, primaryModel, key, prompt, maxTokens);
                } catch (RestClientResponseException | ResourceAccessException primaryEx) {
                    if (!shouldRetryWithFallback(policy, primaryModel, primaryEx)) {
                        throw primaryEx;
                    }
                    effectiveModel = policy.getFallbackModel().trim();
                    fallbackUsed = true;
                    response = liteLlmClient.complete(provider, effectiveModel, key, prompt, maxTokens);
                }
                parseProvider = "OPENAI"; // LiteLLM normalizes responses to OpenAI ChatCompletions format.
            } else {
                try {
                    response = invokeDirectProvider(provider, primaryModel, customEndpoint, key, prompt, maxTokens);
                } catch (RestClientResponseException | ResourceAccessException primaryEx) {
                    if (!shouldRetryWithFallback(policy, primaryModel, primaryEx)) {
                        throw primaryEx;
                    }
                    effectiveModel = policy.getFallbackModel().trim();
                    fallbackUsed = true;
                    response = invokeDirectProvider(provider, effectiveModel, customEndpoint, key, prompt, maxTokens);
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
            String traceId = langfuse.recordAiSpan(
                    orgId, traceName, provider, effectiveModel, inputTokens, outputTokens, true,
                    Map.of("gatewayRoute", route, "fallbackUsed", fallbackUsed));
            return new ProviderResult(text.length() > 60_000 ? text.substring(0, 60_000) : text,
                    inputTokens, outputTokens, route, effectiveModel, fallbackUsed, traceId);
        } catch (RestClientResponseException ex) {
            int status = ex.getStatusCode().value();
            if (status == 401 || status == 403) {
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "AI_PROVIDER_AUTH_FAILED",
                        "The provider rejected this API key (HTTP " + status + "). Check key validity and permissions.");
            }
            if (status == 429) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_PROVIDER_RATE_LIMITED",
                        "The provider rate limit or account quota was reached. Try again later.");
            }
            if (status >= 500) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_UNAVAILABLE",
                        "The AI provider returned HTTP " + status + " and is temporarily unavailable.");
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_REQUEST_REJECTED",
                    "The AI provider rejected the request (HTTP " + status + "). Check the selected model and request settings.");
        } catch (ResourceAccessException ex) {
            throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI_PROVIDER_TIMEOUT",
                    "The AI provider did not respond within the allowed timeout.");
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw providerFailure();
        }
    }

    private static boolean shouldRetryWithFallback(AiGatewayPolicyEntity policy, String primaryModel, Exception primaryEx) {
        if (policy == null || !policy.isAllowFallbackModels()
                || !StringUtils.hasText(policy.getFallbackModel())
                || policy.getFallbackModel().trim().equalsIgnoreCase(primaryModel)) {
            return false;
        }
        return !(primaryEx instanceof RestClientResponseException rce)
                || rce.getStatusCode().value() == 429
                || rce.getStatusCode().value() >= 500;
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
        URI validated = ExternalUrlSecurityValidator.validatePublicUrl(customEndpoint, prodEnv, true);
        String base = validated.toString().replaceAll("/+$", "");
        String targetUrl;
        if (base.endsWith("/chat/completions")) {
            targetUrl = base;
        } else if (base.endsWith("/v1")) {
            targetUrl = base + "/chat/completions";
        } else {
            targetUrl = base + "/v1/chat/completions";
        }
        return client.post().uri(URI.create(targetUrl))
                .contentType(MediaType.APPLICATION_JSON)
                .header(HttpHeaders.AUTHORIZATION, "Bearer " + key)
                .body(Map.of("model", model, "messages", List.of(Map.of("role", "user", "content", prompt)),
                        "max_tokens", maxTokens))
                .retrieve().body(JsonNode.class);
    }

    private void enforceRateAndSpendLimits(UUID orgId, AiGatewayPolicyEntity policy) {
        int maxRpm = Math.max(1, policy.getMaxRequestsPerMinute());
        Long recentCount = jdbc.queryForObject("""
                SELECT COUNT(*) FROM ai_usage_events
                WHERE organization_id = ? AND created_at >= NOW() - INTERVAL '1 minute'
                """, Long.class, orgId);
        if (recentCount != null && recentCount >= maxRpm) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_GATEWAY_RATE_LIMITED",
                    "Workspace AI gateway rate limit (" + maxRpm + " requests/min) exceeded.");
        }

        BigDecimal dailyBudget = policy.getDailyBudgetUsd();
        if (dailyBudget != null) {
            if (dailyBudget.signum() <= 0) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_GATEWAY_DAILY_BUDGET_EXCEEDED",
                        "Workspace AI daily spend limit is set to $0.00; requests are blocked by policy.");
            }
            BigDecimal spendToday = jdbc.queryForObject("""
                    SELECT COALESCE(SUM(estimated_cost_usd), 0) FROM ai_usage_events
                    WHERE organization_id = ?
                      AND request_status = 'SUCCESS'
                      AND created_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC')
                    """, BigDecimal.class, orgId);
            if (spendToday != null && spendToday.compareTo(dailyBudget) >= 0) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_GATEWAY_DAILY_BUDGET_EXCEEDED",
                        "Workspace AI daily spend limit ($" + dailyBudget.toPlainString() + ") reached.");
            }
        }
    }

    private void recordUsageEvent(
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
            String requestStatus,
            long latencyMs,
            String errorCategory) {
        boolean isSuccess = "SUCCESS".equals(requestStatus);
        Integer inTok = !isSuccess || inputTokens < 0 ? null : inputTokens;
        Integer outTok = !isSuccess || outputTokens < 0 ? null : outputTokens;
        Integer totalTok = (inTok == null || outTok == null) ? null : inTok + outTok;
        jdbc.update("""
                INSERT INTO ai_usage_events
                    (organization_id, credential_id, provider, model_id, input_tokens, output_tokens, total_tokens,
                     estimated_cost_usd, gateway_route, fallback_used, request_id, workspace_id, user_id,
                     request_status, latency_ms, error_category)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (organization_id, request_id) WHERE request_id IS NOT NULL DO NOTHING
                """,
                orgId, credentialId, provider, model, inTok, outTok, totalTok,
                isSuccess ? estimatedCostUsd : null, route, fallbackUsed,
                requestId, workspaceId, userId, requestStatus, latencyMs, errorCategory);
    }

    private static BigDecimal estimateCostUsd(int inputTokens, int outputTokens) {
        if (inputTokens < 0 || outputTokens < 0) {
            return null;
        }
        // Conservative metered blended rate ($0.50 / 1M input, $2.00 / 1M output) for policy budget accounting.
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

    private record ProviderResult(
            String text, int inputTokens, int outputTokens, String route, String effectiveModel,
            boolean fallbackUsed, String traceId) {}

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
            jdbc.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
            jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                    organizationIdFilter.toString());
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

        Map<String, Object> totals = jdbc.queryForMap("""
                SELECT COUNT(*) FILTER (WHERE u.request_status = 'SUCCESS')::bigint AS requests,
                       COUNT(*) FILTER (WHERE u.request_status = 'FAILED')::bigint AS failed_requests,
                       COUNT(u.total_tokens) FILTER (WHERE u.request_status = 'SUCCESS')::bigint AS measured_requests,
                       COALESCE(SUM(u.input_tokens) FILTER (WHERE u.request_status = 'SUCCESS'), 0)::bigint AS input_tokens,
                       COALESCE(SUM(u.output_tokens) FILTER (WHERE u.request_status = 'SUCCESS'), 0)::bigint AS output_tokens,
                       COALESCE(SUM(u.total_tokens) FILTER (WHERE u.request_status = 'SUCCESS'), 0)::bigint AS total_tokens,
                       COALESCE(SUM(u.estimated_cost_usd) FILTER (WHERE u.request_status = 'SUCCESS'), 0)::numeric(12,6) AS estimated_cost_usd
                FROM ai_usage_events u
                """ + where, args);

        List<Map<String, Object>> byProvider = jdbc.queryForList("""
                SELECT u.provider, u.model_id AS model,
                       COUNT(*) FILTER (WHERE u.request_status = 'SUCCESS')::bigint AS requests,
                       COUNT(*) FILTER (WHERE u.request_status = 'FAILED')::bigint AS failed_requests,
                       COUNT(u.total_tokens) FILTER (WHERE u.request_status = 'SUCCESS')::bigint AS measured_requests,
                       COALESCE(SUM(u.input_tokens) FILTER (WHERE u.request_status = 'SUCCESS'), 0)::bigint AS input_tokens,
                       COALESCE(SUM(u.output_tokens) FILTER (WHERE u.request_status = 'SUCCESS'), 0)::bigint AS output_tokens,
                       COALESCE(SUM(u.total_tokens) FILTER (WHERE u.request_status = 'SUCCESS'), 0)::bigint AS total_tokens
                FROM ai_usage_events u
                """ + where + " GROUP BY u.provider, u.model_id ORDER BY u.provider, u.model_id", args);

        Long totalEvents = jdbc.queryForObject(
                "SELECT COUNT(*)::bigint FROM ai_usage_events u " + where, Long.class, args);

        List<Object> pageParams = new ArrayList<>(params);
        pageParams.add(safeSize);
        pageParams.add(safePage * safeSize);

        String selectOrg = includeOrgInfo
                ? " o.name AS organization_name, "
                : " '' AS organization_name, ";
        String joinOrg = includeOrgInfo
                ? " LEFT JOIN organizations o ON o.id = u.organization_id "
                : " ";

        List<Map<String, Object>> events = jdbc.queryForList("""
                SELECT u.id, u.organization_id, u.workspace_id, u.user_id,
                       """ + selectOrg + """
                       u.provider, u.model_id AS model, u.request_id, u.request_status,
                       u.input_tokens, u.output_tokens, u.total_tokens, u.latency_ms,
                       u.error_category, u.gateway_route, u.fallback_used, u.created_at
                FROM ai_usage_events u
                """ + joinOrg + where + " ORDER BY u.created_at DESC LIMIT ? OFFSET ?",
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
}
