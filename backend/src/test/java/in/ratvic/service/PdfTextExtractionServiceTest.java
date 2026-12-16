package in.ratvic.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

class PdfTextExtractionServiceTest {

    private final PdfTextExtractionService service = new PdfTextExtractionService();

    @Test
    void extractsSelectableTextAndPageCount() throws Exception {
        byte[] pdf;
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            document.addPage(page);
            try (PDPageContentStream stream = new PDPageContentStream(document, page)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                stream.newLineAtOffset(50, 700);
                stream.showText("Invoice Number INV-1001");
                stream.endText();
            }
            document.save(output);
            pdf = output.toByteArray();
        }

        PdfTextExtractionService.ExtractionResult result = service.extract(pdf, "application/pdf");

        assertThat(result.pageCount()).isEqualTo(1);
        assertThat(result.text()).contains("Invoice Number INV-1001");
        assertThat(result.truncated()).isFalse();
    }

    @Test
    void sendsImageDocumentsToOcrGate() {
        assertThatThrownBy(() -> service.extract(new byte[] {1, 2, 3}, "image/png"))
                .isInstanceOf(PdfTextExtractionService.OcrRequiredException.class)
                .hasMessageContaining("OCR");
    }

    @Test
    void sendsScannedPdfWithoutSelectableTextToOcrGate() throws Exception {
        byte[] pdf;
        try (PDDocument document = new PDDocument();
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            document.addPage(new PDPage());
            document.save(output);
            pdf = output.toByteArray();
        }

        assertThatThrownBy(() -> service.extract(pdf, "application/pdf"))
                .isInstanceOf(PdfTextExtractionService.OcrRequiredException.class);
    }
}
