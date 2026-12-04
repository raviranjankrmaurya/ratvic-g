package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "admin_projects")
public class AdminProjectEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_name", nullable = false, length = 200)
    private String organizationName;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(nullable = false, length = 120)
    private String phase;

    @Column(nullable = false, length = 40)
    private String status = "ON_TRACK";

    @Column(name = "owner_email", nullable = false, length = 255)
    private String ownerEmail;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public String getOrganizationName() { return organizationName; }
    public String getName() { return name; }
    public String getPhase() { return phase; }
    public String getStatus() { return status; }
    public String getOwnerEmail() { return ownerEmail; }
    public Instant getUpdatedAt() { return updatedAt; }
}
