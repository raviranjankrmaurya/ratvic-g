// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.net.URI;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

@Component
public class CookieUtil {

    public static final String ACCESS_COOKIE = "ratvic_access";
    public static final String REFRESH_COOKIE = "ratvic_refresh";
    public static final String MFA_CHALLENGE_COOKIE = "ratvic_mfa_challenge";
    private static final long MFA_CHALLENGE_TTL_SECONDS = 300L;

    private final RatvicProperties properties;

    public CookieUtil(RatvicProperties properties) {
        this.properties = properties;
    }

    public void setAuthCookies(HttpServletResponse response, String accessToken, String refreshToken) {
        setAuthCookies(null, response, accessToken, refreshToken);
    }

    public void setAuthCookies(
            HttpServletRequest request,
            HttpServletResponse response,
            String accessToken,
            String refreshToken) {
        List<String> candidateHosts = resolveCandidateHosts(request);
        addCookie(response, candidateHosts, ACCESS_COOKIE, accessToken, properties.getJwt().getAccessTtlSeconds(), "/");
        addCookie(response, candidateHosts, REFRESH_COOKIE, refreshToken, properties.getJwt().getRefreshTtlSeconds(), "/api/v1/auth");
    }

    public void clearAuthCookies(HttpServletResponse response) {
        clearAuthCookies(null, response);
    }

    public void clearAuthCookies(HttpServletRequest request, HttpServletResponse response) {
        List<String> candidateHosts = resolveCandidateHosts(request);
        addCookie(response, candidateHosts, ACCESS_COOKIE, "", 0, "/");
        addCookie(response, candidateHosts, REFRESH_COOKIE, "", 0, "/api/v1/auth");
    }

    public void setMfaChallengeCookie(
            HttpServletRequest request,
            HttpServletResponse response,
            String challengeToken) {
        List<String> candidateHosts = resolveCandidateHosts(request);
        addCookie(response, candidateHosts, MFA_CHALLENGE_COOKIE, challengeToken, MFA_CHALLENGE_TTL_SECONDS, "/api/v1/auth");
    }

    public void clearMfaChallengeCookie(HttpServletRequest request, HttpServletResponse response) {
        List<String> candidateHosts = resolveCandidateHosts(request);
        addCookie(response, candidateHosts, MFA_CHALLENGE_COOKIE, "", 0, "/api/v1/auth");
    }

    public Optional<String> extractCookie(HttpServletRequest request, String name) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return Optional.empty();
        }
        for (Cookie cookie : cookies) {
            if (name.equals(cookie.getName()) && StringUtils.hasText(cookie.getValue())) {
                return Optional.of(cookie.getValue());
            }
        }
        return Optional.empty();
    }

    private void addCookie(
            HttpServletResponse response,
            List<String> candidateHosts,
            String name,
            String value,
            long maxAgeSeconds,
            String path) {
        String configuredDomain = properties.getCookies().getDomain();
        boolean applyDomain = shouldApplyCookieDomain(configuredDomain, candidateHosts);
        String configuredSameSite = properties.getCookies().getSameSite();
        String effectiveSameSite = applyDomain && "None".equalsIgnoreCase(configuredSameSite)
                ? "Lax"
                : configuredSameSite;

        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(properties.getCookies().isSecure())
                .path(path)
                .maxAge(Duration.ofSeconds(maxAgeSeconds))
                .sameSite(effectiveSameSite);

        if (applyDomain) {
            builder.domain(configuredDomain);
        }
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    private List<String> resolveCandidateHosts(HttpServletRequest request) {
        List<String> hosts = new ArrayList<>();
        if (request == null) {
            return hosts;
        }
        addNormalizedHost(hosts, request.getHeader("X-Forwarded-Host"));
        addNormalizedHost(hosts, request.getServerName());
        addUrlHost(hosts, request.getHeader("Origin"));
        addUrlHost(hosts, request.getHeader("Referer"));
        // OAuth2 callback requests proxied through Vercel -> Render carry the provider Referer and Render's X-Forwarded-Host,
        // even though the browser URL and redirect_uri are hosted on properties.getFrontendUrl() (e.g. https://ratvic.in).
        String uri = request.getRequestURI();
        if (uri != null && uri.startsWith("/login/oauth2/")) {
            addUrlHost(hosts, properties.getFrontendUrl());
        }
        return hosts;
    }

    private void addUrlHost(List<String> hosts, String rawUrl) {
        if (!StringUtils.hasText(rawUrl)) {
            return;
        }
        try {
            addNormalizedHost(hosts, URI.create(rawUrl.trim()).getHost());
        } catch (IllegalArgumentException ignored) {
            // Ignore malformed Origin/Referer headers
        }
    }

    private void addNormalizedHost(List<String> hosts, String rawHost) {
        if (!StringUtils.hasText(rawHost)) {
            return;
        }
        String host = rawHost.split(",")[0].trim().toLowerCase(Locale.ROOT);
        int colonIdx = host.indexOf(':');
        if (colonIdx > -1) {
            host = host.substring(0, colonIdx);
        }
        if (StringUtils.hasText(host) && !hosts.contains(host)) {
            hosts.add(host);
        }
    }

    private boolean shouldApplyCookieDomain(String cookieDomain, List<String> candidateHosts) {
        if (!StringUtils.hasText(cookieDomain) || candidateHosts.isEmpty()) {
            return false;
        }
        for (String host : candidateHosts) {
            if (isCookieDomainValidForHost(cookieDomain, host)) {
                return true;
            }
        }
        return false;
    }

    /**
     * Only apply Domain=.ratvic.in when the request was actually served from a matching host
     * (e.g. api.ratvic.in). When the API runs on a fallback origin such as *.onrender.com,
     * emitting Domain=.ratvic.in violates RFC 6265 and causes browsers to discard the cookies.
     */
    private boolean isCookieDomainValidForHost(String cookieDomain, String requestHost) {
        if (!StringUtils.hasText(cookieDomain) || !StringUtils.hasText(requestHost)) {
            return false;
        }
        String normalizedDomain = cookieDomain.trim().toLowerCase(Locale.ROOT);
        String bareDomain = normalizedDomain.startsWith(".") ? normalizedDomain.substring(1) : normalizedDomain;
        return requestHost.equals(bareDomain) || requestHost.endsWith("." + bareDomain);
    }
}
