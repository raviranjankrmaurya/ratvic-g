package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.ObjectMapper;
import in.ratvic.repository.ConsultationRequestRepository;
import in.ratvic.repository.ContactEnquiryRepository;
import in.ratvic.repository.CrmLeadRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

class PublicAndLeadsIntegrationTest extends AbstractPostgresIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ContactEnquiryRepository contactRepo;

    @Autowired
    private ConsultationRequestRepository consultationRepo;

    @Autowired
    private CrmLeadRepository crmLeadRepo;

    @Test
    void seededCmsEndpointsReturnCompleteContent() throws Exception {
        mockMvc.perform(get("/api/v1/public/services"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(6));

        mockMvc.perform(get("/api/v1/public/solutions/invoice-po-reconciliation"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.slug").value("invoice-po-reconciliation"));

        mockMvc.perform(get("/api/v1/public/industries"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5));

        mockMvc.perform(get("/api/v1/public/case-studies"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        mockMvc.perform(get("/api/v1/public/articles").param("category", "Architecture"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)));
    }

    @Test
    void contactAndConsultationFormsPersistAndValidateDates() throws Exception {
        long leadsBefore = crmLeadRepo.count();

        mockMvc.perform(post("/api/v1/public/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Vikram Desai",
                                "workEmail", "vikram@exportcorp.in",
                                "companyName", "ExportCorp Logistics",
                                "phone", "+91-9876543210",
                                "topic", "Invoice & PO Reconciliation",
                                "message", "Looking to integrate deterministic 3-way invoice matching with SAP.",
                                "sourcePage", "/contact"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("NEW"));

        assertThat(contactRepo.count()).isGreaterThanOrEqualTo(1);

        // Past date rejected
        mockMvc.perform(post("/api/v1/public/consultations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Meera Nair",
                                "workEmail", "meera@industrial.in",
                                "companyName", "Industrial Precision Ltd",
                                "industry", "Manufacturing",
                                "preferredDate", LocalDate.now().minusDays(2).toString(),
                                "preferredTimeSlot", "11:00",
                                "timezone", "Asia/Kolkata",
                                "focusArea", "AI Agent Development"
                        ))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_CONSULTATION_DATE"));

        // Future date accepted
        mockMvc.perform(post("/api/v1/public/consultations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Meera Nair",
                                "workEmail", "meera@industrial.in",
                                "companyName", "Industrial Precision Ltd",
                                "industry", "Manufacturing",
                                "preferredDate", LocalDate.now().plusDays(5).toString(),
                                "preferredTimeSlot", "11:00",
                                "timezone", "Asia/Kolkata",
                                "focusArea", "AI Agent Development",
                                "erpStack", "SAP S/4HANA"
                        ))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("REQUESTED"));

        assertThat(consultationRepo.count()).isGreaterThanOrEqualTo(1);
        assertThat(crmLeadRepo.count()).isEqualTo(leadsBefore + 2);

        // Duplicate contact enquiry within window rejected (409 DUPLICATE_ENQUIRY)
        mockMvc.perform(post("/api/v1/public/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Vikram Desai",
                                "workEmail", "vikram@exportcorp.in",
                                "companyName", "ExportCorp Logistics",
                                "topic", "Invoice & PO Reconciliation",
                                "message", "Looking to integrate deterministic 3-way invoice matching with SAP."
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_ENQUIRY"));

        // Duplicate consultation booking for same email/date/slot rejected (409 DUPLICATE_CONSULTATION)
        mockMvc.perform(post("/api/v1/public/consultations")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Meera Nair",
                                "workEmail", "meera@industrial.in",
                                "companyName", "Industrial Precision Ltd",
                                "industry", "Manufacturing",
                                "preferredDate", LocalDate.now().plusDays(5).toString(),
                                "preferredTimeSlot", "11:00",
                                "timezone", "Asia/Kolkata",
                                "focusArea", "AI Agent Development"
                        ))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_CONSULTATION"));

        // Honeypot spam submission ignored without creating records
        long contactsBeforeBot = contactRepo.count();
        long leadsBeforeBot = crmLeadRepo.count();
        mockMvc.perform(post("/api/v1/public/contact")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "fullName", "Spam Bot",
                                "workEmail", "bot@spam.example",
                                "companyName", "Bot Corp",
                                "topic", "Invoice & PO Reconciliation",
                                "message", "Automated spam payload filling honeypot.",
                                "website", "https://spam.example"
                        ))))
                .andExpect(status().isCreated());
        assertThat(contactRepo.count()).isEqualTo(contactsBeforeBot);
        assertThat(crmLeadRepo.count()).isEqualTo(leadsBeforeBot);
    }

    @Test
    void reconciliationPreviewReturnsDeterministicAuditResult() throws Exception {
        mockMvc.perform(post("/api/v1/public/reconcile-preview")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "tenantId", "ratvic-preview",
                                "purchaseOrderNumber", "PO-2026-440",
                                "invoiceNumber", "INV-7712",
                                "currency", "INR",
                                "poLines", List.of(Map.of(
                                        "sku", "VALVE-SS316",
                                        "description", "SS316 Control Valve",
                                        "quantity", 10,
                                        "unitPrice", 1500.00
                                )),
                                "invoiceLines", List.of(Map.of(
                                        "sku", "VALVE-SS316",
                                        "description", "SS316 Control Valve",
                                        "quantity", 10,
                                        "unitPrice", 1620.00
                                )),
                                "poTaxTotal", 2700.00,
                                "invoiceTaxTotal", 2916.00
                        ))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.decision").value("HOLD_FOR_HUMAN_APPROVAL"))
                .andExpect(jsonPath("$.auditDigestSha256").isNotEmpty());
    }
}
