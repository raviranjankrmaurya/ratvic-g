package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

class DocumentMigrationChainIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void cleanPostgresAppliesDocumentAndUsageMigrationsInForwardOrder() {
        List<String> applied = jdbcTemplate.queryForList(
                "select version from flyway_schema_history where success = true and version in ('21','22','23','24','25') order by installed_rank",
                String.class);

        assertThat(applied).containsExactly("21", "22", "23", "24", "25");
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from information_schema.columns where table_name='documents' and column_name in ('storage_provider','deleted_at','deleted_by_user_id','deleted_reason','malware_scan_status')",
                Integer.class)).isEqualTo(5);
    }

    @Test
    void usageLedgerMigrationEnablesAndForcesRlsWithTenantPolicy() {
        Boolean rlsEnabled = jdbcTemplate.queryForObject(
                "select relrowsecurity from pg_class where oid = 'ai_usage_events'::regclass", Boolean.class);
        Boolean rlsForced = jdbcTemplate.queryForObject(
                "select relforcerowsecurity from pg_class where oid = 'ai_usage_events'::regclass", Boolean.class);
        Integer policyCount = jdbcTemplate.queryForObject(
                "select count(*) from pg_policies where tablename='ai_usage_events' and policyname='tenant_isolation_ai_usage_events'",
                Integer.class);

        assertThat(rlsEnabled).isTrue();
        assertThat(rlsForced).isTrue();
        assertThat(policyCount).isEqualTo(1);
    }
}
