// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import in.ratvic.domain.ConsultationRequestEntity;
import in.ratvic.domain.ContactEnquiryEntity;
import in.ratvic.domain.CrmLeadEntity;
import in.ratvic.repository.ConsultationRequestRepository;
import in.ratvic.repository.ContactEnquiryRepository;
import in.ratvic.repository.CrmLeadRepository;
import in.ratvic.web.dto.LeadDtos.*;
import in.ratvic.web.exception.ApiException;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
public class LeadCaptureService {

    private final ContactEnquiryRepository contactRepository;
    private final ConsultationRequestRepository consultationRepository;
    private final CrmLeadRepository crmLeadRepository;
    private final EmailService emailService;
    private final TurnstileVerificationService turnstileVerificationService;

    public LeadCaptureService(
            ContactEnquiryRepository contactRepository,
            ConsultationRequestRepository consultationRepository,
            CrmLeadRepository crmLeadRepository,
            EmailService emailService,
            TurnstileVerificationService turnstileVerificationService) {
        this.contactRepository = contactRepository;
        this.consultationRepository = consultationRepository;
        this.crmLeadRepository = crmLeadRepository;
        this.emailService = emailService;
        this.turnstileVerificationService = turnstileVerificationService;
    }

    @Transactional
    public LeadSubmissionResponse submitContactEnquiry(ContactEnquiryRequest req) {
        return submitContactEnquiry(req, null);
    }

    @Transactional
    public LeadSubmissionResponse submitContactEnquiry(ContactEnquiryRequest req, String remoteIp) {
        if (StringUtils.hasText(req.website())) {
            // Silently ignore automated honeypot spam without storing or sending mail
            return new LeadSubmissionResponse(
                    UUID.randomUUID(),
                    "NEW",
                    "Your enquiry has been logged with the RATVIC engineering desk.",
                    Instant.now());
        }
        turnstileVerificationService.verifyOrThrow(req.captchaToken(), remoteIp);

        String normalizedEmail = req.workEmail().trim().toLowerCase();
        String topic = req.topic().trim();
        String message = req.message().trim();

        Optional<ContactEnquiryEntity> recentDuplicate = contactRepository
                .findTopByWorkEmailIgnoreCaseAndTopicOrderByCreatedAtDesc(normalizedEmail, topic);
        if (recentDuplicate.isPresent()) {
            ContactEnquiryEntity prev = recentDuplicate.get();
            boolean withinWindow = prev.getCreatedAt().plus(Duration.ofMinutes(10)).isAfter(Instant.now());
            if (withinWindow && message.equalsIgnoreCase(prev.getMessage().trim())) {
                throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_ENQUIRY",
                        "An enquiry with these details was already logged recently.");
            }
        }

        ContactEnquiryEntity entity = new ContactEnquiryEntity();
        entity.setFullName(req.fullName().trim());
        entity.setWorkEmail(normalizedEmail);
        entity.setCompanyName(req.companyName().trim());
        entity.setPhone(StringUtils.hasText(req.phone()) ? req.phone().trim() : null);
        entity.setTopic(topic);
        entity.setMessage(message);
        entity.setSourcePage(StringUtils.hasText(req.sourcePage()) ? req.sourcePage().trim() : "/contact");
        entity = contactRepository.save(entity);

        CrmLeadEntity lead = new CrmLeadEntity();
        lead.setEmail(entity.getWorkEmail());
        lead.setFullName(entity.getFullName());
        lead.setCompanyName(entity.getCompanyName());
        lead.setLeadSource("CONTACT_FORM");
        lead.setReferenceType("CONTACT_ENQUIRY");
        lead.setReferenceId(entity.getId());
        lead.setMetadataJson(Map.of("topic", entity.getTopic()));
        crmLeadRepository.save(lead);

        emailService.sendLeadNotification(
                "New Contact Enquiry: " + entity.getCompanyName(),
                "Name: %s\nEmail: %s\nCompany: %s\nTopic: %s\nMessage:\n%s"
                        .formatted(entity.getFullName(), entity.getWorkEmail(), entity.getCompanyName(),
                                entity.getTopic(), entity.getMessage()));

        return new LeadSubmissionResponse(
                entity.getId(),
                entity.getStatus(),
                "Your enquiry has been logged with the RATVIC engineering desk.",
                entity.getCreatedAt());
    }

    @Transactional
    public LeadSubmissionResponse submitConsultation(ConsultationBookingRequest req) {
        return submitConsultation(req, null);
    }

    @Transactional
    public LeadSubmissionResponse submitConsultation(ConsultationBookingRequest req, String remoteIp) {
        if (StringUtils.hasText(req.website())) {
            return new LeadSubmissionResponse(
                    UUID.randomUUID(),
                    "REQUESTED",
                    "Consultation request recorded. A solutions architect will confirm your calendar slot.",
                    Instant.now());
        }
        turnstileVerificationService.verifyOrThrow(req.captchaToken(), remoteIp);

        ZoneId zone;
        try {
            zone = ZoneId.of(req.timezone().trim());
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TIMEZONE",
                    "Provide a valid IANA timezone identifier.");
        }
        LocalDate todayInZone = LocalDate.now(zone);
        if (req.preferredDate().isBefore(todayInZone)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONSULTATION_DATE",
                    "Consultation date cannot be in the past for timezone " + zone.getId() + ".");
        }

        String normalizedEmail = req.workEmail().trim().toLowerCase();
        String slot = req.preferredTimeSlot().trim();
        Optional<ConsultationRequestEntity> duplicateSlot = consultationRepository
                .findTopByWorkEmailIgnoreCaseAndPreferredDateAndPreferredTimeSlotOrderByCreatedAtDesc(
                        normalizedEmail, req.preferredDate(), slot);
        if (duplicateSlot.isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "DUPLICATE_CONSULTATION",
                    "A consultation request for this email, date, and time slot is already queued.");
        }

        ConsultationRequestEntity entity = new ConsultationRequestEntity();
        entity.setFullName(req.fullName().trim());
        entity.setWorkEmail(normalizedEmail);
        entity.setCompanyName(req.companyName().trim());
        entity.setRoleTitle(StringUtils.hasText(req.roleTitle()) ? req.roleTitle().trim() : null);
        entity.setIndustry(req.industry().trim());
        entity.setPreferredDate(req.preferredDate());
        entity.setPreferredTimeSlot(slot);
        entity.setTimezone(zone.getId());
        entity.setFocusArea(req.focusArea().trim());
        entity.setErpStack(StringUtils.hasText(req.erpStack()) ? req.erpStack().trim() : null);
        entity.setNotes(StringUtils.hasText(req.notes()) ? req.notes().trim() : null);
        entity = consultationRepository.save(entity);

        CrmLeadEntity lead = new CrmLeadEntity();
        lead.setEmail(entity.getWorkEmail());
        lead.setFullName(entity.getFullName());
        lead.setCompanyName(entity.getCompanyName());
        lead.setLeadSource("CONSULTATION_BOOKING");
        lead.setReferenceType("CONSULTATION_REQUEST");
        lead.setReferenceId(entity.getId());
        lead.setMetadataJson(Map.of(
                "industry", entity.getIndustry(),
                "preferredDate", entity.getPreferredDate().toString(),
                "preferredTimeSlot", entity.getPreferredTimeSlot(),
                "timezone", entity.getTimezone(),
                "focusArea", entity.getFocusArea()));
        crmLeadRepository.save(lead);

        emailService.sendLeadNotification(
                "Consultation Request: " + entity.getCompanyName() + " (" + entity.getPreferredDate() + ")",
                "Name: %s\nEmail: %s\nCompany: %s\nIndustry: %s\nDate: %s %s (%s)\nFocus: %s"
                        .formatted(entity.getFullName(), entity.getWorkEmail(), entity.getCompanyName(),
                                entity.getIndustry(), entity.getPreferredDate(), entity.getPreferredTimeSlot(),
                                entity.getTimezone(), entity.getFocusArea()));

        return new LeadSubmissionResponse(
                entity.getId(),
                entity.getStatus(),
                "Consultation request recorded. A solutions architect will confirm your calendar slot.",
                entity.getCreatedAt());
    }
}
