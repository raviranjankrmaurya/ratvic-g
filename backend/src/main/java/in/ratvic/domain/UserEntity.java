// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "users")
public class UserEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 255)
    private String email;

    @Column(name = "password_hash", length = 255)
    private String passwordHash;

    @Column(name = "full_name", nullable = false, length = 160)
    private String fullName;

    @Column(name = "job_title", length = 160)
    private String jobTitle;

    @Column(name = "avatar_url", length = 512)
    private String avatarUrl;

    @Column(nullable = false, length = 40)
    private String role = "MEMBER";

    @Column(name = "account_status", nullable = false, length = 40)
    private String accountStatus = "PENDING_VERIFICATION";

    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified = false;

    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @Column(name = "onboarding_completed", nullable = false)
    private boolean onboardingCompleted = false;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    @Column(name = "totp_enabled", nullable = false)
    private boolean totpEnabled = false;

    @Column(name = "totp_secret_encrypted", columnDefinition = "TEXT")
    private String totpSecretEncrypted;

    @Column(name = "totp_pending_secret_encrypted", columnDefinition = "TEXT")
    private String totpPendingSecretEncrypted;

    @Column(name = "totp_pending_created_at")
    private Instant totpPendingCreatedAt;

    @Column(name = "totp_enabled_at")
    private Instant totpEnabledAt;

    @Column(name = "totp_last_verified_step")
    private Long totpLastVerifiedStep;

    @Column(name = "totp_failed_attempts", nullable = false)
    private int totpFailedAttempts = 0;

    @Column(name = "totp_locked_until")
    private Instant totpLockedUntil;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }
    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }
    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public String getAccountStatus() { return accountStatus; }
    public void setAccountStatus(String accountStatus) { this.accountStatus = accountStatus; }
    public boolean isEmailVerified() { return emailVerified; }
    public void setEmailVerified(boolean emailVerified) { this.emailVerified = emailVerified; }
    public Instant getEmailVerifiedAt() { return emailVerifiedAt; }
    public void setEmailVerifiedAt(Instant emailVerifiedAt) { this.emailVerifiedAt = emailVerifiedAt; }
    public boolean isOnboardingCompleted() { return onboardingCompleted; }
    public void setOnboardingCompleted(boolean onboardingCompleted) { this.onboardingCompleted = onboardingCompleted; }
    public Instant getLastLoginAt() { return lastLoginAt; }
    public void setLastLoginAt(Instant lastLoginAt) { this.lastLoginAt = lastLoginAt; }
    public boolean isTotpEnabled() { return totpEnabled; }
    public void setTotpEnabled(boolean totpEnabled) { this.totpEnabled = totpEnabled; }
    public String getTotpSecretEncrypted() { return totpSecretEncrypted; }
    public void setTotpSecretEncrypted(String totpSecretEncrypted) { this.totpSecretEncrypted = totpSecretEncrypted; }
    public String getTotpPendingSecretEncrypted() { return totpPendingSecretEncrypted; }
    public void setTotpPendingSecretEncrypted(String totpPendingSecretEncrypted) { this.totpPendingSecretEncrypted = totpPendingSecretEncrypted; }
    public Instant getTotpPendingCreatedAt() { return totpPendingCreatedAt; }
    public void setTotpPendingCreatedAt(Instant totpPendingCreatedAt) { this.totpPendingCreatedAt = totpPendingCreatedAt; }
    public Instant getTotpEnabledAt() { return totpEnabledAt; }
    public void setTotpEnabledAt(Instant totpEnabledAt) { this.totpEnabledAt = totpEnabledAt; }
    public Long getTotpLastVerifiedStep() { return totpLastVerifiedStep; }
    public void setTotpLastVerifiedStep(Long totpLastVerifiedStep) { this.totpLastVerifiedStep = totpLastVerifiedStep; }
    public int getTotpFailedAttempts() { return totpFailedAttempts; }
    public void setTotpFailedAttempts(int totpFailedAttempts) { this.totpFailedAttempts = totpFailedAttempts; }
    public Instant getTotpLockedUntil() { return totpLockedUntil; }
    public void setTotpLockedUntil(Instant totpLockedUntil) { this.totpLockedUntil = totpLockedUntil; }
    public Instant getCreatedAt() { return createdAt; }
    public void setCreatedAt(Instant createdAt) { this.createdAt = createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
