package in.ratvic.service;

import in.ratvic.domain.AuditLogEntity;
import in.ratvic.repository.AuditLogRepository;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    @Transactional
    public void record(
            UUID actorUserId,
            String eventType,
            String resourceType,
            String resourceId,
            String outcome,
            String ipAddress,
            Map<String, Object> metadata) {
        AuditLogEntity entry = new AuditLogEntity();
        entry.setActorUserId(actorUserId);
        entry.setEventType(eventType);
        entry.setResourceType(resourceType);
        entry.setResourceId(resourceId);
        entry.setOutcome(outcome);
        entry.setIpAddress(ipAddress);
        entry.setMetadataJson(metadata == null ? Map.of() : metadata);
        auditLogRepository.save(entry);
    }
}
