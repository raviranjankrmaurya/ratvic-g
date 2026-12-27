// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.AiProviderCredentialEntity;
import in.ratvic.repository.AiProviderCredentialRepository;
import in.ratvic.security.ExternalUrlSecurityValidator;
import in.ratvic.web.exception.ApiException;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AiProviderCredentialService {
    public static final Map<String, String> DEFAULT_MODELS = Map.of(
            "OPENAI", "gpt-4.1-mini",
            "GEMINI", "gemini-2.5-flash",
            "ANTHROPIC", "claude-3-7-sonnet-latest",
            "OPENAI_COMPATIBLE", "default");

    public static final Map<String, List<String>> SUPPORTED_MODELS = Map.of(
            "OPENAI", List.of("gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o"),
            "GEMINI", List.of("gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"),
            "ANTHROPIC", List.of("claude-3-7-sonnet-latest", "claude-3-5-haiku-latest", "claude-sonnet-4-0"),
            "OPENAI_COMPATIBLE", List.of("default"));

    private static final Set<String> PROVIDERS = DEFAULT_MODELS.keySet();

    private final TenantContextService tenantContext;
    private final AiProviderCredentialRepository repository;
    private final AiCredentialCryptoService crypto;

    @Autowired(required = false)
    private AuditService auditService;

    @Autowired(required = false)
    private AdminSystemHealthService adminSystemHealthService;

    @Autowired(required = false)
    private JdbcTemplate jdbcTemplate;

    public AiProviderCredentialService(
            TenantContextService tenantContext,
            AiProviderCredentialRepository repository,
            AiCredentialCryptoService crypto) {
        this.tenantContext = tenantContext;
        this.repository = repository;
        this.crypto = crypto;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSettings(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return getSettingsView(orgId);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSettingsForOrganization(UUID organizationId) {
        if (organizationId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORGANIZATION_REQUIRED", "Organization ID is required.");
        }
        enableAdminOrgContext(organizationId);
        return getSettingsView(organizationId);
    }

    private Map<String, Object> getSettingsView(UUID orgId) {
        return repository.findByOrganizationId(orgId).map(this::safeView)
                .orElseGet(() -> Map.ofEntries(
                        Map.entry("organizationId", orgId),
                        Map.entry("mode", "NONE"),
                        Map.entry("configured", false),
                        Map.entry("status", "NOT_CONFIGURED"),
                        Map.entry("connectionState", "NOT_CONFIGURED"),
                        Map.entry("verified", false),
                        Map.entry("supportedProviders", List.of("OPENAI", "GEMINI", "ANTHROPIC", "OPENAI_COMPATIBLE")),
                        Map.entry("defaultModels", DEFAULT_MODELS),
                        Map.entry("supportedModels", SUPPORTED_MODELS)));
    }

    @Transactional
    public Map<String, Object> saveByok(UUID userId, String providerInput, String modelInput, String apiKeyInput) {
        return saveByok(userId, providerInput, modelInput, apiKeyInput, null, null, null);
    }

    @Transactional
    public Map<String, Object> saveByok(
            UUID userId,
            String providerInput,
            String modelInput,
            String apiKeyInput,
            String customEndpointInput,
            List<String> allowedFallbacks,
            Boolean isDefault) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return saveByokForOrganization(orgId, userId, providerInput, modelInput, apiKeyInput,
                customEndpointInput, allowedFallbacks, isDefault, null);
    }

    @Transactional
    public Map<String, Object> saveByokForOrganization(
            UUID orgId,
            UUID actorUserId,
            String providerInput,
            String modelInput,
            String apiKeyInput,
            String customEndpointInput,
            List<String> allowedFallbacks,
            Boolean isDefault,
            String ip) {
        if (orgId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORGANIZATION_REQUIRED", "Organization ID is required.");
        }
        enableAdminOrgContext(orgId);

        String provider = providerInput == null ? "" : providerInput.trim().toUpperCase(Locale.ROOT);
        if (!PROVIDERS.contains(provider)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AI_PROVIDER",
                    "Provider must be OPENAI, GEMINI, ANTHROPIC, or OPENAI_COMPATIBLE.");
        }
        String model = modelInput == null || modelInput.isBlank()
                ? DEFAULT_MODELS.get(provider) : modelInput.trim();
        if (model.length() > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_MODEL",
                    "Model ID must be 120 characters or fewer.");
        }

        String normalizedEndpoint = null;
        if ("OPENAI_COMPATIBLE".equals(provider)) {
            boolean prodEnv = adminSystemHealthService != null && adminSystemHealthService.isProductionEnvironment();
            normalizedEndpoint = ExternalUrlSecurityValidator.validatePublicUrl(customEndpointInput, prodEnv, false)
                    .toString().replaceAll("/+$", "");
        } else if (StringUtils.hasText(customEndpointInput)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNEXPECTED_PROVIDER_ENDPOINT",
                    "Custom endpoint URL is only supported for OPENAI_COMPATIBLE providers.");
        }

        AiProviderCredentialEntity entity = repository.findByOrganizationId(orgId)
                .orElseGet(AiProviderCredentialEntity::new);
        boolean isNew = entity.getId() == null;

        String apiKey = apiKeyInput == null ? "" : apiKeyInput.trim();
        boolean keyProvided = StringUtils.hasText(apiKey);
        if (isNew && !keyProvided) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROVIDER_CREDENTIAL",
                    "Enter a valid provider API key before saving.");
        }
        if (keyProvided) {
            if (apiKey.length() < 12 || apiKey.length() > 4096 || apiKey.chars().anyMatch(Character::isWhitespace)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROVIDER_CREDENTIAL",
                        "Enter a valid provider API key without whitespace.");
            }
            // Encrypt before persistence. If master key is absent/malformed, this fails closed.
            entity.setEncryptedSecret(crypto.encrypt(apiKey));
            entity.setKeyFingerprint(crypto.fingerprint(apiKey));
        }

        boolean configChanged = isNew || keyProvided
                || !provider.equals(entity.getProvider())
                || !model.equals(entity.getModelId())
                || !Objects.equals(normalizedEndpoint, entity.getCustomEndpoint());

        entity.setOrganizationId(orgId);
        entity.setProvider(provider);
        entity.setModelId(model);
        entity.setCustomEndpoint(normalizedEndpoint);
        if (isDefault != null) {
            entity.setDefault(isDefault);
        }
        if (allowedFallbacks != null) {
            List<String> cleanFallbacks = allowedFallbacks.stream()
                    .filter(StringUtils::hasText)
                    .map(s -> s.trim().toUpperCase(Locale.ROOT))
                    .filter(PROVIDERS::contains)
                    .filter(p -> !p.equals(provider))
                    .distinct()
                    .toList();
            entity.setAllowedFallbackProviders(String.join(",", cleanFallbacks));
        }
        if (configChanged) {
            entity.setStatus("STORED_UNVERIFIED");
            entity.setLastVerificationError(null);
        }

        entity = repository.save(entity);
        if (auditService != null) {
            auditService.record(orgId, actorUserId, "AI_PROVIDER_CREDENTIAL_SAVED", "AI_PROVIDER_CREDENTIAL",
                    entity.getId().toString(), "SUCCESS", ip,
                    Map.of("provider", provider, "model", model, "fingerprint", entity.getKeyFingerprint(),
                            "customEndpoint", normalizedEndpoint == null ? "" : normalizedEndpoint));
        }
        return safeView(entity);
    }

    @Transactional
    public Map<String, Object> deleteSettings(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return deleteSettingsForOrganization(orgId, userId, null);
    }

    @Transactional
    public Map<String, Object> deleteSettingsForOrganization(UUID orgId, UUID actorUserId, String ip) {
        if (orgId == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ORGANIZATION_REQUIRED", "Organization ID is required.");
        }
        enableAdminOrgContext(orgId);
        Optional<AiProviderCredentialEntity> existing = repository.findByOrganizationId(orgId);
        repository.deleteByOrganizationId(orgId);
        if (existing.isPresent() && auditService != null) {
            auditService.record(orgId, actorUserId, "AI_PROVIDER_CREDENTIAL_DELETED", "AI_PROVIDER_CREDENTIAL",
                    existing.get().getId().toString(), "SUCCESS", ip,
                    Map.of("provider", existing.get().getProvider(), "model", existing.get().getModelId()));
        }
        return Map.ofEntries(
                Map.entry("organizationId", orgId),
                Map.entry("mode", "NONE"),
                Map.entry("configured", false),
                Map.entry("status", "NOT_CONFIGURED"),
                Map.entry("connectionState", "NOT_CONFIGURED"),
                Map.entry("verified", false),
                Map.entry("supportedProviders", List.of("OPENAI", "GEMINI", "ANTHROPIC", "OPENAI_COMPATIBLE")),
                Map.entry("defaultModels", DEFAULT_MODELS),
                Map.entry("supportedModels", SUPPORTED_MODELS));
    }

    private void enableAdminOrgContext(UUID orgId) {
        if (jdbcTemplate != null) {
            jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
            jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgId.toString());
        }
    }

    public Map<String, Object> safeView(AiProviderCredentialEntity entity) {
        String state = switch (entity.getStatus()) {
            case "ACTIVE", "VERIFIED" -> "VERIFIED";
            case "INVALID" -> "INVALID";
            case "EXPIRED" -> "EXPIRED";
            case "VERIFICATION_FAILED", "ERROR" -> "VERIFICATION_FAILED";
            case "STORED_UNVERIFIED", "CONFIGURED" -> "CONFIGURED";
            default -> "CONFIGURED";
        };
        List<String> fallbackList = StringUtils.hasText(entity.getAllowedFallbackProviders())
                ? Arrays.stream(entity.getAllowedFallbackProviders().split(","))
                        .map(String::trim)
                        .filter(StringUtils::hasText)
                        .toList()
                : List.of();
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("organizationId", entity.getOrganizationId());
        map.put("mode", "BYOK");
        map.put("configured", true);
        map.put("provider", entity.getProvider());
        map.put("model", entity.getModelId());
        map.put("customEndpoint", entity.getCustomEndpoint() == null ? "" : entity.getCustomEndpoint());
        map.put("status", entity.getStatus());
        map.put("connectionState", state);
        map.put("verified", "VERIFIED".equals(state));
        map.put("keyFingerprint", entity.getKeyFingerprint());
        map.put("lastVerifiedAt", entity.getLastVerifiedAt());
        map.put("lastVerificationError", entity.getLastVerificationError());
        map.put("isDefault", entity.isDefault());
        map.put("allowedFallbackProviders", fallbackList);
        map.put("supportedProviders", List.of("OPENAI", "GEMINI", "ANTHROPIC", "OPENAI_COMPATIBLE"));
        map.put("defaultModels", DEFAULT_MODELS);
        map.put("supportedModels", SUPPORTED_MODELS);
        map.put("createdAt", entity.getCreatedAt());
        map.put("updatedAt", entity.getUpdatedAt());
        return map;
    }
}
