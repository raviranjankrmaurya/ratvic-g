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
import jakarta.persistence.EntityManager;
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
    public static final int DEFAULT_ALERT_PAGE_SIZE = 25;
    public static final int MAX_ALERT_PAGE_SIZE = 50;
    private static final TypeReference<Map<String, Object>> MAP_TYPE = new TypeReference<>() {};

    private final AuditLogRepository auditRepo;
    private final SecurityAlertRepository alertRepo;
    private final AuditService auditService;
    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private RlsContextHelper rlsContext;

    @Autowired(required = false)
    private EntityManager entityManager;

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
        return queryLedger(
                q, eventType, outcome, severity, organizationId, actorEmail, fromDate, toDate,
                page, size, 0, DEFAULT_ALERT_PAGE_SIZE, null, null, null, null, null);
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
            int size,
            int alertPage,
            int alertSize,
            String alertStatus) {
        return queryLedger(
                q, eventType, outcome, severity, organizationId, actorEmail, fromDate, toDate,
                page, size, alertPage, alertSize, alertStatus, null, null, null, null);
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
            int size,
            int alertPage,
            int alertSize,
            String alertStatus,
            Instant cursorCreatedAt,
            UUID cursorId,
            Instant alertCursorCreatedAt,
            UUID alertCursorId) {
        enableAdminBypass();
        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(100, size));
        int safeAlertPage = Math.max(0, alertPage);
        int safeAlertSize = Math.max(1, Math.min(MAX_ALERT_PAGE_SIZE, alertSize));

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

        List<Map<String, Object>> pageItems = (cursorCreatedAt != null && cursorId != null)
                ? queryAuditRowsKeyset(filter, safeSize, cursorCreatedAt, cursorId)
                : queryAuditRows(filter, safeSize, (long) safePage * safeSize);

        StringBuilder alertScopeWhere = new StringBuilder(" WHERE 1=1 ");
        List<Object> alertCountParams = new ArrayList<>();
        if (organizationId != null) {
            alertScopeWhere.append(" AND sa.organization_id = ? ");
            alertCountParams.add(organizationId);
        }

        String normalizedAlertStatus = StringUtils.hasText(alertStatus)
                ? alertStatus.trim().toUpperCase(Locale.ROOT)
                : null;
        if (normalizedAlertStatus != null
                && !Set.of("OPEN", "ACKNOWLEDGED", "INVESTIGATING", "RESOLVED").contains(normalizedAlertStatus)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ALERT_STATUS",
                    "alertStatus must be OPEN, ACKNOWLEDGED, INVESTIGATING, or RESOLVED.");
        }

        String filteredCountExpr = normalizedAlertStatus != null
                ? "COUNT(*) FILTER (WHERE UPPER(sa.status) = ?)::bigint AS filtered_alerts_count\n"
                : "COUNT(*)::bigint AS filtered_alerts_count\n";
        List<Object> aggregateParams = new ArrayList<>();
        if (normalizedAlertStatus != null) {
            aggregateParams.add(normalizedAlertStatus);
        }
        aggregateParams.addAll(alertCountParams);

        Map<String, Object> alertCounts = jdbcTemplate.queryForMap("""
                SELECT COUNT(*)::bigint AS total_alerts_count,
                       COUNT(*) FILTER (WHERE UPPER(sa.status) = 'OPEN')::bigint AS open_alerts_count,
                       COUNT(*) FILTER (WHERE UPPER(COALESCE(NULLIF(sa.severity, ''), 'MEDIUM')) = 'CRITICAL')::bigint AS critical_alerts_count,
                       COUNT(*) FILTER (WHERE UPPER(sa.status) = 'OPEN' AND UPPER(COALESCE(NULLIF(sa.severity, ''), 'MEDIUM')) = 'CRITICAL')::bigint AS open_critical_alerts_count,
                       """ + filteredCountExpr + "\nFROM security_alerts sa\n" + alertScopeWhere, aggregateParams.toArray());

        long alertsTotalCount = ((Number) alertCounts.get("total_alerts_count")).longValue();
        long openAlerts = ((Number) alertCounts.get("open_alerts_count")).longValue();
        long criticalAlerts = ((Number) alertCounts.get("critical_alerts_count")).longValue();
        long openCriticalAlerts = ((Number) alertCounts.get("open_critical_alerts_count")).longValue();
        long alertsFilteredCount = ((Number) alertCounts.get("filtered_alerts_count")).longValue();

        List<Map<String, Object>> alerts = (alertCursorCreatedAt != null && alertCursorId != null)
                ? queryBoundedSecurityAlertsKeyset(organizationId, normalizedAlertStatus, safeAlertSize, alertCursorCreatedAt, alertCursorId)
                : queryBoundedSecurityAlerts(organizationId, normalizedAlertStatus, safeAlertSize, (long) safeAlertPage * safeAlertSize);

        Instant nextCursorCreatedAt = pageItems.isEmpty() ? null : (Instant) pageItems.get(pageItems.size() - 1).get("createdAt");
        UUID nextCursorId = pageItems.isEmpty() ? null : (UUID) pageItems.get(pageItems.size() - 1).get("id");
        boolean hasMore = (cursorCreatedAt != null && cursorId != null)
                ? pageItems.size() == safeSize
                : ((long) safePage + 1) * safeSize < totalCount;

        Instant nextAlertCursorCreatedAt = alerts.isEmpty() ? null : (Instant) alerts.get(alerts.size() - 1).get("createdAt");
        UUID nextAlertCursorId = alerts.isEmpty() ? null : (UUID) alerts.get(alerts.size() - 1).get("id");
        boolean alertHasMore = (alertCursorCreatedAt != null && alertCursorId != null)
                ? alerts.size() == safeAlertSize
                : ((long) safeAlertPage + 1) * safeAlertSize < alertsFilteredCount;

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("items", pageItems);
        response.put("totalCount", totalCount);
        response.put("page", safePage);
        response.put("size", safeSize);
        response.put("totalPages", totalCount == 0 ? 0 : (long) Math.ceil((double) totalCount / safeSize));
        response.put("nextCursorCreatedAt", hasMore ? nextCursorCreatedAt : null);
        response.put("nextCursorId", hasMore ? nextCursorId : null);
        response.put("hasMore", hasMore);
        response.put("openAlertsCount", openAlerts);
        response.put("criticalAlertsCount", criticalAlerts);
        response.put("openCriticalAlertsCount", openCriticalAlerts);
        response.put("alertsTotalCount", alertsTotalCount);
        response.put("alertsFilteredCount", alertsFilteredCount);
        response.put("alertPage", safeAlertPage);
        response.put("alertSize", safeAlertSize);
        response.put("alertTotalPages", alertsFilteredCount == 0 ? 0 : (long) Math.ceil((double) alertsFilteredCount / safeAlertSize));
        response.put("alertNextCursorCreatedAt", alertHasMore ? nextAlertCursorCreatedAt : null);
        response.put("alertNextCursorId", alertHasMore ? nextAlertCursorId : null);
        response.put("alertHasMore", alertHasMore);
        response.put("maxAlertPageSize", MAX_ALERT_PAGE_SIZE);
        response.put("criticalEventsCount", criticalCount);
        response.put("highSeverityEventsCount", highCount);
        response.put("ledgerGuaranteeNote", "PostgreSQL append-only operational audit ledger (non-destructive; no cryptographic notarization claimed).");
        response.put("alerts", alerts);
        return response;
    }

    private List<Map<String, Object>> queryBoundedSecurityAlertsKeyset(
            UUID organizationId,
            String alertStatus,
            int limit,
            Instant cursorCreatedAt,
            UUID cursorId) {
        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (organizationId != null) {
            where.append(" AND sa.organization_id = ? ");
            params.add(organizationId);
        }
        if (alertStatus != null) {
            where.append(" AND UPPER(sa.status) = ? ");
            params.add(alertStatus);
        }
        where.append(" AND (sa.created_at, sa.id) < (?, ?) ");
        params.add(Timestamp.from(cursorCreatedAt));
        params.add(cursorId);
        params.add(limit);

        String sql = """
                SELECT sa.id,
                       sa.audit_log_id,
                       sa.alert_type,
                       COALESCE(NULLIF(sa.severity, ''), 'MEDIUM') AS severity,
                       sa.status,
                       sa.organization_id,
                       sa.actor_email,
                       sa.summary,
                       sa.details_json::text AS details_json_text,
                       sa.acknowledged_by_email,
                       sa.acknowledged_at,
                       sa.resolved_by_email,
                       sa.resolved_at,
                       sa.resolution_note,
                       sa.dedup_key,
                       sa.occurrence_count,
                       sa.first_seen_at,
                       sa.last_seen_at,
                       sa.created_at,
                       sa.updated_at
                FROM security_alerts sa
                """ + where + """
                ORDER BY sa.created_at DESC, sa.id DESC
                LIMIT ?
                """;
        return mapSecurityAlertRows(sql, params);
    }

    private List<Map<String, Object>> queryBoundedSecurityAlerts(
            UUID organizationId,
            String alertStatus,
            int limit,
            long offset) {
        StringBuilder where = new StringBuilder(" WHERE 1=1 ");
        List<Object> params = new ArrayList<>();
        if (organizationId != null) {
            where.append(" AND sa.organization_id = ? ");
            params.add(organizationId);
        }
        if (alertStatus != null) {
            where.append(" AND UPPER(sa.status) = ? ");
            params.add(alertStatus);
        }
        params.add(limit);
        params.add(offset);

        String sql = """
                SELECT sa.id,
                       sa.audit_log_id,
                       sa.alert_type,
                       COALESCE(NULLIF(sa.severity, ''), 'MEDIUM') AS severity,
                       sa.status,
                       sa.organization_id,
                       sa.actor_email,
                       sa.summary,
                       sa.details_json::text AS details_json_text,
                       sa.acknowledged_by_email,
                       sa.acknowledged_at,
                       sa.resolved_by_email,
                       sa.resolved_at,
                       sa.resolution_note,
                       sa.dedup_key,
                       sa.occurrence_count,
                       sa.first_seen_at,
                       sa.last_seen_at,
                       sa.created_at,
                       sa.updated_at
                FROM security_alerts sa
                """ + where + """
                ORDER BY sa.created_at DESC, sa.id DESC
                LIMIT ? OFFSET ?
                """;
        return mapSecurityAlertRows(sql, params);
    }

    private List<Map<String, Object>> mapSecurityAlertRows(String sql, List<Object> params) {

        return jdbcTemplate.query(sql, (rs, rowNum) -> {
            Map<String, Object> alert = new LinkedHashMap<>();
            alert.put("id", rs.getObject("id", UUID.class));
            alert.put("auditLogId", rs.getObject("audit_log_id", UUID.class));
            alert.put("alertType", rs.getString("alert_type"));
            alert.put("severity", rs.getString("severity"));
            alert.put("status", rs.getString("status"));
            alert.put("organizationId", rs.getObject("organization_id", UUID.class));
            alert.put("actorEmail", rs.getString("actor_email"));
            alert.put("summary", rs.getString("summary"));
            alert.put("detailsJson", AuditService.redactMetadata(parseMetadataJson(rs.getString("details_json_text"))));
            alert.put("acknowledgedByEmail", rs.getString("acknowledged_by_email"));
            Timestamp ackAt = rs.getTimestamp("acknowledged_at");
            alert.put("acknowledgedAt", ackAt != null ? ackAt.toInstant() : null);
            alert.put("resolvedByEmail", rs.getString("resolved_by_email"));
            Timestamp resAt = rs.getTimestamp("resolved_at");
            alert.put("resolvedAt", resAt != null ? resAt.toInstant() : null);
            alert.put("resolutionNote", rs.getString("resolution_note"));
            alert.put("dedupKey", rs.getString("dedup_key"));
            alert.put("occurrenceCount", rs.getInt("occurrence_count"));
            Timestamp firstSeen = rs.getTimestamp("first_seen_at");
            alert.put("firstSeenAt", firstSeen != null ? firstSeen.toInstant() : null);
            Timestamp lastSeen = rs.getTimestamp("last_seen_at");
            alert.put("lastSeenAt", lastSeen != null ? lastSeen.toInstant() : null);
            Timestamp created = rs.getTimestamp("created_at");
            alert.put("createdAt", created != null ? created.toInstant() : null);
            Timestamp updated = rs.getTimestamp("updated_at");
            alert.put("updatedAt", updated != null ? updated.toInstant() : null);
            return alert;
        }, params.toArray());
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

    private List<Map<String, Object>> queryAuditRowsKeyset(
            SqlFilter filter,
            int limit,
            Instant cursorCreatedAt,
            UUID cursorId) {
        List<Object> pageParams = new ArrayList<>(filter.params());
        pageParams.add(Timestamp.from(cursorCreatedAt));
        pageParams.add(cursorId);
        pageParams.add(limit);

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
                  AND (a.created_at, a.id) < (?, ?)
                ORDER BY a.created_at DESC, a.id DESC
                LIMIT ?
                """;
        return mapAuditRows(sql, pageParams);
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
        return mapAuditRows(sql, pageParams);
    }

    private List<Map<String, Object>> mapAuditRows(String sql, List<Object> pageParams) {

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
        if (entityManager != null) {
            entityManager.detach(alert);
        }
        alert.setDetailsJson(AuditService.redactMetadata(alert.getDetailsJson()));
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
