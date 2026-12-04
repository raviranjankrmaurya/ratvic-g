import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Play, CheckCircle2, XCircle } from "lucide-react";
import {
  EmptyState,
  LoadingSkeleton,
  PrimaryButton,
  SectionHeading,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { LineItemInput, ReconciliationRunRecord } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";

export default function ReconciliationWorkbenchPage() {
  const qc = useQueryClient();
  const [poNumber, setPoNumber] = useState("PO-2026-4091");
  const [invNumber, setInvNumber] = useState("INV-88210");
  const [currency, setCurrency] = useState("INR");
  const [priceTol, setPriceTol] = useState("0.50");
  const [poUnitPrice, setPoUnitPrice] = useState("450.00");
  const [invUnitPrice, setInvUnitPrice] = useState("478.00");
  const [qty, setQty] = useState("100");
  const [sku, setSku] = useState("VALVE-SS316");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; msg: string } | null>(null);
  const [notesById, setNotesById] = useState<Record<string, string>>({});

  const { data: runs = [], isLoading } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const executeRun = async () => {
    setSubmitting(true);
    setToast(null);
    const q = Number(qty) || 1;
    const pPrice = Number(poUnitPrice) || 0;
    const iPrice = Number(invUnitPrice) || 0;
    const poTax = Number((q * pPrice * 0.18).toFixed(2));
    const invTax = Number((q * iPrice * 0.18).toFixed(2));

    const poLines: LineItemInput[] = [{ sku, description: "Industrial Precision Component", quantity: q, unitPrice: pPrice }];
    const invoiceLines: LineItemInput[] = [{ sku, description: "Industrial Precision Component", quantity: q, unitPrice: iPrice }];

    try {
      const saved = await apiClient.app.runReconciliation({
        tenantId: "active-org",
        purchaseOrderNumber: poNumber,
        invoiceNumber: invNumber,
        currency,
        unitPriceTolerancePct: Number(priceTol) || 0.5,
        quantityTolerancePct: 0,
        taxToleranceAbs: 1,
        poLines,
        invoiceLines,
        poTaxTotal: poTax,
        invoiceTaxTotal: invTax,
      });
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `Reconciliation persisted: ${saved.decision}`,
        msg: `Audit SHA-256: ${saved.auditDigestSha256.slice(0, 24)}...`,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to run reconciliation.";
      setToast({ variant: "error", title: "Execution failed", msg });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED") => {
    try {
      await apiClient.app.decideApproval(run.id, decision, notesById[run.id] || `Marked ${decision} by operator`);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `Run ${run.invoiceNumber} ${decision}`,
        msg: "Decision saved to PostgreSQL and recorded in audit logs.",
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Approval failed.";
      setToast({ variant: "error", title: "Decision failed", msg });
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="CORE WORKBENCH"
        title="Invoice & Purchase Order Reconciliation"
        description="Execute deterministic Rust fixed-point decimal matching, store SHA-256 audit digests in PostgreSQL, and require human sign-off for exceptions."
      />

      {toast && <Toast variant={toast.variant} title={toast.title} description={toast.msg} onDismiss={() => setToast(null)} />}

      <div className="border border-[#26313B] bg-[#141A20] p-6">
        <h3 className="font-mono text-xs uppercase tracking-wider text-[#3DDC97]">
          New Three-Way Verification Run
        </h3>
        <div className="mt-4 grid gap-4 sm:grid-cols-4">
          <TextInput id="r-po" label="PO Number" value={poNumber} onChange={(e) => setPoNumber(e.target.value)} />
          <TextInput id="r-inv" label="Invoice Number" value={invNumber} onChange={(e) => setInvNumber(e.target.value)} />
          <TextInput id="r-sku" label="Line SKU" value={sku} onChange={(e) => setSku(e.target.value)} />
          <TextInput id="r-ccy" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} />
          <TextInput id="r-qty" label="Quantity" type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
          <TextInput id="r-po-price" label="PO Unit Price" type="number" value={poUnitPrice} onChange={(e) => setPoUnitPrice(e.target.value)} />
          <TextInput id="r-inv-price" label="Invoice Unit Price" type="number" value={invUnitPrice} onChange={(e) => setInvUnitPrice(e.target.value)} />
          <TextInput id="r-tol" label="Price Tolerance %" type="number" value={priceTol} onChange={(e) => setPriceTol(e.target.value)} />
        </div>
        <div className="mt-5">
          <PrimaryButton type="button" disabled={submitting} onClick={() => void executeRun()}>
            <Play className="h-4 w-4" /> {submitting ? "Evaluating via Rust Engine..." : "Run & Persist Verification"}
          </PrimaryButton>
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-base font-medium text-[#E8EDF2]">Persisted Organization Reconciliation Ledger</h3>
        {isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : runs.length === 0 ? (
          <EmptyState
            title="No reconciliation runs yet"
            description="Submit the form above to execute a deterministic PO vs Invoice evaluation."
          />
        ) : (
          runs.map((run) => (
            <div key={run.id} className="border border-[#26313B] bg-[#141A20] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#26313B] pb-3">
                <div className="font-mono text-xs">
                  <span className="text-[#E8EDF2] font-semibold">
                    {run.purchaseOrderNumber} &harr; {run.invoiceNumber}
                  </span>
                  <span className="ml-4 text-[#94A3B8]">
                    PO: {run.currency} {run.poGrandTotal.toFixed(2)} | INV: {run.currency} {run.invoiceGrandTotal.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[#E8EDF2]">
                    {run.decision}
                  </span>
                  <span className="border border-[#007A74] bg-[#007A74]/20 px-2.5 py-1 text-[#3DDC97]">
                    {run.approvalStatus}
                  </span>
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
    </div>
  );
}
