// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.CookieUtil;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AuthService;
import in.ratvic.service.AvatarStorageService;
import in.ratvic.service.TotpService;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final CookieUtil cookieUtil;
    private final AvatarStorageService avatarStorageService;
    private final TotpService totpService;

    public AuthController(
            AuthService authService,
            CookieUtil cookieUtil,
            AvatarStorageService avatarStorageService,
            TotpService totpService) {
        this.authService = authService;
        this.cookieUtil = cookieUtil;
        this.avatarStorageService = avatarStorageService;
        this.totpService = totpService;
    }

    @PostMapping("/signup")
    public ResponseEntity<AuthMessageResponse> signUp(
            @Valid @RequestBody SignUpRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(authService.signUp(request, resolveIp(httpRequest)));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthMessageResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        AuthService.LoginOutcome outcome = authService.loginWithMfaSupport(
                request,
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        if (outcome.mfaRequired()) {
            cookieUtil.clearAuthCookies(httpRequest, httpResponse);
            cookieUtil.setMfaChallengeCookie(httpRequest, httpResponse, outcome.mfaChallengeToken());
            return ResponseEntity.ok(new AuthMessageResponse(
                    "MFA_REQUIRED",
                    "Enter the 6-digit code from your authenticator app or a recovery code.",
                    null,
                    true,
                    outcome.mfaChallengeToken()));
        }
        cookieUtil.clearMfaChallengeCookie(httpRequest, httpResponse);
        AuthService.TokenPair pair = outcome.tokenPair();
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse("AUTHENTICATED", "Logged in successfully.", pair.user()));
    }

    @GetMapping("/mfa-challenge")
    public ResponseEntity<MfaChallengeStatusResponse> mfaChallengeStatus(HttpServletRequest httpRequest) {
        String rawChallenge = cookieUtil.extractCookie(httpRequest, CookieUtil.MFA_CHALLENGE_COOKIE).orElse(null);
        return ResponseEntity.ok(totpService.inspectLoginChallenge(rawChallenge));
    }

    @PostMapping("/mfa-challenge/cancel")
    public ResponseEntity<AuthMessageResponse> cancelMfaChallenge(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String rawChallenge = cookieUtil.extractCookie(httpRequest, CookieUtil.MFA_CHALLENGE_COOKIE).orElse(null);
        totpService.cancelLoginChallenge(rawChallenge);
        cookieUtil.clearMfaChallengeCookie(httpRequest, httpResponse);
        return ResponseEntity.ok(new AuthMessageResponse("MFA_CHALLENGE_CANCELLED", "Two-factor challenge cancelled.", null));
    }

    @PostMapping("/verify-totp")
    public ResponseEntity<AuthMessageResponse> verifyTotpLogin(
            @Valid @RequestBody VerifyTotpLoginRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String resolvedChallenge = org.springframework.util.StringUtils.hasText(request.challengeToken())
                ? request.challengeToken()
                : cookieUtil.extractCookie(httpRequest, CookieUtil.MFA_CHALLENGE_COOKIE).orElse(null);
        AuthService.TokenPair pair = authService.completeTotpLogin(
                new VerifyTotpLoginRequest(resolvedChallenge, request.code(), request.recoveryCode()),
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        cookieUtil.clearMfaChallengeCookie(httpRequest, httpResponse);
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse(
                "AUTHENTICATED",
                "Two-factor authentication verified.",
                pair.user()));
    }

    @GetMapping("/totp/status")
    public ResponseEntity<TotpStatusResponse> totpStatus(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(totpService.getStatus(principal.getUserId()));
    }

    @PostMapping("/totp/setup")
    public ResponseEntity<TotpSetupResponse> totpSetup(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(totpService.initiateEnrollment(principal.getUserId(), resolveIp(httpRequest)));
    }

    @PostMapping("/totp/confirm")
    public ResponseEntity<TotpEnableResponse> totpConfirm(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody TotpConfirmRequest request,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(totpService.confirmEnrollment(
                principal.getUserId(), request.code(), resolveIp(httpRequest)));
    }

    @PostMapping("/totp/recovery-codes/regenerate")
    public ResponseEntity<TotpRecoveryCodesResponse> totpRegenerateRecoveryCodes(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody TotpManageRequest request,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(new TotpRecoveryCodesResponse(
                totpService.regenerateRecoveryCodes(principal.getUserId(), request, resolveIp(httpRequest))));
    }

    @PostMapping("/totp/disable")
    public ResponseEntity<AuthMessageResponse> totpDisable(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody TotpManageRequest request,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        totpService.disableTotp(principal.getUserId(), request, resolveIp(httpRequest));
        return ResponseEntity.ok(new AuthMessageResponse(
                "TOTP_DISABLED",
                "Two-factor authentication has been disabled.",
                authService.getProfile(principal.getUserId())));
    }

    @PostMapping("/verify-otp")
    public ResponseEntity<AuthMessageResponse> verifyOtp(
            @Valid @RequestBody VerifyOtpRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        AuthService.TokenPair pair = authService.verifyOtp(
                request,
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse("VERIFIED", "Email verified successfully.", pair.user()));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<AuthMessageResponse> verifyEmail(
            @Valid @RequestBody VerifyEmailTokenRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        AuthService.TokenPair pair = authService.verifyEmailByToken(
                request,
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse("VERIFIED", "Email verified successfully.", pair.user()));
    }

    @PostMapping("/resend-otp")
    public ResponseEntity<AuthMessageResponse> resendOtp(
            @Valid @RequestBody ResendOtpRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(authService.resendOtp(request, resolveIp(httpRequest)));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<AuthMessageResponse> forgotPassword(
            @Valid @RequestBody ForgotPasswordRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(authService.forgotPassword(request, resolveIp(httpRequest)));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<AuthMessageResponse> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(authService.resetPassword(request, resolveIp(httpRequest)));
    }

    @PostMapping("/change-email")
    public ResponseEntity<AuthMessageResponse> requestEmailChange(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody RequestEmailChangeRequest request,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(authService.requestEmailChange(principal.getUserId(), request, resolveIp(httpRequest)));
    }

    @PostMapping("/confirm-email-change")
    public ResponseEntity<AuthMessageResponse> confirmEmailChange(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody ConfirmEmailChangeRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        AuthService.TokenPair pair = authService.confirmEmailChange(
                principal.getUserId(),
                request,
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse("EMAIL_CHANGED", "Account email updated and verified.", pair.user()));
    }

    @PostMapping("/remediate-disposable-email/request")
    public ResponseEntity<AuthMessageResponse> requestDisposableEmailRemediation(
            @Valid @RequestBody DisposableEmailRemediationRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.ok(authService.requestDisposableEmailRemediation(request, resolveIp(httpRequest)));
    }

    @PostMapping("/remediate-disposable-email/confirm")
    public ResponseEntity<AuthMessageResponse> confirmDisposableEmailRemediation(
            @Valid @RequestBody DisposableEmailConfirmRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        AuthService.TokenPair pair = authService.confirmDisposableEmailRemediation(
                request,
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse(
                "DISPOSABLE_EMAIL_REMEDIATED",
                "Permanent email verified and account access restored.",
                pair.user()));
    }

    @PostMapping("/refresh")
    public ResponseEntity<AuthMessageResponse> refresh(
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String rawRefresh = cookieUtil.extractCookie(httpRequest, CookieUtil.REFRESH_COOKIE).orElse(null);
        AuthService.TokenPair pair = authService.refreshSession(
                rawRefresh,
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse("REFRESHED", "Session refreshed.", pair.user()));
    }

    @PostMapping("/logout")
    public ResponseEntity<AuthMessageResponse> logout(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String rawRefresh = cookieUtil.extractCookie(httpRequest, CookieUtil.REFRESH_COOKIE).orElse(null);
        authService.logout(rawRefresh, principal != null ? principal.getUserId() : null, resolveIp(httpRequest));
        cookieUtil.clearAuthCookies(httpRequest, httpResponse);
        return ResponseEntity.ok(new AuthMessageResponse("LOGGED_OUT", "Logged out.", null));
    }

    @GetMapping("/me")
    public ResponseEntity<UserProfileResponse> me(@AuthenticationPrincipal RatvicUserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(authService.getProfile(principal.getUserId()));
    }

    @PatchMapping("/me")
    public ResponseEntity<UserProfileResponse> updateMe(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody UpdateProfileRequest request,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(authService.updateProfile(
                principal.getUserId(), request, resolveIp(httpRequest)));
    }

    @PostMapping(value = "/me/avatar", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<UserProfileResponse> uploadMyAvatar(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @RequestParam("file") MultipartFile file,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(avatarStorageService.uploadAvatar(
                principal.getUserId(), file, resolveIp(httpRequest)));
    }

    @DeleteMapping("/me/avatar")
    public ResponseEntity<UserProfileResponse> deleteMyAvatar(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(avatarStorageService.deleteAvatar(
                principal.getUserId(), resolveIp(httpRequest)));
    }

    @GetMapping("/avatar/{userId}/{fileName}")
    public ResponseEntity<byte[]> getAvatar(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID userId,
            @PathVariable String fileName) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        AvatarStorageService.AvatarPayload payload = avatarStorageService.getAvatar(
                principal.getUserId(), principal.getRole(), userId, fileName);
        return ResponseEntity.ok()
                .contentType(payload.mediaType())
                .cacheControl(CacheControl.noCache().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(payload.fileName()).build().toString())
                .body(payload.bytes());
    }

    @GetMapping("/sessions")
    public ResponseEntity<java.util.List<ActiveSessionResponse>> sessions(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @CookieValue(name = CookieUtil.REFRESH_COOKIE, required = false) String refreshCookie) {
        return ResponseEntity.ok(authService.listActiveSessions(principal.getUserId(), refreshCookie));
    }

    @GetMapping("/sessions/summary")
    public ResponseEntity<java.util.Map<String, Object>> sessionsSummary(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @CookieValue(name = CookieUtil.REFRESH_COOKIE, required = false) String refreshCookie) {
        return ResponseEntity.ok(authService.summarizeActiveSessions(principal.getUserId(), refreshCookie));
    }

    @PostMapping("/sessions/revoke-others")
    public ResponseEntity<java.util.Map<String, Object>> revokeOtherSessions(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @CookieValue(name = CookieUtil.REFRESH_COOKIE, required = false) String refreshCookie,
            HttpServletRequest httpRequest) {
        int revoked = authService.revokeOtherSessions(principal.getUserId(), refreshCookie, resolveIp(httpRequest));
        return ResponseEntity.ok(java.util.Map.of("status", "OTHER_SESSIONS_REVOKED", "revokedCount", revoked));
    }

    @DeleteMapping("/sessions/{id}")
    public ResponseEntity<AuthMessageResponse> revokeSession(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable java.util.UUID id,
            HttpServletRequest httpRequest) {
        authService.revokeSession(principal.getUserId(), id, resolveIp(httpRequest));
        return ResponseEntity.ok(new AuthMessageResponse("SESSION_REVOKED", "Session revoked.", null));
    }

    @PostMapping("/sessions/revoke-all")
    public ResponseEntity<java.util.Map<String, Object>> revokeAllSessions(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        int revoked = authService.revokeAllSessions(principal.getUserId(), resolveIp(httpRequest));
        cookieUtil.clearAuthCookies(httpRequest, httpResponse);
        return ResponseEntity.ok(java.util.Map.of("status", "ALL_SESSIONS_REVOKED", "revokedCount", revoked));
    }

    private String resolveIp(HttpServletRequest request) {
        return ClientIpResolver.resolve(request);
    }
}
