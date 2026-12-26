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
import java.util.Optional;
import org.springframework.beans.factory.annotation.Autowired;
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
    private HttpCookieOAuth2LinkIntentHelper linkIntentHelper;

    public OAuth2SuccessHandler(AuthService authService, CookieUtil cookieUtil, RatvicProperties properties) {
        this.authService = authService;
        this.cookieUtil = cookieUtil;
        this.properties = properties;
    }

    @Autowired(required = false)
    public void setLinkIntentHelper(HttpCookieOAuth2LinkIntentHelper linkIntentHelper) {
        this.linkIntentHelper = linkIntentHelper;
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

        boolean providerEmailVerified = isExplicitlyVerified(emailVerifiedClaim);
        if (!providerEmailVerified) {
            response.sendRedirect(frontendBase + "/auth-error?reason=email_not_verified");
            return;
        }

        Optional<HttpCookieOAuth2LinkIntentHelper.LinkIntent> linkIntent =
                linkIntentHelper != null
                        ? linkIntentHelper.readAndConsumeLinkIntent(request, response, provider)
                        : Optional.empty();
        if (linkIntent.isPresent()) {
            try {
                authService.completeVerifiedOAuthLink(
                        linkIntent.get().userId(),
                        provider,
                        providerUserId,
                        email,
                        true,
                        name,
                        picture,
                        ClientIpResolver.resolve(request));
                response.sendRedirect(properties.getDashboardUrl() + "/settings?section=connected-accounts&linked=" + provider);
            } catch (ApiException ex) {
                String reason = switch (ex.getCode()) {
                    case "OAUTH_ACCOUNT_ALREADY_LINKED" -> "oauth_already_linked";
                    case "DISPOSABLE_EMAIL_NOT_ALLOWED" -> "disposable_email_not_allowed";
                    default -> "oauth_link_failed";
                };
                response.sendRedirect(properties.getDashboardUrl() + "/settings?section=connected-accounts&link_error=" + reason);
            }
            return;
        }

        AuthService.TokenPair pair;
        try {
            pair = authService.upsertOAuthLogin(
                    provider,
                    providerUserId,
                    email,
                    true,
                    name,
                    picture,
                    request.getHeader("User-Agent"),
                    ClientIpResolver.resolve(request));
        } catch (ApiException ex) {
            String reason = switch (ex.getCode()) {
                case "ACCOUNT_SUSPENDED" -> "account_suspended";
                case "ACCOUNT_PENDING_DELETION" -> "account_pending_deletion";
                case "OAUTH_EMAIL_NOT_VERIFIED", "OAUTH_UNVERIFIED_ACCOUNT_CONFLICT" -> "email_not_verified";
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
        cookieUtil.setAuthCookies(request, response, pair.accessToken(), pair.refreshToken());

        if (pair.user().onboardingCompleted()) {
            response.sendRedirect(properties.getDashboardUrl());
        } else {
            response.sendRedirect(frontendBase + "/onboarding");
        }
    }

    private boolean isExplicitlyVerified(Object claim) {
        if (Boolean.TRUE.equals(claim)) {
            return true;
        }
        return claim instanceof String s && "true".equalsIgnoreCase(s.trim());
    }

    private String stringAttr(Map<String, Object> attrs, String key) {
        Object val = attrs.get(key);
        return val == null ? null : String.valueOf(val);
    }
}
