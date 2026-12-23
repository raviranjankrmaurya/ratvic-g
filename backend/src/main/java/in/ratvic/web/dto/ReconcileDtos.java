// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.web.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

public final class ReconcileDtos {
    private ReconcileDtos() {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record LineItemDto(
            @NotBlank String sku,
            @NotBlank String description,
            @NotNull BigDecimal quantity,
            @NotNull BigDecimal unitPrice,
            BigDecimal taxRatePct,
            String hsnCode,
            BigDecimal discountAmount,
            BigDecimal rejectedQuantity,
            BigDecimal damagedQuantity
    ) {
        public LineItemDto(
                String sku,
                String description,
                BigDecimal quantity,
                BigDecimal unitPrice,
                BigDecimal taxRatePct) {
            this(sku, description, quantity, unitPrice, taxRatePct, null, null, null, null);
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record ReconcileRequestDto(
            String tenantId,
            @NotBlank String purchaseOrderNumber,
            @NotBlank String invoiceNumber,
            @NotBlank String currency,
            BigDecimal unitPriceTolerancePct,
            BigDecimal quantityTolerancePct,
            BigDecimal taxToleranceAbs,
            @NotEmpty @Valid List<LineItemDto> poLines,
            @NotEmpty @Valid List<LineItemDto> invoiceLines,
            @NotNull BigDecimal poTaxTotal,
            @NotNull BigDecimal invoiceTaxTotal
    ) {}

    public record DocumentReconciliationRequestDto(
            @NotNull UUID purchaseOrderDocumentId,
            @NotNull UUID invoiceDocumentId,
            UUID goodsReceiptDocumentId,
            String idempotencyKey,
            BigDecimal unitPriceTolerancePct,
            BigDecimal quantityTolerancePct,
            BigDecimal taxToleranceAbs
    ) {
        public DocumentReconciliationRequestDto(
                UUID purchaseOrderDocumentId,
                UUID invoiceDocumentId,
                BigDecimal unitPriceTolerancePct,
                BigDecimal quantityTolerancePct,
                BigDecimal taxToleranceAbs) {
            this(purchaseOrderDocumentId, invoiceDocumentId, null, null,
                    unitPriceTolerancePct, quantityTolerancePct, taxToleranceAbs);
        }
    }

    public record LineComparisonDto(
            String sku,
            String description,
            BigDecimal poQuantity,
            BigDecimal invoiceQuantity,
            BigDecimal poUnitPrice,
            BigDecimal invoiceUnitPrice,
            BigDecimal poLineTotal,
            BigDecimal invoiceLineTotal,
            BigDecimal varianceAmount,
            String status,
            String exceptionReason
    ) {}

    public record ReconcileResponseDto(
            String purchaseOrderNumber,
            String invoiceNumber,
            String currency,
            String decision,
            BigDecimal poSubtotal,
            BigDecimal invoiceSubtotal,
            BigDecimal poTaxTotal,
            BigDecimal invoiceTaxTotal,
            BigDecimal poGrandTotal,
            BigDecimal invoiceGrandTotal,
            BigDecimal totalVariance,
            List<String> exceptions,
            List<LineComparisonDto> lineComparisons,
            String auditDigestSha256,
            String evaluatedAtUtc,
            String engineVersion,
            String executionMode
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record BatchReconcileRequestDto(
            @NotEmpty @Valid List<ReconcileRequestDto> items
    ) {}

    public record BatchReconcileResponseDto(
            int totalItems,
            int autoApprovedCount,
            int approveWithinToleranceCount,
            int holdForHumanApprovalCount,
            BigDecimal totalPoGrandSum,
            BigDecimal totalInvoiceGrandSum,
            BigDecimal totalNetVarianceSum,
            List<String> currencies,
            List<ReconcileResponseDto> results,
            String batchDigestSha256,
            String evaluatedAtUtc,
            String engineVersion,
            String executionMode
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record DocumentChecksumRequestDto(
            @NotBlank String documentNumber,
            @NotBlank String documentType,
            @NotBlank String currency,
            @NotNull BigDecimal claimedSubtotal,
            @NotNull BigDecimal claimedTaxTotal,
            @NotNull BigDecimal claimedGrandTotal,
            BigDecimal toleranceAbs,
            @NotEmpty @Valid List<LineItemDto> lines
    ) {}

    public record DocumentChecksumResponseDto(
            String documentNumber,
            String documentType,
            String currency,
            boolean arithmeticValid,
            int lineCount,
            BigDecimal computedSubtotal,
            BigDecimal claimedSubtotal,
            BigDecimal subtotalDelta,
            BigDecimal computedTaxFromLines,
            BigDecimal claimedTaxTotal,
            BigDecimal taxDelta,
            BigDecimal computedGrandTotal,
            BigDecimal claimedGrandTotal,
            BigDecimal grandTotalDelta,
            List<String> warnings,
            String canonicalSha256,
            String evaluatedAtUtc,
            String engineVersion,
            String executionMode
    ) {}

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record AuditDigestRequestDto(
            @NotBlank String organizationId,
            @NotBlank String actorId,
            @NotBlank String eventType,
            @NotBlank String resourceType,
            @NotBlank String resourceId,
            @NotBlank String outcome,
            String previousChainSha256,
            java.util.Map<String, Object> metadata
    ) {}

    public record AuditDigestResponseDto(
            String chainSha256,
            String payloadSha256,
            String previousChainSha256,
            int redactedFieldCount,
            String computedAtUtc,
            String engineVersion
    ) {}
}
