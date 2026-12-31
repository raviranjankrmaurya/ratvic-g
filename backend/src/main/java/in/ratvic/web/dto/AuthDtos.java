// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record SignUpRequest(
            @NotBlank(message = "Full name is required")
            @Size(min = 2, max = 120)
            String fullName,

            @NotBlank(message = "Work email is required")
            String email,

            @NotBlank(message = "Password is required")
            @Size(min = 10, max = 128, message = "Password must be at least 10 characters")
            String password,

            @Size(max = 160)
            String companyName,

            @Size(max = 160)
            String jobTitle
    ) {}

    public record LoginRequest(
            @NotBlank(message = "Work email is required") String email,
            @NotBlank(message = "Password is required") String password
    ) {}

    public record VerifyOtpRequest(
            @NotBlank(message = "Work email is required") String email,
            @NotBlank @Pattern(regexp = "^[0-9]{6}$", message = "Enter the 6-digit verification code") String otpCode
    ) {}

    public record ResendOtpRequest(
            @NotBlank(message = "Work email is required") String email
    ) {}

    public record VerifyEmailTokenRequest(
            @NotBlank String token
    ) {}

    public record ForgotPasswordRequest(
            @NotBlank(message = "Work email is required") String email
    ) {}

    public record ResetPasswordRequest(
            String token,
            String email,
            @Pattern(regexp = "^([0-9]{6})?$", message = "Enter the 6-digit recovery code") String otpCode,
            @NotBlank(message = "New password is required")
            @Size(min = 10, max = 128, message = "Password must be at least 10 characters")
            String newPassword
    ) {}

    public record RequestEmailChangeRequest(
            @NotBlank(message = "New permanent email is required")
            String newEmail
    ) {}

    public record ConfirmEmailChangeRequest(
            String token,
            @Pattern(regexp = "^([0-9]{6})?$", message = "Enter the 6-digit verification code") String otpCode
    ) {}

    public record DisposableEmailRemediationRequest(
            @NotBlank(message = "Current email is required")
            String currentEmail,
            @NotBlank(message = "Password is required")
            String password,
            @NotBlank(message = "New permanent email is required")
            String newEmail
    ) {}

    public record DisposableEmailConfirmRequest(
            @NotBlank(message = "Current email is required")
            String currentEmail,
            @NotBlank(message = "New permanent email is required")
            String newEmail,
            @NotBlank(message = "Verification code is required")
            @Pattern(regexp = "^[0-9]{6}$", message = "Enter the 6-digit verification code")
            String otpCode
    ) {}

    public record UpdateProfileRequest(
            @NotBlank(message = "Full name is required") @Size(min = 2, max = 120) String fullName,
            @Size(max = 160) String jobTitle,
            @Size(max = 512) String avatarUrl
    ) {}

    public record UserProfileResponse(
            UUID id,
            String email,
            String fullName,
            String jobTitle,
            String avatarUrl,
            String role,
            String accountStatus,
            boolean emailVerified,
            boolean onboardingCompleted,
            UUID organizationId,
            String organizationName,
            Instant lastLoginAt,
            boolean totpEnabled,
            int remainingRecoveryCodes,
            boolean passwordConfigured
    ) {
        public UserProfileResponse(
                UUID id,
                String email,
                String fullName,
                String jobTitle,
                String avatarUrl,
                String role,
                String accountStatus,
                boolean emailVerified,
                boolean onboardingCompleted,
                UUID organizationId,
                String organizationName,
                Instant lastLoginAt) {
            this(id, email, fullName, jobTitle, avatarUrl, role, accountStatus,
                    emailVerified, onboardingCompleted, organizationId, organizationName,
                    lastLoginAt, false, 0, true);
        }
    }

    public record ActiveSessionResponse(
            UUID id,
            UUID familyId,
            String userAgent,
            String ipAddress,
            Instant createdAt,
            Instant expiresAt,
            boolean current
    ) {
        public ActiveSessionResponse(
                UUID id,
                UUID familyId,
                String userAgent,
                String ipAddress,
                Instant createdAt,
                Instant expiresAt) {
            this(id, familyId, userAgent, ipAddress, createdAt, expiresAt, false);
        }
    }

    public record AuthMessageResponse(
            String status,
            String message,
            UserProfileResponse user,
            boolean mfaRequired,
            String challengeToken
    ) {
        public AuthMessageResponse(String status, String message, UserProfileResponse user) {
            this(status, message, user, false, null);
        }
    }

    public record VerifyTotpLoginRequest(
            String challengeToken,
            String code,
            String recoveryCode
    ) {}

    public record MfaChallengeStatusResponse(
            boolean pending,
            String loginMethod,
            Instant expiresAt
    ) {}

    public record TotpConfirmRequest(
            @NotBlank(message = "Enter the 6-digit authenticator code")
            @Pattern(regexp = "^[0-9]{6}$", message = "Enter a 6-digit authenticator code")
            String code
    ) {}

    public record TotpManageRequest(
            String currentPassword,
            String code,
            String recoveryCode
    ) {}

    public record TotpStatusResponse(
            boolean enabled,
            Instant enabledAt,
            boolean pendingSetup,
            int remainingRecoveryCodes,
            Instant lockedUntil,
            boolean passwordConfigured
    ) {}

    public record TotpSetupResponse(
            String qrCodeDataUri,
            String manualKey,
            String issuer,
            String accountLabel,
            int expiresInMinutes
    ) {}

    public record TotpEnableResponse(
            boolean enabled,
            java.util.List<String> recoveryCodes
    ) {}

    public record TotpRecoveryCodesResponse(
            java.util.List<String> recoveryCodes
    ) {}
}
