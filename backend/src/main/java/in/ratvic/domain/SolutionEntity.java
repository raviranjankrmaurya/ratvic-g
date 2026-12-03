package in.ratvic.domain;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.*;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "solutions")
public class SolutionEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(nullable = false, unique = true, length = 120)
    private String slug;
    @Column(nullable = false, length = 180)
    private String title;
    @Column(nullable = false, length = 320)
    private String summary;
    @Column(nullable = false, length = 100)
    private String domain;
    @Column(name = "architecture_overview", nullable = false, columnDefinition = "text")
    private String architectureOverview;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "workflow_steps_json", nullable = false, columnDefinition = "jsonb")
    private JsonNode workflowSteps;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "controls_json", nullable = false, columnDefinition = "jsonb")
    private List<String> controls;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "integrations_json", nullable = false, columnDefinition = "jsonb")
    private List<String> integrations;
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
    public String getDomain() { return domain; }
    public String getArchitectureOverview() { return architectureOverview; }
    public JsonNode getWorkflowSteps() { return workflowSteps; }
    public List<String> getControls() { return controls; }
    public List<String> getIntegrations() { return integrations; }
    public String getImagePath() { return imagePath; }
    public int getDisplayOrder() { return displayOrder; }
    public boolean isPublished() { return published; }
}
