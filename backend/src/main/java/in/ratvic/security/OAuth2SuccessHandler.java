// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AuthService;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.util.Map;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

@Component
public class OAuth2SuccessHandler implements AuthenticationSuccessHandler {

    private final AuthService authService;
    private final CookieUtil cookieUtil;
    private final RatvicProperties properties;

    public OAuth2SuccessHandler(AuthService authService, CookieUtil cookieUtil, RatvicProperties properties) {
        this.authService = authService;
        this.cookieUtil = cookieUtil;
        this.properties = properties;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication) throws IOException, ServletException {

        String frontendBase = properties.getFrontendUrl();
        if (!(authentication instanceof OAuth2AuthenticationToken oauthToken)) {
            response.sendRedirect(frontendBase + "/auth-error?reason=invalid_oauth_token");
            return;
        }

        OAuth2User oauthUser = oauthToken.getPrincipal();
        Map<String, Object> attrs = oauthUser.getAttributes();
        String provider = oauthToken.getAuthorizedClientRegistrationId();
        String providerUserId = String.valueOf(attrs.getOrDefault("sub", oauthUser.getName()));
        String email = stringAttr(attrs, "email");
        Object emailVerifiedClaim = attrs.get("email_verified");
        String name = stringAttr(attrs, "name");
        String picture = stringAttr(attrs, "picture");

        if (email == null || email.isBlank()) {
            response.sendRedirect(frontendBase + "/auth-error?reason=missing_email");
            return;
        }

        if (Boolean.FALSE.equals(emailVerifiedClaim)
                || (emailVerifiedClaim instanceof String s && "false".equalsIgnoreCase(s.trim()))) {
            response.sendRedirect(frontendBase + "/auth-error?reason=email_not_verified");
            return;
        }

        AuthService.LoginOutcome outcome;
        try {
            outcome = authService.handleOAuthLoginWithMfa(
                    provider,
                    providerUserId,
                    email,
                    name,
                    picture,
                    request.getHeader("User-Agent"),
                    ClientIpResolver.resolve(request));
        } catch (ApiException ex) {
            String reason = switch (ex.getCode()) {
                case "ACCOUNT_SUSPENDED" -> "account_suspended";
                case "DISPOSABLE_EMAIL_NOT_ALLOWED" -> "disposable_email_not_allowed";
                case "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED" -> "disposable_email_remediation_required";
                default -> "oauth_failed";
            };
            response.sendRedirect(frontendBase + "/auth-error?reason=" + reason);
            return;
        }

        HttpSession existingSession = request.getSession(false);
        if (existingSession != null) {
            existingSession.invalidate();
        }
        if (outcome.mfaRequired()) {
            cookieUtil.clearAuthCookies(request, response);
            cookieUtil.setMfaChallengeCookie(request, response, outcome.mfaChallengeToken());
            response.sendRedirect(frontendBase + "/login?mfa=required");
            return;
        }
        cookieUtil.clearMfaChallengeCookie(request, response);
        AuthService.TokenPair pair = outcome.tokenPair();
        cookieUtil.setAuthCookies(request, response, pair.accessToken(), pair.refreshToken());

        if (pair.user().onboardingCompleted()) {
            response.sendRedirect(properties.getDashboardUrl());
        } else {
            response.sendRedirect(frontendBase + "/onboarding");
        }
    }

    private String stringAttr(Map<String, Object> attrs, String key) {
        Object val = attrs.get(key);
        return val == null ? null : String.valueOf(val);
    }
}
