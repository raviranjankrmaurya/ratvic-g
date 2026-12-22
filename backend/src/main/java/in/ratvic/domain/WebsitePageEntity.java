// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "website_pages")
public class WebsitePageEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(nullable = false, unique = true, length = 120)
    private String slug;
    @Column(nullable = false, length = 200)
    private String title;
    @Column(name = "seo_title", nullable = false, length = 200)
    private String seoTitle;
    @Column(name = "seo_description", nullable = false, length = 320)
    private String seoDescription;
    @Column(name = "hero_eyebrow", length = 120)
    private String heroEyebrow;
    @Column(name = "hero_headline", nullable = false, length = 240)
    private String heroHeadline;
    @Column(name = "hero_subheadline", nullable = false, columnDefinition = "text")
    private String heroSubheadline;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "sections_json", nullable = false, columnDefinition = "jsonb")
    private JsonNode sectionsJson;
    @Column(nullable = false)
    private boolean published = true;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public String getSeoTitle() { return seoTitle; }
    public String getSeoDescription() { return seoDescription; }
    public String getHeroEyebrow() { return heroEyebrow; }
    public String getHeroHeadline() { return heroHeadline; }
    public String getHeroSubheadline() { return heroSubheadline; }
    public JsonNode getSectionsJson() { return sectionsJson; }
    public boolean isPublished() { return published; }
    public Instant getUpdatedAt() { return updatedAt; }
}
