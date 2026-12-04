import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, Play, Plus, Sparkles, Trash2, XCircle } from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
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
  const [currency, setCurrency] = useState("INR");
  const [priceTol, setPriceTol] = useState("0.50");
  const [qtyTol, setQtyTol] = useState("0.00");
  const [taxTol, setTaxTol] = useState("1.00");
  const [poLines, setPoLines] = useState<LineItemInput[]>(DEFAULT_PO_LINES);
  const [invoiceLines, setInvoiceLines] = useState<LineItemInput[]>(DEFAULT_INV_LINES);

  const [submitting, setSubmitting] = useState(false);
  const [previewResult, setPreviewResult] = useState<ReconcileResponse | null>(null);
  const [inspectRun, setInspectRun] = useState<ReconciliationRunRecord | null>(null);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; msg: string } | null>(null);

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
    } else {
      setInvNumber(doc.documentNumber);
      setInvoiceLines(lines);
    }
    setToast({
      variant: "success",
      title: `Loaded ${doc.documentType === "PURCHASE_ORDER" ? "PO" : "Invoice"} ${doc.documentNumber}`,
      msg: `${lines.length} line item(s) imported into builder.`,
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
        { sku: "FREIGHT-SUR", description: "Uncontracted Express Surcharge", quantity: 1, unitPrice: 3500 },
      ]);
    }
  };

  const buildPayload = () => {
    const poSub = poLines.reduce((acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
    const invSub = invoiceLines.reduce((acc, l) => acc + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0);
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
      poTaxTotal: Number((poSub * 0.18).toFixed(2)),
      invoiceTaxTotal: Number((invSub * 0.18).toFixed(2)),
    };
  };

  const runDryPreview = async () => {
    if (!poNumber.trim() || !invNumber.trim() || poLines.length === 0 || invoiceLines.length === 0) {
      setToast({ variant: "error", title: "Validation error", msg: "PO#, Invoice#, and at least one line item each are required." });
      return;
    }
    setSubmitting(true);
    setToast(null);
    try {
      const res = await apiClient.reconcilePreview(buildPayload());
      setPreviewResult(res);
    } catch (err) {
      setToast({ variant: "error", title: "Preview failed", msg: err instanceof ApiError ? err.message : "Could not evaluate payload." });
    } finally {
      setSubmitting(false);
    }
  };

  const executeAndPersist = async () => {
    if (!poNumber.trim() || !invNumber.trim() || poLines.length === 0 || invoiceLines.length === 0) {
      setToast({ variant: "error", title: "Validation error", msg: "PO#, Invoice#, and at least one line item each are required." });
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
        title: `Reconciliation persisted: ${saved.decision}`,
        msg: `Audit SHA-256: ${saved.auditDigestSha256.slice(0, 24)}...`,
      });
    } catch (err) {
      setToast({ variant: "error", title: "Execution failed", msg: err instanceof ApiError ? err.message : "Failed to run reconciliation." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED") => {
    try {
      await apiClient.app.decideApproval(run.id, decision, notesById[run.id] || `Marked ${decision} by operator`);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setInspectRun((prev) => (prev && prev.id === run.id ? { ...prev, approvalStatus: decision } : prev));
      setToast({
        variant: "success",
        title: `Run ${run.invoiceNumber} ${decision}`,
        msg: "Decision saved to PostgreSQL and recorded in audit logs.",
      });
    } catch (err) {
      setToast({ variant: "error", title: "Decision failed", msg: err instanceof ApiError ? err.message : "Approval failed." });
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
  const invDocs = documents.filter((d) => d.documentType === "VENDOR_INVOICE");

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="CORE WORKBENCH"
        title="Invoice & Purchase Order Reconciliation"
        description="Execute deterministic Rust fixed-point decimal matching across multi-line POs and invoices, store SHA-256 audit digests in PostgreSQL, and require human sign-off for exceptions."
      />

      {toast && <Toast variant={toast.variant} title={toast.title} description={toast.msg} onDismiss={() => setToast(null)} />}

      <div className="border border-[#26313B] bg-[#141A20] p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-mono text-xs uppercase tracking-wider text-[#3DDC97]">
            Multi-Line Three-Way Verification Builder
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadPreset("exact")}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 font-mono text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              Preset: Exact Match
            </button>
            <button
              type="button"
              onClick={() => loadPreset("drift")}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 font-mono text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              Preset: Price Drift
            </button>
            <button
              type="button"
              onClick={() => loadPreset("surcharge")}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 font-mono text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              Preset: Unapproved Surcharge
            </button>
          </div>
        </div>

        {(poDocs.length > 0 || invDocs.length > 0) && (
          <div className="grid gap-3 border border-[#26313B] bg-[#0B0F14] p-3 sm:grid-cols-2">
            <div>
              <label htmlFor="import-po" className="block font-mono text-[10px] uppercase text-[#94A3B8]">
                Load Stored Purchase Order
              </label>
              <select
                id="import-po"
                defaultValue=""
                onChange={(e) => {
                  const found = poDocs.find((d) => d.id === e.target.value);
                  if (found) applyDocument(found);
                }}
                className="mt-1 w-full border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2]"
              >
                <option value="">-- Select stored PO ({poDocs.length}) --</option>
                {poDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.documentNumber} — {d.vendorName} ({d.currency} {d.totalAmount})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="import-inv" className="block font-mono text-[10px] uppercase text-[#94A3B8]">
                Load Stored Vendor Invoice
              </label>
              <select
                id="import-inv"
                defaultValue=""
                onChange={(e) => {
                  const found = invDocs.find((d) => d.id === e.target.value);
                  if (found) applyDocument(found);
                }}
                className="mt-1 w-full border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2]"
              >
                <option value="">-- Select stored Invoice ({invDocs.length}) --</option>
                {invDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.documentNumber} — {d.vendorName} ({d.currency} {d.totalAmount})
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <TextInput id="r-po" label="PO Number" value={poNumber} onChange={(e) => setPoNumber(e.target.value)} />
          <TextInput id="r-inv" label="Invoice Number" value={invNumber} onChange={(e) => setInvNumber(e.target.value)} />
          <TextInput id="r-ccy" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          <TextInput id="r-tol" label="Price Tol %" type="number" step="0.01" value={priceTol} onChange={(e) => setPriceTol(e.target.value)} />
          <TextInput id="r-qtol" label="Qty Tol %" type="number" step="0.01" value={qtyTol} onChange={(e) => setQtyTol(e.target.value)} />
          <TextInput id="r-ttol" label="Tax Tol (Abs)" type="number" step="0.01" value={taxTol} onChange={(e) => setTaxTol(e.target.value)} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="border border-[#26313B] bg-[#0B0F14] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs text-[#3DDC97]">PURCHASE ORDER LINES ({poLines.length})</p>
              <button
                type="button"
                onClick={() =>
                  setPoLines((p) => [...p, { sku: `SKU-${p.length + 1}`, description: "Line Item", quantity: 10, unitPrice: 100 }])
                }
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#3DDC97] hover:underline"
              >
                <Plus className="h-3 w-3" /> Add PO Line
              </button>
            </div>
            {poLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  aria-label={`PO SKU ${idx + 1}`}
                  value={line.sku}
                  onChange={(e) => updateLine(setPoLines, idx, "sku", e.target.value)}
                  className="col-span-4 border border-[#26313B] bg-[#141A20] px-2 py-1.5 font-mono text-xs text-[#E8EDF2]"
                  placeholder="SKU"
                />
                <input
                  aria-label={`PO Qty ${idx + 1}`}
                  type="number"
                  value={line.quantity}
                  onChange={(e) => updateLine(setPoLines, idx, "quantity", e.target.value)}
                  className="col-span-3 border border-[#26313B] bg-[#141A20] px-2 py-1.5 font-mono text-xs text-[#E8EDF2]"
                  placeholder="Qty"
                />
                <input
                  aria-label={`PO Price ${idx + 1}`}
                  type="number"
                  step="0.01"
                  value={line.unitPrice}
                  onChange={(e) => updateLine(setPoLines, idx, "unitPrice", e.target.value)}
                  className="col-span-4 border border-[#26313B] bg-[#141A20] px-2 py-1.5 font-mono text-xs text-[#E8EDF2]"
                  placeholder="Unit Price"
                />
                <button
                  type="button"
                  disabled={poLines.length <= 1}
                  onClick={() => setPoLines((p) => p.filter((_, i) => i !== idx))}
                  aria-label="Remove PO line"
                  className="col-span-1 text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="border border-[#26313B] bg-[#0B0F14] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-xs text-[#3DDC97]">VENDOR INVOICE LINES ({invoiceLines.length})</p>
              <button
                type="button"
                onClick={() =>
                  setInvoiceLines((p) => [...p, { sku: `SKU-${p.length + 1}`, description: "Line Item", quantity: 10, unitPrice: 100 }])
                }
                className="inline-flex items-center gap-1 font-mono text-[11px] text-[#3DDC97] hover:underline"
              >
                <Plus className="h-3 w-3" /> Add Invoice Line
              </button>
            </div>
            {invoiceLines.map((line, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <input
                  aria-label={`Invoice SKU ${idx + 1}`}
                  value={line.sku}
                  onChange={(e) => updateLine(setInvoiceLines, idx, "sku", e.target.value)}
                  className="col-span-4 border border-[#26313B] bg-[#141A20] px-2 py-1.5 font-mono text-xs text-[#E8EDF2]"
                  placeholder="SKU"
                />
                <input
                  aria-label={`Invoice Qty ${idx + 1}`}
                  type="number"
                  value={line.quantity}
                  onChange={(e) => updateLine(setInvoiceLines, idx, "quantity", e.target.value)}
                  className="col-span-3 border border-[#26313B] bg-[#141A20] px-2 py-1.5 font-mono text-xs text-[#E8EDF2]"
                  placeholder="Qty"
                />
                <input
                  aria-label={`Invoice Price ${idx + 1}`}
                  type="number"
                  step="0.01"
                  value={line.unitPrice}
                  onChange={(e) => updateLine(setInvoiceLines, idx, "unitPrice", e.target.value)}
                  className="col-span-4 border border-[#26313B] bg-[#141A20] px-2 py-1.5 font-mono text-xs text-[#E8EDF2]"
                  placeholder="Unit Price"
                />
                <button
                  type="button"
                  disabled={invoiceLines.length <= 1}
                  onClick={() => setInvoiceLines((p) => p.filter((_, i) => i !== idx))}
                  aria-label="Remove Invoice line"
                  className="col-span-1 text-[#94A3B8] hover:text-[#EF4444] disabled:opacity-30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <SecondaryButton type="button" disabled={submitting} onClick={() => void runDryPreview()}>
            <Sparkles className="h-4 w-4" /> {submitting ? "Evaluating..." : "Dry-Run Preview (Rust)"}
          </SecondaryButton>
          <PrimaryButton type="button" disabled={submitting} onClick={() => void executeAndPersist()}>
            <Play className="h-4 w-4" /> {submitting ? "Persisting Run..." : "Execute & Save to Ledger"}
          </PrimaryButton>
        </div>

        {previewResult && (
          <div className="border border-[#007A74] bg-[#0B0F14] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
              <span className="text-[#3DDC97]">DRY-RUN VERDICT: {previewResult.decision}</span>
              <span className="text-[#94A3B8]">
                PO: {previewResult.currency} {previewResult.poGrandTotal.toFixed(2)} | INV: {previewResult.currency}{" "}
                {previewResult.invoiceGrandTotal.toFixed(2)} | VARIANCE: {previewResult.totalVariance.toFixed(2)}
              </span>
            </div>
            {previewResult.exceptions.length > 0 && (
              <ul className="space-y-1 text-xs text-[#F59E0B]">
                {previewResult.exceptions.map((ex, i) => (
                  <li key={i}>• {ex}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h3 className="text-base font-medium text-[#E8EDF2]">Persisted Organization Reconciliation Ledger</h3>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search PO# or Invoice#..."
            className="w-full max-w-xs border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#E8EDF2]"
          />
        </div>

        <Tabs
          items={[
            { id: "ALL", label: `All (${runs.length})` },
            { id: "PENDING_APPROVAL", label: `Pending (${runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length})` },
            { id: "AUTO_CLEARED", label: `Auto-Cleared (${runs.filter((r) => r.approvalStatus === "AUTO_CLEARED").length})` },
            { id: "APPROVED", label: `Approved (${runs.filter((r) => r.approvalStatus === "APPROVED").length})` },
            { id: "REJECTED", label: `Rejected (${runs.filter((r) => r.approvalStatus === "REJECTED").length})` },
          ]}
          activeId={statusFilter}
          onChange={setStatusFilter}
        />

        {isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : error ? (
          <ErrorState description="Could not load reconciliation ledger." onRetry={() => void refetch()} />
        ) : filteredRuns.length === 0 ? (
          <EmptyState
            title="No matching reconciliation runs"
            description="Adjust your status filter or submit a new verification run above."
          />
        ) : (
          filteredRuns.map((run) => (
            <div key={run.id} className="border border-[#26313B] bg-[#141A20] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#26313B] pb-3">
                <div className="font-mono text-xs">
                  <span className="font-semibold text-[#E8EDF2]">
                    {run.purchaseOrderNumber} &harr; {run.invoiceNumber}
                  </span>
                  <span className="ml-4 text-[#94A3B8]">
                    PO: {run.currency} {run.poGrandTotal.toFixed(2)} | INV: {run.currency} {run.invoiceGrandTotal.toFixed(2)} | Variance: {run.totalVariance.toFixed(2)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                  <span className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[#E8EDF2]">
                    {run.decision}
                  </span>
                  <span className="border border-[#007A74] bg-[#007A74]/20 px-2.5 py-1 text-[#3DDC97]">
                    {run.approvalStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectRun(run)}
                    className="inline-flex items-center gap-1 border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[#94A3B8] hover:text-[#E8EDF2]"
                  >
                    <Eye className="h-3.5 w-3.5" /> Inspect Line Diffs
                  </button>
                </div>
              </div>

              {run.exceptions.length > 0 && (
                <div className="border border-[#EF4444]/40 bg-[#0B0F14] p-3 text-xs text-[#E8EDF2]">
                  {run.exceptions.map((ex, i) => (
                    <p key={i}>• {ex}</p>
                  ))}
                </div>
              )}

              <p className="break-all font-mono text-[11px] text-[#94A3B8]">
                SHA-256 Digest: <span className="text-[#3DDC97]">{run.auditDigestSha256}</span>
              </p>

              {run.approvalStatus === "PENDING_APPROVAL" && (
                <div className="flex flex-wrap items-center gap-3 border-t border-[#26313B] pt-4">
                  <input
                    type="text"
                    placeholder="Reviewer justification note (saved to audit log)..."
                    value={notesById[run.id] || ""}
                    onChange={(e) => setNotesById((p) => ({ ...p, [run.id]: e.target.value }))}
                    className="min-w-[240px] flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleDecision(run, "APPROVED")}
                    className="inline-flex items-center gap-1.5 border border-[#22C55E] bg-[#22C55E]/15 px-3 py-1.5 font-mono text-xs text-[#22C55E] hover:bg-[#22C55E]/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Exception
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDecision(run, "REJECTED")}
                    className="inline-flex items-center gap-1.5 border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 font-mono text-xs text-[#EF4444] hover:bg-[#EF4444]/25"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject Invoice
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <Drawer
        open={inspectRun !== null}
        title={inspectRun ? `${inspectRun.purchaseOrderNumber} vs ${inspectRun.invoiceNumber}` : "Reconciliation Inspector"}
        onClose={() => setInspectRun(null)}
      >
        {inspectRun && (
          <div className="space-y-5 text-xs">
            <div className="border border-[#26313B] bg-[#141A20] p-4 space-y-2 font-mono">
              <p className="text-[#3DDC97]">STATUS: {inspectRun.approvalStatus}</p>
              <p className="text-[#E8EDF2]">DECISION: {inspectRun.decision}</p>
              <p className="text-[#94A3B8]">
                PO Total: {inspectRun.currency} {inspectRun.poGrandTotal.toFixed(2)} | INV Total:{" "}
                {inspectRun.currency} {inspectRun.invoiceGrandTotal.toFixed(2)}
              </p>
              {inspectRun.reviewedByEmail && (
                <p className="text-[#94A3B8]">
                  Reviewed by <span className="text-[#E8EDF2]">{inspectRun.reviewedByEmail}</span>
                  {inspectRun.reviewNotes ? ` — "${inspectRun.reviewNotes}"` : ""}
                </p>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-mono text-[11px] uppercase text-[#94A3B8]">Line-by-Line Comparison</h4>
              <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
                {inspectRun.lineComparisons.length === 0 ? (
                  <p className="p-3 text-[#94A3B8]">No line comparisons attached.</p>
                ) : (
                  inspectRun.lineComparisons.map((lc, i) => (
                    <div key={i} className="p-3 space-y-1 font-mono">
                      <div className="flex items-center justify-between">
                        <span className="text-[#E8EDF2] font-semibold">{lc.sku}</span>
                        <span className={lc.varianceAmount === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"}>
                          {lc.status} (Δ {lc.varianceAmount.toFixed(2)})
                        </span>
                      </div>
                      <p className="text-[#94A3B8]">
                        PO: {lc.poQuantity} × {lc.poUnitPrice} = {lc.poLineTotal.toFixed(2)} | INV:{" "}
                        {lc.invoiceQuantity} × {lc.invoiceUnitPrice} = {lc.invoiceLineTotal.toFixed(2)}
                      </p>
                      {lc.exceptionReason && <p className="text-[#EF4444]">{lc.exceptionReason}</p>}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="border border-[#26313B] bg-[#141A20] p-3 font-mono">
              <p className="text-[10px] text-[#94A3B8]">IMMUTABLE SHA-256 AUDIT DIGEST</p>
              <p className="mt-1 break-all text-[11px] text-[#3DDC97]">{inspectRun.auditDigestSha256}</p>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
