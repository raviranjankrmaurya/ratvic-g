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
    public String getTitle() { return title; }
    public String getCategory() { return category; }
    public String getExcerpt() { return excerpt; }
    public String getBodyMarkdown() { return bodyMarkdown; }
    public String getAuthorName() { return authorName; }
    public String getAuthorRole() { return authorRole; }
    public int getReadTimeMinutes() { return readTimeMinutes; }
    public LocalDate getPublishedDate() { return publishedDate; }
    public String getImagePath() { return imagePath; }
    public boolean isPublished() { return published; }
}
