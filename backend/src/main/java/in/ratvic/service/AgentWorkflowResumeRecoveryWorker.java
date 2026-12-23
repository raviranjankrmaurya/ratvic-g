// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Durable PostgreSQL outbox worker that recovers pending or failed LangGraph resume deliveries
 * after orchestrator restarts or transient network failures.
 */
@Component
public class AgentWorkflowResumeRecoveryWorker {

    private static final Logger log = LoggerFactory.getLogger(AgentWorkflowResumeRecoveryWorker.class);
    private final AgentOrchestrationService orchestrationService;
    private final AgentOrchestratorClient orchestratorClient;
    private final boolean enabled;

    public AgentWorkflowResumeRecoveryWorker(
            AgentOrchestrationService orchestrationService,
            AgentOrchestratorClient orchestratorClient,
            @Value("${RATVIC_AGENT_RESUME_RECOVERY_ENABLED:true}") boolean enabled) {
        this.orchestrationService = orchestrationService;
        this.orchestratorClient = orchestratorClient;
        this.enabled = enabled;
    }

    @Scheduled(fixedDelayString = "${RATVIC_AGENT_RESUME_POLL_MS:15000}",
            initialDelayString = "${RATVIC_AGENT_RESUME_INITIAL_DELAY_MS:20000}")
    public void poll() {
        if (!enabled || !orchestratorClient.isEnabled()) {
            return;
        }
        for (int i = 0; i < 5; i++) {
            try {
                if (!orchestrationService.recoverNextPendingResume()) {
                    return;
                }
            } catch (Exception ex) {
                log.warn("Outbox workflow resume recovery iteration failed: errorType={}",
                        ex.getClass().getSimpleName());
                return;
            }
        }
    }
}
