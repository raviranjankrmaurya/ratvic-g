package in.ratvic.web.controller;

import in.ratvic.domain.*;
import in.ratvic.repository.*;
import in.ratvic.security.RatvicUserPrincipal;
import in.ratvic.service.AuditService;
import in.ratvic.web.exception.ApiException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminConsoleController {

    private final OrganizationRepository orgRepo;
    private final OrganizationMemberRepository memberRepo;
    private final UserRepository userRepo;
    private final SupportTicketRepository ticketRepo;
    private final AdminProjectRepository projectRepo;
    private final AuditLogRepository auditRepo;
    private final AiAgentRepository agentRepo;
    private final AuditService auditService;

    public AdminConsoleController(
            OrganizationRepository orgRepo,
            OrganizationMemberRepository memberRepo,
            UserRepository userRepo,
            SupportTicketRepository ticketRepo,
            AdminProjectRepository projectRepo,
            AuditLogRepository auditRepo,
            AiAgentRepository agentRepo,
            AuditService auditService) {
        this.orgRepo = orgRepo;
        this.memberRepo = memberRepo;
        this.userRepo = userRepo;
        this.ticketRepo = ticketRepo;
        this.projectRepo = projectRepo;
        this.auditRepo = auditRepo;
        this.agentRepo = agentRepo;
        this.auditService = auditService;
    }

    @GetMapping("/organizations")
    public ResponseEntity<List<Map<String, Object>>> organizations() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (OrganizationEntity o : orgRepo.findAll()) {
            out.add(Map.of(
                    "id", o.getId(),
                    "name", o.getName(),
                    "slug", o.getSlug(),
                    "industry", o.getIndustry() == null ? "" : o.getIndustry(),
                    "companySize", o.getCompanySize() == null ? "" : o.getCompanySize(),
                    "country", o.getCountry() == null ? "" : o.getCountry(),
                    "memberCount", memberRepo.countByOrganizationId(o.getId()),
                    "createdAt", o.getCreatedAt()
            ));
        }
        return ResponseEntity.ok(out);
    }

    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> users() {
        List<Map<String, Object>> out = new ArrayList<>();
        for (UserEntity u : userRepo.findAll()) {
            out.add(Map.of(
                    "id", u.getId(),
                    "email", u.getEmail(),
                    "fullName", u.getFullName(),
                    "role", u.getRole(),
                    "accountStatus", u.getAccountStatus(),
                    "emailVerified", u.isEmailVerified(),
                    "onboardingCompleted", u.isOnboardingCompleted()
            ));
        }
        return ResponseEntity.ok(out);
    }

    @PatchMapping("/users/{id}")
    public ResponseEntity<Map<String, Object>> updateUser(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            @RequestBody Map<String, String> body,
            HttpServletRequest req) {
        UserEntity u = userRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "USER_NOT_FOUND", "User not found."));
        if (body.containsKey("role")) u.setRole(body.get("role"));
        if (body.containsKey("accountStatus")) u.setAccountStatus(body.get("accountStatus"));
        u = userRepo.save(u);
        auditService.record(principal.getUserId(), "ADMIN_USER_UPDATED", "USER", id.toString(),
                "SUCCESS", req.getRemoteAddr(), Map.of("role", u.getRole(), "status", u.getAccountStatus()));
        return ResponseEntity.ok(Map.of(
                "id", u.getId(),
                "email", u.getEmail(),
                "fullName", u.getFullName(),
                "role", u.getRole(),
                "accountStatus", u.getAccountStatus(),
                "emailVerified", u.isEmailVerified(),
                "onboardingCompleted", u.isOnboardingCompleted()
        ));
    }

    @GetMapping("/tickets")
    public ResponseEntity<List<SupportTicketEntity>> tickets() {
        return ResponseEntity.ok(ticketRepo.findAllByOrderByCreatedAtDesc());
    }

    @PatchMapping("/tickets/{id}")
    public ResponseEntity<SupportTicketEntity> updateTicket(
            @PathVariable UUID id,
            @RequestBody Map<String, String> body) {
        SupportTicketEntity t = ticketRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "TICKET_NOT_FOUND", "Ticket not found."));
        t.setStatus(body.getOrDefault("status", "IN_PROGRESS"));
        return ResponseEntity.ok(ticketRepo.save(t));
    }

    @GetMapping("/projects")
    public ResponseEntity<List<AdminProjectEntity>> projects() {
        return ResponseEntity.ok(projectRepo.findAllByOrderByUpdatedAtDesc());
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<List<AuditLogEntity>> globalAuditLogs() {
        return ResponseEntity.ok(auditRepo.findTop100ByOrderByCreatedAtDesc());
    }

    @GetMapping("/agents")
    public ResponseEntity<List<AiAgentEntity>> globalAgents() {
        return ResponseEntity.ok(agentRepo.findAll());
    }

    @PostMapping("/agents/{id}/emergency-disable")
    public ResponseEntity<AiAgentEntity> disableAgent(
            @AuthenticationPrincipal RatvicUserPrincipal principal,
            @PathVariable UUID id,
            HttpServletRequest req) {
        AiAgentEntity a = agentRepo.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "AGENT_NOT_FOUND", "Agent not found."));
        a.setStatus("DISABLED_EMERGENCY");
        a = agentRepo.save(a);
        auditService.record(principal.getUserId(), "ADMIN_EMERGENCY_DISABLE_AGENT", "AI_AGENT",
                id.toString(), "SUCCESS", req.getRemoteAddr(), Map.of());
        return ResponseEntity.ok(a);
    }
}
