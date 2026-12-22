// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import in.ratvic.service.AdminSystemHealthService;
import in.ratvic.service.AuditService;
import in.ratvic.service.ReconciliationService;
import in.ratvic.service.RustEngineClient;
import in.ratvic.web.dto.ReconcileDtos.BatchReconcileRequestDto;
import in.ratvic.web.dto.ReconcileDtos.BatchReconcileResponseDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentChecksumRequestDto;
import in.ratvic.web.dto.ReconcileDtos.DocumentChecksumResponseDto;
import in.ratvic.web.dto.ReconcileDtos.LineItemDto;
import in.ratvic.web.dto.ReconcileDtos.ReconcileRequestDto;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

class RustEngineBatchAndChecksumUnitTest {

    @Test
    void previewBatchAndChecksumComputeDeterministicFallbackWhenRustOffline() {
        RustEngineClient rustClient = mock(RustEngineClient.class);
        when(rustClient.reconcileBatch(any())).thenThrow(new RuntimeException("offline"));
        when(rustClient.verifyDocumentChecksum(any())).thenThrow(new RuntimeException("offline"));

        AuditService audit = mock(AuditService.class);
        AdminSystemHealthService config = mock(AdminSystemHealthService.class);
        when(config.getDecimalConfig(any(), any())).thenAnswer(inv -> inv.getArgument(1));

        ReconciliationService service = new ReconciliationService(rustClient, audit, config);

        ReconcileRequestDto req = new ReconcileRequestDto(
                "ratvic-preview",
                "PO-1",
                "INV-1",
                "INR",
                new BigDecimal("0.50"),
                BigDecimal.ZERO,
                new BigDecimal("1.00"),
                List.of(new LineItemDto("SKU-1", "Valve", new BigDecimal("10"), new BigDecimal("100.00"), null)),
                List.of(new LineItemDto("SKU-1", "Valve", new BigDecimal("10"), new BigDecimal("100.00"), null)),
                new BigDecimal("180.00"),
                new BigDecimal("180.00"));

        BatchReconcileResponseDto batch = service.reconcileBatchPreview(new BatchReconcileRequestDto(List.of(req)));
        assertThat(batch.executionMode()).isEqualTo("JAVA_FALLBACK");
        assertThat(batch.totalItems()).isEqualTo(1);
        assertThat(batch.autoApprovedCount()).isEqualTo(1);
        assertThat(batch.totalInvoiceGrandSum()).isEqualByComparingTo("1180.00");

        DocumentChecksumResponseDto chk = service.verifyDocumentChecksumPreview(new DocumentChecksumRequestDto(
                "INV-1",
                "VENDOR_INVOICE",
                "INR",
                new BigDecimal("1000.00"),
                new BigDecimal("180.00"),
                new BigDecimal("1250.00"),
                new BigDecimal("0.05"),
                List.of(new LineItemDto("SKU-1", "Valve", new BigDecimal("10"), new BigDecimal("100.00"),
                        new BigDecimal("18.0")))));
        assertThat(chk.executionMode()).isEqualTo("JAVA_FALLBACK");
        assertThat(chk.arithmeticValid()).isFalse();
        assertThat(chk.grandTotalDelta()).isEqualByComparingTo("70.00");
        assertThat(chk.warnings()).isNotEmpty();
    }
}
