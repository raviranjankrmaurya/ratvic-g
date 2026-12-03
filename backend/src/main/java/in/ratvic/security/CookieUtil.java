package in.ratvic.security;

import in.ratvic.config.RatvicProperties;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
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
        addCookie(response, ACCESS_COOKIE, accessToken, properties.getJwt().getAccessTtlSeconds(), "/");
        addCookie(response, REFRESH_COOKIE, refreshToken, properties.getJwt().getRefreshTtlSeconds(), "/api/v1/auth");
    }

    public void clearAuthCookies(HttpServletResponse response) {
        addCookie(response, ACCESS_COOKIE, "", 0, "/");
        addCookie(response, REFRESH_COOKIE, "", 0, "/api/v1/auth");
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

    private void addCookie(HttpServletResponse response, String name, String value, long maxAgeSeconds, String path) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(properties.getCookies().isSecure())
                .path(path)
                .maxAge(Duration.ofSeconds(maxAgeSeconds))
                .sameSite(properties.getCookies().getSameSite());

        if (StringUtils.hasText(properties.getCookies().getDomain())) {
            builder.domain(properties.getCookies().getDomain());
        }
        response.addHeader(HttpHeaders.SET_COOKIE, builder.build().toString());
    }
}
