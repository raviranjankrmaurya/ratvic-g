// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;

@Component
public class OAuth2FailureHandler implements AuthenticationFailureHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuth2FailureHandler.class);
    private final RatvicProperties properties;

    public OAuth2FailureHandler(RatvicProperties properties) {
        this.properties = properties;
    }

    @Override
    public void onAuthenticationFailure(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException exception) throws IOException, ServletException {
        String code = mapSafeErrorCode(exception);
        log.warn("OAuth2 authentication failed with code={} uri={}", code, request.getRequestURI());
        response.sendRedirect(properties.getFrontendUrl() + "/auth-error?reason=" + code);
    }

    private String mapSafeErrorCode(AuthenticationException exception) {
        if (exception instanceof OAuth2AuthenticationException oauthEx && oauthEx.getError() != null) {
            String errCode = oauthEx.getError().getErrorCode();
            return switch (errCode) {
                case "authorization_request_not_found" -> "oauth_session_expired";
                case "invalid_state_parameter" -> "invalid_oauth_state";
                case "access_denied" -> "oauth_cancelled";
                case "invalid_redirect_uri", "redirect_uri_mismatch" -> "redirect_uri_mismatch";
                default -> "oauth_failed";
            };
        }
        return "oauth_failed";
    }
}
