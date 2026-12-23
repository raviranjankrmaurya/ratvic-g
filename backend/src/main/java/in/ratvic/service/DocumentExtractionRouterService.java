// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.stereotype.Service;

/**
 * Intelligently routes document extraction between fast lightweight PDFBox text parsing
 * and the Docling OCR/table engine for scans, images, and complex PDFs.
 */
@Service
public class DocumentExtractionRouterService {

    private static final int MIN_SELECTABLE_TEXT_CHARS = 48;

    private final PdfTextExtractionService pdfExtractor;
    private final DoclingClient doclingClient;

    public DocumentExtractionRouterService(
            PdfTextExtractionService pdfExtractor,
            DoclingClient doclingClient) {
        this.pdfExtractor = pdfExtractor;
        this.doclingClient = doclingClient;
    }

    public RoutedExtraction extract(
            UUID organizationId,
            UUID documentId,
            String storageKey,
            String contentType,
            byte[] bytes) {
        if ("application/pdf".equalsIgnoreCase(contentType)) {
            try {
                PdfTextExtractionService.ExtractionResult pdfResult = pdfExtractor.extract(bytes, contentType);
                if (pdfResult.text().length() >= MIN_SELECTABLE_TEXT_CHARS || !doclingClient.isEnabled()) {
                    return new RoutedExtraction(
                            pdfResult.pageCount(),
                            pdfResult.text(),
                            pdfResult.truncated(),
                            false,
                            "PDFBOX_TEXT",
                            List.of(Map.of("page", 1, "charCount", pdfResult.text().length())),
                            Map.of("router", "PDFBOX_FAST_PATH", "pageCount", pdfResult.pageCount())
                    );
                }
                // Very sparse selectable text in multi-element PDF: upgrade to Docling hybrid layout parsing.
                return fromDocling(doclingClient.extract(organizationId, documentId, storageKey, contentType, bytes));
            } catch (PdfTextExtractionService.OcrRequiredException ocrEx) {
                if (!doclingClient.isEnabled()) {
                    throw ocrEx;
                }
                return fromDocling(doclingClient.extract(organizationId, documentId, storageKey, contentType, bytes));
            }
        }

        if (!doclingClient.isEnabled()) {
            throw new PdfTextExtractionService.OcrRequiredException(
                    "Image document requires a configured OCR provider.");
        }
        return fromDocling(doclingClient.extract(organizationId, documentId, storageKey, contentType, bytes));
    }

    private static RoutedExtraction fromDocling(DoclingClient.DoclingExtractionResponse response) {
        Map<String, Object> metadata = new LinkedHashMap<>(response.metadata());
        metadata.put("tables", response.tables());
        return new RoutedExtraction(
                response.pageCount(),
                response.extractedText(),
                response.textTruncated(),
                response.ocrUsed(),
                response.engine(),
                response.pageSpans(),
                metadata
        );
    }

    public record RoutedExtraction(
            int pageCount,
            String text,
            boolean truncated,
            boolean ocrUsed,
            String extractionEngine,
            List<Map<String, Object>> pageSpans,
            Map<String, Object> metadata) {}
}
