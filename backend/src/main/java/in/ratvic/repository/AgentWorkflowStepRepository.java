// Copyright (c) 2026 Raviranjankumar (RATVIC). All rights reserved.

package in.ratvic.repository;

import in.ratvic.domain.AgentWorkflowStepEntity;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AgentWorkflowStepRepository extends JpaRepository<AgentWorkflowStepEntity, UUID> {
    List<AgentWorkflowStepEntity> findByOrganizationIdAndWorkflowRunIdOrderByStepOrderAsc(
            UUID organizationId, UUID workflowRunId);
}
