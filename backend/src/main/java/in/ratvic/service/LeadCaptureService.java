package in.ratvic.service;

import in.ratvic.domain.ConsultationRequestEntity;
import in.ratvic.domain.ContactEnquiryEntity;
import in.ratvic.domain.CrmLeadEntity;
import in.ratvic.repository.ConsultationRequestRepository;
import in.ratvic.repository.ContactEnquiryRepository;
import in.ratvic.repository.CrmLeadRepository;
import in.ratvic.web.dto.LeadDtos.*;
import in.ratvic.web.exception.ApiException;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class LeadCaptureService {

    private final ContactEnquiryRepository contactRepository;
    private final ConsultationRequestRepository consultationRepository;
    private final CrmLeadRepository crmLeadRepository;
    private final EmailService emailService;

    public LeadCaptureService(
            ContactEnquiryRepository contactRepository,
            ConsultationRequestRepository consultationRepository,
            CrmLeadRepository crmLeadRepository,
            EmailService emailService) {
        this.contactRepository = contactRepository;
        this.consultationRepository = consultationRepository;
        this.crmLeadRepository = crmLeadRepository;
        this.emailService = emailService;
    }

    @Transactional
    public LeadSubmissionResponse submitContactEnquiry(ContactEnquiryRequest req) {
        ContactEnquiryEntity entity = new ContactEnquiryEntity();
        entity.setFullName(req.fullName().trim());
        entity.setWorkEmail(req.workEmail().trim().toLowerCase());
        entity.setCompanyName(req.companyName().trim());
        entity.setPhone(req.phone());
        entity.setTopic(req.topic().trim());
        entity.setMessage(req.message().trim());
        entity.setSourcePage(req.sourcePage());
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
        ZoneId zone;
        try {
            zone = ZoneId.of(req.timezone().trim());
        } catch (Exception ex) {
            zone = ZoneOffset.UTC;
        }
        LocalDate todayInZone = LocalDate.now(zone);
        if (req.preferredDate().isBefore(todayInZone)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CONSULTATION_DATE",
                    "Consultation date cannot be in the past for timezone " + zone.getId() + ".");
        }

        ConsultationRequestEntity entity = new ConsultationRequestEntity();
        entity.setFullName(req.fullName().trim());
        entity.setWorkEmail(req.workEmail().trim().toLowerCase());
        entity.setCompanyName(req.companyName().trim());
        entity.setRoleTitle(req.roleTitle());
        entity.setIndustry(req.industry().trim());
        entity.setPreferredDate(req.preferredDate());
        entity.setPreferredTimeSlot(req.preferredTimeSlot().trim());
        entity.setTimezone(zone.getId());
        entity.setFocusArea(req.focusArea().trim());
        entity.setErpStack(req.erpStack());
        entity.setNotes(req.notes());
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
