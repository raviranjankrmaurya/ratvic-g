// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.config.RatvicProperties;
import in.ratvic.domain.ConfigurationChangeHistoryEntity;
import in.ratvic.domain.InfrastructureHealthCheckEntity;
import in.ratvic.domain.SystemConfigurationEntity;
import in.ratvic.repository.ConfigurationChangeHistoryRepository;
import in.ratvic.repository.InfrastructureHealthCheckRepository;
import in.ratvic.repository.SystemConfigurationRepository;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class AdminSystemHealthService {

    private final SystemConfigurationRepository configRepo;
    private final ConfigurationChangeHistoryRepository historyRepo;
    private final InfrastructureHealthCheckRepository healthRepo;
    private final RustEngineClient rustEngineClient;
    private final RatvicProperties properties;
    private final Optional<RedisConnectionFactory> redisConnectionFactory;
    private final JdbcTemplate jdbcTemplate;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private DoclingClient doclingClient;
    private AgentOrchestratorClient orchestratorClient;
    private LiteLlmGatewayClient liteLlmClient;
    private Environment springEnvironment;

    public AdminSystemHealthService(
            SystemConfigurationRepository configRepo,
            ConfigurationChangeHistoryRepository historyRepo,
            InfrastructureHealthCheckRepository healthRepo,
            RustEngineClient rustEngineClient,
            RatvicProperties properties,
            Optional<RedisConnectionFactory> redisConnectionFactory,
            JdbcTemplate jdbcTemplate,
            AuditService auditService,
            ObjectMapper objectMapper) {
        this.configRepo = configRepo;
        this.historyRepo = historyRepo;
        this.healthRepo = healthRepo;
        this.rustEngineClient = rustEngineClient;
        this.properties = properties;
        this.redisConnectionFactory = redisConnectionFactory;
        this.jdbcTemplate = jdbcTemplate;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
    }

    @Autowired(required = false)
    public void setAiStackClients(
            DoclingClient doclingClient,
            AgentOrchestratorClient orchestratorClient,
            LiteLlmGatewayClient liteLlmClient) {
        this.doclingClient = doclingClient;
        this.orchestratorClient = orchestratorClient;
        this.liteLlmClient = liteLlmClient;
    }

    @Autowired(required = false)
    public void setSpringEnvironment(Environment springEnvironment) {
        this.springEnvironment = springEnvironment;
    }

    public boolean isProductionEnvironment() {
        if (properties.getCookies().isSecure()) {
            return true;
        }
        if (springEnvironment != null) {
            for (String profile : springEnvironment.getActiveProfiles()) {
                if ("prod".equalsIgnoreCase(profile) || "production".equalsIgnoreCase(profile)) {
                    return true;
                }
            }
        }
        return false;
    }

    @Transactional(readOnly = true)
    public BigDecimal getDecimalConfig(String key, BigDecimal fallback) {
        return configRepo.findById(key)
                .map(SystemConfigurationEntity::getConfigValue)
                .map(v -> {
                    try {
                        return new BigDecimal(v.trim());
                    } catch (Exception ex) {
                        return fallback;
                    }
                })
                .orElse(fallback);
    }

    @Transactional(readOnly = true)
    public int getIntConfig(String key, int fallback) {
        return configRepo.findById(key)
                .map(SystemConfigurationEntity::getConfigValue)
                .map(v -> {
                    try {
                        return Integer.parseInt(v.trim());
                    } catch (Exception ex) {
                        return fallback;
                    }
                })
                .orElse(fallback);
    }

    @Transactional(readOnly = true)
    public boolean getBooleanConfig(String key, boolean fallback) {
        return configRepo.findById(key)
                .map(SystemConfigurationEntity::getConfigValue)
                .map(v -> Boolean.parseBoolean(v.trim()))
                .orElse(fallback);
    }

    @Transactional(readOnly = true)
    public String getStringConfig(String key, String fallback) {
        return configRepo.findById(key)
                .map(SystemConfigurationEntity::getConfigValue)
                .map(String::trim)
                .filter(StringUtils::hasText)
                .orElse(fallback);
    }

    @Transactional
    public void upsertSystemConfigValue(String key, String value, String category, String description) {
        SystemConfigurationEntity cfg = configRepo.findById(key).orElseGet(() -> {
            SystemConfigurationEntity created = new SystemConfigurationEntity();
            created.setConfigKey(key);
            created.setCategory(category);
            created.setDescription(description);
            created.setDataType("STRING");
            created.setDefaultValue(value != null ? value : "");
            created.setEnvironment("ALL");
            return created;
        });
        cfg.setConfigValue(value != null ? value : "");
        cfg.setUpdatedByEmail("system@ratvic.in");
        cfg.setUpdatedAt(Instant.now());
        configRepo.save(cfg);

        if (historyRepo.findByConfigKeyOrderByChangedAtDesc(key).isEmpty()) {
            ConfigurationChangeHistoryEntity baseline = new ConfigurationChangeHistoryEntity();
            baseline.setConfigKey(key);
            baseline.setPreviousValue(cfg.isSensitive() ? "[REDACTED]" : cfg.getDefaultValue());
            baseline.setNewValue(cfg.isSensitive() ? "[REDACTED]" : cfg.getConfigValue());
            baseline.setChangedByEmail("system@ratvic.in");
            baseline.setReason("Automated system configuration bootstrap");
            baseline.setCorrelationId(UUID.randomUUID().toString().substring(0, 12));
            historyRepo.save(baseline);
        }
    }

    @Transactional
    public Map<String, Object> getSystemSummary() {
        List<Map<String, Object>> checks = runHealthProbes();
        boolean rustHealthy = checks.stream()
                .filter(c -> "RUST_RECONCILIATION_ENGINE".equals(c.get("serviceName")))
                .findFirst()
                .map(c -> "HEALTHY".equals(c.get("status")))
                .orElse(false);
        boolean rlsEnabled = checks.stream()
                .filter(c -> "POSTGRES_RLS".equals(c.get("serviceName")))
                .findFirst()
                .map(c -> "HEALTHY".equals(c.get("status")))
                .orElse(false);

        List<Map<String, Object>> configList = configRepo.findAllByOrderByCategoryAscConfigKeyAsc().stream()
                .map(this::toConfigDto)
                .toList();

        List<ConfigurationChangeHistoryEntity> history = historyRepo.findTop100ByOrderByChangedAtDesc();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("rustEngineHealthy", rustHealthy);
        out.put("rlsEnabled", rlsEnabled);
        out.put("configs", configList);
        out.put("healthChecks", checks);
        out.put("changeHistory", history);
        out.put("checkedAt", Instant.now());
        return out;
    }

    @Transactional
    public List<Map<String, Object>> runHealthProbes() {
        List<Map<String, Object>> results = new ArrayList<>();

        // 1. Spring Boot Control Plane API (self)
        results.add(recordProbe("SPRING_BACKEND_API", "HEALTHY", 0L, properties.getPublicApiUrl(),
                "Spring Boot control plane online.", "CONFIGURED", "PRIMARY_CONTROL_PLANE", Map.of()));

        // 2. PostgreSQL Primary Database
        long dbStart = System.nanoTime();
        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            long ms = (System.nanoTime() - dbStart) / 1_000_000L;
            results.add(recordProbe("POSTGRES_DATABASE", "HEALTHY", ms, "jdbc:postgresql",
                    "PostgreSQL primary database reachable.", "CONFIGURED", "MANAGED_CLOUD", Map.of()));
        } catch (Exception ex) {
            long ms = (System.nanoTime() - dbStart) / 1_000_000L;
            results.add(recordProbe("POSTGRES_DATABASE", "UNAVAILABLE", ms, "jdbc:postgresql",
                    ex.getMessage(), "CONFIGURED", "MANAGED_CLOUD", Map.of()));
        }

        // 3. PostgreSQL Row-Level Security verification (both ENABLE and FORCE)
        long rlsStart = System.nanoTime();
        try {
            Integer rlsTables = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
                            + "WHERE n.nspname = 'public' AND c.relrowsecurity = TRUE",
                    Integer.class);
            Integer forcedTables = jdbcTemplate.queryForObject(
                    "SELECT COUNT(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace "
                            + "WHERE n.nspname = 'public' AND c.relrowsecurity = TRUE AND c.relforcerowsecurity = TRUE",
                    Integer.class);
            long ms = (System.nanoTime() - rlsStart) / 1_000_000L;
            boolean ok = rlsTables != null && rlsTables > 0 && forcedTables != null && forcedTables > 0;
            results.add(recordProbe(
                    "POSTGRES_RLS",
                    ok ? "HEALTHY" : "DEGRADED",
                    ms,
                    ok ? forcedTables + "/" + rlsTables + " tenant tables FORCE RLS active" : "Insufficient FORCE RLS enforcement",
                    ok ? "Fail-closed FORCE ROW LEVEL SECURITY verified across tenant tables."
                            : "Fail-closed FORCE ROW LEVEL SECURITY policies are incomplete.",
                    ok ? "CONFIGURED" : "MISCONFIGURED",
                    "DATABASE_POLICY",
                    Map.of("rlsTables", rlsTables == null ? 0 : rlsTables,
                            "forcedTables", forcedTables == null ? 0 : forcedTables)));
        } catch (Exception ex) {
            long ms = (System.nanoTime() - rlsStart) / 1_000_000L;
            results.add(recordProbe("POSTGRES_RLS", "DEGRADED", ms, "pg_class", ex.getMessage(),
                    "UNKNOWN", "DATABASE_POLICY", Map.of()));
        }

        // 4. Rust Deterministic Reconciliation & Policy Engine (strict real probe)
        RustEngineClient.RustProbeResult rust = rustEngineClient.probeHealth();
        results.add(recordProbe(
                "RUST_RECONCILIATION_ENGINE",
                rust.healthy() ? "HEALTHY" : "UNAVAILABLE",
                rust.latencyMs(),
                rust.endpoint(),
                rust.healthy() ? "Deterministic fixed-point decimal Rust engine verified."
                        : (rust.errorMessage() != null ? rust.errorMessage() : "Rust sidecar unreachable"),
                "CONFIGURED",
                rust.endpoint() != null && rust.endpoint().contains("127.0.0.1") ? "EMBEDDED_SIDECAR" : "EXTERNAL_SERVICE",
                Map.of()));

        // 5. Redis Rate-Limit / Session Cache
        if (redisConnectionFactory.isPresent()) {
            long redisStart = System.nanoTime();
            try (var conn = redisConnectionFactory.get().getConnection()) {
                String pong = conn.ping();
                long ms = (System.nanoTime() - redisStart) / 1_000_000L;
                boolean ok = pong != null && pong.equalsIgnoreCase("PONG");
                results.add(recordProbe("REDIS_CACHE", ok ? "HEALTHY" : "DEGRADED", ms, "redis",
                        ok ? "Redis cache PING verified." : "Unexpected PING response: " + pong,
                        "CONFIGURED", "MANAGED_CLOUD", Map.of()));
            } catch (Exception ex) {
                long ms = (System.nanoTime() - redisStart) / 1_000_000L;
                results.add(recordProbe("REDIS_CACHE", "UNAVAILABLE", ms, "redis", ex.getMessage(),
                        "CONFIGURED", "MANAGED_CLOUD", Map.of()));
            }
        } else {
            results.add(recordProbe("REDIS_CACHE", "DISABLED", 0L, "not-wired",
                    "RedisConnectionFactory bean unavailable.", "DISABLED_BY_CONFIG", "NOT_CONFIGURED", Map.of()));
        }

        // 6. Email Delivery Provider (Resend)
        String resendKey = properties.getResend().getApiKey();
        boolean resendReady = StringUtils.hasText(resendKey) && !resendKey.startsWith("re_test_placeholder");
        boolean webhookReady = StringUtils.hasText(properties.getResend().getWebhookSecret());
        results.add(recordProbe(
                "EMAIL_PROVIDER_RESEND",
                resendReady ? "HEALTHY" : "DEGRADED",
                0L,
                properties.getResend().getBaseUrl(),
                resendReady
                        ? (webhookReady
                            ? "Resend API key and webhook signature secret configured (config check)."
                            : "Resend API key configured, but RESEND_WEBHOOK_SECRET is missing (webhooks rejected).")
                        : "RESEND_API_KEY not configured; transactional mail falls back to server log mode.",
                resendReady ? (webhookReady ? "CONFIGURED" : "MISSING_WEBHOOK_SECRET") : "MISSING_API_KEY",
                "MANAGED_CLOUD",
                Map.of(
                        "probeKind", "CONFIG_CHECK",
                        "webhookSecretConfigured", webhookReady,
                        "requiredEnvVars", List.of("RESEND_API_KEY", "RESEND_WEBHOOK_SECRET", "RESEND_FROM_EMAIL"))));

        boolean productionEnv = isProductionEnvironment();

        // 7. Document Intelligence (Docling)
        if (doclingClient != null) {
            AiStackProbeSupport.ProbeSnapshot docling = doclingClient.probeHealth(productionEnv);
            results.add(recordProbe(
                    "DOCLING_DOCUMENT_WORKER",
                    docling.status(),
                    docling.latencyMs(),
                    docling.endpoint(),
                    docling.reason(),
                    docling.configurationStatus(),
                    docling.deploymentMode(),
                    docling.details()));
        }

        // 8. LangGraph Agent Orchestrator
        if (orchestratorClient != null) {
            AiStackProbeSupport.ProbeSnapshot orch = orchestratorClient.probeHealth(productionEnv);
            results.add(recordProbe(
                    "LANGGRAPH_AGENT_ORCHESTRATOR",
                    orch.status(),
                    orch.latencyMs(),
                    orch.endpoint(),
                    orch.reason(),
                    orch.configurationStatus(),
                    orch.deploymentMode(),
                    orch.details()));
        }

        // 9. LiteLLM AI Gateway
        if (liteLlmClient != null) {
            AiStackProbeSupport.ProbeSnapshot llm = liteLlmClient.probeHealth(productionEnv);
            results.add(recordProbe(
                    "LITELLM_AI_GATEWAY",
                    llm.status(),
                    llm.latencyMs(),
                    llm.endpoint(),
                    llm.reason(),
                    llm.configurationStatus(),
                    llm.deploymentMode(),
                    llm.details()));
        }

        return results;
    }

    @Transactional
    public Map<String, Object> runSingleHealthProbe(String serviceName) {
        if (!StringUtils.hasText(serviceName)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SERVICE_NAME", "serviceName is required.");
        }
        String target = serviceName.trim().toUpperCase(Locale.ROOT);
        return runHealthProbes().stream()
                .filter(p -> target.equalsIgnoreCase(String.valueOf(p.get("serviceName"))))
                .findFirst()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SERVICE_PROBE_NOT_FOUND",
                        "Unknown monitored service: " + serviceName));
    }

    private Map<String, Object> recordProbe(
            String serviceName,
            String status,
            Long latencyMs,
            String target,
            String reasonOrError,
            String configurationStatus,
            String deploymentMode,
            Map<String, Object> details) {
        Instant now = Instant.now();
        InfrastructureHealthCheckEntity entity = healthRepo.findById(serviceName)
                .orElseGet(() -> {
                    InfrastructureHealthCheckEntity created = new InfrastructureHealthCheckEntity();
                    created.setServiceName(serviceName);
                    return created;
                });
        boolean unhealthy = "UNAVAILABLE".equals(status)
                || "UNREACHABLE".equals(status)
                || "MISCONFIGURED".equals(status)
                || "DEGRADED".equals(status);
        String truncatedError = reasonOrError != null && reasonOrError.length() > 490
                ? reasonOrError.substring(0, 490)
                : reasonOrError;
        entity.setStatus(status);
        entity.setLatencyMs(latencyMs);
        entity.setEndpointOrTarget(target != null && target.length() > 250 ? target.substring(0, 250) : target);
        // Persist diagnostic/remediation reason in errorMessage only when non-healthy, while always returning reason in DTO.
        entity.setErrorMessage("HEALTHY".equals(status) ? null : truncatedError);
        entity.setConfigurationStatus(configurationStatus);
        entity.setDeploymentMode(deploymentMode);
        entity.setDetails(details != null ? details : Map.of());
        entity.setLastCheckedAt(now);
        if ("HEALTHY".equals(status)) {
            entity.setLastSuccessAt(now);
        } else if (unhealthy) {
            entity.setLastFailureAt(now);
        }
        healthRepo.save(entity);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("serviceName", entity.getServiceName());
        dto.put("status", entity.getStatus());
        dto.put("latencyMs", entity.getLatencyMs());
        dto.put("endpointOrTarget", entity.getEndpointOrTarget());
        dto.put("errorMessage", entity.getErrorMessage());
        dto.put("reason", reasonOrError);
        dto.put("configurationStatus", entity.getConfigurationStatus());
        dto.put("deploymentMode", entity.getDeploymentMode());
        dto.put("details", entity.getDetails());
        dto.put("lastCheckedAt", entity.getLastCheckedAt());
        dto.put("lastSuccessAt", entity.getLastSuccessAt());
        dto.put("lastFailureAt", entity.getLastFailureAt());
        return dto;
    }

    @Transactional
    public Map<String, Object> updateConfig(
            UUID actorUserId,
            String actorEmail,
            String configKey,
            String newValue,
            String reason,
            String ip) {
        SystemConfigurationEntity cfg = configRepo.findById(configKey)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONFIG_NOT_FOUND",
                        "Configuration key not found: " + configKey));

        String trimmed = newValue == null ? "" : newValue.trim();
        validateValue(cfg, trimmed);

        String previousValue = cfg.getConfigValue();
        String effectiveReason = StringUtils.hasText(reason) ? reason.trim() : "Updated via RATVIC Console";
        String correlationId = UUID.randomUUID().toString().substring(0, 12);

        cfg.setConfigValue(trimmed);
        cfg.setUpdatedByEmail(actorEmail);
        cfg.setUpdatedAt(Instant.now());
        cfg = configRepo.save(cfg);

        ConfigurationChangeHistoryEntity hist = new ConfigurationChangeHistoryEntity();
        hist.setConfigKey(configKey);
        hist.setPreviousValue(cfg.isSensitive() ? "[REDACTED]" : previousValue);
        hist.setNewValue(cfg.isSensitive() ? "[REDACTED]" : trimmed);
        hist.setChangedByEmail(actorEmail);
        hist.setReason(effectiveReason);
        hist.setCorrelationId(correlationId);
        historyRepo.save(hist);

        auditService.record(
                actorUserId,
                "SYSTEM_CONFIG_UPDATED",
                "SYSTEM_CONFIG",
                configKey,
                "SUCCESS",
                ip,
                Map.of(
                        "configKey", configKey,
                        "previousValue", cfg.isSensitive() ? "[REDACTED]" : previousValue,
                        "newValue", cfg.isSensitive() ? "[REDACTED]" : trimmed,
                        "reason", effectiveReason,
                        "correlationId", correlationId));

        return toConfigDto(cfg);
    }

    @Transactional
    public Map<String, Object> rollbackConfig(
            UUID actorUserId,
            String actorEmail,
            String configKey,
            UUID historyId,
            String reason,
            String ip) {
        SystemConfigurationEntity cfg = configRepo.findById(configKey)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONFIG_NOT_FOUND",
                        "Configuration key not found: " + configKey));
        if (cfg.isSensitive()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "ROLLBACK_NOT_SUPPORTED_FOR_SECRET",
                    "Sensitive configurations must be rotated explicitly.");
        }

        String targetValue;
        if (historyId != null) {
            ConfigurationChangeHistoryEntity entry = historyRepo.findById(historyId)
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "CONFIG_HISTORY_NOT_FOUND",
                            "Configuration history record not found."));
            if (!configKey.equals(entry.getConfigKey()) || !StringUtils.hasText(entry.getPreviousValue())) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ROLLBACK_TARGET",
                        "Selected history entry cannot be rolled back for this key.");
            }
            targetValue = entry.getPreviousValue();
        } else if (StringUtils.hasText(cfg.getDefaultValue())) {
            targetValue = cfg.getDefaultValue();
        } else {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_DEFAULT_VALUE",
                    "No default value defined for configuration key: " + configKey);
        }

        String rollbackReason = StringUtils.hasText(reason) ? reason.trim() : "Rollback initiated via RATVIC Console";
        return updateConfig(actorUserId, actorEmail, configKey, targetValue, rollbackReason, ip);
    }

    @Transactional(readOnly = true)
    public List<ConfigurationChangeHistoryEntity> getConfigHistory(String configKey) {
        if (StringUtils.hasText(configKey)) {
            return historyRepo.findByConfigKeyOrderByChangedAtDesc(configKey.trim());
        }
        return historyRepo.findTop100ByOrderByChangedAtDesc();
    }

    private void validateValue(SystemConfigurationEntity cfg, String val) {
        if (!StringUtils.hasText(val)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE",
                    "Configuration value cannot be empty.");
        }
        String type = cfg.getDataType() == null ? "STRING" : cfg.getDataType().toUpperCase(Locale.ROOT);
        switch (type) {
            case "BOOLEAN" -> {
                if (!"true".equalsIgnoreCase(val) && !"false".equalsIgnoreCase(val)) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE",
                            cfg.getConfigKey() + " must be 'true' or 'false'.");
                }
            }
            case "INTEGER" -> {
                int parsed;
                try {
                    parsed = Integer.parseInt(val);
                } catch (NumberFormatException ex) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE",
                            cfg.getConfigKey() + " must be a valid integer.");
                }
                checkNumericBounds(cfg, new BigDecimal(parsed));
            }
            case "DECIMAL" -> {
                BigDecimal parsed;
                try {
                    parsed = new BigDecimal(val);
                } catch (NumberFormatException ex) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE",
                            cfg.getConfigKey() + " must be a valid decimal number.");
                }
                checkNumericBounds(cfg, parsed);
            }
            case "JSON" -> {
                try {
                    objectMapper.readTree(val);
                } catch (Exception ex) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE",
                            cfg.getConfigKey() + " must be valid JSON.");
                }
            }
            default -> {
                if (val.length() > 480) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONFIG_VALUE",
                            cfg.getConfigKey() + " exceeds maximum length.");
                }
            }
        }
    }

    private void checkNumericBounds(SystemConfigurationEntity cfg, BigDecimal value) {
        String range = cfg.getAllowedRange();
        if (StringUtils.hasText(range) && range.contains("..")) {
            String[] parts = range.split("\\.\\.");
            if (parts.length == 2) {
                BigDecimal min = new BigDecimal(parts[0].trim());
                BigDecimal max = new BigDecimal(parts[1].trim());
                if (value.compareTo(min) < 0 || value.compareTo(max) > 0) {
                    throw new ApiException(HttpStatus.BAD_REQUEST, "CONFIG_OUT_OF_RANGE",
                            cfg.getConfigKey() + " value " + value + " is outside allowed range [" + min + " .. " + max + "].");
                }
            }
        }
    }

    public Map<String, Object> toConfigDto(SystemConfigurationEntity cfg) {
        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("configKey", cfg.getConfigKey());
        dto.put("configValue", cfg.isSensitive() ? "[MASKED]" : cfg.getConfigValue());
        dto.put("category", cfg.getCategory());
        dto.put("description", cfg.getDescription());
        dto.put("dataType", cfg.getDataType());
        dto.put("defaultValue", cfg.isSensitive() ? "[MASKED]" : cfg.getDefaultValue());
        dto.put("allowedRange", cfg.getAllowedRange());
        dto.put("environment", cfg.getEnvironment());
        dto.put("sensitive", cfg.isSensitive());
        dto.put("updatedByEmail", cfg.getUpdatedByEmail());
        dto.put("updatedAt", cfg.getUpdatedAt());
        return dto;
    }
}
