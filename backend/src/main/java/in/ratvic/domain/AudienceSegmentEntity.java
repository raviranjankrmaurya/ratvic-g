// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "audience_segments")
public class AudienceSegmentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 180)
    private String name;

    @Column(name = "filter_description", nullable = false, length = 320)
    private String filterDescription;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "criteria_json", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> criteriaJson = Map.of();

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getFilterDescription() { return filterDescription; }
    public void setFilterDescription(String filterDescription) { this.filterDescription = filterDescription; }
    public Map<String, Object> getCriteriaJson() { return criteriaJson; }
    public void setCriteriaJson(Map<String, Object> criteriaJson) { this.criteriaJson = criteriaJson == null ? Map.of() : criteriaJson; }
    public Instant getCreatedAt() { return createdAt; }
}
