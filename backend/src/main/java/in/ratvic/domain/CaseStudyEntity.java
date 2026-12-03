package in.ratvic.domain;

import jakarta.persistence.*;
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
    private List<String> stack;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "outcomes_json", nullable = false, columnDefinition = "jsonb")
    private List<String> outcomes;
    @Column(name = "image_path", nullable = false, length = 255)
    private String imagePath;
    @Column(name = "display_order", nullable = false)
    private int displayOrder;
    @Column(nullable = false)
    private boolean published = true;

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public String getClassificationLabel() { return classificationLabel; }
    public String getIndustrySlug() { return industrySlug; }
    public String getSummary() { return summary; }
    public String getChallenge() { return challenge; }
    public String getArchitecture() { return architecture; }
    public String getGovernanceNotes() { return governanceNotes; }
    public List<String> getStack() { return stack; }
    public List<String> getOutcomes() { return outcomes; }
    public String getImagePath() { return imagePath; }
    public int getDisplayOrder() { return displayOrder; }
    public boolean isPublished() { return published; }
}
