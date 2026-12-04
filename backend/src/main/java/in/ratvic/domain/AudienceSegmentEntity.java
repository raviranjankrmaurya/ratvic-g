package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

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

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getFilterDescription() { return filterDescription; }
    public void setFilterDescription(String filterDescription) { this.filterDescription = filterDescription; }
    public Instant getCreatedAt() { return createdAt; }
}
