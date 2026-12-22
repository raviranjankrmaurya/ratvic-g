// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.net.URI;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Defense-in-depth CSRF / origin verification filter for cookie-authenticated mutations.
 * Rejects state-changing /api/ requests whenever a browser-supplied Origin or Referer header
 * originates outside allowed RATVIC origins (while leaving public forms and webhooks intact).
 */
@Component
public class OriginValidationFilter extends OncePerRequestFilter {

    private static final Set<String> MUTATING_METHODS = Set.of(
            HttpMethod.POST.name(),
            HttpMethod.PUT.name(),
            HttpMethod.PATCH.name(),
            HttpMethod.DELETE.name());

    private final RatvicProperties properties;

    public OriginValidationFilter(RatvicProperties properties) {
        this.properties = properties;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!MUTATING_METHODS.contains(request.getMethod())) {
            return true;
        }
        String uri = request.getRequestURI();
        if (uri == null || !uri.startsWith("/api/")) {
            return true;
        }
        return uri.startsWith("/api/v1/public/") || uri.startsWith("/api/v1/webhooks/");
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String originHeader = request.getHeader("Origin");
        String refererHeader = request.getHeader("Referer");

        if (StringUtils.hasText(originHeader) && !isAllowedOrigin(originHeader, request)) {
            reject(response);
            return;
        }
        if (!StringUtils.hasText(originHeader) && StringUtils.hasText(refererHeader)
                && !isAllowedOrigin(refererHeader, request)) {
            reject(response);
            return;
        }

        filterChain.doFilter(request, response);
    }

    private boolean isAllowedOrigin(String rawUrl, HttpServletRequest request) {
        try {
            URI uri = URI.create(rawUrl.trim());
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (!StringUtils.hasText(scheme) || !StringUtils.hasText(host)) {
                return false;
            }
            String normalizedHost = host.toLowerCase(Locale.ROOT);
            String serverHost = request.getServerName() != null
                    ? request.getServerName().toLowerCase(Locale.ROOT)
                    : "";
            if (normalizedHost.equals(serverHost)) {
                return true;
            }
            List<String> allowed = properties.getCors().getAllowedOrigins();
            if (allowed != null) {
                for (String pattern : allowed) {
                    if (matchesOriginPattern(pattern, scheme.toLowerCase(Locale.ROOT), normalizedHost, uri.getPort())) {
                        return true;
                    }
                }
            }
            return false;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private boolean matchesOriginPattern(String pattern, String scheme, String host, int port) {
        if (!StringUtils.hasText(pattern)) {
            return false;
        }
        try {
            String trimmed = pattern.trim();
            if (trimmed.contains("*")) {
                return false;
            }
            URI allowedUri = URI.create(trimmed);
            if (!scheme.equalsIgnoreCase(allowedUri.getScheme())) {
                return false;
            }
            if (!host.equalsIgnoreCase(allowedUri.getHost())) {
                return false;
            }
            int allowedPort = allowedUri.getPort();
            return allowedPort == -1 || allowedPort == port;
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    private void reject(HttpServletResponse response) throws IOException {
        response.setStatus(HttpServletResponse.SC_FORBIDDEN);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(
                "{\"status\":403,\"code\":\"ORIGIN_NOT_ALLOWED\",\"message\":\"Cross-origin mutation rejected.\"}");
    }
}
