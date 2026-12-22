// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "email_delivery_events")
public class EmailDeliveryEventEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "svix_id", unique = true, length = 160)
    private String svixId;

    @Column(name = "provider_message_id", length = 160)
    private String providerMessageId;

    @Column(name = "event_type", nullable = false, length = 80)
    private String eventType;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "payload_json", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> payloadJson = Map.of();

    @Column(name = "processed_at", nullable = false)
    private Instant processedAt = Instant.now();

    public UUID getId() { return id; }
    public String getSvixId() { return svixId; }
    public void setSvixId(String svixId) { this.svixId = svixId; }
    public String getProviderMessageId() { return providerMessageId; }
    public void setProviderMessageId(String providerMessageId) { this.providerMessageId = providerMessageId; }
    public String getEventType() { return eventType; }
    public void setEventType(String eventType) { this.eventType = eventType; }
    public Map<String, Object> getPayloadJson() { return payloadJson; }
    public void setPayloadJson(Map<String, Object> payloadJson) { this.payloadJson = payloadJson == null ? Map.of() : payloadJson; }
    public Instant getProcessedAt() { return processedAt; }
}
