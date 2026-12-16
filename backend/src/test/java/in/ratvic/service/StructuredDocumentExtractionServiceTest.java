package in.ratvic.service;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class StructuredDocumentExtractionServiceTest {
    private final StructuredDocumentExtractionService service =
            new StructuredDocumentExtractionService(null, new ObjectMapper());

    @Test
    void keepsOnlyFieldsWhoseEvidenceExistsInSource() throws Exception {
        String source = "Invoice No INV-2026-44\nSupplier: Acme Components\nTotal: INR 1250.00";
        String output = """
                {
                  "documentType":"INVOICE",
                  "fields":{
                    "invoiceNumber":{"value":"INV-2026-44","confidence":0.98,"evidence":"Invoice No INV-2026-44"},
                    "supplierName":{"value":"Acme Components","confidence":0.91,"evidence":"Supplier: Acme Components"},
                    "totalAmount":{"value":"INR 1250.00","confidence":0.95,"evidence":"Total: INR 1250.00"},
                    "purchaseOrderNumber":{"value":"PO-FAKE","confidence":0.99,"evidence":"PO Number PO-FAKE"},
                    "dueDate":{"value":"31-Dec-2026","confidence":0.97,"evidence":"Invoice No INV-2026-44"}
                  },
                  "lineItems":[
                    {"description":"Control valve","quantity":"2","unitPrice":"625.00",
                     "confidence":0.9,"evidence":"Control valve 2 625.00"}
                  ]
                }
                """;

        var candidate = service.validateAndFilter(output, source);

        assertThat(candidate.path("documentType").asText()).isEqualTo("INVOICE");
        assertThat(candidate.path("reviewRequired").asBoolean()).isTrue();
        assertThat(candidate.path("fields").has("invoiceNumber")).isTrue();
        assertThat(candidate.path("fields").has("supplierName")).isTrue();
        assertThat(candidate.path("fields").has("purchaseOrderNumber")).isFalse();
        assertThat(candidate.path("fields").has("dueDate")).isFalse();
        assertThat(candidate.path("lineItems")).isEmpty();
    }

    @Test
    void rejectsInvalidConfidenceAndEvidence() throws Exception {
        String output = """
                {"documentType":"UNKNOWN","fields":{
                  "invoiceNumber":{"value":"INV-1","confidence":1.4,"evidence":"INV-1"},
                  "totalAmount":{"value":"500","confidence":0.8,"evidence":"not in source"}
                }}
                """;

        var candidate = service.validateAndFilter(output, "Invoice INV-1 total INR 500");

        assertThat(candidate.path("fields")).isEmpty();
    }
}
