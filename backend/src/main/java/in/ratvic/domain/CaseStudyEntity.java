// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "case_studies")
public class CaseStudyEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(nullable = false, unique = true, length = 140)
    private String slug;
    @Column(nullable = false, length = 200)
    private String title;
    @Column(name = "classification_label", nullable = false, length = 80)
    private String classificationLabel;
    @Column(name = "industry_slug", nullable = false, length = 120)
    private String industrySlug;
    @Column(nullable = false, length = 320)
    private String summary;
    @Column(nullable = false, columnDefinition = "text")
    private String challenge;
    @Column(nullable = false, columnDefinition = "text")
    private String architecture;
    @Column(name = "governance_notes", nullable = false, columnDefinition = "text")
    private String governanceNotes;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "stack_json", nullable = false, columnDefinition = "jsonb")
    private List<String> stack = List.of();
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "outcomes_json", nullable = false, columnDefinition = "jsonb")
    private List<String> outcomes = List.of();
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
    public String getClassificationLabel() { return classificationLabel; }
    public void setClassificationLabel(String classificationLabel) { this.classificationLabel = classificationLabel; }
    public String getIndustrySlug() { return industrySlug; }
    public void setIndustrySlug(String industrySlug) { this.industrySlug = industrySlug; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public String getChallenge() { return challenge; }
    public void setChallenge(String challenge) { this.challenge = challenge; }
    public String getArchitecture() { return architecture; }
    public void setArchitecture(String architecture) { this.architecture = architecture; }
    public String getGovernanceNotes() { return governanceNotes; }
    public void setGovernanceNotes(String governanceNotes) { this.governanceNotes = governanceNotes; }
    public List<String> getStack() { return stack; }
    public void setStack(List<String> stack) { this.stack = stack; }
    public List<String> getOutcomes() { return outcomes; }
    public void setOutcomes(List<String> outcomes) { this.outcomes = outcomes; }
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
