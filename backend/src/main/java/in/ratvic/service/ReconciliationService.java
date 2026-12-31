// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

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

    /**
     * Strictly authenticates financial reconciliation through Rust; if the Rust engine is unavailable,
     * never silently triggers AUTO_APPROVE/AUTO_CLEARED and returns an explicit safe HOLD_FOR_HUMAN_APPROVAL
     * review state marked RUST_ENGINE_UNAVAILABLE.
     */
    public ReconcileResponseDto reconcileForPersistence(UUID userId, ReconcileRequestDto request, String ipAddress) {
        ReconcileRequestDto effective = resolveConfiguredDefaults(request);
        try {
            return reconcileAuthenticated(userId, effective, ipAddress);
        } catch (ApiException ex) {
            if (!"RECONCILIATION_ENGINE_UNAVAILABLE".equals(ex.getCode())) {
                throw ex;
            }
            ReconcileResponseDto reviewCalc = deterministicPreviewFallback(effective);
            List<String> exceptions = new ArrayList<>(reviewCalc.exceptions() == null ? List.of() : reviewCalc.exceptions());
            exceptions.add("Deterministic Rust verification engine was unavailable; financial auto-approval is blocked and run is held for mandatory human review.");
            auditService.record(userId, "RECONCILIATION_ENGINE_UNAVAILABLE_HELD", "INVOICE", effective.invoiceNumber(),
                    "HOLD_FOR_HUMAN_APPROVAL", ipAddress,
                    Map.of("po", effective.purchaseOrderNumber(), "executionMode", "RUST_ENGINE_UNAVAILABLE"));
            return new ReconcileResponseDto(
                    reviewCalc.purchaseOrderNumber(),
                    reviewCalc.invoiceNumber(),
                    reviewCalc.currency(),
                    "HOLD_FOR_HUMAN_APPROVAL",
                    reviewCalc.poSubtotal(),
                    reviewCalc.invoiceSubtotal(),
                    reviewCalc.poTaxTotal(),
                    reviewCalc.invoiceTaxTotal(),
                    reviewCalc.poGrandTotal(),
                    reviewCalc.invoiceGrandTotal(),
                    reviewCalc.totalVariance(),
                    List.copyOf(exceptions),
                    reviewCalc.lineComparisons(),
                    reviewCalc.auditDigestSha256(),
                    reviewCalc.evaluatedAtUtc(),
                    reviewCalc.engineVersion(),
                    "RUST_ENGINE_UNAVAILABLE");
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

    public BatchReconcileResponseDto reconcileBatchAuthenticated(
            UUID userId, BatchReconcileRequestDto request, String ipAddress) {
        if (request.items().size() > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BATCH_LIMIT_EXCEEDED",
                    "Maximum 100 purchase order and invoice pairs per batch.");
        }
        List<ReconcileRequestDto> normalized = request.items().stream()
                .map(this::resolveConfiguredDefaults)
                .toList();
        try {
            BatchReconcileResponseDto res = rustEngineClient.reconcileBatch(new BatchReconcileRequestDto(normalized));
            auditService.record(userId, "RECONCILIATION_BATCH_EVALUATED", "BATCH", res.batchDigestSha256(),
                    res.holdForHumanApprovalCount() > 0 ? "HOLD_PRESENT" : "CLEAR", ipAddress,
                    Map.of("totalItems", res.totalItems(), "holdCount", res.holdForHumanApprovalCount()));
            return res;
        } catch (Exception ex) {
            log.error("Rust batch reconciliation engine call failed: {}", ex.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "RECONCILIATION_ENGINE_UNAVAILABLE",
                    "Deterministic batch verification engine is temporarily unavailable.");
        }
    }

    public BatchReconcileResponseDto reconcileBatchPreview(BatchReconcileRequestDto request) {
        if (request.items().size() > 50) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BATCH_LIMIT_EXCEEDED",
                    "Maximum 50 pairs in public batch preview.");
        }
        List<ReconcileRequestDto> normalized = request.items().stream()
                .map(this::resolveConfiguredDefaults)
                .toList();
        try {
            return rustEngineClient.reconcileBatch(new BatchReconcileRequestDto(normalized));
        } catch (Exception ex) {
            log.debug("Rust engine offline during batch preview; executing Java BigDecimal fallback");
            return deterministicBatchFallback(normalized);
        }
    }

    public DocumentChecksumResponseDto verifyDocumentChecksumAuthenticated(
            UUID userId, DocumentChecksumRequestDto request, String ipAddress) {
        try {
            DocumentChecksumResponseDto res = rustEngineClient.verifyDocumentChecksum(request);
            auditService.record(userId, "DOCUMENT_CHECKSUM_VERIFIED", "DOCUMENT", request.documentNumber(),
                    res.arithmeticValid() ? "VALID" : "DISCREPANCY", ipAddress,
                    Map.of("digest", res.canonicalSha256(), "warningCount", res.warnings().size()));
            return res;
        } catch (Exception ex) {
            log.error("Rust document checksum engine call failed: {}", ex.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "RECONCILIATION_ENGINE_UNAVAILABLE",
                    "Deterministic document checksum engine is temporarily unavailable.");
        }
    }

    public DocumentChecksumResponseDto verifyDocumentChecksumPreview(DocumentChecksumRequestDto request) {
        try {
            return rustEngineClient.verifyDocumentChecksum(request);
        } catch (Exception ex) {
            log.debug("Rust engine offline during checksum preview; executing Java BigDecimal fallback");
            return deterministicChecksumFallback(request);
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

    private BatchReconcileResponseDto deterministicBatchFallback(List<ReconcileRequestDto> items) {
        List<ReconcileResponseDto> results = items.stream()
                .map(this::deterministicPreviewFallback)
                .toList();
        int autoApproved = 0;
        int withinTolerance = 0;
        int hold = 0;
        BigDecimal poSum = BigDecimal.ZERO;
        BigDecimal invSum = BigDecimal.ZERO;
        BigDecimal varSum = BigDecimal.ZERO;
        Set<String> currencies = new TreeSet<>();
        StringBuilder digestBuilder = new StringBuilder();
        for (ReconcileResponseDto item : results) {
            switch (item.decision()) {
                case "AUTO_APPROVE" -> autoApproved++;
                case "APPROVE_WITHIN_TOLERANCE" -> withinTolerance++;
                default -> hold++;
            }
            poSum = poSum.add(item.poGrandTotal());
            invSum = invSum.add(item.invoiceGrandTotal());
            varSum = varSum.add(item.totalVariance());
            currencies.add(item.currency().trim().toUpperCase(Locale.ROOT));
            digestBuilder.append(item.auditDigestSha256()).append('|');
        }
        String batchDigest = JwtService.sha256Hex(
                results.size() + "|" + poSum.setScale(2, RoundingMode.HALF_UP) + "|" + digestBuilder);
        return new BatchReconcileResponseDto(
                results.size(), autoApproved, withinTolerance, hold,
                poSum.setScale(2, RoundingMode.HALF_UP),
                invSum.setScale(2, RoundingMode.HALF_UP),
                varSum.setScale(2, RoundingMode.HALF_UP),
                List.copyOf(currencies),
                results,
                batchDigest,
                Instant.now().toString(),
                "1.0.0-fallback",
                "JAVA_FALLBACK");
    }

    private DocumentChecksumResponseDto deterministicChecksumFallback(DocumentChecksumRequestDto req) {
        BigDecimal tolerance = (req.toleranceAbs() != null ? req.toleranceAbs().abs() : new BigDecimal("0.05"))
                .setScale(2, RoundingMode.HALF_UP);
        List<String> warnings = new ArrayList<>();
        BigDecimal computedSub = BigDecimal.ZERO;
        BigDecimal computedTax = BigDecimal.ZERO;
        boolean hasLineRates = false;
        for (LineItemDto line : req.lines()) {
            if (line.quantity().signum() <= 0) {
                warnings.add("SKU " + line.sku() + " has non-positive quantity " + line.quantity());
            }
            if (line.unitPrice().signum() < 0) {
                warnings.add("SKU " + line.sku() + " has negative unit price " + line.unitPrice());
            }
            BigDecimal rate = line.taxRatePct() != null ? line.taxRatePct() : BigDecimal.ZERO;
            if (rate.signum() != 0) hasLineRates = true;
            if (rate.signum() < 0 || rate.compareTo(new BigDecimal("100")) > 0) {
                warnings.add("SKU " + line.sku() + " has out-of-range tax rate " + rate + "%");
            }
            BigDecimal lineSub = line.quantity().multiply(line.unitPrice()).setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineTax = lineSub.multiply(rate).divide(new BigDecimal("100"), 2, RoundingMode.HALF_UP);
            computedSub = computedSub.add(lineSub);
            computedTax = computedTax.add(lineTax);
        }
        computedSub = computedSub.setScale(2, RoundingMode.HALF_UP);
        computedTax = computedTax.setScale(2, RoundingMode.HALF_UP);
        BigDecimal claimedSub = req.claimedSubtotal().setScale(2, RoundingMode.HALF_UP);
        BigDecimal claimedTax = req.claimedTaxTotal().setScale(2, RoundingMode.HALF_UP);
        BigDecimal claimedGrand = req.claimedGrandTotal().setScale(2, RoundingMode.HALF_UP);

        BigDecimal subDelta = claimedSub.subtract(computedSub).setScale(2, RoundingMode.HALF_UP);
        if (subDelta.abs().compareTo(tolerance) > 0) {
            warnings.add("Claimed subtotal " + claimedSub + " differs from line sum " + computedSub);
        }
        BigDecimal taxDelta = claimedTax.subtract(computedTax).setScale(2, RoundingMode.HALF_UP);
        if (hasLineRates && taxDelta.abs().compareTo(tolerance) > 0) {
            warnings.add("Claimed tax " + claimedTax + " differs from line tax calculation " + computedTax);
        }
        BigDecimal computedGrand = computedSub.add(claimedTax).setScale(2, RoundingMode.HALF_UP);
        BigDecimal grandDelta = claimedGrand.subtract(computedGrand).setScale(2, RoundingMode.HALF_UP);
        if (grandDelta.abs().compareTo(tolerance) > 0) {
            warnings.add("Claimed grand total " + claimedGrand + " differs from expected " + computedGrand);
        }
        boolean valid = warnings.isEmpty();
        String digest = JwtService.sha256Hex(req.documentNumber() + "|" + computedSub + "|" + claimedTax + "|" + valid);
        return new DocumentChecksumResponseDto(
                req.documentNumber(), req.documentType(), req.currency(), valid, req.lines().size(),
                computedSub, claimedSub, subDelta, computedTax, claimedTax, taxDelta,
                computedGrand, claimedGrand, grandDelta, warnings, digest,
                Instant.now().toString(), "1.0.0-fallback", "JAVA_FALLBACK");
    }
}
