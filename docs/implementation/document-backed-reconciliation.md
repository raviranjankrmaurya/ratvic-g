# Document-backed Invoice / PO Reconciliation

## Workflow

1. Upload original PO and vendor invoice files.
2. Run PDF text extraction and AI-assisted candidate extraction.
3. A workspace reviewer corrects and explicitly verifies both documents.
4. The reconciliation workbench selects the two verified source documents.
5. The backend re-checks tenant ownership, active state, HUMAN_VERIFIED extraction status, CLEAN malware status, original-file presence, document type, currency, supplier identity, and line-item validity.
6. The deterministic Rust engine evaluates the PO and invoice. The Java BigDecimal fallback is used only if the Rust preview engine is unavailable.
7. A reconciliation run stores the two source document IDs, storage-key snapshots, source-bound digest, line comparisons, exceptions, and execution mode.
8. Every run remains PENDING_APPROVAL, including exact matches. An authorized workspace owner/admin must make the separate approval decision.

## Controls

- The request accepts document IDs and tolerances only. It does not accept client-supplied totals, line items, tenant IDs, or supplier names.
- Organization scope is derived from the authenticated principal and active workspace membership.
- Unverified, quarantined, deleted, missing-file, cross-tenant, or wrong-type documents are rejected.
- Supplier and currency mismatches are rejected before the engine runs.
- Every human-reviewed line item is validated and normalized to an allowlisted schema before persistence; AI-only metadata is not accepted as canonical line-item data.
- The reviewer confirms the document-level tax amount separately. The backend validates the line-item subtotal plus this human-confirmed tax total against the human-verified document header total within one paisa; it does not recompute document tax from per-line tax rates.
- The source document IDs and storage-key snapshots are stored on the reconciliation run. The audit digest is bound to both source snapshots.
- No payment, accounting ledger posting, or ERP write-back is performed.

## API

POST /api/v1/app/reconciliations/from-documents

Request:

```json
{
  "purchaseOrderDocumentId": "UUID",
  "invoiceDocumentId": "UUID",
  "unitPriceTolerancePct": 0.50,
  "quantityTolerancePct": 0.00,
  "taxToleranceAbs": 1.00
}
```

The response is a persisted reconciliation run with approvalStatus: PENDING_APPROVAL.