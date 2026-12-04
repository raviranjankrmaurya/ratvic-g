package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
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
        String requestHost = resolveRequestHost(request);
        addCookie(response, requestHost, ACCESS_COOKIE, accessToken, properties.getJwt().getAccessTtlSeconds(), "/");
        addCookie(response, requestHost, REFRESH_COOKIE, refreshToken, properties.getJwt().getRefreshTtlSeconds(), "/api/v1/auth");
    }

    public void clearAuthCookies(HttpServletResponse response) {
        clearAuthCookies(null, response);
    }

    public void clearAuthCookies(HttpServletRequest request, HttpServletResponse response) {
        String requestHost = resolveRequestHost(request);
        addCookie(response, requestHost, ACCESS_COOKIE, "", 0, "/");
        addCookie(response, requestHost, REFRESH_COOKIE, "", 0, "/api/v1/auth");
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
            String requestHost,
            String name,
            String value,
            long maxAgeSeconds,
            String path) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(properties.getCookies().isSecure())
                .path(path)
                .maxAge(Duration.ofSeconds(maxAgeSeconds))
                .sameSite(properties.getCookies().getSameSite());

        String configuredDomain = properties.getCookies().getDomain();
        if (isCookieDomainValidForHost(configuredDomain, requestHost)) {
            builder.domain(configuredDomain);
        }
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }

    private String resolveRequestHost(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String forwardedHost = request.getHeader("X-Forwarded-Host");
        String host = StringUtils.hasText(forwardedHost) ? forwardedHost : request.getServerName();
        if (!StringUtils.hasText(host)) {
            return null;
        }
        host = host.split(",")[0].trim().toLowerCase(Locale.ROOT);
        int colonIdx = host.indexOf(':');
        return colonIdx > -1 ? host.substring(0, colonIdx) : host;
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
