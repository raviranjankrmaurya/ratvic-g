// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.config.RatvicProperties;
import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.CookieUtil;
import in.ratvic.security.HttpCookieOAuth2LinkIntentHelper;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AuthService;
import in.ratvic.service.AvatarStorageService;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import java.io.IOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Autowired;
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
    private HttpCookieOAuth2LinkIntentHelper linkIntentHelper;
    private RatvicProperties properties;

    public AuthController(
            AuthService authService,
            CookieUtil cookieUtil,
            AvatarStorageService avatarStorageService) {
        this.authService = authService;
        this.cookieUtil = cookieUtil;
        this.avatarStorageService = avatarStorageService;
    }

    @Autowired(required = false)
    public void setOAuthLinkDependencies(
            HttpCookieOAuth2LinkIntentHelper linkIntentHelper,
            RatvicProperties properties) {
        this.linkIntentHelper = linkIntentHelper;
        this.properties = properties;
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
        AuthService.TokenPair pair = authService.login(
                request,
                httpRequest.getHeader("User-Agent"),
                resolveIp(httpRequest));
        cookieUtil.setAuthCookies(httpRequest, httpResponse, pair.accessToken(), pair.refreshToken());
        return ResponseEntity.ok(new AuthMessageResponse("AUTHENTICATED", "Signed in successfully.", pair.user()));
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
        return ResponseEntity.ok(new AuthMessageResponse("LOGGED_OUT", "Signed out.", null));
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
                .cacheControl(CacheControl.maxAge(1, TimeUnit.HOURS).cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(payload.fileName()).build().toString())
                .body(payload.bytes());
    }

    @PostMapping("/me/change-password")
    public ResponseEntity<AuthMessageResponse> changePassword(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody ChangePasswordRequest request,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(authService.changePassword(
                principal.getUserId(), request, resolveIp(httpRequest)));
    }

    @GetMapping("/oauth/accounts")
    public ResponseEntity<List<OAuthAccountSummary>> connectedOAuthAccounts(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(authService.listConnectedAccounts(principal.getUserId()));
    }

    @GetMapping("/oauth/link/{provider}")
    public void startVerifiedOAuthLink(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable String provider,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) throws IOException {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        String normalized = provider == null ? "" : provider.trim().toLowerCase(Locale.ROOT);
        if (!"google".equals(normalized) && !"linkedin".equals(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_OAUTH_PROVIDER",
                    "Supported providers are google and linkedin.");
        }
        if (linkIntentHelper != null) {
            linkIntentHelper.setLinkIntentCookie(httpRequest, httpResponse, principal.getUserId(), normalized);
        }
        String publicBase = properties != null ? properties.getFrontendUrl() : "";
        httpResponse.sendRedirect(publicBase + "/oauth2/authorization/" + normalized);
    }

    @DeleteMapping("/oauth/accounts/{provider}")
    public ResponseEntity<List<OAuthAccountSummary>> disconnectOAuthAccount(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable String provider,
            HttpServletRequest httpRequest) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(authService.disconnectOAuthAccount(
                principal.getUserId(), provider, resolveIp(httpRequest)));
    }

    @GetMapping("/me/deletion-preview")
    public ResponseEntity<Map<String, Object>> accountDeletionPreview(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        return ResponseEntity.ok(authService.getAccountDeletionPreview(principal.getUserId()));
    }

    @PostMapping("/me/delete")
    public ResponseEntity<Map<String, Object>> deleteMyAccount(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @Valid @RequestBody DeleteAccountRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        if (principal == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Authentication required.");
        }
        Map<String, Object> result = authService.requestAccountDeletion(
                principal.getUserId(), request, resolveIp(httpRequest));
        cookieUtil.clearAuthCookies(httpRequest, httpResponse);
        return ResponseEntity.ok(result);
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
