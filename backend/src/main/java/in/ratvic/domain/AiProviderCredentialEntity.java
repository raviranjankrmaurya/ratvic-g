// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "ai_provider_credentials", uniqueConstraints = {
        @UniqueConstraint(name = "uk_ai_provider_credentials_org", columnNames = "organization_id")
})
public class AiProviderCredentialEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false, unique = true)
    private UUID organizationId;

    @Column(nullable = false, length = 40)
    private String provider;

    @Column(name = "model_id", nullable = false, length = 120)
    private String modelId;

    @JsonIgnore
    @Column(name = "encrypted_secret", nullable = false, columnDefinition = "text")
    private String encryptedSecret;

    @Column(name = "key_fingerprint", nullable = false, length = 16)
    private String keyFingerprint;

    @Column(nullable = false, length = 40)
    private String status = "STORED_UNVERIFIED";

    @Column(name = "custom_endpoint", length = 500)
    private String customEndpoint;

    @Column(name = "last_verified_at")
    private Instant lastVerifiedAt;

    @Column(name = "last_verification_error", length = 500)
    private String lastVerificationError;

    @Column(name = "is_default", nullable = false)
    private boolean isDefault = true;

    @Column(name = "allowed_fallback_providers", nullable = false, length = 200)
    private String allowedFallbackProviders = "";

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public String getModelId() { return modelId; }
    public void setModelId(String modelId) { this.modelId = modelId; }
    public String getEncryptedSecret() { return encryptedSecret; }
    public void setEncryptedSecret(String encryptedSecret) { this.encryptedSecret = encryptedSecret; }
    public String getKeyFingerprint() { return keyFingerprint; }
    public void setKeyFingerprint(String keyFingerprint) { this.keyFingerprint = keyFingerprint; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getCustomEndpoint() { return customEndpoint; }
    public void setCustomEndpoint(String customEndpoint) { this.customEndpoint = customEndpoint; }
    public Instant getLastVerifiedAt() { return lastVerifiedAt; }
    public void setLastVerifiedAt(Instant lastVerifiedAt) { this.lastVerifiedAt = lastVerifiedAt; }
    public String getLastVerificationError() { return lastVerificationError; }
    public void setLastVerificationError(String lastVerificationError) { this.lastVerificationError = lastVerificationError; }
    public boolean isDefault() { return isDefault; }
    public void setDefault(boolean aDefault) { isDefault = aDefault; }
    public String getAllowedFallbackProviders() { return allowedFallbackProviders; }
    public void setAllowedFallbackProviders(String allowedFallbackProviders) {
        this.allowedFallbackProviders = allowedFallbackProviders == null ? "" : allowedFallbackProviders;
    }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
