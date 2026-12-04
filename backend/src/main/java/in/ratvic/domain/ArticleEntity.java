package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "articles")
public class ArticleEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;
    @Column(nullable = false, unique = true, length = 160)
    private String slug;
    @Column(nullable = false, length = 220)
    private String title;
    @Column(nullable = false, length = 80)
    private String category;
    @Column(nullable = false, length = 320)
    private String excerpt;
    @Column(name = "body_markdown", nullable = false, columnDefinition = "text")
    private String bodyMarkdown;
    @Column(name = "author_name", nullable = false, length = 120)
    private String authorName;
    @Column(name = "author_role", nullable = false, length = 120)
    private String authorRole;
    @Column(name = "read_time_minutes", nullable = false)
    private int readTimeMinutes;
    @Column(name = "published_date", nullable = false)
    private LocalDate publishedDate;
    @Column(name = "image_path", nullable = false, length = 255)
    private String imagePath;
    @Column(nullable = false)
    private boolean published = true;

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public void setSlug(String slug) { this.slug = slug; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }
    public String getExcerpt() { return excerpt; }
    public void setExcerpt(String excerpt) { this.excerpt = excerpt; }
    public String getBodyMarkdown() { return bodyMarkdown; }
    public void setBodyMarkdown(String bodyMarkdown) { this.bodyMarkdown = bodyMarkdown; }
    public String getAuthorName() { return authorName; }
    public void setAuthorName(String authorName) { this.authorName = authorName; }
    public String getAuthorRole() { return authorRole; }
    public void setAuthorRole(String authorRole) { this.authorRole = authorRole; }
    public int getReadTimeMinutes() { return readTimeMinutes; }
    public void setReadTimeMinutes(int readTimeMinutes) { this.readTimeMinutes = readTimeMinutes; }
    public LocalDate getPublishedDate() { return publishedDate; }
    public void setPublishedDate(LocalDate publishedDate) { this.publishedDate = publishedDate; }
    public String getImagePath() { return imagePath; }
    public void setImagePath(String imagePath) { this.imagePath = imagePath; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }
}
