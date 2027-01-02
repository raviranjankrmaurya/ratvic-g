// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.config;

import in.ratvic.security.ClientIpResolver;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Shared Redis-backed sliding/fixed window rate limiter with transparent in-memory Bucket4j fallback
 * when Redis is unavailable (single-node deployments or test profiles without Redis).
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);
    private static final long WINDOW_MILLIS = 60_000L;
    private static final int MAX_FALLBACK_ENTRIES = 10_000;
    private static final DefaultRedisScript<Long> INCREMENT_WITH_TTL_SCRIPT = createRateLimitScript();

    private final Map<String, Bucket> fallbackBuckets = new ConcurrentHashMap<>();
    private final StringRedisTemplate redisTemplate;

    @Autowired
    public RateLimitFilter(ObjectProvider<StringRedisTemplate> redisTemplateProvider) {
        this.redisTemplate = redisTemplateProvider != null ? redisTemplateProvider.getIfAvailable() : null;
    }

    public RateLimitFilter() {
        this.redisTemplate = null;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        if ("/api/v1/health/ping".equals(path) || "/actuator/health".equals(path)) {
            return true;
        }
        if ("GET".equalsIgnoreCase(request.getMethod())
                && ("/api/v1/auth/me".equals(path) || "/api/v1/auth/sessions".equals(path))) {
            return true;
        }
        return !(path.startsWith("/api/")
                || path.startsWith("/oauth2/authorization/")
                || path.startsWith("/login/oauth2/code/"));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String group = bucketGroup(request.getRequestURI());
        String clientKey = ClientIpResolver.resolve(request) + ":" + group;
        int capacity = capacityForGroup(group);

        if (isRequestAllowed(clientKey, capacity)) {
            filterChain.doFilter(request, response);
            return;
        }

        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(
                "{\"status\":429,\"code\":\"RATE_LIMIT_EXCEEDED\",\"message\":\"Too many requests. Please wait before retrying.\"}");
    }

    public boolean isDistributedRedisActive() {
        return redisTemplate != null;
    }

    protected boolean isRequestAllowed(String clientKey, int capacity) {
        if (redisTemplate != null) {
            try {
                String redisKey = "ratvic:rl:" + clientKey;
                Long count = redisTemplate.execute(
                        INCREMENT_WITH_TTL_SCRIPT,
                        List.of(redisKey),
                        String.valueOf(WINDOW_MILLIS));
                if (count != null) {
                    return count <= capacity;
                }
            } catch (Exception ex) {
                log.warn("Redis distributed rate limit unavailable; falling back to local Bucket4j ({})", ex.getMessage());
            }
        }
        if (fallbackBuckets.size() > MAX_FALLBACK_ENTRIES) {
            fallbackBuckets.clear();
        }
        Bucket bucket = fallbackBuckets.computeIfAbsent(clientKey, k -> createBucket(capacity));
        return bucket.tryConsume(1);
    }

    private Bucket createBucket(int capacity) {
        Bandwidth limit = Bandwidth.builder()
                .capacity(capacity)
                .refillGreedy(capacity, Duration.ofMinutes(1))
                .build();
        return Bucket.builder().addLimit(limit).build();
    }

    private int capacityForGroup(String group) {
        return switch (group) {
            case "signup_otp" -> 10;
            case "verify_challenge" -> 20;
            case "oauth_init", "oauth_callback" -> 30;
            case "lead" -> 15;
            case "public_compute" -> 120;
            case "public_read" -> 300;
            case "authenticated_api" -> 240;
            default -> 40;
        };
    }

    private String bucketGroup(String path) {
        if (path.startsWith("/oauth2/authorization/")) {
            return "oauth_init";
        }
        if (path.startsWith("/login/oauth2/code/")) {
            return "oauth_callback";
        }
        if ("/api/v1/auth/signup".equals(path)
                || "/api/v1/auth/resend-otp".equals(path)
                || "/api/v1/auth/change-email".equals(path)
                || "/api/v1/auth/remediate-disposable-email/request".equals(path)) {
            return "signup_otp";
        }
        if ("/api/v1/auth/verify-otp".equals(path)
                || "/api/v1/auth/verify-totp".equals(path)
                || "/api/v1/auth/mfa-challenge".equals(path)
                || path.startsWith("/api/v1/auth/totp/")
                || "/api/v1/auth/verify-email".equals(path)
                || "/api/v1/auth/confirm-email-change".equals(path)
                || "/api/v1/auth/remediate-disposable-email/confirm".equals(path)) {
            return "verify_challenge";
        }
        if ("/api/v1/public/contact".equals(path) || "/api/v1/public/consultations".equals(path)) {
            return "lead";
        }
        if ("/api/v1/public/reconcile-preview".equals(path)
                || "/api/v1/public/batch-reconcile-preview".equals(path)
                || "/api/v1/public/document-checksum".equals(path)) {
            return "public_compute";
        }
        if (path.startsWith("/api/v1/public/")) {
            return "public_read";
        }
        return path.startsWith("/api/v1/auth/") ? "auth" : "authenticated_api";
    }

    private static DefaultRedisScript<Long> createRateLimitScript() {
        DefaultRedisScript<Long> script = new DefaultRedisScript<>();
        script.setResultType(Long.class);
        script.setScriptText(
                "local c = redis.call('INCR', KEYS[1])\n"
                        + "if c == 1 then redis.call('PEXPIRE', KEYS[1], tonumber(ARGV[1])) end\n"
                        + "return c");
        return script;
    }
}
