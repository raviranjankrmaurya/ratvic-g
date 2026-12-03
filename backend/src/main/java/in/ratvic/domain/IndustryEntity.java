package in.ratvic.domain;

import jakarta.persistence.*;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "industries")
public class IndustryEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(nullable = false, unique = true, length = 120)
    private String slug;
    @Column(nullable = false, length = 180)
    private String title;
    @Column(nullable = false, length = 320)
    private String summary;
    @Column(name = "operational_context", nullable = false, columnDefinition = "text")
    private String operationalContext;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "pain_points_json", nullable = false, columnDefinition = "jsonb")
    private List<String> painPoints;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "automations_json", nullable = false, columnDefinition = "jsonb")
    private List<String> automations;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "compliance_json", nullable = false, columnDefinition = "jsonb")
    private List<String> compliance;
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
    public String getOperationalContext() { return operationalContext; }
    public List<String> getPainPoints() { return painPoints; }
    public List<String> getAutomations() { return automations; }
    public List<String> getCompliance() { return compliance; }
    public String getImagePath() { return imagePath; }
    public int getDisplayOrder() { return displayOrder; }
    public boolean isPublished() { return published; }
}
