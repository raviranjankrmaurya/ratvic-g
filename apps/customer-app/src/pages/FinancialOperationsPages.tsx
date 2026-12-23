// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Plus,
  Scale,
  XCircle,
} from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  Tabs,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { DocumentRecordItem, ReconciliationRunRecord } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";
import {
  DataTable,
  DiscrepancyCard,
  FilterBar,
  PageHeader,
  ReconciliationSummary,
  SearchInput,
  StatusBadge,
  type DataColumn,
} from "../components/ui/DashboardPrimitives";

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join(
    "\n"
  );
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
        currency: currency.trim().toUpperCase() || "INR",
        totalAmount: Number((q * p).toFixed(2)),
        status: "VERIFIED",
        lineItems: [
          {
            sku: sku.trim() || "ITEM-1",
            description: description.trim() || "Line item",
            quantity: q,
            unitPrice: p,
          },
        ],
      });
      setCreateOpen(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: `Purchase Order ${poNum.trim()} created` });
    } catch (err) {
      setToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Failed to create PO",
      });
    }
  };

  const columns: DataColumn<DocumentRecordItem>[] = [
    {
      key: "number",
      header: "PO Number",
      sortValue: (po) => po.documentNumber,
      render: (po) => (
        <span className="font-mono font-medium text-[#E8EDF2]">{po.documentNumber}</span>
      ),
    },
    {
      key: "supplier",
      header: "Supplier",
      sortValue: (po) => po.vendorName,
      render: (po) => <span className="text-[#E8EDF2]">{po.vendorName}</span>,
    },
    {
      key: "lines",
      header: "Line Items",
      sortValue: (po) => po.lineItems?.length || 1,
      render: (po) => (
        <span className="font-mono text-[#94A3B8]">{po.lineItems?.length || 1}</span>
      ),
    },
    {
      key: "total",
      header: "Total Value",
      sortValue: (po) => po.totalAmount,
      render: (po) => (
        <span className="font-mono font-medium text-[#3DDC97]">
          {po.currency} {po.totalAmount.toFixed(2)}
        </span>
      ),
    },
    {
      key: "matches",
      header: "Linked Matches",
      render: (po) => {
        const linkedCount = runs.filter((r) => r.purchaseOrderNumber === po.documentNumber).length;
        return <span className="font-mono text-[#94A3B8]">{linkedCount} runs</span>;
      },
    },
    {
      key: "status",
      header: "Status",
      render: (po) => <StatusBadge status={po.extractionStatus} />,
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (po) => (
        <SecondaryButton
          type="button"
          className="py-1.5 text-xs"
          onClick={() => navigate("/reconciliation", { state: { doc: po } })}
        >
          <Scale className="h-3.5 w-3.5" /> Match Invoice
        </SecondaryButton>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="FINANCIAL OPERATIONS"
        title="Purchase Orders"
        description="Manage procurement purchase orders and link line items directly to invoice reconciliation."
        actions={
          <>
            <SecondaryButton
              type="button"
              className="py-2 text-xs"
              onClick={() =>
                downloadCsv(
                  "purchase-orders.csv",
                  ["PO Number", "Supplier", "Currency", "Amount", "Status", "Created At"],
                  filtered.map((po) => [
                    po.documentNumber,
                    po.vendorName,
                    po.currency,
                    po.totalAmount.toFixed(2),
                    po.extractionStatus,
                    po.createdAt,
                  ])
                )
              }
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </SecondaryButton>
            <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Create PO
            </PrimaryButton>
          </>
        }
      />

      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <FilterBar>
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search PO number or supplier..."
          className="w-full sm:w-72"
        />
      </FilterBar>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to load purchase orders." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No purchase orders recorded"
          description="Create your first purchase order or upload one in Documents to start matching."
          action={
            <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Create Purchase Order
            </PrimaryButton>
          }
        />
      ) : (
        <DataTable data={filtered} columns={columns} rowKey={(po) => po.id} pageSize={8} />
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
    const receiptStatus =
      rec < ord ? "PARTIAL_RECEIPT" : rec > ord ? "OVER_RECEIPT" : "FULL_RECEIPT";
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
      setToast({ variant: "success", title: `Goods receipt ${grnNumber.trim()} recorded` });
    } catch (err) {
      setToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Failed to save goods receipt",
      });
    }
  };

  const columns: DataColumn<DocumentRecordItem>[] = [
    {
      key: "number",
      header: "GRN #",
      sortValue: (g) => g.documentNumber,
      render: (g) => <span className="font-mono font-medium text-[#E8EDF2]">{g.documentNumber}</span>,
    },
    {
      key: "vendor",
      header: "Supplier / Linked PO",
      sortValue: (g) => g.vendorName,
      render: (g) => <span className="text-[#E8EDF2]">{g.vendorName}</span>,
    },
    {
      key: "scope",
      header: "Delivery Quantities",
      render: (g) => (
        <span className="text-[#94A3B8]">{g.lineItems?.[0]?.description || "Recorded receipt"}</span>
      ),
    },
    {
      key: "amount",
      header: "Received Value",
      sortValue: (g) => g.totalAmount,
      render: (g) => (
        <span className="font-mono font-medium text-[#3DDC97]">
          {g.currency} {g.totalAmount.toFixed(2)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Receipt Status",
      render: (g) => {
        const desc = g.lineItems?.[0]?.description || "";
        const derived = desc.includes("FULL_RECEIPT")
          ? "FULL_RECEIPT"
          : desc.includes("PARTIAL_RECEIPT")
            ? "PARTIAL_RECEIPT"
            : desc.includes("OVER_RECEIPT")
              ? "OVER_RECEIPT"
              : g.extractionStatus;
        return <StatusBadge status={derived} />;
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="3-WAY MATCHING"
        title="Goods Receipts"
        description="Track delivered warehouse quantities, partial shipments, and purchase order references."
        actions={
          <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" /> Record Goods Receipt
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
          description="Record warehouse receiving confirmations to prepare shipments for 3-way verification."
          action={
            <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Record First GRN
            </PrimaryButton>
          }
        />
      ) : (
        <DataTable data={receipts} columns={columns} rowKey={(g) => g.id} pageSize={8} />
      )}

      <Modal open={createOpen} title="Record Goods Receipt (GRN)" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="grn-num" label="GRN Number" value={grnNumber} onChange={(e) => setGrnNumber(e.target.value)} />
            <TextInput id="grn-po" label="Linked PO #" value={linkedPo} onChange={(e) => setLinkedPo(e.target.value)} />
          </div>
          <TextInput id="grn-sup" label="Supplier Name" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput id="grn-ord" label="Ordered Qty" type="number" value={orderedQty} onChange={(e) => setOrderedQty(e.target.value)} />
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
  const [searchParams] = useSearchParams();
  const initialFilter = searchParams.get("status") || "OPEN";
  const [filter, setFilter] = useState(
    ["OPEN", "RESOLVED", "ALL"].includes(initialFilter) ? initialFilter : "OPEN"
  );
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
        resolutionNotes.trim() || `Exception ${decision.toLowerCase()} after reviewer evaluation`
      );
      setResolutionNotes("");
      setSelected(null);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: `${run.invoiceNumber} marked ${decision}` });
    } catch (err) {
      setToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Resolution failed",
      });
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="DISCREPANCY MANAGEMENT"
        title="Exceptions"
        description="Review price variances, quantity mismatches, unapproved charges, and tax differences."
        actions={
          <SecondaryButton
            type="button"
            className="py-2 text-xs"
            onClick={() =>
              downloadCsv(
                "reconciliation-exceptions.csv",
                ["PO", "Invoice", "Currency", "Difference", "Result", "Status", "Exceptions"],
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
          {
            id: "OPEN",
            label: `Open Exceptions (${exceptionRuns.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length})`,
          },
          {
            id: "RESOLVED",
            label: `Resolved (${exceptionRuns.filter((r) => r.approvalStatus !== "PENDING_APPROVAL").length})`,
          },
          { id: "ALL", label: `All (${exceptionRuns.length})` },
        ]}
        activeId={filter}
        onChange={setFilter}
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState
          description="Failed to fetch reconciliation exceptions."
          onRetry={() => void refetch()}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title="You're all caught up."
          description="Every evaluated invoice matched tolerances or has already been resolved."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 transition-colors hover:border-[#007A74]"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 text-[#F59E0B]" />
                    <h3 className="font-mono text-sm font-semibold text-[#E8EDF2]">
                      {r.purchaseOrderNumber} / {r.invoiceNumber}
                    </h3>
                    <StatusBadge status={r.approvalStatus} />
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-[#94A3B8]">
                    {r.exceptions.length > 0 ? (
                      r.exceptions.map((ex, idx) => <li key={idx}>• {ex}</li>)
                    ) : (
                      <li>
                        • Difference detected: {r.currency} {Math.abs(r.totalVariance).toFixed(2)}
                      </li>
                    )}
                  </ul>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-medium text-[#F59E0B]">
                    Difference: {r.currency} {Math.abs(r.totalVariance).toFixed(2)}
                  </span>
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    onClick={() => setSelected(r)}
                  >
                    Inspect Discrepancies
                  </SecondaryButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        title={selected ? `Exception Details · ${selected.invoiceNumber}` : ""}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-5">
            <ReconciliationSummary
              purchaseOrderNumber={selected.purchaseOrderNumber}
              invoiceNumber={selected.invoiceNumber}
              currency={selected.currency}
              poGrandTotal={selected.poGrandTotal}
              invoiceGrandTotal={selected.invoiceGrandTotal}
              totalVariance={selected.totalVariance}
              decision={selected.decision}
              exceptions={selected.exceptions}
            />

            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#E8EDF2]">Line Discrepancies</p>
              {selected.lineComparisons.map((line) => (
                <DiscrepancyCard
                  key={line.sku}
                  sku={line.sku}
                  description={line.description}
                  currency={selected.currency}
                  poQty={line.poQuantity}
                  invQty={line.invoiceQuantity}
                  poPrice={line.poUnitPrice}
                  invPrice={line.invoiceUnitPrice}
                  poLineTotal={line.poLineTotal}
                  invLineTotal={line.invoiceLineTotal}
                  varianceAmount={line.varianceAmount}
                  status={line.status}
                  exceptionReason={line.exceptionReason}
                />
              ))}
            </div>

            {selected.approvalStatus === "PENDING_APPROVAL" && (
              <div className="space-y-3 border-t border-[#26313B] pt-4">
                <TextInput
                  id="exc-resolution-notes"
                  label="Reviewer Notes"
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Add reason for approving or rejecting this discrepancy"
                />
                <div className="flex flex-wrap gap-2">
                  <PrimaryButton
                    type="button"
                    className="py-2 text-xs"
                    onClick={() => void resolveException(selected, "APPROVED")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Exception
                  </PrimaryButton>
                  <button
                    type="button"
                    onClick={() => void resolveException(selected, "REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded border border-[#EF4444] bg-[#EF4444]/15 px-3 py-2 text-xs font-medium text-[#EF4444]"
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
