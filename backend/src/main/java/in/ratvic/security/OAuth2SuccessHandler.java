package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import in.ratvic.service.AuthService;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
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

        if (!(authentication instanceof OAuth2AuthenticationToken oauthToken)) {
            response.sendRedirect(properties.getFrontendUrl() + "/auth-error?reason=invalid_oauth_token");
            return;
        }

        OAuth2User oauthUser = oauthToken.getPrincipal();
        Map<String, Object> attrs = oauthUser.getAttributes();
        String provider = oauthToken.getAuthorizedClientRegistrationId();
        String providerUserId = String.valueOf(attrs.getOrDefault("sub", oauthUser.getName()));
        String email = stringAttr(attrs, "email");
        String name = stringAttr(attrs, "name");
        String picture = stringAttr(attrs, "picture");

        if (email == null || email.isBlank()) {
            response.sendRedirect(properties.getFrontendUrl() + "/auth-error?reason=missing_email");
            return;
        }

        AuthService.TokenPair pair = authService.upsertOAuthLogin(
                provider,
                providerUserId,
                email,
                name,
                picture,
                request.getHeader("User-Agent"),
                request.getRemoteAddr());

        cookieUtil.setAuthCookies(request, response, pair.accessToken(), pair.refreshToken());

        if (pair.user().onboardingCompleted()) {
            response.sendRedirect(properties.getDashboardUrl());
        } else {
            response.sendRedirect(properties.getFrontendUrl() + "/onboarding");
        }
    }

    private String stringAttr(Map<String, Object> attrs, String key) {
        Object val = attrs.get(key);
        return val == null ? null : String.valueOf(val);
    }
}
