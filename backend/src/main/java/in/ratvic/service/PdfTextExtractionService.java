// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import java.io.IOException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.stereotype.Service;

@Service
public class PdfTextExtractionService {

    private static final int MAX_EXTRACTED_CHARS = 100_000;

    public ExtractionResult extract(byte[] bytes, String contentType) {
        if (!"application/pdf".equalsIgnoreCase(contentType)) {
            throw new OcrRequiredException("Image document requires a configured OCR provider.");
        }
        if (bytes == null || bytes.length == 0) {
            throw new IllegalArgumentException("The stored source file is empty.");
        }
        try (PDDocument document = Loader.loadPDF(bytes)) {
            if (document.isEncrypted()) {
                throw new IllegalArgumentException("Encrypted PDFs are not supported for automatic text extraction.");
            }
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String text = stripper.getText(document);
            if (text == null || text.isBlank()) {
                throw new OcrRequiredException("No selectable text was found; OCR is required for this PDF.");
            }
            String normalized = text.replace(String.valueOf((char) 0), "").trim();
            boolean truncated = normalized.length() > MAX_EXTRACTED_CHARS;
            if (truncated) normalized = normalized.substring(0, MAX_EXTRACTED_CHARS);
            return new ExtractionResult(document.getNumberOfPages(), normalized, truncated);
        } catch (OcrRequiredException | IllegalArgumentException ex) {
            throw ex;
        } catch (IOException ex) {
            throw new IllegalArgumentException("The PDF could not be parsed.", ex);
        }
    }

    public record ExtractionResult(int pageCount, String text, boolean truncated) {}

    public static class OcrRequiredException extends RuntimeException {
        public OcrRequiredException(String message) { super(message); }
    }
}
