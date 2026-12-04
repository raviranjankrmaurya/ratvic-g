import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Download, Plus, Scale, XCircle } from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  Tabs,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { DocumentRecordItem, ReconciliationRunRecord } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function PurchaseOrdersPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [poNum, setPoNum] = useState("PO-2026-5010");
  const [vendorName, setVendorName] = useState("Bharat Precision Components Pvt Ltd");
  const [currency, setCurrency] = useState("INR");
  const [sku, setSku] = useState("STEEL-SH304");
  const [description, setDescription] = useState("Cold Rolled Steel Sheet 2mm");
  const [qty, setQty] = useState("1000");
  const [unitPrice, setUnitPrice] = useState("50");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: documents = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const purchaseOrders = documents.filter((d) => d.documentType === "PURCHASE_ORDER");
  const filtered = purchaseOrders.filter(
    (d) =>
      !search.trim() ||
      d.documentNumber.toLowerCase().includes(search.trim().toLowerCase()) ||
      d.vendorName.toLowerCase().includes(search.trim().toLowerCase())
  );

  const handleCreatePo = async () => {
    if (!poNum.trim() || !vendorName.trim()) {
      setToast({ variant: "error", title: "PO number and supplier name are required." });
      return;
    }
    const q = Number(qty) || 1;
    const p = Number(unitPrice) || 0;
    try {
      await apiClient.app.createDocument({
        documentType: "PURCHASE_ORDER",
        documentNumber: poNum.trim(),
        vendorName: vendorName.trim(),
        currency: currency.trim() || "INR",
        totalAmount: Number((q * p).toFixed(2)),
        status: "VERIFIED",
        lineItems: [{ sku: sku.trim() || "ITEM-1", description: description.trim() || "Line item", quantity: q, unitPrice: p }],
      });
      setCreateOpen(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: `Purchase Order ${poNum.trim()} created` });
    } catch (err) {
      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed to create PO" });
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="FINANCIAL OPERATIONS"
        title="Purchase Orders"
        description="Tenant-isolated procurement commitments linked to deterministic invoice reconciliation."
        rightSlot={
          <div className="flex flex-wrap gap-2">
            <SecondaryButton
              type="button"
              onClick={() =>
                downloadCsv(
                  "purchase-orders.csv",
                  ["PO Number", "Supplier", "Currency", "Amount", "Status", "Created At"],
                  filtered.map((po) => [po.documentNumber, po.vendorName, po.currency, po.totalAmount.toFixed(2), po.extractionStatus, po.createdAt])
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> Create PO
            </PrimaryButton>
          </div>
        }
      />

      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="max-w-sm">
        <TextInput
          id="po-search"
          label="Filter by PO number or supplier"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search PO-2026 or vendor..."
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to load purchase orders." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No purchase orders recorded"
          description="Create a Purchase Order or ingest one from the Documents Library to run matching."
        />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] uppercase text-[#94A3B8]">
                <th className="px-4 py-3">PO Number</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Lines</th>
                <th className="px-4 py-3">Total Value</th>
                <th className="px-4 py-3">Linked Matches</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {filtered.map((po: DocumentRecordItem) => {
                const linkedCount = runs.filter((r) => r.purchaseOrderNumber === po.documentNumber).length;
                return (
                  <tr key={po.id} className="hover:bg-[#1B232B]">
                    <td className="px-4 py-3 font-mono font-medium text-[#E8EDF2]">{po.documentNumber}</td>
                    <td className="px-4 py-3 text-[#E8EDF2]">{po.vendorName}</td>
                    <td className="px-4 py-3 font-mono text-[#94A3B8]">{po.lineItems?.length || 1}</td>
                    <td className="px-4 py-3 font-mono text-[#3DDC97]">
                      {po.currency} {po.totalAmount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 font-mono text-[#94A3B8]">{linkedCount} runs</td>
                    <td className="px-4 py-3">
                      <SecondaryButton
                        type="button"
                        onClick={() => navigate("/reconciliation", { state: { doc: po } })}
                      >
                        <Scale className="h-3.5 w-3.5" /> Match Invoice
                      </SecondaryButton>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Create Purchase Order" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="new-po-num" label="PO Number" value={poNum} onChange={(e) => setPoNum(e.target.value)} />
            <TextInput id="new-po-ccy" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          </div>
          <TextInput id="new-po-vendor" label="Supplier Name" value={vendorName} onChange={(e) => setVendorName(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="new-po-sku" label="Primary SKU" value={sku} onChange={(e) => setSku(e.target.value)} />
            <TextInput id="new-po-desc" label="Description" value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="new-po-qty" label="Ordered Qty" type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
            <TextInput id="new-po-price" label="Unit Price" type="number" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="button" onClick={() => void handleCreatePo()}>Save Purchase Order</PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function GoodsReceiptsPage() {
  const qc = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [grnNumber, setGrnNumber] = useState("GRN-2026-904");
  const [linkedPo, setLinkedPo] = useState("PO-2026-5010");
  const [supplier, setSupplier] = useState("Bharat Precision Components Pvt Ltd");
  const [receivedQty, setReceivedQty] = useState("980");
  const [orderedQty, setOrderedQty] = useState("1000");
  const [unitValue, setUnitValue] = useState("50");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: documents = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const receipts = documents.filter((d) => d.documentType === "GOODS_RECEIPT");

  const handleCreateGrn = async () => {
    const rec = Number(receivedQty) || 0;
    const ord = Number(orderedQty) || rec;
    const val = Number(unitValue) || 0;
    const receiptStatus = rec < ord ? "PARTIAL_RECEIPT" : rec > ord ? "OVER_RECEIPT" : "FULL_RECEIPT";
    try {
      await apiClient.app.createDocument({
        documentType: "GOODS_RECEIPT",
        documentNumber: grnNumber.trim(),
        vendorName: `${supplier.trim()} (Ref: ${linkedPo.trim()})`,
        currency: "INR",
        totalAmount: Number((rec * val).toFixed(2)),
        status: receiptStatus,
        lineItems: [
          {
            sku: linkedPo.trim(),
            description: `Received ${rec} of ${ord} units (${receiptStatus})`,
            quantity: rec,
            unitPrice: val,
          },
        ],
      });
      setCreateOpen(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: `GRN ${grnNumber.trim()} recorded (${receiptStatus})` });
    } catch (err) {
      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed to save GRN" });
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="3-WAY MATCHING READINESS"
        title="Goods Receipts (GRN)"
        description="Track physical delivery quantities, partial/over-receipt variances, and PO linkage."
        rightSlot={
          <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Record Goods Receipt
          </PrimaryButton>
        }
      />

      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Could not load Goods Receipts." onRetry={() => void refetch()} />
      ) : receipts.length === 0 ? (
        <EmptyState
          title="No goods receipts logged"
          description="Record warehouse receiving confirmations to prepare shipments for 3-way PO/GRN/Invoice verification."
        />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] uppercase text-[#94A3B8]">
                <th className="px-4 py-3">GRN #</th>
                <th className="px-4 py-3">Supplier / Linked PO</th>
                <th className="px-4 py-3">Delivery Scope</th>
                <th className="px-4 py-3">Received Value</th>
                <th className="px-4 py-3">Receipt Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {receipts.map((grn) => (
                <tr key={grn.id} className="hover:bg-[#1B232B]">
                  <td className="px-4 py-3 font-mono font-medium text-[#E8EDF2]">{grn.documentNumber}</td>
                  <td className="px-4 py-3 text-[#E8EDF2]">{grn.vendorName}</td>
                  <td className="px-4 py-3 text-[#94A3B8]">{grn.lineItems?.[0]?.description || "Logged receipt"}</td>
                  <td className="px-4 py-3 font-mono text-[#3DDC97]">
                    {grn.currency} {grn.totalAmount.toFixed(2)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] ${
                        (grn.lineItems?.[0]?.description || "").includes("FULL_RECEIPT")
                          ? "border-[#22C55E]/40 text-[#22C55E]"
                          : "border-[#F59E0B]/40 text-[#F59E0B]"
                      }`}
                    >
                      {grn.extractionStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Record Goods Receipt Note (GRN)" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="grn-num" label="GRN Number" value={grnNumber} onChange={(e) => setGrnNumber(e.target.value)} />
            <TextInput id="grn-po" label="Linked PO #" value={linkedPo} onChange={(e) => setLinkedPo(e.target.value)} />
          </div>
          <TextInput id="grn-sup" label="Supplier Name" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput id="grn-ord" label="PO Ordered Qty" type="number" value={orderedQty} onChange={(e) => setOrderedQty(e.target.value)} />
            <TextInput id="grn-rec" label="Received Qty" type="number" value={receivedQty} onChange={(e) => setReceivedQty(e.target.value)} />
            <TextInput id="grn-val" label="Unit Value" type="number" value={unitValue} onChange={(e) => setUnitValue(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="button" onClick={() => void handleCreateGrn()}>Record GRN</PrimaryButton>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function ExceptionsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState("OPEN");
  const [selected, setSelected] = useState<ReconciliationRunRecord | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: runs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const exceptionRuns = runs.filter(
    (r) => r.exceptions.length > 0 || r.decision !== "AUTO_APPROVE" || Math.abs(r.totalVariance) > 0
  );
  const visible =
    filter === "OPEN"
      ? exceptionRuns.filter((r) => r.approvalStatus === "PENDING_APPROVAL")
      : filter === "RESOLVED"
        ? exceptionRuns.filter((r) => r.approvalStatus !== "PENDING_APPROVAL")
        : exceptionRuns;

  const resolveException = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED") => {
    try {
      await apiClient.app.decideApproval(
        run.id,
        decision,
        resolutionNotes.trim() || `Exception ${decision.toLowerCase()} after deterministic review`
      );
      setResolutionNotes("");
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: `${run.invoiceNumber} marked ${decision}` });
    } catch (err) {
      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Resolution failed" });
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="DISCREPANCY MANAGEMENT"
        title="Reconciliation Exceptions"
        description="Price, quantity, missing PO, and tax variances surfaced by deterministic Rust verification."
        rightSlot={
          <SecondaryButton
            type="button"
            onClick={() =>
              downloadCsv(
                "reconciliation-exceptions.csv",
                ["PO", "Invoice", "Currency", "Variance", "Decision", "Approval", "Exceptions"],
                visible.map((r) => [
                  r.purchaseOrderNumber,
                  r.invoiceNumber,
                  r.currency,
                  r.totalVariance.toFixed(2),
                  r.decision,
                  r.approvalStatus,
                  r.exceptions.join("; "),
                ])
              )
            }
          >
            <Download className="h-3.5 w-3.5" /> Export CSV
          </SecondaryButton>
        }
      />

      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <Tabs
        items={[
          { id: "OPEN", label: `Open Exceptions (${exceptionRuns.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length})` },
          { id: "RESOLVED", label: `Resolved (${exceptionRuns.filter((r) => r.approvalStatus !== "PENDING_APPROVAL").length})` },
          { id: "ALL", label: `All (${exceptionRuns.length})` },
        ]}
        activeId={filter}
        onChange={setFilter}
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to fetch reconciliation exceptions." onRetry={() => void refetch()} />
      ) : visible.length === 0 ? (
        <EmptyState
          title="No exceptions in this queue"
          description="Every evaluated invoice matched PO tolerances or has already been dispositioned."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <div key={r.id} className="border border-[#26313B] bg-[#141A20] p-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                    <h3 className="font-mono text-sm font-medium text-[#E8EDF2]">
                      {r.purchaseOrderNumber} / {r.invoiceNumber}
                    </h3>
                    <span className="border border-[#F59E0B]/40 px-2 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                      {r.approvalStatus}
                    </span>
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-[#94A3B8]">
                    {r.exceptions.length > 0 ? (
                      r.exceptions.map((ex, idx) => <li key={idx}>• {ex}</li>)
                    ) : (
                      <li>• Variance detected: {r.currency} {r.totalVariance.toFixed(2)}</li>
                    )}
                  </ul>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-[#F59E0B]">
                    Variance: {r.currency} {r.totalVariance.toFixed(2)}
                  </span>
                  <SecondaryButton type="button" onClick={() => setSelected(r)}>
                    Review Evidence
                  </SecondaryButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        title={selected ? `Exception Evidence · ${selected.invoiceNumber}` : ""}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-4">
            <div className="border border-[#26313B] bg-[#0B0F14] p-3 font-mono text-xs space-y-1">
              <p className="text-[#94A3B8]">PO: <span className="text-[#E8EDF2]">{selected.purchaseOrderNumber}</span></p>
              <p className="text-[#94A3B8]">Decision: <span className="text-[#F59E0B]">{selected.decision}</span></p>
              <p className="text-[#94A3B8]">Net Variance: <span className="text-[#E8EDF2]">{selected.currency} {selected.totalVariance.toFixed(2)}</span></p>
              <p className="break-all text-[10px] text-[#3DDC97]">Digest: {selected.auditDigestSha256}</p>
            </div>
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase text-[#94A3B8]">Line Discrepancies</p>
              {selected.lineComparisons.map((line) => (
                <div key={line.sku} className="border border-[#26313B] bg-[#141A20] p-3 text-xs">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#E8EDF2]">{line.sku}</span>
                    <span className="text-[#F59E0B]">{line.status}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    PO {line.poQuantity}×{line.poUnitPrice.toFixed(2)} vs INV {line.invoiceQuantity}×{line.invoiceUnitPrice.toFixed(2)} (Δ {line.varianceAmount.toFixed(2)})
                  </p>
                  {line.exceptionReason && <p className="mt-1 text-[11px] text-[#EF4444]">{line.exceptionReason}</p>}
                </div>
              ))}
            </div>
            {selected.approvalStatus === "PENDING_APPROVAL" && (
              <div className="space-y-3 border-t border-[#26313B] pt-4">
                <TextInput
                  id="exc-resolution-notes"
                  label="Audit Justification / Comment"
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Enter tolerance approval rationale or rejection reason"
                />
                <div className="flex gap-2">
                  <PrimaryButton type="button" onClick={() => void resolveException(selected, "APPROVED")}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Resolve
                  </PrimaryButton>
                  <button
                    type="button"
                    onClick={() => void resolveException(selected, "REJECTED")}
                    className="inline-flex items-center gap-1.5 border border-[#EF4444] bg-[#EF4444]/15 px-3 py-2 text-xs font-medium text-[#EF4444]"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject Invoice
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
