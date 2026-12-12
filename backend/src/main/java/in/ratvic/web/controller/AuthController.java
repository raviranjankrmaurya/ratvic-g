package in.ratvic.web.controller;

import in.ratvic.security.ClientIpResolver;
import in.ratvic.security.CookieUtil;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AuthService;
import in.ratvic.web.dto.AuthDtos.*;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;
    private final CookieUtil cookieUtil;

    public AuthController(AuthService authService, CookieUtil cookieUtil) {
        this.authService = authService;
        this.cookieUtil = cookieUtil;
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

    @GetMapping("/sessions")
    public ResponseEntity<java.util.List<ActiveSessionResponse>> sessions(
            @AuthenticationPrincipal RatvicUserPrincipal principal) {
        return ResponseEntity.ok(authService.listActiveSessions(principal.getUserId()));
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
