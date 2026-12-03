package in.ratvic.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.List;

public final class ReconcileDtos {
    private ReconcileDtos() {}

    public record LineItemDto(
            @NotBlank String sku,
            @NotBlank String description,
            @NotNull BigDecimal quantity,
            @NotNull BigDecimal unitPrice,
            BigDecimal taxRatePct
    ) {}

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
}
