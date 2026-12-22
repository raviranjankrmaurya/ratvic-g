// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.controller;

import in.ratvic.service.LeadCaptureService;
import in.ratvic.web.dto.LeadDtos.*;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/public")
public class LeadController {

    private final LeadCaptureService leadCaptureService;

    public LeadController(LeadCaptureService leadCaptureService) {
        this.leadCaptureService = leadCaptureService;
    }

    @PostMapping("/contact")
    public ResponseEntity<LeadSubmissionResponse> submitContact(
            @Valid @RequestBody ContactEnquiryRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(leadCaptureService.submitContactEnquiry(request, extractClientIp(httpRequest)));
    }

    @PostMapping("/consultations")
    public ResponseEntity<LeadSubmissionResponse> submitConsultation(
            @Valid @RequestBody ConsultationBookingRequest request,
            HttpServletRequest httpRequest) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(leadCaptureService.submitConsultation(request, extractClientIp(httpRequest)));
    }

    private String extractClientIp(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        String forwarded = request.getHeader("X-Forwarded-For");
        if (StringUtils.hasText(forwarded)) {
            int commaIdx = forwarded.indexOf(',');
            return (commaIdx > 0 ? forwarded.substring(0, commaIdx) : forwarded).trim();
        }
        return request.getRemoteAddr();
    }
}
