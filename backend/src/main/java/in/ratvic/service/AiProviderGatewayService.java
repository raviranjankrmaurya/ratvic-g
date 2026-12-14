package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import in.ratvic.web.exception.ApiException;
import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import java.util.List;
import java.util.Map;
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
    private final RestClient client;

    public AiProviderGatewayService(AiCredentialCryptoService crypto, TenantContextService tenantContext,
            in.ratvic.repository.AiProviderCredentialRepository repository) {
        this.crypto = crypto;
        this.tenantContext = tenantContext;
        this.repository = repository;
        var httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        var requestFactory = new org.springframework.http.client.JdkClientHttpRequestFactory(httpClient);
        requestFactory.setReadTimeout(Duration.ofSeconds(25));
        this.client = RestClient.builder().requestFactory(requestFactory).build();
    }

    @org.springframework.transaction.annotation.Transactional
    public Map<String, Object> verify(java.util.UUID userId) {
        var credential = loadCredential(userId);
        String response = invoke(credential.getProvider(), credential.getModelId(),
                crypto.decrypt(credential.getEncryptedSecret()),
                "Reply with exactly: RATVIC connection verified.", 16);
        if (response.isBlank()) throw providerFailure();
        credential.setStatus("ACTIVE");
        repository.save(credential);
        return Map.of("provider", credential.getProvider(), "model", credential.getModelId(),
                "status", "ACTIVE", "verified", true);
    }

    @org.springframework.transaction.annotation.Transactional(readOnly = true)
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
        String result = invoke(credential.getProvider(), credential.getModelId(),
                crypto.decrypt(credential.getEncryptedSecret()), prompt, tokens);
        return Map.of("provider", credential.getProvider(), "model", credential.getModelId(),
                "status", "COMPLETED", "output", result);
    }

    private in.ratvic.domain.AiProviderCredentialEntity loadCredential(java.util.UUID userId) {
        var orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return repository.findByOrganizationId(orgId).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "AI_PROVIDER_NOT_CONFIGURED",
                        "Configure a workspace BYOK provider before using AI."));
    }

    private String invoke(String provider, String model, String key, String prompt, int maxTokens) {
        try {
            JsonNode response = switch (provider) {
                case "OPENAI" -> openAi(model, key, prompt, maxTokens);
                case "GEMINI" -> gemini(model, key, prompt, maxTokens);
                case "ANTHROPIC" -> anthropic(model, key, prompt, maxTokens);
                case "OPENAI_COMPATIBLE" -> throw new ApiException(HttpStatus.NOT_IMPLEMENTED,
                        "AI_PROVIDER_NOT_SUPPORTED",
                        "OpenAI-compatible execution is disabled until endpoint allowlisting and SSRF protections are implemented.");
                default -> throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AI_PROVIDER",
                        "The configured AI provider is not supported.");
            };
            String text = extractText(provider, response);
            if (text.isBlank()) throw providerFailure();
            return text.length() > 60_000 ? text.substring(0, 60_000) : text;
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

    private ApiException providerFailure() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "AI_PROVIDER_INVALID_RESPONSE",
                "The AI provider returned an empty or unsupported response.");
    }
}