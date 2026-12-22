// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.*;
import java.time.Instant;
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
    private List<String> controls = List.of();
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "integrations_json", nullable = false, columnDefinition = "jsonb")
    private List<String> integrations = List.of();
    @Column(name = "image_path", nullable = false, length = 255)
    private String imagePath;
    @Column(name = "display_order", nullable = false)
    private int displayOrder;
    @Column(nullable = false)
    private boolean published = true;
    @Column(nullable = false, length = 32)
    private String status = "PUBLISHED";
    @Column(name = "seo_title", length = 220)
    private String seoTitle;
    @Column(name = "seo_description", length = 320)
    private String seoDescription;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public String getDomain() { return domain; }
    public void setDomain(String domain) { this.domain = domain; }
    public String getArchitectureOverview() { return architectureOverview; }
    public void setArchitectureOverview(String architectureOverview) { this.architectureOverview = architectureOverview; }
    public JsonNode getWorkflowSteps() { return workflowSteps; }
    public void setWorkflowSteps(JsonNode workflowSteps) { this.workflowSteps = workflowSteps; }
    public List<String> getControls() { return controls; }
    public void setControls(List<String> controls) { this.controls = controls; }
    public List<String> getIntegrations() { return integrations; }
    public void setIntegrations(List<String> integrations) { this.integrations = integrations; }
    public String getImagePath() { return imagePath; }
    public void setImagePath(String imagePath) { this.imagePath = imagePath; }
    public int getDisplayOrder() { return displayOrder; }
    public void setDisplayOrder(int displayOrder) { this.displayOrder = displayOrder; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getSeoTitle() { return seoTitle; }
    public void setSeoTitle(String seoTitle) { this.seoTitle = seoTitle; }
    public String getSeoDescription() { return seoDescription; }
    public void setSeoDescription(String seoDescription) { this.seoDescription = seoDescription; }
    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
