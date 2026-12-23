// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.AiProviderCredentialEntity;
import in.ratvic.repository.AiProviderCredentialRepository;
import in.ratvic.web.exception.ApiException;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiProviderCredentialService {
    private static final Map<String, String> DEFAULT_MODELS = Map.of(
            "OPENAI", "gpt-4.1-mini",
            "GEMINI", "gemini-2.5-flash",
            "ANTHROPIC", "claude-3-7-sonnet-latest",
            "OPENAI_COMPATIBLE", "default");
    private static final Set<String> PROVIDERS = DEFAULT_MODELS.keySet();

    private final TenantContextService tenantContext;
    private final AiProviderCredentialRepository repository;
    private final AiCredentialCryptoService crypto;

    public AiProviderCredentialService(TenantContextService tenantContext,
            AiProviderCredentialRepository repository, AiCredentialCryptoService crypto) {
        this.tenantContext = tenantContext;
        this.repository = repository;
        this.crypto = crypto;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getSettings(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        return repository.findByOrganizationId(orgId).map(this::safeView)
                .orElseGet(() -> Map.of(
                        "mode", "NONE",
                        "configured", false,
                        "status", "NOT_CONFIGURED",
                        "connectionState", "NOT_CONFIGURED",
                        "defaultModels", DEFAULT_MODELS));
    }

    @Transactional
    public Map<String, Object> saveByok(UUID userId, String providerInput, String modelInput, String apiKeyInput) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        String provider = providerInput == null ? "" : providerInput.trim().toUpperCase(Locale.ROOT);
        if (!PROVIDERS.contains(provider)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_AI_PROVIDER",
                    "Provider must be OPENAI, GEMINI, ANTHROPIC, or OPENAI_COMPATIBLE.");
        }
        String model = modelInput == null || modelInput.isBlank()
                ? DEFAULT_MODELS.get(provider) : modelInput.trim();
        if (model.length() > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AI_MODEL", "Model ID must be 120 characters or fewer.");
        }
        String apiKey = apiKeyInput == null ? "" : apiKeyInput.trim();
        if (apiKey.length() < 12 || apiKey.length() > 4096 || apiKey.chars().anyMatch(Character::isWhitespace)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PROVIDER_CREDENTIAL",
                    "Enter a valid provider API key without whitespace.");
        }

        // Encrypt before persistence. If the master key is absent/malformed, this fails closed.
        String encrypted = crypto.encrypt(apiKey);
        AiProviderCredentialEntity entity = repository.findByOrganizationId(orgId)
                .orElseGet(AiProviderCredentialEntity::new);
        entity.setOrganizationId(orgId);
        entity.setProvider(provider);
        entity.setModelId(model);
        entity.setEncryptedSecret(encrypted);
        entity.setKeyFingerprint(crypto.fingerprint(apiKey));
        entity.setStatus("STORED_UNVERIFIED");
        repository.save(entity);
        return safeView(entity);
    }

    @Transactional
    public Map<String, Object> deleteSettings(UUID userId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        tenantContext.requireOrgAdminOrOwner(orgId, userId);
        repository.deleteByOrganizationId(orgId);
        return Map.of("mode", "NONE", "configured", false);
    }

    private Map<String, Object> safeView(AiProviderCredentialEntity entity) {
        String state = switch (entity.getStatus()) {
            case "ACTIVE" -> "CONNECTED";
            case "INVALID" -> "ERROR";
            case "STORED_UNVERIFIED" -> "CONFIGURED";
            default -> "CONFIGURED";
        };
        return Map.ofEntries(
                Map.entry("mode", "BYOK"),
                Map.entry("configured", true),
                Map.entry("provider", entity.getProvider()),
                Map.entry("model", entity.getModelId()),
                Map.entry("status", entity.getStatus()),
                Map.entry("connectionState", state),
                Map.entry("keyFingerprint", entity.getKeyFingerprint()),
                Map.entry("defaultModels", DEFAULT_MODELS),
                Map.entry("createdAt", entity.getCreatedAt()),
                Map.entry("updatedAt", entity.getUpdatedAt()));
    }
}
