package in.ratvic.service;

import in.ratvic.security.JwtService;
import in.ratvic.web.dto.ReconcileDtos.*;
import in.ratvic.web.exception.ApiException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class ReconciliationService {

    private static final Logger log = LoggerFactory.getLogger(ReconciliationService.class);

    private final RustEngineClient rustEngineClient;
    private final AuditService auditService;
    private final AdminSystemHealthService systemConfigService;

    public ReconciliationService(
            RustEngineClient rustEngineClient,
            AuditService auditService,
            AdminSystemHealthService systemConfigService) {
        this.rustEngineClient = rustEngineClient;
        this.auditService = auditService;
        this.systemConfigService = systemConfigService;
    }

    public ReconcileResponseDto reconcileAuthenticated(UUID userId, ReconcileRequestDto request, String ipAddress) {
        try {
            ReconcileResponseDto res = rustEngineClient.reconcile(resolveConfiguredDefaults(request));
            auditService.record(userId, "RECONCILIATION_EVALUATED", "INVOICE", request.invoiceNumber(),
                    res.decision(), ipAddress, Map.of("po", request.purchaseOrderNumber(), "digest", res.auditDigestSha256()));
            return res;
        } catch (Exception ex) {
            log.error("Rust reconciliation engine call failed: {}", ex.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "RECONCILIATION_ENGINE_UNAVAILABLE",
                    "Deterministic verification engine is temporarily unavailable.");
        }
    }

    public ReconcileResponseDto reconcilePreview(ReconcileRequestDto request) {
        ReconcileRequestDto effective = resolveConfiguredDefaults(request);
        try {
            return rustEngineClient.reconcile(effective);
        } catch (Exception ex) {
            log.debug("Rust engine offline during preview; executing deterministic Java BigDecimal fallback");
            return deterministicPreviewFallback(effective);
        }
    }

    private ReconcileRequestDto resolveConfiguredDefaults(ReconcileRequestDto req) {
        BigDecimal priceTol = req.unitPriceTolerancePct() != null
                ? req.unitPriceTolerancePct()
                : systemConfigService.getDecimalConfig("default_price_tolerance_pct", new BigDecimal("0.50"));
        BigDecimal qtyTol = req.quantityTolerancePct() != null
                ? req.quantityTolerancePct()
                : systemConfigService.getDecimalConfig("reconciliation_quantity_tolerance_pct", BigDecimal.ZERO);
        BigDecimal taxTol = req.taxToleranceAbs() != null
                ? req.taxToleranceAbs()
                : systemConfigService.getDecimalConfig("reconciliation_tax_tolerance_abs", new BigDecimal("1.00"));
        return new ReconcileRequestDto(
                req.tenantId(), req.purchaseOrderNumber(), req.invoiceNumber(), req.currency(),
                priceTol, qtyTol, taxTol,
                req.poLines(), req.invoiceLines(), req.poTaxTotal(), req.invoiceTaxTotal());
    }

    private ReconcileResponseDto deterministicPreviewFallback(ReconcileRequestDto req) {
        BigDecimal priceTol = req.unitPriceTolerancePct() != null ? req.unitPriceTolerancePct() : new BigDecimal("0.50");
        BigDecimal qtyTol = req.quantityTolerancePct() != null ? req.quantityTolerancePct() : BigDecimal.ZERO;
        BigDecimal taxTol = req.taxToleranceAbs() != null ? req.taxToleranceAbs() : new BigDecimal("1.00");

        Map<String, LineItemDto> poMap = new TreeMap<>();
        for (LineItemDto l : req.poLines()) {
            poMap.put(l.sku().trim().toUpperCase(Locale.ROOT), l);
        }
        Map<String, LineItemDto> invMap = new TreeMap<>();
        for (LineItemDto l : req.invoiceLines()) {
            invMap.put(l.sku().trim().toUpperCase(Locale.ROOT), l);
        }

        Set<String> allSkus = new TreeSet<>();
        allSkus.addAll(poMap.keySet());
        allSkus.addAll(invMap.keySet());

        List<LineComparisonDto> comparisons = new ArrayList<>();
        List<String> exceptions = new ArrayList<>();
        boolean hardException = false;
        boolean toleranceVariance = false;
        BigDecimal poSubtotal = BigDecimal.ZERO;
        BigDecimal invSubtotal = BigDecimal.ZERO;

        for (String sku : allSkus) {
            LineItemDto po = poMap.get(sku);
            LineItemDto inv = invMap.get(sku);
            if (po != null && inv != null) {
                BigDecimal poTotal = po.quantity().multiply(po.unitPrice()).setScale(2, RoundingMode.HALF_UP);
                BigDecimal invTotal = inv.quantity().multiply(inv.unitPrice()).setScale(2, RoundingMode.HALF_UP);
                poSubtotal = poSubtotal.add(poTotal);
                invSubtotal = invSubtotal.add(invTotal);
                BigDecimal variance = invTotal.subtract(poTotal).setScale(2, RoundingMode.HALF_UP);

                BigDecimal qtyPct = po.quantity().compareTo(BigDecimal.ZERO) == 0 ? BigDecimal.ZERO
                        : inv.quantity().subtract(po.quantity()).abs()
                                .divide(po.quantity(), 4, RoundingMode.HALF_UP)
                                .multiply(new BigDecimal("100"));
                BigDecimal pricePct = po.unitPrice().compareTo(BigDecimal.ZERO) == 0 ? BigDecimal.ZERO
                        : inv.unitPrice().subtract(po.unitPrice()).abs()
                                .divide(po.unitPrice(), 4, RoundingMode.HALF_UP)
                                .multiply(new BigDecimal("100"));

                String status;
                String reason = null;
                if (qtyPct.compareTo(qtyTol) > 0) {
                    hardException = true;
                    status = "QUANTITY_VARIANCE_EXCEEDED";
                    reason = "SKU " + sku + " quantity variance exceeds tolerance " + qtyTol + "%";
                    exceptions.add(reason);
                } else if (pricePct.compareTo(priceTol) > 0) {
                    hardException = true;
                    status = "PRICE_VARIANCE_EXCEEDED";
                    reason = "SKU " + sku + " unit price variance exceeds tolerance " + priceTol + "%";
                    exceptions.add(reason);
                } else if (variance.compareTo(BigDecimal.ZERO) != 0) {
                    toleranceVariance = true;
                    status = "VARIANCE_WITHIN_TOLERANCE";
                    reason = "SKU " + sku + " variance within configured tolerance";
                } else {
                    status = "MATCHED";
                }

                comparisons.add(new LineComparisonDto(sku, inv.description(), po.quantity(), inv.quantity(),
                        po.unitPrice().setScale(2, RoundingMode.HALF_UP),
                        inv.unitPrice().setScale(2, RoundingMode.HALF_UP),
                        poTotal, invTotal, variance, status, reason));
            } else if (inv != null) {
                hardException = true;
                BigDecimal invTotal = inv.quantity().multiply(inv.unitPrice()).setScale(2, RoundingMode.HALF_UP);
                invSubtotal = invSubtotal.add(invTotal);
                String reason = "SKU " + sku + " billed on invoice without matching PO line";
                exceptions.add(reason);
                comparisons.add(new LineComparisonDto(sku, inv.description(), BigDecimal.ZERO, inv.quantity(),
                        BigDecimal.ZERO, inv.unitPrice().setScale(2, RoundingMode.HALF_UP),
                        BigDecimal.ZERO, invTotal, invTotal, "MISSING_PO_LINE", reason));
            } else if (po != null) {
                toleranceVariance = true;
                BigDecimal poTotal = po.quantity().multiply(po.unitPrice()).setScale(2, RoundingMode.HALF_UP);
                poSubtotal = poSubtotal.add(poTotal);
                String reason = "SKU " + sku + " present on PO but omitted from invoice";
                exceptions.add(reason);
                comparisons.add(new LineComparisonDto(sku, po.description(), po.quantity(), BigDecimal.ZERO,
                        po.unitPrice().setScale(2, RoundingMode.HALF_UP), BigDecimal.ZERO,
                        poTotal, BigDecimal.ZERO, poTotal.negate(), "UNBILLED_PO_LINE", reason));
            }
        }

        BigDecimal taxDiff = req.invoiceTaxTotal().subtract(req.poTaxTotal()).abs();
        if (taxDiff.compareTo(taxTol) > 0) {
            hardException = true;
            exceptions.add("Tax delta " + taxDiff + " exceeds threshold " + taxTol);
        }

        BigDecimal poGrand = poSubtotal.add(req.poTaxTotal()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal invGrand = invSubtotal.add(req.invoiceTaxTotal()).setScale(2, RoundingMode.HALF_UP);
        BigDecimal totalVariance = invGrand.subtract(poGrand).setScale(2, RoundingMode.HALF_UP);

        String decision = hardException ? "HOLD_FOR_HUMAN_APPROVAL"
                : (toleranceVariance || totalVariance.compareTo(BigDecimal.ZERO) != 0
                        ? "APPROVE_WITHIN_TOLERANCE" : "AUTO_APPROVE");

        String digest = JwtService.sha256Hex(req.purchaseOrderNumber() + "|" + req.invoiceNumber() + "|"
                + decision + "|" + poGrand + "|" + invGrand + "|" + comparisons.size());

        return new ReconcileResponseDto(
                req.purchaseOrderNumber(), req.invoiceNumber(), req.currency(), decision,
                poSubtotal.setScale(2, RoundingMode.HALF_UP), invSubtotal.setScale(2, RoundingMode.HALF_UP),
                req.poTaxTotal().setScale(2, RoundingMode.HALF_UP), req.invoiceTaxTotal().setScale(2, RoundingMode.HALF_UP),
                poGrand, invGrand, totalVariance, exceptions, comparisons, digest,
                Instant.now().toString(), "1.0.0-fallback", "JAVA_FALLBACK");
    }
}
