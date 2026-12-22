// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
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
    private List<String> capabilities = List.of();
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "governance_controls_json", nullable = false, columnDefinition = "jsonb")
    private List<String> governanceControls = List.of();
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "deliverables_json", nullable = false, columnDefinition = "jsonb")
    private List<String> deliverables = List.of();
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
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getDeliveryModel() { return deliveryModel; }
    public void setDeliveryModel(String deliveryModel) { this.deliveryModel = deliveryModel; }
    public String getArchitectureNotes() { return architectureNotes; }
    public void setArchitectureNotes(String architectureNotes) { this.architectureNotes = architectureNotes; }
    public List<String> getCapabilities() { return capabilities; }
    public void setCapabilities(List<String> capabilities) { this.capabilities = capabilities; }
    public List<String> getGovernanceControls() { return governanceControls; }
    public void setGovernanceControls(List<String> governanceControls) { this.governanceControls = governanceControls; }
    public List<String> getDeliverables() { return deliverables; }
    public void setDeliverables(List<String> deliverables) { this.deliverables = deliverables; }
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
