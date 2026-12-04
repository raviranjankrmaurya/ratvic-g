package in.ratvic.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "platform_products")
public class PlatformProductEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true, length = 80)
    private String code;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(nullable = false, length = 80)
    private String category;

    @Column(nullable = false, length = 40)
    private String version = "1.0.0";

    @Column(name = "release_status", nullable = false, length = 40)
    private String releaseStatus = "GA";

    @Column(name = "default_monthly_usd", nullable = false, precision = 12, scale = 2)
    private BigDecimal defaultMonthlyUsd = BigDecimal.ZERO;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getVersion() { return version; }
    public void setVersion(String version) { this.version = version; }
    public String getReleaseStatus() { return releaseStatus; }
    public void setReleaseStatus(String releaseStatus) { this.releaseStatus = releaseStatus; }
    public BigDecimal getDefaultMonthlyUsd() { return defaultMonthlyUsd; }
    public void setDefaultMonthlyUsd(BigDecimal defaultMonthlyUsd) { this.defaultMonthlyUsd = defaultMonthlyUsd; }
    public Instant getCreatedAt() { return createdAt; }
}
