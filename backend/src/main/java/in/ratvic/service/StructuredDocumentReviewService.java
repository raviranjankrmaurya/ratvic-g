// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import in.ratvic.domain.OrganizationMemberEntity;
import in.ratvic.repository.OrganizationMemberRepository;
import in.ratvic.web.dto.ReconcileDtos.LineItemDto;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StructuredDocumentReviewService {
    private static final Set<String> REVIEW_ROLES = Set.of("OWNER", "ADMIN", "OPERATOR");
    private final TenantContextService tenantContext;
    private final OrganizationMemberRepository members;
    private final JdbcTemplate jdbc;
    private final AuditService audit;
    private final ObjectMapper mapper;

    public StructuredDocumentReviewService(TenantContextService tenantContext,
            OrganizationMemberRepository members, JdbcTemplate jdbc, AuditService audit, ObjectMapper mapper) {
        this.tenantContext = tenantContext;
        this.members = members;
        this.jdbc = jdbc;
        this.audit = audit;
        this.mapper = mapper;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getCandidate(UUID userId, UUID documentId) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireReviewer(orgId, userId);
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT r.id AS candidate_id, r.storage_key, r.candidate_json::text AS candidate_json,
                       r.review_status, r.created_at, d.document_type, d.document_number,
                       d.vendor_name, d.currency, d.total_amount, d.file_name, d.content_type,
                       d.malware_scan_status, d.deleted_at, d.file_size_bytes, d.storage_key AS current_storage_key
                FROM document_structured_extraction_results r
                JOIN documents d ON d.id = r.document_id AND d.organization_id = r.organization_id
                WHERE r.organization_id = ? AND r.document_id = ?
                """, orgId, documentId);
        if (rows.isEmpty()) throw notFound();
        Map<String, Object> row = rows.get(0);
        ensureSourceEligible(row);
        try {
            ObjectNode candidate = (ObjectNode) mapper.readTree(String.valueOf(row.get("candidate_json")));
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("documentId", documentId);
            result.put("candidateId", row.get("candidate_id"));
            result.put("reviewStatus", row.get("review_status"));
            result.put("document", Map.of(
                    "documentType", String.valueOf(row.get("document_type")),
                    "documentNumber", String.valueOf(row.get("document_number")),
                    "vendorName", String.valueOf(row.get("vendor_name")),
                    "currency", String.valueOf(row.get("currency")),
                    "totalAmount", row.get("total_amount"),
                    "fileName", row.get("file_name") == null ? "" : row.get("file_name")));
            result.put("candidate", candidate);
            result.put("sourceAvailable", true);
            return result;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.CONFLICT, "CANDIDATE_INVALID", "Structured extraction candidate is invalid.");
        }
    }

    @Transactional
    public Map<String, Object> approve(UUID userId, UUID documentId, Map<String, Object> request, String ip) {
        UUID orgId = tenantContext.resolveAndBindOrganization(userId);
        requireReviewer(orgId, userId);
        if (request == null || request.get("fields") == null || !(request.get("fields") instanceof Map<?, ?> raw)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "REVIEW_FIELDS_REQUIRED", "Submit the reviewed document fields.");
        }
        Map<String, Object> fields = new LinkedHashMap<>();
        raw.forEach((key, value) -> fields.put(String.valueOf(key), value));
        Set<String> allowed = Set.of(
                "documentType", "documentNumber", "vendorName", "currency",
                "totalAmount", "taxAmount", "subtotalAmount", "discountTotal",
                "supplierGstin", "invoiceDate", "dueDate", "lineItems");
        if (!allowed.containsAll(fields.keySet())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "UNSUPPORTED_REVIEW_FIELD", "One or more submitted fields are not reviewable.");
        }

        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT r.id AS candidate_id, r.storage_key, r.review_status,
                       d.storage_key AS current_storage_key, d.malware_scan_status, d.deleted_at,
                       d.storage_provider, d.file_size_bytes
                FROM document_structured_extraction_results r
                JOIN documents d ON d.id = r.document_id AND d.organization_id = r.organization_id
                WHERE r.organization_id = ? AND r.document_id = ?
                FOR UPDATE OF r, d
                """, orgId, documentId);
        if (rows.isEmpty()) throw notFound();
        Map<String, Object> row = rows.get(0);
        ensureSourceEligible(row);
        if (!"PENDING".equals(String.valueOf(row.get("review_status")))) {
            throw new ApiException(HttpStatus.CONFLICT, "REVIEW_ALREADY_DECIDED", "This candidate has already been reviewed.");
        }
        String rawType = requiredText(fields, "documentType", 60).toUpperCase(Locale.ROOT);
        String documentType = switch (rawType) {
            case "INVOICE", "VENDOR_INVOICE" -> "VENDOR_INVOICE";
            case "PURCHASE_ORDER", "PO" -> "PURCHASE_ORDER";
            case "GOODS_RECEIPT", "GRN" -> "GOODS_RECEIPT";
            case "PACKING_LIST" -> "PACKING_LIST";
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_DOCUMENT_TYPE",
                    "Choose VENDOR_INVOICE, PURCHASE_ORDER, GOODS_RECEIPT, or PACKING_LIST.");
        };
        String documentNumber = requiredText(fields, "documentNumber", 120);
        String vendorName = requiredText(fields, "vendorName", 200);
        String currency = requiredText(fields, "currency", 12).toUpperCase(Locale.ROOT);
        if (!currency.matches("[A-Z]{3}")) throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CURRENCY", "Currency must be a three-letter ISO code.");
        BigDecimal total;
        try {
            String rawTotal = sanitizeNumericString(fields.get("totalAmount"));
            total = new BigDecimal(rawTotal).setScale(2, RoundingMode.UNNECESSARY);
            if (total.signum() < 0 || total.precision() > 16) throw new NumberFormatException();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TOTAL_AMOUNT", "Enter a non-negative amount with at most two decimal places.");
        }
        Object rawTax = fields.get("taxAmount");
        if (rawTax == null || String.valueOf(rawTax).isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "TAX_AMOUNT_REQUIRED",
                    "Tax amount cannot be omitted; confirm extracted tax or enter 0.00 explicitly for tax-exempt documents.");
        }
        BigDecimal taxAmount;
        try {
            taxAmount = new BigDecimal(sanitizeNumericString(rawTax))
                    .setScale(2, RoundingMode.UNNECESSARY);
            if (taxAmount.signum() < 0 || taxAmount.precision() > 16) throw new NumberFormatException();
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_TAX_AMOUNT",
                    "Enter a non-negative tax amount with at most two decimal places.");
        }
        BigDecimal subtotalAmount = parseOptionalDecimal(fields.get("subtotalAmount"), "INVALID_SUBTOTAL_AMOUNT");
        BigDecimal discountTotal = parseOptionalDecimal(fields.get("discountTotal"), "INVALID_DISCOUNT_AMOUNT");
        String supplierGstin = optionalText(fields.get("supplierGstin"), 32);
        if (supplierGstin != null) {
            supplierGstin = supplierGstin.toUpperCase(Locale.ROOT);
            if (!supplierGstin.matches("^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$")) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_GSTIN", "Enter a valid 15-character GSTIN.");
            }
        }
        java.sql.Date invoiceDate = parseOptionalDate(fields.get("invoiceDate"), "INVALID_INVOICE_DATE");
        java.sql.Date dueDate = parseOptionalDate(fields.get("dueDate"), "INVALID_DUE_DATE");
        List<LineItemDto> lineItems = normalizeLineItems(fields.getOrDefault("lineItems", List.of()));

        ObjectNode reviewed = mapper.createObjectNode();
        reviewed.put("documentType", documentType);
        reviewed.put("documentNumber", documentNumber);
        reviewed.put("vendorName", vendorName);
        reviewed.put("currency", currency);
        reviewed.put("totalAmount", total.toPlainString());
        reviewed.put("taxAmount", taxAmount.toPlainString());
        if (subtotalAmount != null) reviewed.put("subtotalAmount", subtotalAmount.toPlainString());
        if (discountTotal != null) reviewed.put("discountTotal", discountTotal.toPlainString());
        if (supplierGstin != null) reviewed.put("supplierGstin", supplierGstin);
        reviewed.set("lineItems", mapper.valueToTree(lineItems));

        int changed = jdbc.update("""
                UPDATE documents
                SET document_type = ?, document_number = ?, vendor_name = ?, currency = ?,
                    total_amount = ?, tax_total = ?, subtotal_amount = ?, discount_total = ?,
                    supplier_gstin = ?, invoice_date = ?, due_date = ?,
                    amount_state = 'VERIFIED', version = version + 1,
                    line_items_json = ?::jsonb, extraction_status = 'HUMAN_VERIFIED'
                WHERE id = ? AND organization_id = ? AND storage_key = ?
                  AND malware_scan_status = 'CLEAN' AND deleted_at IS NULL
                """, documentType, documentNumber, vendorName, currency,
                total, taxAmount, subtotalAmount, discountTotal,
                supplierGstin, invoiceDate, dueDate,
                serialize(reviewed.path("lineItems")), documentId, orgId,
                String.valueOf(row.get("storage_key")));
        if (changed != 1) throw new ApiException(HttpStatus.CONFLICT, "SOURCE_CHANGED", "The source file changed; review the latest extraction.");
        int decided = jdbc.update("""
                UPDATE document_structured_extraction_results
                SET review_status = 'APPROVED', reviewed_by = ?, reviewed_at = NOW(),
                    reviewed_candidate_json = ?::jsonb
                WHERE id = ? AND organization_id = ? AND document_id = ?
                  AND storage_key = ? AND review_status = 'PENDING'
                """, userId, serialize(reviewed), row.get("candidate_id"), orgId,
                documentId, row.get("storage_key"));
        if (decided != 1) throw new ApiException(HttpStatus.CONFLICT, "REVIEW_CONFLICT", "This candidate was reviewed by another user.");
        audit.record(orgId, userId, "DOCUMENT_STRUCTURED_CANDIDATE_APPROVED", "DOCUMENT",
                documentId.toString(), "HUMAN_VERIFIED", ip,
                Map.of("candidateId", String.valueOf(row.get("candidate_id")),
                        "reviewedFields", List.of("documentType", "documentNumber", "vendorName", "currency", "totalAmount", "taxAmount", "lineItems"),
                        "sourceVersionMatched", true));
        return Map.of("status", "HUMAN_VERIFIED", "documentId", documentId, "candidateId", row.get("candidate_id"));
    }

    private void requireReviewer(UUID orgId, UUID userId) {
        OrganizationMemberEntity member = members.findByOrganizationIdAndUserId(orgId, userId)
                .orElseThrow(() -> new ApiException(HttpStatus.FORBIDDEN, "ORGANIZATION_ACCESS_DENIED", "Workspace membership required."));
        if (!REVIEW_ROLES.contains(member.getMemberRole().toUpperCase(Locale.ROOT))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "REVIEW_ROLE_REQUIRED", "Only OWNER, ADMIN or OPERATOR can review financial documents.");
        }
    }

    private static List<LineItemDto> normalizeLineItems(Object raw) {
        if (!(raw instanceof List<?> items) || items.isEmpty() || items.size() > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LINE_ITEMS",
                    "Provide between 1 and 100 reviewed line items.");
        }
        List<LineItemDto> normalized = new ArrayList<>();
        int index = 0;
        for (Object item : items) {
            index++;
            if (!(item instanceof Map<?, ?> map)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LINE_ITEMS", "Each line item must be an object.");
            }
            String sku = map.get("sku") == null ? "" : String.valueOf(map.get("sku")).trim();
            String description = map.get("description") == null ? "" : String.valueOf(map.get("description")).trim();
            if (sku.isBlank() && !description.isBlank()) {
                sku = "ITEM-" + index;
            }
            if (description.isBlank() && !sku.isBlank()) {
                description = sku;
            }
            if (sku.isBlank() || sku.length() > 120 || description.isBlank() || description.length() > 500) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LINE_ITEMS",
                        "Every line item needs a SKU (max 120) and description (max 500).");
            }
            try {
                BigDecimal quantity = new BigDecimal(sanitizeNumericString(map.get("quantity")));
                BigDecimal unitPrice = new BigDecimal(sanitizeNumericString(map.get("unitPrice")));
                Object rawTax = map.get("taxRatePct");
                BigDecimal taxRate = rawTax == null || String.valueOf(rawTax).isBlank()
                        ? null : new BigDecimal(sanitizeNumericString(rawTax));
                if (quantity.signum() <= 0 || quantity.precision() > 16 || quantity.scale() > 4
                        || unitPrice.signum() < 0 || unitPrice.precision() > 16 || unitPrice.scale() > 4
                        || (taxRate != null && (taxRate.signum() < 0 || taxRate.compareTo(new BigDecimal("100")) > 0))) {
                    throw new NumberFormatException();
                }
                normalized.add(new LineItemDto(sku, description, quantity, unitPrice, taxRate));
            } catch (Exception ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LINE_ITEMS",
                        "Line item quantity, unit price or tax rate is invalid.");
            }
        }
        return List.copyOf(normalized);
    }

    private static void ensureSourceEligible(Map<String, Object> row) {
        if (row.get("deleted_at") != null
                || !"CLEAN".equalsIgnoreCase(String.valueOf(row.get("malware_scan_status")))
                || !Objects.equals(row.get("storage_key"), row.get("current_storage_key"))
                || row.get("file_size_bytes") == null || ((Number) row.get("file_size_bytes")).longValue() <= 0) {
            throw new ApiException(HttpStatus.CONFLICT, "SOURCE_NOT_ELIGIBLE", "The original file is missing, changed, archived or not malware-clean.");
        }
    }

    private static String requiredText(Map<String, Object> fields, String key, int max) {
        Object raw = fields.get(key);
        String value = raw == null ? "" : String.valueOf(raw).trim();
        if (value.isBlank() || value.length() > max) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_" + key.toUpperCase(Locale.ROOT), key + " is required and must be at most " + max + " characters.");
        }
        return value;
    }

    private static String optionalText(Object raw, int max) {
        if (raw == null) return null;
        String value = String.valueOf(raw).trim();
        if (value.isBlank()) return null;
        return value.length() > max ? value.substring(0, max) : value;
    }

    private static String sanitizeNumericString(Object raw) {
        if (raw == null) return "";
        return String.valueOf(raw).replace(",", "").trim();
    }

    private static BigDecimal parseOptionalDecimal(Object raw, String code) {
        if (raw == null) return null;
        String s = sanitizeNumericString(raw);
        if (s.isBlank()) return null;
        try {
            BigDecimal val = new BigDecimal(s).setScale(2, RoundingMode.HALF_UP);
            if (val.signum() < 0 || val.precision() > 16) throw new NumberFormatException();
            return val;
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, code, "Amount must be non-negative.");
        }
    }

    private static java.sql.Date parseOptionalDate(Object raw, String code) {
        if (raw == null) return null;
        String s = String.valueOf(raw).trim();
        if (s.isBlank()) return null;
        try {
            return java.sql.Date.valueOf(s.length() > 10 ? s.substring(0, 10) : s);
        } catch (Exception ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, code, "Date must follow YYYY-MM-DD format.");
        }
    }

    private String serialize(JsonNode node) {
        try { return mapper.writeValueAsString(node); }
        catch (Exception ex) { throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "REVIEW_SERIALIZATION_FAILED", "Could not save reviewed fields."); }
    }
    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "STRUCTURED_CANDIDATE_NOT_FOUND", "No structured extraction candidate exists for this document.");
    }
}
