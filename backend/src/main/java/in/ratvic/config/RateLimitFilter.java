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
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
            return true;
        }
        return !(path.startsWith("/api/v1/auth/")
                || path.equals("/api/v1/public/contact")
                || path.equals("/api/v1/public/consultations"));
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain) throws ServletException, IOException {

        String clientKey = ClientIpResolver.resolve(request) + ":" + bucketGroup(request.getRequestURI());
        Bucket bucket = buckets.computeIfAbsent(clientKey, this::createBucket);

        if (bucket.tryConsume(1)) {
            filterChain.doFilter(request, response);
            return;
        }

        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getWriter().write(
                "{\"status\":429,\"code\":\"RATE_LIMIT_EXCEEDED\",\"message\":\"Too many requests. Please wait before retrying.\"}");
    }

    private Bucket createBucket(String key) {
        int capacity;
        if (key.endsWith(":signup_otp")) {
            capacity = 10;
        } else if (key.endsWith(":verify_challenge")) {
            capacity = 20;
        } else if (key.endsWith(":lead")) {
            capacity = 15;
        } else {
            capacity = 40;
        }
        Bandwidth limit = Bandwidth.builder()
                .capacity(capacity)
                .refillGreedy(capacity, Duration.ofMinutes(1))
                .build();
        return Bucket.builder().addLimit(limit).build();
    }

    private String bucketGroup(String path) {
        if ("/api/v1/auth/signup".equals(path)
                || "/api/v1/auth/resend-otp".equals(path)
                || "/api/v1/auth/change-email".equals(path)
                || "/api/v1/auth/remediate-disposable-email/request".equals(path)) {
            return "signup_otp";
        }
        if ("/api/v1/auth/verify-otp".equals(path)
                || "/api/v1/auth/verify-email".equals(path)
                || "/api/v1/auth/confirm-email-change".equals(path)
                || "/api/v1/auth/remediate-disposable-email/confirm".equals(path)) {
            return "verify_challenge";
        }
        return path.startsWith("/api/v1/public/") ? "lead" : "auth";
    }
}
