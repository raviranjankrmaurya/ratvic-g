// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import in.ratvic.config.RatvicProperties;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.junit.jupiter.api.Test;

class DocumentExtractionRouterServiceTest {

    @Test
    void usesPdfBoxFastPathForCleanSelectablePdfWithoutCallingDocling() throws Exception {
        byte[] pdf = buildTextPdf("Invoice INV-9001 from Alpha Precision Engineering for INR 54000.00");
        DoclingClient docling = mock(DoclingClient.class);
        when(docling.isEnabled()).thenReturn(true);

        DocumentExtractionRouterService router =
                new DocumentExtractionRouterService(new PdfTextExtractionService(), docling);

        var result = router.extract(UUID.randomUUID(), UUID.randomUUID(), "org/k/inv.pdf", "application/pdf", pdf);

        assertThat(result.extractionEngine()).isEqualTo("PDFBOX_TEXT");
        assertThat(result.ocrUsed()).isFalse();
        assertThat(result.text()).contains("Invoice INV-9001");
        verify(docling, never()).extract(any(), any(), any(), any(), any());
    }

    @Test
    void routesScannedPdfToDoclingWhenEnabled() throws Exception {
        byte[] blankPdf;
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            doc.addPage(new PDPage());
            doc.save(out);
            blankPdf = out.toByteArray();
        }
        DoclingClient docling = mock(DoclingClient.class);
        when(docling.isEnabled()).thenReturn(true);
        when(docling.extract(any(), any(), any(), any(), any()))
                .thenReturn(new DoclingClient.DoclingExtractionResponse(
                        1,
                        "Scanned Invoice INV-778\nTotal 1250.00",
                        false,
                        true,
                        "DOCLING_OCR",
                        List.of(Map.of("page", 1, "charCount", 36)),
                        List.of(Map.of("tableIndex", 0, "rowCount", 2)),
                        Map.of("tableCount", 1)));

        DocumentExtractionRouterService router =
                new DocumentExtractionRouterService(new PdfTextExtractionService(), docling);

        var result = router.extract(UUID.randomUUID(), UUID.randomUUID(), "org/k/scan.pdf", "application/pdf", blankPdf);

        assertThat(result.extractionEngine()).isEqualTo("DOCLING_OCR");
        assertThat(result.ocrUsed()).isTrue();
        assertThat(result.text()).contains("Scanned Invoice INV-778");
        assertThat(result.pageSpans()).hasSize(1);
    }

    @Test
    void fallsBackToOcrRequiredWhenDoclingIsDisabled() {
        RatvicProperties props = new RatvicProperties();
        props.getDocling().setEnabled(false);
        DocumentExtractionRouterService router =
                new DocumentExtractionRouterService(new PdfTextExtractionService(), new DoclingClient(props));

        assertThatThrownBy(() -> router.extract(
                UUID.randomUUID(), UUID.randomUUID(), "org/k/scan.png", "image/png", new byte[] {1, 2, 3}))
                .isInstanceOf(PdfTextExtractionService.OcrRequiredException.class);
    }

    private static byte[] buildTextPdf(String content) throws Exception {
        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            PDPage page = new PDPage();
            doc.addPage(page);
            try (PDPageContentStream stream = new PDPageContentStream(doc, page)) {
                stream.beginText();
                stream.setFont(new PDType1Font(Standard14Fonts.FontName.HELVETICA), 12);
                stream.newLineAtOffset(50, 700);
                stream.showText(content);
                stream.endText();
            }
            doc.save(out);
            return out.toByteArray();
        }
    }
}
