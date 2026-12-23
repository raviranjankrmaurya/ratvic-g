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
        results.add(recordProbe("SPRING_BACKEND_API", "HEALTHY", 0L, properties.getPublicApiUrl(), null));

        // 2. PostgreSQL Primary Database
        long dbStart = System.nanoTime();
        try {
            jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            long ms = (System.nanoTime() - dbStart) / 1_000_000L;
            results.add(recordProbe("POSTGRES_DATABASE", "HEALTHY", ms, "jdbc:postgresql", null));
        } catch (Exception ex) {
            long ms = (System.nanoTime() - dbStart) / 1_000_000L;
            results.add(recordProbe("POSTGRES_DATABASE", "UNREACHABLE", ms, "jdbc:postgresql", ex.getMessage()));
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
                    ok ? null : "Fail-closed FORCE ROW LEVEL SECURITY policies are incomplete."));
        } catch (Exception ex) {
            long ms = (System.nanoTime() - rlsStart) / 1_000_000L;
            results.add(recordProbe("POSTGRES_RLS", "UNKNOWN", ms, "pg_class", ex.getMessage()));
        }

        // 4. Rust Deterministic Reconciliation & Policy Engine (strict real probe)
        RustEngineClient.RustProbeResult rust = rustEngineClient.probeHealth();
        results.add(recordProbe(
                "RUST_RECONCILIATION_ENGINE",
                rust.healthy() ? "HEALTHY" : "UNREACHABLE",
                rust.latencyMs(),
                rust.endpoint(),
                rust.healthy() ? null : (rust.errorMessage() != null ? rust.errorMessage() : "Rust sidecar unreachable")));

        // 5. Redis Rate-Limit / Session Cache
        if (redisConnectionFactory.isPresent()) {
            long redisStart = System.nanoTime();
            try (var conn = redisConnectionFactory.get().getConnection()) {
                String pong = conn.ping();
                long ms = (System.nanoTime() - redisStart) / 1_000_000L;
                boolean ok = pong != null && pong.equalsIgnoreCase("PONG");
                results.add(recordProbe("REDIS_CACHE", ok ? "HEALTHY" : "DEGRADED", ms, "redis", ok ? null : "Unexpected PING response: " + pong));
            } catch (Exception ex) {
                long ms = (System.nanoTime() - redisStart) / 1_000_000L;
                results.add(recordProbe("REDIS_CACHE", "UNREACHABLE", ms, "redis", ex.getMessage()));
            }
        } else {
            results.add(recordProbe("REDIS_CACHE", "UNKNOWN", 0L, "not-wired", "RedisConnectionFactory bean unavailable"));
        }

        // 6. Email Delivery Provider (Resend)
        String resendKey = properties.getResend().getApiKey();
        boolean resendReady = StringUtils.hasText(resendKey) && !resendKey.startsWith("re_test_placeholder");
        results.add(recordProbe(
                "EMAIL_PROVIDER_RESEND",
                resendReady ? "HEALTHY" : "DEGRADED",
                0L,
                properties.getResend().getBaseUrl(),
                resendReady ? null : "RESEND_API_KEY not configured; transactional mail falls back to server log mode."));

        // 7. Document Intelligence (Docling)
        if (doclingClient != null) {
            Map<String, Object> docling = doclingClient.health();
            String st = String.valueOf(docling.getOrDefault("status", "DOWN"));
            boolean healthy = "UP".equalsIgnoreCase(st) || "OK".equalsIgnoreCase(st) || "healthy".equalsIgnoreCase(st);
            results.add(recordProbe(
                    "DOCLING_DOCUMENT_WORKER",
                    "DISABLED".equals(st) ? "DEGRADED" : (healthy ? "HEALTHY" : "UNREACHABLE"),
                    0L,
                    properties.getDocling().getBaseUrl(),
                    healthy ? null : "Docling worker status: " + st));
        }

        // 8. LangGraph Agent Orchestrator
        if (orchestratorClient != null) {
            Map<String, Object> orch = orchestratorClient.health();
            String st = String.valueOf(orch.getOrDefault("status", "DOWN"));
            boolean healthy = "UP".equalsIgnoreCase(st) || "OK".equalsIgnoreCase(st) || "healthy".equalsIgnoreCase(st);
            results.add(recordProbe(
                    "LANGGRAPH_AGENT_ORCHESTRATOR",
                    "DISABLED".equals(st) ? "DEGRADED" : (healthy ? "HEALTHY" : "UNREACHABLE"),
                    0L,
                    properties.getAgentOrchestrator().getBaseUrl(),
                    healthy ? null : "Agent orchestrator status: " + st));
        }

        // 9. LiteLLM AI Gateway
        if (liteLlmClient != null) {
            Map<String, Object> llm = liteLlmClient.health();
            String st = String.valueOf(llm.getOrDefault("status", "DOWN"));
            boolean healthy = "UP".equalsIgnoreCase(st) || "OK".equalsIgnoreCase(st) || "healthy".equalsIgnoreCase(st);
            results.add(recordProbe(
                    "LITELLM_AI_GATEWAY",
                    "DISABLED".equals(st) ? "DEGRADED" : (healthy ? "HEALTHY" : "UNREACHABLE"),
                    0L,
                    properties.getLiteLlm().getBaseUrl(),
                    healthy ? null : "LiteLLM gateway status: " + st));
        }

        return results;
    }

    private Map<String, Object> recordProbe(
            String serviceName,
            String status,
            Long latencyMs,
            String target,
            String errorMessage) {
        Instant now = Instant.now();
        InfrastructureHealthCheckEntity entity = healthRepo.findById(serviceName)
                .orElseGet(() -> {
                    InfrastructureHealthCheckEntity created = new InfrastructureHealthCheckEntity();
                    created.setServiceName(serviceName);
                    return created;
                });
        entity.setStatus(status);
        entity.setLatencyMs(latencyMs);
        entity.setEndpointOrTarget(target != null && target.length() > 250 ? target.substring(0, 250) : target);
        entity.setErrorMessage(errorMessage != null && errorMessage.length() > 490 ? errorMessage.substring(0, 490) : errorMessage);
        entity.setLastCheckedAt(now);
        if ("HEALTHY".equals(status)) {
            entity.setLastSuccessAt(now);
        } else if ("UNREACHABLE".equals(status) || "DEGRADED".equals(status)) {
            entity.setLastFailureAt(now);
        }
        healthRepo.save(entity);

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("serviceName", entity.getServiceName());
        dto.put("status", entity.getStatus());
        dto.put("latencyMs", entity.getLatencyMs());
        dto.put("endpointOrTarget", entity.getEndpointOrTarget());
        dto.put("errorMessage", entity.getErrorMessage());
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
