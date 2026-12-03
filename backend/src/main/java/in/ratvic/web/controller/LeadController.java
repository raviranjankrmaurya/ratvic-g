package in.ratvic.web.controller;

import in.ratvic.service.LeadCaptureService;
import in.ratvic.web.dto.LeadDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/public")
public class LeadController {

    private final LeadCaptureService leadCaptureService;

    public LeadController(LeadCaptureService leadCaptureService) {
        this.leadCaptureService = leadCaptureService;
    }

    @PostMapping("/contact")
    public ResponseEntity<LeadSubmissionResponse> submitContact(@Valid @RequestBody ContactEnquiryRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(leadCaptureService.submitContactEnquiry(request));
    }

    @PostMapping("/consultations")
    public ResponseEntity<LeadSubmissionResponse> submitConsultation(
            @Valid @RequestBody ConsultationBookingRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(leadCaptureService.submitConsultation(request));
    }
}
