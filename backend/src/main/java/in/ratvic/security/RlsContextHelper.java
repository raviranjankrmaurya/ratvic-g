// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.security;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Sets transaction-local PostgreSQL session GUCs used by Row-Level Security policies.
 * Because is_local = true, these settings automatically clear when the DB transaction completes.
 */
@Component
public class RlsContextHelper {

    private final JdbcTemplate jdbcTemplate;

    public RlsContextHelper(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void enableAdminBypass() {
        jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', 'true', true)", String.class);
    }

    public void bindOrganization(UUID orgId) {
        if (orgId == null) {
            return;
        }
        jdbcTemplate.queryForObject("SELECT set_config('app.rls_bypass', '', true)", String.class);
        jdbcTemplate.queryForObject("SELECT set_config('app.current_org_id', ?, true)", String.class, orgId.toString());
    }
}
