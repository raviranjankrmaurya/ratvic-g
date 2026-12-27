// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.domain.AuditLogEntity;
import in.ratvic.domain.SecurityAlertEntity;
import in.ratvic.repository.AuditLogRepository;
import in.ratvic.repository.SecurityAlertRepository;
import in.ratvic.security.RlsContextHelper;
import in.ratvic.web.exception.ApiException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Admin Control Plane Audit Ledger & Security Alert Management.
 * Executes SQL-level filtering, N+1-free LEFT JOIN resolution, deterministic keyset/tie-broken ordering,
 * and bounded export truncation metadata directly in PostgreSQL.
 */
@Service
public class AdminAuditSecurityService {

    public static final int DEFAULT_EXPORT_LIMIT = 500;
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final AuditLogRepository auditRepo;
    private final SecurityAlertRepository alertRepo;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private RlsContextHelper rlsContext;

    public AdminAuditSecurityService(
            AuditLogRepository auditRepo,
            SecurityAlertRepository alertRepo,
            AuditService auditService,
            JdbcTemplate jdbcTemplate,
            ObjectMapper objectMapper) {
        this.auditRepo = auditRepo;
        this.alertRepo = alertRepo;
        this.auditService = auditService;
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
    }

    @Autowired(required = false)
    public void setRlsContext(RlsContextHelper rlsContext) {
        this.rlsContext = rlsContext;
    }

    private void enableAdminBypass() {
        if (rlsContext != null) {
            rlsContext.enableAdminBypass();
        }
    }

    @Transactional(readOnly = true)
    public List<AuditLogEntity> getLegacyTop100() {
        enableAdminBypass();
        return auditRepo.findTop100ByOrderByCreatedAtDesc().stream()
                .map(this::withRedactedMetadata)
                .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, Object> queryLedger(
            String q,
            String eventType,
            String outcome,
            String severity,
            UUID organizationId,
            String actorEmail,
            Instant fromDate,
            Instant toDate,
            int page,
            int size) {
        enableAdminBypass();
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));

        SqlFilter filter = buildSqlFilter(q, eventType, outcome, severity, organizationId, actorEmail, fromDate, toDate);
        Object[] args = filter.params().toArray();

        Map<String, Object> counts = jdbcTemplate.queryForMap("""
                SELECT COUNT(*)::bigint AS total_count,
                       COUNT(*) FILTER (WHERE UPPER(COALESCE(NULLIF(a.severity, ''), 'INFO')) = 'CRITICAL')::bigint AS critical_count,
                       COUNT(*) FILTER (WHERE UPPER(COALESCE(NULLIF(a.severity, ''), 'INFO')) = 'HIGH')::bigint AS high_count
                FROM audit_logs a
                LEFT JOIN organizations o ON o.id = a.organization_id
                LEFT JOIN users u ON u.id = a.actor_user_id
                """ + filter.whereClause(), args);

        long totalCount = ((Number) counts.get("total_count")).longValue();
        long criticalCount = ((Number) counts.get("critical_count")).longValue();
        long highCount = ((Number) counts.get("high_count")).longValue();

        List<Map<String, Object>> pageItems = queryAuditRows(filter, safeSize, (long) safePage * safeSize);

        List<SecurityAlertEntity> alerts = alertRepo.findAllByOrderByCreatedAtDesc();
        long openAlerts = alerts.stream().filter(a -> "OPEN".equals(a.getStatus())).count();

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", pageItems);
        response.put("totalCount", totalCount);
        response.put("page", safePage);
        response.put("size", safeSize);
        response.put("totalPages", totalCount == 0 ? 0 : (long) Math.ceil((double) totalCount / safeSize));
        response.put("openAlertsCount", openAlerts);
        response.put("criticalEventsCount", criticalCount);
        response.put("highSeverityEventsCount", highCount);
        response.put("ledgerGuaranteeNote", "PostgreSQL append-only operational audit ledger (non-destructive; no cryptographic notarization claimed).");
        response.put("alerts", alerts);
        return response;
    }

    @Transactional(readOnly = true)
    public AuditExportResult exportLedger(
            String q,
            String eventType,
            String outcome,
            String severity,
            UUID organizationId,
            String actorEmail,
            Instant fromDate,
            Instant toDate) {
        enableAdminBypass();
        SqlFilter filter = buildSqlFilter(q, eventType, outcome, severity, organizationId, actorEmail, fromDate, toDate);
        Long totalCountObj = jdbcTemplate.queryForObject("""
                SELECT COUNT(*)::bigint
                FROM audit_logs a
                LEFT JOIN organizations o ON o.id = a.organization_id
                LEFT JOIN users u ON u.id = a.actor_user_id
                """ + filter.whereClause(), Long.class, filter.params().toArray());
        long totalCount = totalCountObj == null ? 0L : totalCountObj;
        List<Map<String, Object>> items = queryAuditRows(filter, DEFAULT_EXPORT_LIMIT, 0L);
        return new AuditExportResult(
                items,
                items.size(),
                totalCount,
                DEFAULT_EXPORT_LIMIT,
                totalCount > items.size());
    }

    public String renderExportCsv(AuditExportResult export) {
        StringBuilder sb = new StringBuilder();
        sb.append("id,createdAt,eventType,severity,outcome,organizationName,actorEmail,resourceType,resourceId,ipAddress,correlationId\n");
        for (Map<String, Object> row : export.items()) {
            sb.append(CrmSupport.csvCell(row.get("id"))).append(',')
                    .append(CrmSupport.csvCell(row.get("createdAt"))).append(',')
                    .append(CrmSupport.csvCell(row.get("eventType"))).append(',')
                    .append(CrmSupport.csvCell(row.get("severity"))).append(',')
                    .append(CrmSupport.csvCell(row.get("outcome"))).append(',')
                    .append(CrmSupport.csvCell(row.get("organizationName"))).append(',')
                    .append(CrmSupport.csvCell(row.get("actorEmail"))).append(',')
                    .append(CrmSupport.csvCell(row.get("resourceType"))).append(',')
                    .append(CrmSupport.csvCell(row.get("resourceId"))).append(',')
                    .append(CrmSupport.csvCell(row.get("ipAddress"))).append(',')
                    .append(CrmSupport.csvCell(row.get("correlationId"))).append('\n');
        }
        return sb.toString();
    }

    private List<Map<String, Object>> queryAuditRows(SqlFilter filter, int limit, long offset) {
        List<Object> pageParams = new ArrayList<>(filter.params());
        pageParams.add(limit);
        pageParams.add(offset);

        String sql = """
                SELECT a.id,
                       a.organization_id,
                       o.name AS organization_name,
                       a.actor_user_id,
                       COALESCE(NULLIF(a.actor_email, ''), u.email) AS resolved_actor_email,
                       a.event_type,
                       a.resource_type,
                       a.resource_id,
                       a.outcome,
                       COALESCE(NULLIF(a.severity, ''), 'INFO') AS severity,
                       a.ip_address,
                       a.correlation_id,
                       a.metadata_json::text AS metadata_json_text,
                       a.created_at
                FROM audit_logs a
                LEFT JOIN organizations o ON o.id = a.organization_id
                LEFT JOIN users u ON u.id = a.actor_user_id
                """ + filter.whereClause() + """
                ORDER BY a.created_at DESC, a.id DESC
                LIMIT ? OFFSET ?
                """;

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", rs.getObject("id", UUID.class));
            item.put("organizationId", rs.getObject("organization_id", UUID.class));
            item.put("organizationName", rs.getString("organization_name"));
            item.put("actorUserId", rs.getObject("actor_user_id", UUID.class));
            item.put("actorEmail", rs.getString("resolved_actor_email"));
            item.put("eventType", rs.getString("event_type"));
            item.put("resourceType", rs.getString("resource_type"));
            item.put("resourceId", rs.getString("resource_id"));
            item.put("outcome", rs.getString("outcome"));
            item.put("severity", rs.getString("severity"));
            item.put("ipAddress", rs.getString("ip_address"));
            item.put("correlationId", rs.getString("correlation_id"));
            item.put("metadataJson", AuditService.redactMetadata(parseMetadataJson(rs.getString("metadata_json_text"))));
            Timestamp ts = rs.getTimestamp("created_at");
            item.put("createdAt", ts != null ? ts.toInstant() : null);
            return item;
        }, pageParams.toArray());
    }

    private SqlFilter buildSqlFilter(
            String q,
            String eventType,
            String outcome,
            String severity,
            UUID organizationId,
            String actorEmail,
            Instant fromDate,
            Instant toDate) {
        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();

        if (organizationId != null) {
            where.append(" AND a.organization_id = ? ");
            params.add(organizationId);
        }
        if (StringUtils.hasText(eventType)) {
            where.append(" AND UPPER(a.event_type) LIKE ? ");
            params.add("%" + eventType.trim().toUpperCase(Locale.ROOT) + "%");
        }
        if (StringUtils.hasText(outcome)) {
            where.append(" AND UPPER(a.outcome) = ? ");
            params.add(outcome.trim().toUpperCase(Locale.ROOT));
        }
        if (StringUtils.hasText(severity)) {
            where.append(" AND UPPER(COALESCE(NULLIF(a.severity, ''), 'INFO')) = ? ");
            params.add(severity.trim().toUpperCase(Locale.ROOT));
        }
        if (StringUtils.hasText(actorEmail)) {
            where.append(" AND LOWER(COALESCE(NULLIF(a.actor_email, ''), u.email, '')) LIKE ? ");
            params.add("%" + actorEmail.trim().toLowerCase(Locale.ROOT) + "%");
        }
        if (fromDate != null) {
            where.append(" AND a.created_at >= ? ");
            params.add(Timestamp.from(fromDate));
        }
        if (toDate != null) {
            where.append(" AND a.created_at <= ? ");
            params.add(Timestamp.from(toDate));
        }
        if (StringUtils.hasText(q)) {
            String like = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
            where.append("""
                     AND (
                        LOWER(COALESCE(a.event_type, '')) LIKE ?
                        OR LOWER(COALESCE(a.resource_type, '')) LIKE ?
                        OR LOWER(COALESCE(a.resource_id, '')) LIKE ?
                        OR LOWER(COALESCE(a.outcome, '')) LIKE ?
                        OR LOWER(COALESCE(a.ip_address, '')) LIKE ?
                        OR LOWER(COALESCE(NULLIF(a.actor_email, ''), u.email, '')) LIKE ?
                        OR LOWER(COALESCE(o.name, '')) LIKE ?
                     )
                    """);
            for (int i = 0; i < 7; i++) {
                params.add(like);
            }
        }
        return new SqlFilter(where.toString(), params);
    }

    private Map<String, Object> parseMetadataJson(String raw) {
        if (!StringUtils.hasText(raw)) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(raw, MAP_TYPE);
        } catch (Exception ex) {
            return Map.of();
        }
    }

    @Transactional
    public SecurityAlertEntity updateAlertStatus(
            UUID actorUserId, String actorEmail, UUID alertId, String nextStatus, String resolutionNote, String ip) {
        enableAdminBypass();
        SecurityAlertEntity alert = alertRepo.findById(alertId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ALERT_NOT_FOUND", "Security alert not found."));
        String normalized = nextStatus == null ? "" : nextStatus.trim().toUpperCase(Locale.ROOT);
        if (!Set.of("OPEN", "ACKNOWLEDGED", "INVESTIGATING", "RESOLVED").contains(normalized)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ALERT_STATUS",
                    "Alert status must be OPEN, ACKNOWLEDGED, INVESTIGATING, or RESOLVED.");
        }

        Instant now = Instant.now();
        alert.setStatus(normalized);
        alert.setUpdatedAt(now);
        if ("ACKNOWLEDGED".equals(normalized) || "INVESTIGATING".equals(normalized)) {
            alert.setAcknowledgedByEmail(actorEmail);
            alert.setAcknowledgedAt(now);
        } else if ("RESOLVED".equals(normalized)) {
            if (alert.getAcknowledgedAt() == null) {
                alert.setAcknowledgedByEmail(actorEmail);
                alert.setAcknowledgedAt(now);
            }
            alert.setResolvedByEmail(actorEmail);
            alert.setResolvedAt(now);
            alert.setResolutionNote(StringUtils.hasText(resolutionNote) ? resolutionNote.trim() : "Resolved via Audit & Security Center");
        }
        alert = alertRepo.save(alert);

        auditService.record(actorUserId, "SECURITY_ALERT_" + normalized, "SECURITY_ALERT", alert.getId().toString(),
                "SUCCESS", ip, Map.of("alertType", alert.getAlertType(), "status", normalized));
        return alert;
    }

    private AuditLogEntity withRedactedMetadata(AuditLogEntity src) {
        src.setMetadataJson(AuditService.redactMetadata(src.getMetadataJson()));
        return src;
    }

    private record SqlFilter(String whereClause, List<Object> params) {}

    public record AuditExportResult(
            List<Map<String, Object>> items,
            int exportedCount,
            long totalCount,
            int exportLimit,
            boolean truncated) {}
}
