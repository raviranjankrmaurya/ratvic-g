// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import in.ratvic.domain.AiGatewayPolicyEntity;
import in.ratvic.repository.AiGatewayPolicyRepository;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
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

    @org.springframework.transaction.annotation.Transactional
    public Map<String, Object> verify(java.util.UUID userId) {
        var credential = loadCredential(userId);
        UUID orgId = credential.getOrganizationId();
        try {
            ProviderResult response = invoke(credential.getProvider(), credential.getModelId(),
                    crypto.decrypt(credential.getEncryptedSecret()),
                    "Reply with exactly: RATVIC connection verified.", 16);
            if (response.text().isBlank()) throw providerFailure();
            credential.setStatus("ACTIVE");
            repository.save(credential);
            auditService.record(orgId, userId, "AI_PROVIDER_VERIFIED", "AI_PROVIDER_CREDENTIAL", credential.getId().toString(),
                    "SUCCESS", null, Map.of("provider", credential.getProvider(), "model", credential.getModelId()));
            return Map.of("provider", credential.getProvider(), "model", credential.getModelId(),
                    "status", "ACTIVE", "verified", true);
        } catch (ApiException ex) {
            if ("AI_PROVIDER_AUTH_FAILED".equals(ex.getCode())) {
                credential.setStatus("INVALID");
                repository.save(credential);
                auditService.record(orgId, userId, "AI_PROVIDER_VERIFICATION_FAILED", "AI_PROVIDER_CREDENTIAL", credential.getId().toString(),
                        "FAILURE", null, Map.of("provider", credential.getProvider(), "reason", "AUTH_FAILED"));
            }
            throw ex;
        }
    }

    @org.springframework.transaction.annotation.Transactional
    public Map<String, Object> complete(java.util.UUID userId, String prompt, Integer requestedTokens) {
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
        if (!"ACTIVE".equals(credential.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_VERIFIED",
                    "Verify the saved provider credential before running AI requests.");
        }
        UUID orgId = credential.getOrganizationId();
        ProviderResult result = invokeForOrganization(orgId, credential.getProvider(), credential.getModelId(),
                crypto.decrypt(credential.getEncryptedSecret()), prompt, tokens, "ratvic.app.complete");
        BigDecimal estimatedCostUsd = estimateCostUsd(result.inputTokens(), result.outputTokens());
        jdbc.update("""
                INSERT INTO ai_usage_events
                    (organization_id, credential_id, provider, model_id, input_tokens, output_tokens, total_tokens,
                     estimated_cost_usd, gateway_route, fallback_used)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, orgId, credential.getId(), credential.getProvider(), result.effectiveModel(),
                result.inputTokens() < 0 ? null : result.inputTokens(),
                result.outputTokens() < 0 ? null : result.outputTokens(),
                result.inputTokens() < 0 || result.outputTokens() < 0 ? null : result.inputTokens() + result.outputTokens(),
                estimatedCostUsd, result.route(), result.fallbackUsed());
        auditService.record(orgId, userId, "AI_REQUEST_COMPLETED", "AI_PROVIDER_CREDENTIAL", credential.getId().toString(),
                "SUCCESS", null, Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                        "inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                        "gatewayRoute", result.route(), "fallbackUsed", result.fallbackUsed(),
                        "traceId", result.traceId()));
        return Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                "status", "COMPLETED", "output", result.text(),
                "gatewayRoute", result.route(),
                "fallbackUsed", result.fallbackUsed(),
                "traceId", result.traceId(),
                "usage", Map.of("inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                        "estimatedCostUsd", estimatedCostUsd == null ? 0 : estimatedCostUsd,
                        "measured", result.inputTokens() >= 0 && result.outputTokens() >= 0));
    }

    /**
     * Server-side worker entry point. The caller must already have established the
     * organization scope from a claimed tenant-scoped job; no browser can invoke this method.
     */
    @org.springframework.transaction.annotation.Transactional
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
        jdbc.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class,
                organizationId.toString());
        var credential = repository.findByOrganizationId(organizationId).orElseThrow(() ->
                new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_CONFIGURED",
                        "Configure and verify a workspace AI provider before structured extraction."));
        if (!"ACTIVE".equals(credential.getStatus())) {
            throw new ApiException(HttpStatus.CONFLICT, "AI_PROVIDER_NOT_VERIFIED",
                    "Verify the workspace AI provider before structured extraction.");
        }
        ProviderResult result = invokeForOrganization(organizationId, credential.getProvider(), credential.getModelId(),
                crypto.decrypt(credential.getEncryptedSecret()), prompt, tokens, "ratvic.worker.structured_extraction");
        BigDecimal estimatedCostUsd = estimateCostUsd(result.inputTokens(), result.outputTokens());
        jdbc.update("""
                INSERT INTO ai_usage_events
                    (organization_id, credential_id, provider, model_id, input_tokens, output_tokens, total_tokens,
                     estimated_cost_usd, gateway_route, fallback_used)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, organizationId, credential.getId(), credential.getProvider(), result.effectiveModel(),
                result.inputTokens() < 0 ? null : result.inputTokens(),
                result.outputTokens() < 0 ? null : result.outputTokens(),
                result.inputTokens() < 0 || result.outputTokens() < 0 ? null : result.inputTokens() + result.outputTokens(),
                estimatedCostUsd, result.route(), result.fallbackUsed());
        auditService.record(organizationId, null, "DOCUMENT_STRUCTURED_EXTRACTION_AI_COMPLETED",
                "AI_PROVIDER_CREDENTIAL", credential.getId().toString(), "SUCCESS", null,
                Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                        "inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                        "gatewayRoute", result.route(), "fallbackUsed", result.fallbackUsed(),
                        "traceId", result.traceId()));
        return Map.of("provider", credential.getProvider(), "model", result.effectiveModel(),
                "output", result.text(), "inputTokens", result.inputTokens(), "outputTokens", result.outputTokens(),
                "gatewayRoute", result.route(), "fallbackUsed", result.fallbackUsed(), "traceId", result.traceId());
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Map<String, Object> getGatewayPolicy(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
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

    @org.springframework.transaction.annotation.Transactional
    public Map<String, Object> updateGatewayPolicy(UUID userId, Map<String, Object> body) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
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
        auditService.record(orgId, userId, "AI_GATEWAY_POLICY_UPDATED", "AI_GATEWAY_POLICY",
                policy.getId().toString(), "SUCCESS", null,
                Map.of("routingMode", policy.getRoutingMode(), "dailyBudgetUsd", policy.getDailyBudgetUsd()));
        return getGatewayPolicy(userId);
    }

    private in.ratvic.domain.AiProviderCredentialEntity loadCredential(java.util.UUID userId) {
        var orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return repository.findByOrganizationId(orgId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "AI_PROVIDER_NOT_CONFIGURED",
                        "Configure a workspace BYOK provider before using AI."));
    }

    private ProviderResult invoke(String provider, String model, String key, String prompt, int maxTokens) {
        return invokeForOrganization(null, provider, model, key, prompt, maxTokens, "ratvic.ai.verify");
    }

    private ProviderResult invokeForOrganization(
            UUID orgId, String provider, String model, String key, String prompt, int maxTokens, String traceName) {
        AiGatewayPolicyEntity policy = orgId == null
                ? null
                : policyRepository.findByOrganizationId(orgId).orElse(null);

        if (orgId != null && policy != null) {
            enforceRateAndSpendLimits(orgId, policy);
        }

        boolean useLiteLlm = liteLlmClient.isEnabled()
                && (policy == null || "LITELLM_PROXY".equalsIgnoreCase(policy.getRoutingMode()));
        String route = useLiteLlm ? "LITELLM_PROXY" : "DIRECT_PROVIDER";
        String primaryModel = (policy != null && policy.getPreferredModel() != null && !policy.getPreferredModel().isBlank())
                ? policy.getPreferredModel().trim()
                : model;
        String effectiveModel = primaryModel;
        boolean fallbackUsed = false;

        try {
            JsonNode response;
            String parseProvider = provider;
            if (useLiteLlm && List.of("OPENAI", "GEMINI", "ANTHROPIC").contains(provider)) {
                try {
                    response = liteLlmClient.complete(provider, primaryModel, key, prompt, maxTokens);
                } catch (RestClientResponseException | ResourceAccessException primaryEx) {
                    boolean retryWithFallback = policy != null
                            && policy.isAllowFallbackModels()
                            && policy.getFallbackModel() != null
                            && !policy.getFallbackModel().isBlank()
                            && !policy.getFallbackModel().trim().equalsIgnoreCase(primaryModel)
                            && (!(primaryEx instanceof RestClientResponseException rce)
                                    || rce.getStatusCode().value() == 429
                                    || rce.getStatusCode().value() >= 500);
                    if (!retryWithFallback) {
                        throw primaryEx;
                    }
                    effectiveModel = policy.getFallbackModel().trim();
                    fallbackUsed = true;
                    response = liteLlmClient.complete(provider, effectiveModel, key, prompt, maxTokens);
                }
                parseProvider = "OPENAI"; // LiteLLM normalizes responses to OpenAI ChatCompletions format.
            } else {
                response = invokeDirectProvider(provider, primaryModel, key, prompt, maxTokens);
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
                        "The provider rejected this API key. Check the key and provider permissions.");
            }
            if (status == 429) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_PROVIDER_RATE_LIMITED",
                        "The provider rate limit or account quota was reached. Try again later.");
            }
            if (status >= 500) {
                throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_UNAVAILABLE",
                        "The AI provider is temporarily unavailable.");
            }
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_REQUEST_REJECTED",
                    "The AI provider rejected the request. Check the selected model and request settings.");
        } catch (ResourceAccessException ex) {
            throw new ApiException(HttpStatus.GATEWAY_TIMEOUT, "AI_PROVIDER_TIMEOUT",
                    "The AI provider did not respond within the allowed time.");
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            throw providerFailure();
        }
    }

    private JsonNode invokeDirectProvider(
            String provider, String model, String key, String prompt, int maxTokens) {
        return switch (provider) {
            case "OPENAI" -> openAi(model, key, prompt, maxTokens);
            case "GEMINI" -> gemini(model, key, prompt, maxTokens);
            case "ANTHROPIC" -> anthropic(model, key, prompt, maxTokens);
            case "OPENAI_COMPATIBLE" -> throw new ApiException(HttpStatus.NOT_IMPLEMENTED,
                    "AI_PROVIDER_NOT_SUPPORTED",
                    "OpenAI-compatible execution is disabled until endpoint allowlisting and SSRF protections are implemented.");
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AI_PROVIDER",
                    "The configured AI provider is not supported.");
        };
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
                    WHERE organization_id = ? AND created_at >= DATE_TRUNC('day', NOW() AT TIME ZONE 'UTC')
                    """, BigDecimal.class, orgId);
            if (spendToday != null && spendToday.compareTo(dailyBudget) >= 0) {
                throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "AI_GATEWAY_DAILY_BUDGET_EXCEEDED",
                        "Workspace AI daily spend limit ($" + dailyBudget.toPlainString() + ") reached.");
            }
        }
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
            case "OPENAI" -> response.path("choices").path(0).path("message").path("content").asText("");
            case "GEMINI" -> response.path("candidates").path(0).path("content").path("parts")
                    .path(0).path("text").asText("");
            case "ANTHROPIC" -> response.path("content").path(0).path("text").asText("");
            default -> "";
        };
    }

    private record ProviderResult(
            String text, int inputTokens, int outputTokens, String route, String effectiveModel,
            boolean fallbackUsed, String traceId) {}

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
    public Map<String, Object> getUsage(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        Map<String, Object> totals = jdbc.queryForMap("""
                SELECT COUNT(*) AS requests,
                       COUNT(total_tokens) AS measured_requests,
                       COALESCE(SUM(input_tokens), 0) AS input_tokens,
                       COALESCE(SUM(output_tokens), 0) AS output_tokens,
                       COALESCE(SUM(total_tokens), 0) AS total_tokens
                FROM ai_usage_events WHERE organization_id = ?
                """, orgId);
        List<Map<String, Object>> byProvider = jdbc.queryForList("""
                SELECT provider, model_id AS model, COUNT(*) AS requests,
                       COUNT(total_tokens) AS measured_requests,
                       COALESCE(SUM(input_tokens), 0) AS input_tokens,
                       COALESCE(SUM(output_tokens), 0) AS output_tokens,
                       COALESCE(SUM(total_tokens), 0) AS total_tokens
                FROM ai_usage_events WHERE organization_id = ?
                GROUP BY provider, model_id ORDER BY provider, model_id
                """, orgId);
        return Map.of("totals", totals, "byProvider", byProvider);
    }

    private ApiException providerFailure() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_INVALID_RESPONSE",
                "The AI provider returned an empty or unsupported response.");
    }
}