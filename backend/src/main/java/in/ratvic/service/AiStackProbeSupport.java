// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.security.CorrelationIdFilter;
import java.net.URI;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.util.StringUtils;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;

/**
 * Shared configuration validation, deployment-target inspection, circuit breaker,
 * bounded retry logic, correlation propagation, and normalized health state mapping
 * for internal AI infrastructure services.
 */
public final class AiStackProbeSupport {

    public static final String STATUS_HEALTHY = "HEALTHY";
    public static final String STATUS_DEGRADED = "DEGRADED";
    public static final String STATUS_DISABLED = "DISABLED";
    public static final String STATUS_UNAVAILABLE = "UNAVAILABLE";
    public static final String STATUS_MISCONFIGURED = "MISCONFIGURED";

    private AiStackProbeSupport() {}

    public record ProbeSnapshot(
            String status,
            boolean enabled,
            boolean healthy,
            String endpoint,
            long latencyMs,
            String configurationStatus,
            String deploymentMode,
            String reason,
            Map<String, Object> details) {

        public Map<String, Object> toHealthMap() {
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("status", status);
            out.put("enabled", enabled);
            out.put("healthy", healthy);
            out.put("endpoint", endpoint);
            out.put("latencyMs", latencyMs);
            out.put("configurationStatus", configurationStatus);
            out.put("deploymentMode", deploymentMode);
            if (StringUtils.hasText(reason)) {
                out.put("reason", reason);
            }
            if (details != null && !details.isEmpty()) {
                out.putAll(details);
            }
            return out;
        }
    }

    /**
     * Thread-safe lightweight circuit breaker preventing thread exhaustion when a remote
     * sidecar experiences sustained outages.
     */
    public static final class ServiceCircuitBreaker {

        private enum State { CLOSED, OPEN, HALF_OPEN }

        private final String serviceLabel;
        private final int failureThreshold;
        private final long cooldownMs;
        private final AtomicInteger consecutiveFailures = new AtomicInteger(0);
        private final AtomicReference<State> state = new AtomicReference<>(State.CLOSED);
        private final AtomicBoolean halfOpenProbeInFlight = new AtomicBoolean(false);
        private volatile long openedAtEpochMs = 0L;

        public ServiceCircuitBreaker(String serviceLabel, int failureThreshold, long cooldownMs) {
            this.serviceLabel = serviceLabel;
            this.failureThreshold = Math.max(2, failureThreshold);
            this.cooldownMs = Math.max(5_000L, cooldownMs);
        }

        public boolean allowExecution() {
            State current = state.get();
            if (current == State.CLOSED) {
                return true;
            }
            if (current == State.OPEN) {
                long elapsed = Instant.now().toEpochMilli() - openedAtEpochMs;
                if (elapsed >= cooldownMs && state.compareAndSet(State.OPEN, State.HALF_OPEN)) {
                    return halfOpenProbeInFlight.compareAndSet(false, true);
                }
                return false;
            }
            // HALF_OPEN: allow only a single probe/request to determine recovery
            return halfOpenProbeInFlight.compareAndSet(false, true);
        }

        public void recordSuccess() {
            consecutiveFailures.set(0);
            halfOpenProbeInFlight.set(false);
            state.set(State.CLOSED);
        }

        public void releaseHalfOpenProbe() {
            halfOpenProbeInFlight.set(false);
        }

        public void recordFailure() {
            int failures = consecutiveFailures.incrementAndGet();
            if (state.get() == State.HALF_OPEN || failures >= failureThreshold) {
                openedAtEpochMs = Instant.now().toEpochMilli();
                state.set(State.OPEN);
                halfOpenProbeInFlight.set(false);
            }
        }

        public boolean isOpen() {
            return state.get() == State.OPEN
                    && (Instant.now().toEpochMilli() - openedAtEpochMs) < cooldownMs;
        }

        public long remainingCooldownSeconds() {
            if (!isOpen()) {
                return 0L;
            }
            long remainingMs = cooldownMs - (Instant.now().toEpochMilli() - openedAtEpochMs);
            return Math.max(1L, (remainingMs + 999L) / 1000L);
        }

        public String stateName() {
            return state.get().name();
        }

        public String serviceLabel() {
            return serviceLabel;
        }
    }

    public static String currentCorrelationId() {
        String cid = MDC.get(CorrelationIdFilter.MDC_KEY);
        return StringUtils.hasText(cid) ? cid.trim() : null;
    }

    public static void applyCorrelationHeader(HttpHeaders headers) {
        String cid = currentCorrelationId();
        if (cid != null && headers != null) {
            headers.set(CorrelationIdFilter.CORRELATION_HEADER, cid);
        }
    }

    public static boolean isHttpUrlValid(String rawUrl) {
        if (!StringUtils.hasText(rawUrl)) {
            return false;
        }
        try {
            URI uri = URI.create(rawUrl.trim());
            String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
            return ("http".equals(scheme) || "https".equals(scheme)) && StringUtils.hasText(uri.getHost());
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    public static boolean isLoopbackHost(String rawUrl) {
        if (!StringUtils.hasText(rawUrl)) {
            return false;
        }
        try {
            URI uri = URI.create(rawUrl.trim());
            String host = uri.getHost();
            if (!StringUtils.hasText(host)) {
                return false;
            }
            String lower = host.toLowerCase(Locale.ROOT);
            return "localhost".equals(lower)
                    || "127.0.0.1".equals(lower)
                    || "0.0.0.0".equals(lower)
                    || "::1".equals(lower)
                    || "[::1]".equals(lower);
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    public static boolean isPrivateNetworkHost(String rawUrl) {
        if (!StringUtils.hasText(rawUrl)) {
            return false;
        }
        try {
            String host = URI.create(rawUrl.trim()).getHost();
            if (!StringUtils.hasText(host)) {
                return false;
            }
            String lower = host.toLowerCase(Locale.ROOT);
            return !lower.contains(".")
                    || lower.endsWith(".internal")
                    || lower.endsWith(".local")
                    || lower.endsWith(".cluster.local");
        } catch (IllegalArgumentException ex) {
            return false;
        }
    }

    public static boolean isPublicPlainHttp(String rawUrl) {
        if (!isHttpUrlValid(rawUrl)) {
            return false;
        }
        URI uri = URI.create(rawUrl.trim());
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.ROOT);
        return "http".equals(scheme) && !isLoopbackHost(rawUrl) && !isPrivateNetworkHost(rawUrl);
    }

    public static String classifyDeploymentMode(boolean enabled, String baseUrl) {
        if (!enabled) {
            return "NOT_DEPLOYED_DISABLED";
        }
        if (!isHttpUrlValid(baseUrl)) {
            return "INVALID_TARGET";
        }
        if (isLoopbackHost(baseUrl)) {
            return "LOCAL_LOOPBACK";
        }
        return baseUrl.trim().toLowerCase(Locale.ROOT).startsWith("https://")
                ? "EXTERNAL_TLS_SERVICE"
                : "PRIVATE_NETWORK_SERVICE";
    }

    public static Optional<ProbeSnapshot> validateServiceConfiguration(
            String serviceLabel,
            boolean enabled,
            String baseUrl,
            String secretValue,
            String flagEnvName,
            String urlEnvName,
            String secretEnvName,
            boolean productionEnvironment) {
        String normalizedUrl = baseUrl == null ? "" : baseUrl.trim().replaceAll("/+$", "");
        String deploymentMode = classifyDeploymentMode(enabled, normalizedUrl);

        if (!enabled) {
            return Optional.of(new ProbeSnapshot(
                    STATUS_DISABLED,
                    false,
                    false,
                    StringUtils.hasText(normalizedUrl) ? normalizedUrl : "unconfigured",
                    0L,
                    "DISABLED_BY_FLAG",
                    "NOT_DEPLOYED_DISABLED",
                    serviceLabel + " is disabled (" + flagEnvName + "=false). Deploy the service and set "
                            + flagEnvName + "=true, " + urlEnvName + ", and " + secretEnvName + ".",
                    Map.of()));
        }

        if (!isHttpUrlValid(normalizedUrl)) {
            return Optional.of(new ProbeSnapshot(
                    STATUS_MISCONFIGURED,
                    true,
                    false,
                    normalizedUrl.isBlank() ? "missing-url" : normalizedUrl,
                    0L,
                    "INVALID_URL",
                    "INVALID_TARGET",
                    urlEnvName + " is missing or not a valid http/https URL.",
                    Map.of()));
        }

        if (productionEnvironment && isLoopbackHost(normalizedUrl)) {
            return Optional.of(new ProbeSnapshot(
                    STATUS_MISCONFIGURED,
                    true,
                    false,
                    normalizedUrl,
                    0L,
                    "LOCALHOST_INVALID_IN_PROD",
                    deploymentMode,
                    urlEnvName + " points to a loopback localhost URL (" + normalizedUrl
                            + "), which is unreachable inside the production Spring Boot container. Deploy "
                            + serviceLabel + " separately and configure its private/TLS service URL.",
                    Map.of()));
        }

        if (productionEnvironment && isPublicPlainHttp(normalizedUrl)) {
            return Optional.of(new ProbeSnapshot(
                    STATUS_MISCONFIGURED,
                    true,
                    false,
                    normalizedUrl,
                    0L,
                    "TLS_REQUIRED_FOR_PUBLIC_URL",
                    deploymentMode,
                    urlEnvName + " points to a public hostname over plain HTTP (" + normalizedUrl
                            + "). Public external service URLs in production must use https:// TLS.",
                    Map.of()));
        }

        if (!StringUtils.hasText(secretValue)) {
            return Optional.of(new ProbeSnapshot(
                    STATUS_MISCONFIGURED,
                    true,
                    false,
                    normalizedUrl,
                    0L,
                    "MISSING_SECRET",
                    deploymentMode,
                    secretEnvName + " must be configured before enabling " + serviceLabel + ".",
                    Map.of()));
        }

        return Optional.empty();
    }

    public static <T> T executeWithBoundedRetry(int maxAttempts, long backoffMs, Supplier<T> action) {
        int attempts = Math.max(1, Math.min(maxAttempts, 3));
        RuntimeException last = null;
        for (int attempt = 1; attempt <= attempts; attempt++) {
            try {
                return action.get();
            } catch (ResourceAccessException | HttpServerErrorException ex) {
                last = ex;
                if (attempt < attempts) {
                    try {
                        Thread.sleep(Math.max(25L, backoffMs * attempt));
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw ex;
                    }
                }
            }
        }
        throw last != null ? last : new IllegalStateException("Retry loop terminated unexpectedly.");
    }
}
