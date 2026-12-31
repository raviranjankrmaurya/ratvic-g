// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Play,
  Plus,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  Tabs,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type {
  DocumentRecordItem,
  LineItemInput,
  ReconcileResponse,
  ReconciliationRunRecord,
} from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";
import {
  DiscrepancyCard,
  PageHeader,
  ReconciliationSummary,
  SearchInput,
  StatusBadge,
} from "../components/ui/DashboardPrimitives";

const WORKFLOW_STAGES = [
  "Purchase Order",
  "Invoice",
  "Extraction",
  "Matching",
  "Exceptions",
  "Human Review",
  "Approval",
] as const;

const DEFAULT_PO_LINES: LineItemInput[] = [
  { sku: "VALVE-SS316", description: "SS316 High-Pressure Check Valve", quantity: 100, unitPrice: 450.0 },
  { sku: "GASKET-PTFE", description: "PTFE Flange Seal Ring", quantity: 200, unitPrice: 45.0 },
];

const DEFAULT_INV_LINES: LineItemInput[] = [
  { sku: "VALVE-SS316", description: "SS316 High-Pressure Check Valve", quantity: 100, unitPrice: 478.0 },
  { sku: "GASKET-PTFE", description: "PTFE Flange Seal Ring", quantity: 200, unitPrice: 45.0 },
];

export default function ReconciliationWorkbenchPage() {
  const qc = useQueryClient();
  const location = useLocation();
  const routedState = (location.state || {}) as { doc?: DocumentRecordItem };

  const [poNumber, setPoNumber] = useState("PO-2026-4091");
  const [invNumber, setInvNumber] = useState("INV-88210");
  const [selectedPoDocumentId, setSelectedPoDocumentId] = useState("");
  const [selectedInvoiceDocumentId, setSelectedInvoiceDocumentId] = useState("");
  const [selectedGrnDocumentId, setSelectedGrnDocumentId] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [priceTol, setPriceTol] = useState("0.50");
  const [qtyTol, setQtyTol] = useState("0.00");
  const [taxTol, setTaxTol] = useState("1.00");
  const [poTaxTotal, setPoTaxTotal] = useState("0");
  const [invTaxTotal, setInvTaxTotal] = useState("0");
  const [poLines, setPoLines] = useState<LineItemInput[]>(DEFAULT_PO_LINES);
  const [invoiceLines, setInvoiceLines] = useState<LineItemInput[]>(DEFAULT_INV_LINES);

  const [submitting, setSubmitting] = useState(false);
  const [decidingRunId, setDecidingRunId] = useState<string | null>(null);
  const [previewResult, setPreviewResult] = useState<ReconcileResponse | null>(null);
  const [inspectRun, setInspectRun] = useState<ReconciliationRunRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; msg: string } | null>(null);

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const canApprove = ["OWNER", "ADMIN"].includes((org?.memberRole || "").toUpperCase());

  const { data: runs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const applyDocument = (doc: DocumentRecordItem) => {
    const lines: LineItemInput[] =
      doc.lineItems && doc.lineItems.length > 0
        ? doc.lineItems
        : [{ sku: "DOC-LINE-1", description: `${doc.vendorName} Line Item`, quantity: 1, unitPrice: doc.totalAmount }];
    setCurrency(doc.currency || "INR");
    if (doc.documentType === "PURCHASE_ORDER") {
      setPoNumber(doc.documentNumber);
      setPoLines(lines);
      setPoTaxTotal(String(doc.taxTotal ?? 0));
    } else {
      setInvNumber(doc.documentNumber);
      setInvoiceLines(lines);
      setInvTaxTotal(String(doc.taxTotal ?? 0));
    }
    setToast({
      variant: "success",
      title: `Loaded ${doc.documentType === "PURCHASE_ORDER" ? "PO" : "Invoice"} ${doc.documentNumber}`,
      msg: `${lines.length} line item(s) imported into comparison.`,
    });
  };

  useEffect(() => {
    if (routedState.doc) {
      applyDocument(routedState.doc);
    }
  }, [routedState.doc]);

  const loadPreset = (preset: "exact" | "drift" | "surcharge") => {
    setPreviewResult(null);
    if (preset === "exact") {
      setPoNumber("PO-2026-5010");
      setInvNumber("INV-5010-A");
      setPriceTol("0.50");
      setPoLines([{ sku: "ROTOR-88", description: "CNC Machined Rotor", quantity: 40, unitPrice: 1200 }]);
      setInvoiceLines([{ sku: "ROTOR-88", description: "CNC Machined Rotor", quantity: 40, unitPrice: 1200 }]);
    } else if (preset === "drift") {
      setPoNumber("PO-2026-4091");
      setInvNumber("INV-88210");
      setPriceTol("0.50");
      setPoLines(DEFAULT_PO_LINES);
      setInvoiceLines(DEFAULT_INV_LINES);
    } else {
      setPoNumber("PO-2026-6120");
      setInvNumber("INV-99104");
      setPriceTol("0.50");
      setPoLines([{ sku: "VALVE-SS316", description: "SS316 Check Valve", quantity: 50, unitPrice: 450 }]);
      setInvoiceLines([
        { sku: "VALVE-SS316", description: "SS316 Check Valve", quantity: 50, unitPrice: 450 },
        { sku: "FREIGHT-SUR", description: "Unapproved Express Surcharge", quantity: 1, unitPrice: 3500 },
      ]);
    }
  };

  const buildPayload = () => {
    return {
      tenantId: "active-org",
      purchaseOrderNumber: poNumber.trim(),
      invoiceNumber: invNumber.trim(),
      currency: currency.trim() || "INR",
      unitPriceTolerancePct: Number(priceTol) || 0,
      quantityTolerancePct: Number(qtyTol) || 0,
      taxToleranceAbs: Number(taxTol) || 0,
      poLines,
      invoiceLines,
      poTaxTotal: Number(poTaxTotal) || 0,
      invoiceTaxTotal: Number(invTaxTotal) || 0,
    };
  };

  const runDryPreview = async () => {
    if (!poNumber.trim() || !invNumber.trim() || poLines.length === 0 || invoiceLines.length === 0) {
      setToast({
        variant: "error",
        title: "Missing details",
        msg: "PO number, Invoice number, and at least one line item each are required.",
      });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const res = await apiClient.reconcilePreview(buildPayload());
      setPreviewResult(res);
    } catch (err) {
      setToast({
        variant: "error",
        title: "Comparison failed",
        msg: err instanceof ApiError ? err.message : "Could not evaluate reconciliation.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const executeAndPersist = async () => {
    if (!poNumber.trim() || !invNumber.trim() || poLines.length === 0 || invoiceLines.length === 0) {
      setToast({
        variant: "error",
        title: "Missing details",
        msg: "PO number, Invoice number, and at least one line item each are required.",
      });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const saved = await apiClient.app.runReconciliation(buildPayload());
      setPreviewResult(null);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `Reconciliation saved for ${saved.invoiceNumber} (${saved.executionMode === "RUST_ENGINE" ? "Rust Engine" : "Rust Unavailable — Held for Review"})`,
        msg:
          saved.approvalStatus === "AUTO_CLEARED"
            ? "All lines matched policy tolerances."
            : "Flagged discrepancies routed to Human Review & Approvals.",
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Save failed",
        msg: err instanceof ApiError ? err.message : "Failed to save reconciliation run.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const runVerifiedDocumentPair = async () => {
    if (!selectedPoDocumentId || !selectedInvoiceDocumentId) {
      setToast({ variant: "error", title: "Select source documents", msg: "Choose a human-verified purchase order and invoice." });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const saved = await apiClient.app.runDocumentBackedReconciliation({
        purchaseOrderDocumentId: selectedPoDocumentId,
        invoiceDocumentId: selectedInvoiceDocumentId,
        goodsReceiptDocumentId: selectedGrnDocumentId || undefined,
        idempotencyKey: `pair-${selectedPoDocumentId}-${selectedInvoiceDocumentId}-${selectedGrnDocumentId || "no-grn"}-p${priceTol}-q${qtyTol}-t${taxTol}`,
        unitPriceTolerancePct: Number(priceTol),
        quantityTolerancePct: Number(qtyTol),
        taxToleranceAbs: Number(taxTol),
      });
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `Verified documents reconciled: ${saved.invoiceNumber}`,
        msg: "Deterministic result saved with source-file provenance. Human approval is still required; no payment or ERP write-back was triggered.",
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Document reconciliation blocked",
        msg: err instanceof ApiError ? err.message : "Could not reconcile the selected source documents.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED" | "REQUEST_CHANGES") => {
    if (decidingRunId) return;
    const note = (notesById[run.id] || "").trim();
    if (decision !== "APPROVED" && !note) {
      setToast({
        variant: "error",
        title: "Reviewer comment required",
        msg: "Please provide a specific reason before rejecting or requesting changes.",
      });
      return;
    }
    setDecidingRunId(run.id);
    try {
      const updated = await apiClient.app.decideApproval(
        run.id,
        decision,
        note || `Marked ${decision.toLowerCase()} after reviewer check`
      );
      await qc.invalidateQueries({ queryKey: ["app"] });
      setInspectRun((prev) => (prev && prev.id === run.id ? updated : prev));
      setToast({
        variant: "success",
        title: `${run.invoiceNumber} ${decision.toLowerCase().replace(/_/g, " ")}`,
        msg: "Reviewer decision saved to the workspace audit log.",
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Decision failed",
        msg: err instanceof ApiError ? err.message : "Approval failed.",
      });
    } finally {
      setDecidingRunId(null);
    }
  };

  const updateLine = (
    setter: React.Dispatch<React.SetStateAction<LineItemInput[]>>,
    index: number,
    field: keyof LineItemInput,
    value: string
  ) => {
    setter((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? {
              ...item,
              [field]: field === "quantity" || field === "unitPrice" ? Number(value) || 0 : value,
            }
          : item
      )
    );
  };

  const filteredRuns = runs.filter((r) => {
    const matchesStatus = statusFilter === "ALL" || r.approvalStatus === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      r.purchaseOrderNumber.toLowerCase().includes(q) ||
      r.invoiceNumber.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const poDocs = documents.filter((d) => d.documentType === "PURCHASE_ORDER");
  const invDocs = documents.filter((d) => d.documentType === "VENDOR_INVOICE" || d.documentType === "INVOICE");
  const grnDocs = documents.filter((d) => d.documentType === "GOODS_RECEIPT");
  const verifiedPoDocs = poDocs.filter((d) => d.extractionStatus === "HUMAN_VERIFIED" && d.malwareScanStatus === "CLEAN" && d.hasFile);
  const verifiedInvoiceDocs = invDocs.filter((d) => d.extractionStatus === "HUMAN_VERIFIED" && d.malwareScanStatus === "CLEAN" && d.hasFile);

  const activeStageIndex = previewResult
    ? previewResult.decision === "AUTO_APPROVE"
      ? 6
      : 5
    : 3;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="FINANCIAL OPERATIONS"
        title="Invoice Reconciliation"
        description="Compare purchase orders against supplier invoices, review exact line-item differences, and manage human approval sign-offs."
      />

      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          description={toast.msg}
          onDismiss={() => setToast(null)}
        />
      )}

      {/* 7-Stage Visual Workflow */}
      <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:flex lg:items-center lg:justify-between">
          {WORKFLOW_STAGES.map((stage, idx) => {
            const reached = idx <= activeStageIndex;
            return (
              <div key={stage} className="flex min-w-0 flex-1 items-center gap-2">
                <div
                  className={`flex min-w-0 flex-1 items-center gap-2 rounded border px-2.5 py-2 text-xs ${
                    reached
                      ? "border-[#007A74] bg-[#007A74]/15 text-[#E8EDF2]"
                      : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8]"
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold ${
                      reached ? "bg-[#007A74] text-[#E8EDF2]" : "bg-[#141A20] text-[#94A3B8]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className="truncate font-medium" title={stage}>{stage}</span>
                </div>
                {idx < WORKFLOW_STAGES.length - 1 && (
                  <ArrowRight className="hidden h-3.5 w-3.5 shrink-0 text-[#94A3B8] lg:block" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Comparison Builder */}
      <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#E8EDF2]">
              Purchase Order vs. Invoice Comparison
            </h2>
            <p className="text-xs text-[#94A3B8]">
              Deterministic rule checks verify quantities, unit prices, and tax totals before payout.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadPreset("exact")}
              className="rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              Sample: Exact Match
            </button>
            <button
              type="button"
              onClick={() => loadPreset("drift")}
              className="rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              Sample: Price Variance
            </button>
            <button
              type="button"
              onClick={() => loadPreset("surcharge")}
              className="rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]"
            >
              Sample: Unapproved Line
            </button>
          </div>
        </div>

        {(poDocs.length > 0 || invDocs.length > 0) && (
          <div className="grid gap-3 rounded border border-[#26313B] bg-[#0B0F14] p-3.5 sm:grid-cols-2">
            <div>
              <label htmlFor="import-po" className="block text-[11px] font-medium text-[#94A3B8]">
                Load Workspace Purchase Order
              </label>
              <select
                id="import-po"
                defaultValue=""
                onChange={(e) => {
                  const found = poDocs.find((d) => d.id === e.target.value);
                  if (found) applyDocument(found);
                }}
                className="mt-1 w-full rounded rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
              >
                <option value="">Select Purchase Order ({poDocs.length})</option>
                {poDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.documentNumber} — {d.vendorName} ({d.currency} {d.totalAmount.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="import-inv" className="block text-[11px] font-medium text-[#94A3B8]">
                Load Workspace Vendor Invoice
              </label>
              <select
                id="import-inv"
                defaultValue=""
                onChange={(e) => {
                  const found = invDocs.find((d) => d.id === e.target.value);
                  if (found) applyDocument(found);
                }}
                className="mt-1 w-full rounded rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
              >
                <option value="">Select Vendor Invoice ({invDocs.length})</option>
                {invDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.documentNumber} — {d.vendorName} ({d.currency} {d.totalAmount.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="grid gap-3 rounded border border-[#007A74]/50 bg-[#007A74]/5 p-4 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <div>
            <label htmlFor="verified-po-source" className="block text-[11px] font-medium text-[#94A3B8]">Human-verified PO source ({verifiedPoDocs.length})</label>
            <select id="verified-po-source" value={selectedPoDocumentId} onChange={e=>setSelectedPoDocumentId(e.target.value)} className="mt-1 w-full rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-2 text-xs text-[#E8EDF2]">
              <option value="">Select approved PO source</option>
              {verifiedPoDocs.map(d=><option key={d.id} value={d.id}>{d.documentNumber} — {d.vendorName} ({d.currency} {d.totalAmount.toFixed(2)})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="verified-invoice-source" className="block text-[11px] font-medium text-[#94A3B8]">Human-verified invoice source ({verifiedInvoiceDocs.length})</label>
            <select id="verified-invoice-source" value={selectedInvoiceDocumentId} onChange={e=>setSelectedInvoiceDocumentId(e.target.value)} className="mt-1 w-full rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-2 text-xs text-[#E8EDF2]">
              <option value="">Select approved invoice source</option>
              {verifiedInvoiceDocs.map(d=><option key={d.id} value={d.id}>{d.documentNumber} — {d.vendorName} ({d.currency} {d.totalAmount.toFixed(2)})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="verified-grn-source" className="block text-[11px] font-medium text-[#94A3B8]">Optional 3-Way GRN ({grnDocs.length})</label>
            <select id="verified-grn-source" value={selectedGrnDocumentId} onChange={e=>setSelectedGrnDocumentId(e.target.value)} className="mt-1 w-full rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-2 text-xs text-[#E8EDF2]">
              <option value="">2-Way PO vs Invoice</option>
              {grnDocs.map(d=><option key={d.id} value={d.id}>{d.documentNumber} — {d.vendorName}</option>)}
            </select>
          </div>
          <button type="button" disabled={submitting || !verifiedPoDocs.length || !verifiedInvoiceDocs.length} onClick={runVerifiedDocumentPair} className="rounded bg-[#007A74] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#008C83] disabled:cursor-not-allowed disabled:opacity-50">
            {submitting ? "Reconciling…" : "Reconcile verified pair"}
          </button>
          <p className="text-[10px] leading-4 text-[#94A3B8] md:col-span-4">Only CLEAN original files with HUMAN_VERIFIED extraction are eligible. Attach a Goods Receipt for strict 3-way quantity checks. Exact matches still enter human approval; this action never pays invoices or writes to an ERP.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-4 lg:grid-cols-8">
          <TextInput id="r-po" label="PO Number" value={poNumber} onChange={(e) => setPoNumber(e.target.value)} />
          <TextInput id="r-inv" label="Invoice Number" value={invNumber} onChange={(e) => setInvNumber(e.target.value)} />
          <TextInput id="r-ccy" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          <TextInput id="r-po-tax" label="PO Tax Total" type="number" step="0.01" value={poTaxTotal} onChange={(e) => setPoTaxTotal(e.target.value)} />
          <TextInput id="r-inv-tax" label="Inv Tax Total" type="number" step="0.01" value={invTaxTotal} onChange={(e) => setInvTaxTotal(e.target.value)} />
          <TextInput id="r-tol" label="Price Tol %" type="number" step="0.01" value={priceTol} onChange={(e) => setPriceTol(e.target.value)} />
          <TextInput id="r-qtol" label="Qty Tol %" type="number" step="0.01" value={qtyTol} onChange={(e) => setQtyTol(e.target.value)} />
          <TextInput id="r-ttol" label="Tax Tol (Abs)" type="number" step="0.01" value={taxTol} onChange={(e) => setTaxTol(e.target.value)} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#26313B] bg-[#0B0F14] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#3DDC97]">
                Purchase Order Lines ({poLines.length})
              </p>
              <button
                type="button"
                onClick={() =>
                  setPoLines((p) => [
                    ...p,
                    { sku: `SKU-${p.length + 1}`, description: "Line Item", quantity: 10, unitPrice: 100 },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs text-[#3DDC97] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Line
              </button>
            </div>
            {poLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 items-center sm:grid-cols-12">
                <input
                  aria-label={`PO SKU ${idx + 1}`}
                  value={line.sku}
                  onChange={(e) => updateLine(setPoLines, idx, "sku", e.target.value)}
                  className="rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-4"
                  placeholder="SKU"
                />
                <input
                  aria-label={`PO Qty ${idx + 1}`}
                  type="number"
                  value={line.quantity}
                  onChange={(e) => updateLine(setPoLines, idx, "quantity", e.target.value)}
                  className="rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-3"
                  placeholder="Qty"
                />
                <input
                  aria-label={`PO Price ${idx + 1}`}
                  type="number"
                  step="0.01"
                  value={line.unitPrice}
                  onChange={(e) => updateLine(setPoLines, idx, "unitPrice", e.target.value)}
                  className="rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-4"
                  placeholder="Unit Price"
                />
                <button
                  type="button"
                  disabled={poLines.length <= 1}
                  onClick={() => setPoLines((p) => p.filter((_, i) => i !== idx))}
                  aria-label="Remove PO line"
                  className="flex justify-center text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30 sm:col-span-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-[#26313B] bg-[#0B0F14] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#3DDC97]">
                Supplier Invoice Lines ({invoiceLines.length})
              </p>
              <button
                type="button"
                onClick={() =>
                  setInvoiceLines((p) => [
                    ...p,
                    { sku: `SKU-${p.length + 1}`, description: "Line Item", quantity: 10, unitPrice: 100 },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs text-[#3DDC97] hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Line
              </button>
            </div>
            {invoiceLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 items-center sm:grid-cols-12">
                <input
                  aria-label={`Invoice SKU ${idx + 1}`}
                  value={line.sku}
                  onChange={(e) => updateLine(setInvoiceLines, idx, "sku", e.target.value)}
                  className="rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-4"
                  placeholder="SKU"
                />
                <input
                  aria-label={`Invoice Qty ${idx + 1}`}
                  type="number"
                  value={line.quantity}
                  onChange={(e) => updateLine(setInvoiceLines, idx, "quantity", e.target.value)}
                  className="rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-3"
                  placeholder="Qty"
                />
                <input
                  aria-label={`Invoice Price ${idx + 1}`}
                  type="number"
                  step="0.01"
                  value={line.unitPrice}
                  onChange={(e) => updateLine(setInvoiceLines, idx, "unitPrice", e.target.value)}
                  className="rounded-xl border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2] sm:col-span-4"
                  placeholder="Unit Price"
                />
                <button
                  type="button"
                  disabled={invoiceLines.length <= 1}
                  onClick={() => setInvoiceLines((p) => p.filter((_, i) => i !== idx))}
                  aria-label="Remove Invoice line"
                  className="flex justify-center text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30 sm:col-span-1"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <SecondaryButton type="button" disabled={submitting} onClick={() => void runDryPreview()}>
            <Sparkles className="h-4 w-4" /> {submitting ? "Checking..." : "Check Discrepancies"}
          </SecondaryButton>
          <PrimaryButton type="button" disabled={submitting} onClick={() => void executeAndPersist()}>
            <Play className="h-4 w-4" />{" "}
            {submitting ? "Saving Run..." : "Run & Save Reconciliation"}
          </PrimaryButton>
        </div>

        {previewResult && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs font-mono">
              <span className="text-[#94A3B8]">
                Execution Engine: <strong className="text-[#E8EDF2]">{previewResult.executionMode}</strong>
              </span>
              <span
                className={
                  previewResult.executionMode === "RUST_ENGINE" ? "text-[#22C55E]" : "text-[#F59E0B]"
                }
              >
                {previewResult.executionMode === "RUST_ENGINE"
                  ? "Verified by Rust rust_decimal"
                  : "Rust Engine Unreachable — Java BigDecimal Fallback"}
              </span>
            </div>
            <ReconciliationSummary
              purchaseOrderNumber={previewResult.purchaseOrderNumber}
              invoiceNumber={previewResult.invoiceNumber}
              currency={previewResult.currency}
              poGrandTotal={previewResult.poGrandTotal}
              invoiceGrandTotal={previewResult.invoiceGrandTotal}
              totalVariance={previewResult.totalVariance}
              decision={previewResult.decision}
              exceptions={previewResult.exceptions}
            />
            {previewResult.lineComparisons.length > 0 && (
              <div className="grid gap-3 md:grid-cols-2">
                {previewResult.lineComparisons.map((lc, i) => (
                  <DiscrepancyCard
                    key={i}
                    sku={lc.sku}
                    description={lc.description}
                    currency={previewResult.currency}
                    poQty={lc.poQuantity}
                    invQty={lc.invoiceQuantity}
                    poPrice={lc.poUnitPrice}
                    invPrice={lc.invoiceUnitPrice}
                    poLineTotal={lc.poLineTotal}
                    invLineTotal={lc.invoiceLineTotal}
                    varianceAmount={lc.varianceAmount}
                    status={lc.status}
                    exceptionReason={lc.exceptionReason}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Reconciliation Ledger */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[#E8EDF2]">Reconciliation History</h2>
          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search PO# or Invoice#..."
            className="w-full sm:w-64"
          />
        </div>

        <Tabs
          items={[
            { id: "ALL", label: `All (${runs.length})` },
            {
              id: "PENDING_APPROVAL",
              label: `Needs Review (${runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length})`,
            },
            {
              id: "AUTO_CLEARED",
              label: `Matched (${runs.filter((r) => r.approvalStatus === "AUTO_CLEARED").length})`,
            },
            {
              id: "APPROVED",
              label: `Approved (${runs.filter((r) => r.approvalStatus === "APPROVED").length})`,
            },
            {
              id: "REJECTED",
              label: `Rejected (${runs.filter((r) => r.approvalStatus === "REJECTED").length})`,
            },
          ]}
          activeId={statusFilter}
          onChange={setStatusFilter}
        />

        {isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : error ? (
          <ErrorState
            description="Could not load reconciliation history."
            onRetry={() => void refetch()}
          />
        ) : filteredRuns.length === 0 ? (
          <EmptyState
            title="Your reconciliation history will appear here."
            description="Upload documents or run a comparison above to see detailed matching results."
          />
        ) : (
          <div className="space-y-4">
            {filteredRuns.map((run) => (
              <div
                key={run.id}
                className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#26313B] pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-sm font-semibold text-[#E8EDF2]">
                        {run.purchaseOrderNumber} {run.goodsReceiptNumber ? `→ ${run.goodsReceiptNumber}` : ""} &rarr; {run.invoiceNumber}
                      </span>
                      {run.reconciliationStatus && <StatusBadge status={run.reconciliationStatus} />}
                      {run.exceptionStatus && run.exceptionStatus !== "NONE" && (
                        <StatusBadge status={`EXC_${run.exceptionStatus}`} label={`Exception: ${run.exceptionStatus}`} tone="warning" />
                      )}
                      <StatusBadge status={run.decision} />
                      <StatusBadge status={run.approvalStatus} />
                    </div>
                    <p className="mt-1 font-mono text-xs text-[#94A3B8]">
                      PO Total: {run.currency} {run.poGrandTotal.toFixed(2)} · Invoice Total:{" "}
                      {run.currency} {run.invoiceGrandTotal.toFixed(2)} · Difference:{" "}
                      <span className={run.totalVariance === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"}>
                        {run.currency} {Math.abs(run.totalVariance).toFixed(2)}
                      </span>
                    </p>
                  </div>
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    onClick={() => setInspectRun(run)}
                  >
                    <Eye className="h-3.5 w-3.5" /> Inspect Line Comparison
                  </SecondaryButton>
                </div>

                {run.exceptions.length > 0 && (
                  <div className="rounded border border-[#F59E0B]/40 bg-[#0B0F14] p-3 text-xs text-[#E8EDF2]">
                    {run.exceptions.map((ex, i) => (
                      <p key={i}>• {ex}</p>
                    ))}
                  </div>
                )}

                {run.approvalStatus === "PENDING_APPROVAL" && (
                  <div className="flex flex-wrap items-center gap-3 border-t border-[#26313B] pt-4">
                    {canApprove ? (
                      <>
                        <input
                          type="text"
                          aria-label={`Reviewer note for ${run.invoiceNumber}`}
                          placeholder="Add reviewer note or resolution reason..."
                          value={notesById[run.id] || ""}
                          onChange={(e) => setNotesById((p) => ({ ...p, [run.id]: e.target.value }))}
                          className="min-w-[240px] flex-1 rounded border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
                        />
                        <button
                          type="button"
                          disabled={decidingRunId === run.id}
                          onClick={() => void handleDecision(run, "APPROVED")}
                          className="inline-flex items-center gap-1.5 rounded border border-[#22C55E] bg-[#22C55E]/15 px-3 py-1.5 text-xs font-medium text-[#22C55E] hover:bg-[#22C55E]/25 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> {decidingRunId === run.id ? "Saving..." : "Approve Exception"}
                        </button>
                        <button
                          type="button"
                          disabled={decidingRunId === run.id}
                          onClick={() => void handleDecision(run, "REQUEST_CHANGES")}
                          className="inline-flex items-center gap-1.5 rounded border border-[#F59E0B] bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-medium text-[#F59E0B] hover:bg-[#F59E0B]/25 disabled:opacity-50"
                        >
                          Request Changes
                        </button>
                        <button
                          type="button"
                          disabled={decidingRunId === run.id}
                          onClick={() => void handleDecision(run, "REJECTED")}
                          className="inline-flex items-center gap-1.5 rounded border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/25 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject Invoice
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-[#94A3B8]">Awaiting workspace Owner or Admin approval decision.</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Discrepancy Line Inspector Drawer */}
      <Drawer
        open={inspectRun !== null}
        title={
          inspectRun
            ? `Comparison: ${inspectRun.purchaseOrderNumber} / ${inspectRun.invoiceNumber}`
            : "Reconciliation Details"
        }
        onClose={() => setInspectRun(null)}
      >
        {inspectRun && (
          <div className="space-y-5">
            <ReconciliationSummary
              purchaseOrderNumber={inspectRun.purchaseOrderNumber}
              invoiceNumber={inspectRun.invoiceNumber}
              currency={inspectRun.currency}
              poGrandTotal={inspectRun.poGrandTotal}
              invoiceGrandTotal={inspectRun.invoiceGrandTotal}
              totalVariance={inspectRun.totalVariance}
              decision={inspectRun.decision}
              exceptions={inspectRun.exceptions}
            />

            {inspectRun.reviewedByEmail && (
              <div className="rounded overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs text-[#94A3B8]">
                Reviewed by <strong className="text-[#E8EDF2]">{inspectRun.reviewedByEmail}</strong>
                {inspectRun.reviewNotes ? ` — "${inspectRun.reviewNotes}"` : ""}
              </div>
            )}

            <div className="space-y-3">
              <p className="text-xs font-semibold text-[#E8EDF2]">Line-by-Line Discrepancies</p>
              {inspectRun.lineComparisons.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No line item breakdown recorded.</p>
              ) : (
                inspectRun.lineComparisons.map((lc, i) => (
                  <DiscrepancyCard
                    key={i}
                    sku={lc.sku}
                    description={lc.description}
                    currency={inspectRun.currency}
                    poQty={lc.poQuantity}
                    invQty={lc.invoiceQuantity}
                    poPrice={lc.poUnitPrice}
                    invPrice={lc.invoiceUnitPrice}
                    poLineTotal={lc.poLineTotal}
                    invLineTotal={lc.invoiceLineTotal}
                    varianceAmount={lc.varianceAmount}
                    status={lc.status}
                    exceptionReason={lc.exceptionReason}
                  />
                ))
              )}
            </div>

            <div className="rounded overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 font-mono text-[11px]">
              <p className="text-[10px] uppercase text-[#94A3B8]">Verification Reference</p>
              <p className="mt-1 break-all text-[#3DDC97]">{inspectRun.auditDigestSha256}</p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
