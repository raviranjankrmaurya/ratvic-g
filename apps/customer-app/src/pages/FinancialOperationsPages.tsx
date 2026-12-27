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
import type { DocumentRecordItem, LineItemInput, ReconciliationRunRecord } from "../../../../packages/types/src";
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
  const [editingPo, setEditingPo] = useState<DocumentRecordItem | null>(null);
  const [poNum, setPoNum] = useState("PO-2026-5010");
  const [vendorName, setVendorName] = useState("Bharat Precision Components Pvt Ltd");
  const [supplierGstin, setSupplierGstin] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [taxTotal, setTaxTotal] = useState("0");
  const [poLines, setPoLines] = useState<LineItemInput[]>([
    { sku: "STEEL-SH304", description: "Cold Rolled Steel Sheet 2mm", quantity: 1000, unitPrice: 50 },
  ]);
  const [savingPo, setSavingPo] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });

  const isViewer = (org?.memberRole || "").toUpperCase() === "VIEWER";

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

  const handleSavePo = async () => {
    if (savingPo) return;
    if (!poNum.trim() || !vendorName.trim()) {
      setToast({ variant: "error", title: "PO number and supplier name are required." });
      return;
    }
    if (poLines.length === 0) {
      setToast({ variant: "error", title: "Add at least one purchase order line item." });
      return;
    }
    const tax = Number(taxTotal) || 0;
    const subtotal = poLines.reduce((acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
    setSavingPo(true);
    try {
      const payload = {
        documentType: "PURCHASE_ORDER",
        documentNumber: poNum.trim(),
        vendorName: vendorName.trim(),
        supplierGstin: supplierGstin.trim() || undefined,
        currency: currency.trim().toUpperCase() || "INR",
        taxTotal: tax,
        totalAmount: Number((subtotal + tax).toFixed(2)),
        status: "VERIFIED",
        lineItems: poLines.map((li, idx) => ({
          sku: (li.sku || "").trim() || `ITEM-${idx + 1}`,
          description: (li.description || "").trim() || "Line item",
          quantity: Number(li.quantity) || 1,
          unitPrice: Number(li.unitPrice) || 0,
        })),
      };
      if (editingPo) {
        await apiClient.app.updateDocument(editingPo.id, payload);
        setToast({ variant: "success", title: `Purchase Order ${poNum.trim()} updated` });
      } else {
        await apiClient.app.createDocument(payload);
        setToast({ variant: "success", title: `Purchase Order ${poNum.trim()} created` });
      }
      setCreateOpen(false);
      setEditingPo(null);
      await qc.invalidateQueries({ queryKey: ["app"] });
    } catch (err) {
      setToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Failed to save PO",
      });
    } finally {
      setSavingPo(false);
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
      render: (po) => (
        <div className="flex items-center gap-1.5">
          <StatusBadge status={po.extractionStatus} />
          <span className="font-mono text-[10px] text-[#94A3B8]">v{po.version ?? 1}</span>
        </div>
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (po) => (
        <div className="flex justify-end gap-2">
          {!isViewer && (
            <SecondaryButton
              type="button"
              className="py-1.5 text-xs"
              onClick={() => {
                setEditingPo(po);
                setPoNum(po.documentNumber);
                setVendorName(po.vendorName);
                setSupplierGstin(po.supplierGstin || "");
                setCurrency(po.currency);
                setTaxTotal(String(po.taxTotal ?? 0));
                setPoLines(
                  po.lineItems && po.lineItems.length > 0
                    ? po.lineItems.map((li) => ({ ...li }))
                    : [{ sku: "ITEM-1", description: "Line item", quantity: 1, unitPrice: po.totalAmount }]
                );
                setCreateOpen(true);
              }}
            >
              Edit
            </SecondaryButton>
          )}
          <SecondaryButton
            type="button"
            className="py-1.5 text-xs"
            onClick={() => navigate("/reconciliation", { state: { doc: po } })}
          >
            <Scale className="h-3.5 w-3.5" /> Match Invoice
          </SecondaryButton>
        </div>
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
              onClick={() => {
                void apiClient.downloadFile("/api/v1/app/purchase-orders/export", "purchase-orders.csv").catch((err) => {
                  setToast({
                    variant: "error",
                    title: err instanceof ApiError ? err.message : "Failed to export Purchase Orders CSV",
                  });
                });
              }}
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </SecondaryButton>
            {!isViewer && (
              <PrimaryButton
                type="button"
                className="py-2 text-xs"
                onClick={() => {
                  setEditingPo(null);
                  setPoLines([{ sku: "STEEL-SH304", description: "Cold Rolled Steel Sheet 2mm", quantity: 1000, unitPrice: 50 }]);
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-3.5 w-3.5" /> Create PO
              </PrimaryButton>
            )}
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
            !isViewer ? (
              <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Create Purchase Order
              </PrimaryButton>
            ) : undefined
          }
        />
      ) : (
        <DataTable data={filtered} columns={columns} rowKey={(po) => po.id} pageSize={8} />
      )}

      <Modal
        open={createOpen}
        title={editingPo ? `Edit Purchase Order ${editingPo.documentNumber}` : "Create Purchase Order"}
        onClose={() => {
          setCreateOpen(false);
          setEditingPo(null);
        }}
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="new-po-num" label="PO Number" value={poNum} onChange={(e) => setPoNum(e.target.value)} />
            <TextInput id="new-po-ccy" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput id="new-po-vendor" label="Supplier Name" value={vendorName} onChange={(e) => setVendorName(e.target.value)} />
            <TextInput id="new-po-gstin" label="Supplier GSTIN" value={supplierGstin} onChange={(e) => setSupplierGstin(e.target.value)} placeholder="Optional" />
            <TextInput id="new-po-tax" label="Tax Total" type="number" value={taxTotal} onChange={(e) => setTaxTotal(e.target.value)} />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#E8EDF2]">Line Items ({poLines.length})</p>
              <button
                type="button"
                onClick={() =>
                  setPoLines((prev) => [
                    ...prev,
                    { sku: `ITEM-${prev.length + 1}`, description: "Line item", quantity: 1, unitPrice: 0 },
                  ])
                }
                className="text-xs text-[#3DDC97] hover:underline"
              >
                + Add Line
              </button>
            </div>
            <div className="max-h-56 space-y-2 overflow-y-auto">
              {poLines.map((li, idx) => (
                <div key={idx} className="grid grid-cols-1 gap-2 items-center sm:grid-cols-12">
                  <input
                    aria-label={`PO line SKU ${idx + 1}`}
                    value={li.sku}
                    onChange={(e) =>
                      setPoLines((prev) => prev.map((it, i) => (i === idx ? { ...it, sku: e.target.value } : it)))
                    }
                    placeholder="SKU"
                    className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-3"
                  />
                  <input
                    aria-label={`PO line description ${idx + 1}`}
                    value={li.description}
                    onChange={(e) =>
                      setPoLines((prev) => prev.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it)))
                    }
                    placeholder="Description"
                    className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-1.5 text-xs text-[#E8EDF2] sm:col-span-4"
                  />
                  <input
                    aria-label={`PO line quantity ${idx + 1}`}
                    type="number"
                    value={li.quantity}
                    onChange={(e) =>
                      setPoLines((prev) => prev.map((it, i) => (i === idx ? { ...it, quantity: Number(e.target.value) || 0 } : it)))
                    }
                    placeholder="Qty"
                    className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-2"
                  />
                  <input
                    aria-label={`PO line unit price ${idx + 1}`}
                    type="number"
                    step="0.01"
                    value={li.unitPrice}
                    onChange={(e) =>
                      setPoLines((prev) => prev.map((it, i) => (i === idx ? { ...it, unitPrice: Number(e.target.value) || 0 } : it)))
                    }
                    placeholder="Price"
                    className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-2"
                  />
                  <button
                    type="button"
                    aria-label={`Remove PO line ${idx + 1}`}
                    disabled={poLines.length <= 1}
                    onClick={() => setPoLines((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-xs text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30 sm:col-span-1"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" disabled={savingPo} onClick={() => { setCreateOpen(false); setEditingPo(null); }}>Cancel</SecondaryButton>
            <PrimaryButton type="button" disabled={savingPo} onClick={() => void handleSavePo()}>
              {savingPo ? "Saving..." : editingPo ? "Update Purchase Order" : "Save Purchase Order"}
            </PrimaryButton>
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
  const [linkedPoDocumentId, setLinkedPoDocumentId] = useState("");
  const [linkedPo, setLinkedPo] = useState("PO-2026-5010");
  const [supplier, setSupplier] = useState("Bharat Precision Components Pvt Ltd");
  const [warehouseName, setWarehouseName] = useState("Mumbai Plant B");
  const [receiptDate, setReceiptDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [receivedQty, setReceivedQty] = useState("980");
  const [orderedQty, setOrderedQty] = useState("1000");
  const [rejectedQty, setRejectedQty] = useState("0");
  const [damagedQty, setDamagedQty] = useState("0");
  const [unitValue, setUnitValue] = useState("50");
  const [grnCurrency, setGrnCurrency] = useState("INR");
  const [savingGrn, setSavingGrn] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const isViewer = (org?.memberRole || "").toUpperCase() === "VIEWER";

  const { data: documents = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const receipts = documents.filter((d) => d.documentType === "GOODS_RECEIPT");
  const purchaseOrders = documents.filter((d) => d.documentType === "PURCHASE_ORDER");

  const handleCreateGrn = async () => {
    if (savingGrn) return;
    const rec = Number(receivedQty) || 0;
    const ord = Number(orderedQty) || rec;
    const rej = Number(rejectedQty) || 0;
    const dmg = Number(damagedQty) || 0;
    const val = Number(unitValue) || 0;
    const acceptedQty = Math.max(0, rec - rej - dmg);
    const receiptStatus =
      acceptedQty < ord ? "PARTIAL_RECEIPT" : acceptedQty > ord ? "OVER_RECEIPT" : "FULL_RECEIPT";
    setSavingGrn(true);
    try {
      await apiClient.app.createDocument({
        documentType: "GOODS_RECEIPT",
        documentNumber: grnNumber.trim(),
        vendorName: `${supplier.trim()} (Ref: ${linkedPo.trim()})`,
        linkedPoDocumentId: linkedPoDocumentId || undefined,
        warehouseName: warehouseName.trim() || undefined,
        receiptDate: receiptDate || undefined,
        currency: grnCurrency.trim().toUpperCase() || "INR",
        totalAmount: Number((acceptedQty * val).toFixed(2)),
        status: receiptStatus,
        lineItems: [
          {
            sku: linkedPo.trim(),
            description: `Accepted ${acceptedQty}/${ord} (Rejected ${rej}, Damaged ${dmg}) [${receiptStatus}]`,
            quantity: acceptedQty,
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
    } finally {
      setSavingGrn(false);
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
      key: "warehouse",
      header: "Warehouse / Date",
      render: (g) => (
        <span className="text-xs text-[#94A3B8]">
          {g.warehouseName || "Default"} · {g.receiptDate || "—"}
        </span>
      ),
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
      header: "Accepted Value",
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
          !isViewer ? (
            <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
              <Plus className="h-3.5 w-3.5" /> Record Goods Receipt
            </PrimaryButton>
          ) : undefined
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
            !isViewer ? (
              <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
                <Plus className="h-3.5 w-3.5" /> Record First GRN
              </PrimaryButton>
            ) : undefined
          }
        />
      ) : (
        <DataTable data={receipts} columns={columns} rowKey={(g) => g.id} pageSize={8} />
      )}

      <Modal open={createOpen} title="Record Goods Receipt (GRN)" onClose={() => setCreateOpen(false)}>
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="grn-num" label="GRN Number" value={grnNumber} onChange={(e) => setGrnNumber(e.target.value)} />
            <div>
              <label htmlFor="grn-po-select" className="block text-xs font-medium text-[#94A3B8]">
                Link Purchase Order
              </label>
              <select
                id="grn-po-select"
                value={linkedPoDocumentId}
                onChange={(e) => {
                  const found = purchaseOrders.find((p) => p.id === e.target.value);
                  setLinkedPoDocumentId(e.target.value);
                  if (found) {
                    setLinkedPo(found.documentNumber);
                    setSupplier(found.vendorName);
                    setGrnCurrency(found.currency || "INR");
                    if (found.lineItems?.[0]) {
                      setOrderedQty(String(found.lineItems[0].quantity));
                      setUnitValue(String(found.lineItems[0].unitPrice));
                    }
                  }
                }}
                className="mt-1 w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="">Manual PO Ref ({linkedPo})</option>
                {purchaseOrders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.documentNumber} — {p.vendorName}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput id="grn-sup" label="Supplier Name" value={supplier} onChange={(e) => setSupplier(e.target.value)} />
            <TextInput id="grn-wh" label="Warehouse" value={warehouseName} onChange={(e) => setWarehouseName(e.target.value)} />
            <TextInput id="grn-date" label="Receipt Date" type="date" value={receiptDate} onChange={(e) => setReceiptDate(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            <TextInput id="grn-ord" label="Ordered" type="number" value={orderedQty} onChange={(e) => setOrderedQty(e.target.value)} />
            <TextInput id="grn-rec" label="Received" type="number" value={receivedQty} onChange={(e) => setReceivedQty(e.target.value)} />
            <TextInput id="grn-rej" label="Rejected" type="number" value={rejectedQty} onChange={(e) => setRejectedQty(e.target.value)} />
            <TextInput id="grn-dmg" label="Damaged" type="number" value={damagedQty} onChange={(e) => setDamagedQty(e.target.value)} />
            <TextInput id="grn-val" label="Unit Price" type="number" value={unitValue} onChange={(e) => setUnitValue(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" disabled={savingGrn} onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="button" disabled={savingGrn} onClick={() => void handleCreateGrn()}>
              {savingGrn ? "Saving..." : "Record GRN"}
            </PrimaryButton>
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
  const [resolving, setResolving] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const canApprove = ["OWNER", "ADMIN"].includes((org?.memberRole || "").toUpperCase());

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

  const resolveException = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED" | "REQUEST_CHANGES") => {
    if (resolving) return;
    if (decision !== "APPROVED" && !resolutionNotes.trim()) {
      setToast({
        variant: "error",
        title: "Enter a reviewer justification before rejecting or requesting changes.",
      });
      return;
    }
    setResolving(true);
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
    } finally {
      setResolving(false);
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
                      {r.purchaseOrderNumber} {r.goodsReceiptNumber ? `/ ${r.goodsReceiptNumber}` : ""} / {r.invoiceNumber}
                    </h3>
                    {r.reconciliationStatus && <StatusBadge status={r.reconciliationStatus} />}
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
                {canApprove ? (
                  <>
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
                        disabled={resolving}
                        className="py-2 text-xs"
                        onClick={() => void resolveException(selected, "APPROVED")}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> {resolving ? "Saving..." : "Approve Exception"}
                      </PrimaryButton>
                      <SecondaryButton
                        type="button"
                        disabled={resolving}
                        className="py-2 text-xs"
                        onClick={() => void resolveException(selected, "REQUEST_CHANGES")}
                      >
                        Request Changes
                      </SecondaryButton>
                      <button
                        type="button"
                        disabled={resolving}
                        onClick={() => void resolveException(selected, "REJECTED")}
                        className="inline-flex items-center gap-1.5 rounded border border-[#EF4444] bg-[#EF4444]/15 px-3 py-2 text-xs font-medium text-[#EF4444] disabled:opacity-50"
                      >
                        <XCircle className="h-3.5 w-3.5" /> Reject Invoice
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#94A3B8]">Only workspace Owners or Admins can approve or reject exceptions.</p>
                )}
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}
