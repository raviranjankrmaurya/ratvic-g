// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

package in.ratvic.domain;

import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import in.ratvic.web.dto.ReconcileDtos.LineItemDto;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "documents")
public class DocumentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(name = "document_type", nullable = false, length = 60)
    private String documentType;

    @Column(name = "document_number", nullable = false, length = 120)
    private String documentNumber;

    @Column(name = "vendor_name", nullable = false, length = 200)
    private String vendorName;

    @Column(nullable = false, length = 12)
    private String currency = "INR";

    @Column(name = "total_amount", nullable = false, precision = 16, scale = 2)
    private BigDecimal totalAmount = BigDecimal.ZERO;

    @Column(name = "tax_total", nullable = false, precision = 16, scale = 2)
    private BigDecimal taxTotal = BigDecimal.ZERO;

    @Column(name = "extraction_status", nullable = false, length = 40)
    private String extractionStatus = "EXTRACTED";

    @Column(name = "storage_key", nullable = false, length = 512)
    private String storageKey;

    @Column(name = "storage_provider", nullable = false, length = 40)
    private String storageProvider = "LEGACY_DB";

    @Column(name = "file_name", length = 255)
    private String fileName;

    @Column(name = "content_type", length = 120)
    private String contentType;

    @Column(name = "file_size_bytes")
    private Long fileSizeBytes;

    @JsonIgnore
    @Column(name = "file_content", columnDefinition = "bytea")
    private byte[] fileContent;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "line_items_json", nullable = false, columnDefinition = "jsonb")
    private List<LineItemDto> lineItems = List.of();

    @Column(name = "created_by_user_id")
    private UUID createdByUserId;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "malware_scan_status", nullable = false, length = 30)
    private String malwareScanStatus = "NOT_SCANNED";

    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "deleted_by_user_id")
    private UUID deletedByUserId;

    @Column(name = "deleted_reason", length = 500)
    private String deletedReason;

    @Column(name = "supplier_gstin", length = 32)
    private String supplierGstin;

    @Column(name = "invoice_date")
    private LocalDate invoiceDate;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "subtotal_amount", precision = 16, scale = 2)
    private BigDecimal subtotalAmount;

    @Column(name = "discount_total", precision = 16, scale = 2)
    private BigDecimal discountTotal;

    @Column(name = "amount_state", nullable = false, length = 24)
    private String amountState = "UNVERIFIED";

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "extraction_confidence_json", nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> extractionConfidence = Map.of();

    @Column(name = "warehouse_name", length = 160)
    private String warehouseName;

    @Column(name = "receipt_date")
    private LocalDate receiptDate;

    @Column(name = "linked_po_document_id")
    private UUID linkedPoDocumentId;

    @Column(nullable = false)
    private int version = 1;

    public UUID getId() { return id; }
    public UUID getOrganizationId() { return organizationId; }
    public void setOrganizationId(UUID organizationId) { this.organizationId = organizationId; }
    public String getDocumentType() { return documentType; }
    public void setDocumentType(String documentType) { this.documentType = documentType; }
    public String getDocumentNumber() { return documentNumber; }
    public void setDocumentNumber(String documentNumber) { this.documentNumber = documentNumber; }
    public String getVendorName() { return vendorName; }
    public void setVendorName(String vendorName) { this.vendorName = vendorName; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public BigDecimal getTotalAmount() { return totalAmount; }
    public BigDecimal getTaxTotal() { return taxTotal; }
    public void setTaxTotal(BigDecimal taxTotal) { this.taxTotal = taxTotal; }
    public void setTotalAmount(BigDecimal totalAmount) { this.totalAmount = totalAmount; }
    public String getExtractionStatus() { return extractionStatus; }
    public void setExtractionStatus(String extractionStatus) { this.extractionStatus = extractionStatus; }
    public String getStorageKey() { return storageKey; }
    public void setStorageKey(String storageKey) { this.storageKey = storageKey; }
    public String getStorageProvider() { return storageProvider; }
    public void setStorageProvider(String storageProvider) { this.storageProvider = storageProvider; }
    public String getFileName() { return fileName; }
    public void setFileName(String fileName) { this.fileName = fileName; }
    public String getContentType() { return contentType; }
    public void setContentType(String contentType) { this.contentType = contentType; }
    public Long getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(Long fileSizeBytes) { this.fileSizeBytes = fileSizeBytes; }
    public byte[] getFileContent() { return fileContent; }
    public void setFileContent(byte[] fileContent) { this.fileContent = fileContent; }

    @JsonProperty("hasFile")
    public boolean isHasFile() {
        return (fileContent != null && fileContent.length > 0)
                || ("NEON_OBJECT_STORAGE".equals(storageProvider) && storageKey != null && !storageKey.isBlank());
    }

    public List<LineItemDto> getLineItems() { return lineItems; }
    public void setLineItems(List<LineItemDto> lineItems) { this.lineItems = lineItems; }
    public UUID getCreatedByUserId() { return createdByUserId; }
    public void setCreatedByUserId(UUID createdByUserId) { this.createdByUserId = createdByUserId; }
    public Instant getCreatedAt() { return createdAt; }
    public String getMalwareScanStatus() { return malwareScanStatus; }
    public void setMalwareScanStatus(String malwareScanStatus) { this.malwareScanStatus = malwareScanStatus; }
    public Instant getDeletedAt() { return deletedAt; }
    public void setDeletedAt(Instant deletedAt) { this.deletedAt = deletedAt; }
    public UUID getDeletedByUserId() { return deletedByUserId; }
    public void setDeletedByUserId(UUID deletedByUserId) { this.deletedByUserId = deletedByUserId; }
    public String getDeletedReason() { return deletedReason; }
    public void setDeletedReason(String deletedReason) { this.deletedReason = deletedReason; }
    @JsonProperty("deleted")
    public boolean isDeleted() { return deletedAt != null; }
    public String getSupplierGstin() { return supplierGstin; }
    public void setSupplierGstin(String supplierGstin) { this.supplierGstin = supplierGstin; }
    public LocalDate getInvoiceDate() { return invoiceDate; }
    public void setInvoiceDate(LocalDate invoiceDate) { this.invoiceDate = invoiceDate; }
    public LocalDate getDueDate() { return dueDate; }
    public void setDueDate(LocalDate dueDate) { this.dueDate = dueDate; }
    public BigDecimal getSubtotalAmount() { return subtotalAmount; }
    public void setSubtotalAmount(BigDecimal subtotalAmount) { this.subtotalAmount = subtotalAmount; }
    public BigDecimal getDiscountTotal() { return discountTotal; }
    public void setDiscountTotal(BigDecimal discountTotal) { this.discountTotal = discountTotal; }
    public String getAmountState() { return amountState; }
    public void setAmountState(String amountState) { this.amountState = amountState; }
    public Map<String, Object> getExtractionConfidence() { return extractionConfidence; }
    public void setExtractionConfidence(Map<String, Object> extractionConfidence) { this.extractionConfidence = extractionConfidence == null ? Map.of() : extractionConfidence; }
    public String getWarehouseName() { return warehouseName; }
    public void setWarehouseName(String warehouseName) { this.warehouseName = warehouseName; }
    public LocalDate getReceiptDate() { return receiptDate; }
    public void setReceiptDate(LocalDate receiptDate) { this.receiptDate = receiptDate; }
    public UUID getLinkedPoDocumentId() { return linkedPoDocumentId; }
    public void setLinkedPoDocumentId(UUID linkedPoDocumentId) { this.linkedPoDocumentId = linkedPoDocumentId; }
    public int getVersion() { return version; }
    public void setVersion(int version) { this.version = version; }
}
