package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "email_campaigns")
public class EmailCampaignEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, length = 200)
    private String name;

    @Column(nullable = false, length = 220)
    private String subject;

    @Column(name = "html_body", nullable = false, columnDefinition = "text")
    private String htmlBody;

    @Column(name = "template_id")
    private UUID templateId;

    @Column(name = "segment_id")
    private UUID segmentId;

    @Column(nullable = false, length = 40)
    private String status = "DRAFT";

    @Column(name = "scheduled_for")
    private Instant scheduledFor;

    @Column(name = "sent_count", nullable = false)
    private int sentCount = 0;

    @Column(name = "delivered_count", nullable = false)
    private int deliveredCount = 0;

    @Column(name = "bounced_count", nullable = false)
    private int bouncedCount = 0;

    @Column(name = "unsubscribed_count", nullable = false)
    private int unsubscribedCount = 0;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getSubject() { return subject; }
    public void setSubject(String subject) { this.subject = subject; }
    public String getHtmlBody() { return htmlBody; }
    public void setHtmlBody(String htmlBody) { this.htmlBody = htmlBody; }
    public UUID getTemplateId() { return templateId; }
    public void setTemplateId(UUID templateId) { this.templateId = templateId; }
    public UUID getSegmentId() { return segmentId; }
    public void setSegmentId(UUID segmentId) { this.segmentId = segmentId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public Instant getScheduledFor() { return scheduledFor; }
    public void setScheduledFor(Instant scheduledFor) { this.scheduledFor = scheduledFor; }
    public int getSentCount() { return sentCount; }
    public void setSentCount(int sentCount) { this.sentCount = sentCount; }
    public int getDeliveredCount() { return deliveredCount; }
    public void setDeliveredCount(int deliveredCount) { this.deliveredCount = deliveredCount; }
    public int getBouncedCount() { return bouncedCount; }
    public void setBouncedCount(int bouncedCount) { this.bouncedCount = bouncedCount; }
    public int getUnsubscribedCount() { return unsubscribedCount; }
    public void setUnsubscribedCount(int unsubscribedCount) { this.unsubscribedCount = unsubscribedCount; }
    public Instant getCreatedAt() { return createdAt; }
}
