package in.ratvic.domain;

import jakarta.persistence.*;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "services")
public class ServiceEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(nullable = false, unique = true, length = 120)
    private String slug;
    @Column(nullable = false, length = 180)
    private String title;
    @Column(nullable = false, length = 320)
    private String summary;
    @Column(nullable = false, length = 80)
    private String category;
    @Column(name = "delivery_model", nullable = false, length = 120)
    private String deliveryModel;
    @Column(name = "architecture_notes", nullable = false, columnDefinition = "text")
    private String architectureNotes;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "capabilities_json", nullable = false, columnDefinition = "jsonb")
    private List<String> capabilities;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "governance_controls_json", nullable = false, columnDefinition = "jsonb")
    private List<String> governanceControls;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "deliverables_json", nullable = false, columnDefinition = "jsonb")
    private List<String> deliverables;
    @Column(name = "image_path", nullable = false, length = 255)
    private String imagePath;
    @Column(name = "display_order", nullable = false)
    private int displayOrder;
    @Column(nullable = false)
    private boolean published = true;

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public String getSummary() { return summary; }
    public String getCategory() { return category; }
    public String getDeliveryModel() { return deliveryModel; }
    public String getArchitectureNotes() { return architectureNotes; }
    public List<String> getCapabilities() { return capabilities; }
    public List<String> getGovernanceControls() { return governanceControls; }
    public List<String> getDeliverables() { return deliverables; }
    public String getImagePath() { return imagePath; }
    public int getDisplayOrder() { return displayOrder; }
    public boolean isPublished() { return published; }
}
