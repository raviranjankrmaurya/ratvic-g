// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.util.List;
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
            @Size(max = 120) String displayName,
            @Size(max = 160) String jobTitle,
            @Size(max = 40) String phoneNumber,
            @Size(max = 80) String timezone,
            @Size(max = 16) String preferredLanguage,
            @Size(max = 512) String avatarUrl
    ) {
        public UpdateProfileRequest(String fullName, String jobTitle, String avatarUrl) {
            this(fullName, null, jobTitle, null, null, null, avatarUrl);
        }
    }

    public record UserProfileResponse(
            UUID id,
            String email,
            String fullName,
            String displayName,
            String jobTitle,
            String phoneNumber,
            String timezone,
            String preferredLanguage,
            String avatarUrl,
            String role,
            String accountStatus,
            boolean emailVerified,
            boolean onboardingCompleted,
            boolean hasPassword,
            UUID organizationId,
            String organizationName,
            Instant lastLoginAt,
            Instant deletionRequestedAt,
            Instant deletionScheduledFor,
            List<OAuthAccountSummary> connectedAccounts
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
            this(
                    id,
                    email,
                    fullName,
                    null,
                    jobTitle,
                    null,
                    "Asia/Kolkata",
                    "en",
                    avatarUrl,
                    role,
                    accountStatus,
                    emailVerified,
                    onboardingCompleted,
                    false,
                    organizationId,
                    organizationName,
                    lastLoginAt,
                    null,
                    null,
                    List.of());
        }
    }

    public record OAuthAccountSummary(
            String provider,
            String email,
            String profileName,
            boolean emailVerified,
            Instant verifiedAt,
            Instant linkedAt
    ) {}

    public record ChangePasswordRequest(
            String currentPassword,
            @NotBlank(message = "New password is required")
            @Size(min = 10, max = 128, message = "Password must be at least 10 characters")
            String newPassword
    ) {}

    public record DeleteAccountRequest(
            String currentPassword,
            @NotBlank(message = "Confirmation email is required")
            String confirmationEmail,
            boolean acknowledgeRetention
    ) {}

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
            UserProfileResponse user
    ) {}
}
