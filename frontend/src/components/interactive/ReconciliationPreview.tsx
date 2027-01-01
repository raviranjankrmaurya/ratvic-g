// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Play, ShieldAlert, CheckCircle2, AlertTriangle, Layers, Copy, Check } from "lucide-react";
import { api } from "../../lib/api";
import type { BatchReconcileResponse, ReconcileRequest, ReconcileResponse } from "../../types/api";

interface ScenarioPreset {
  id: string;
  label: string;
  payload: ReconcileRequest;
}

const PRESETS: ScenarioPreset[] = [
  {
    id: "exact",
    label: "Exact 3-Way Match",
    payload: {
      tenantId: "ratvic-preview",
      purchaseOrderNumber: "PO-2026-1041",
      invoiceNumber: "INV-99812",
      currency: "INR",
      unitPriceTolerancePct: 0.5,
      quantityTolerancePct: 0,
      taxToleranceAbs: 1,
      poLines: [
        { sku: "VALVE-SS316", description: "SS316 Precision Control Valve", quantity: 120, unitPrice: 450.25 },
        { sku: "GASKET-PTFE", description: "PTFE Flange Gasket 40mm", quantity: 240, unitPrice: 48.5 },
      ],
      invoiceLines: [
        { sku: "VALVE-SS316", description: "SS316 Precision Control Valve", quantity: 120, unitPrice: 450.25 },
        { sku: "GASKET-PTFE", description: "PTFE Flange Gasket 40mm", quantity: 240, unitPrice: 48.5 },
      ],
      poTaxTotal: 11820.6,
      invoiceTaxTotal: 11820.6,
    },
  },
  {
    id: "variance",
    label: "Price Variance Exceeded",
    payload: {
      tenantId: "ratvic-preview",
      purchaseOrderNumber: "PO-2026-1042",
      invoiceNumber: "INV-99813",
      currency: "INR",
      unitPriceTolerancePct: 0.5,
      quantityTolerancePct: 0,
      taxToleranceAbs: 1,
      poLines: [
        { sku: "SENSOR-TX9", description: "Industrial Pressure Transmitter", quantity: 50, unitPrice: 1850.0 },
        { sku: "CABLE-SHLD", description: "Armored Instrumentation Cable (m)", quantity: 300, unitPrice: 112.0 },
      ],
      invoiceLines: [
        { sku: "SENSOR-TX9", description: "Industrial Pressure Transmitter", quantity: 50, unitPrice: 1945.0 },
        { sku: "CABLE-SHLD", description: "Armored Instrumentation Cable (m)", quantity: 300, unitPrice: 112.0 },
      ],
      poTaxTotal: 22698.0,
      invoiceTaxTotal: 23553.0,
    },
  },
  {
    id: "surcharge",
    label: "Unapproved Surcharge Line",
    payload: {
      tenantId: "ratvic-preview",
      purchaseOrderNumber: "PO-2026-1043",
      invoiceNumber: "INV-99814",
      currency: "USD",
      unitPriceTolerancePct: 0.5,
      quantityTolerancePct: 0,
      taxToleranceAbs: 1,
      poLines: [
        { sku: "BEARING-SKF8", description: "High-Load Tapered Bearing", quantity: 40, unitPrice: 120.0 },
      ],
      invoiceLines: [
        { sku: "BEARING-SKF8", description: "High-Load Tapered Bearing", quantity: 40, unitPrice: 120.0 },
        { sku: "FREIGHT-EXP", description: "Unscheduled Air Freight Surcharge", quantity: 1, unitPrice: 380.0 },
      ],
      poTaxTotal: 480.0,
      invoiceTaxTotal: 480.0,
    },
  },
];

function computeLocalFallback(req: ReconcileRequest): ReconcileResponse {
  const poMap = new Map(req.poLines.map((l) => [l.sku.toUpperCase(), l]));
  const invMap = new Map(req.invoiceLines.map((l) => [l.sku.toUpperCase(), l]));
  const skus = Array.from(new Set([...poMap.keys(), ...invMap.keys()])).sort();

  const comparisons = [];
  const exceptions: string[] = [];
  let hardException = false;
  let poSubtotal = 0;
  let invSubtotal = 0;

  for (const sku of skus) {
    const po = poMap.get(sku);
    const inv = invMap.get(sku);
    if (po && inv) {
      const poTotal = Number((po.quantity * po.unitPrice).toFixed(2));
      const invTotal = Number((inv.quantity * inv.unitPrice).toFixed(2));
      poSubtotal += poTotal;
      invSubtotal += invTotal;
      const variance = Number((invTotal - poTotal).toFixed(2));
      const priceDiffPct = po.unitPrice > 0 ? (Math.abs(inv.unitPrice - po.unitPrice) / po.unitPrice) * 100 : 0;
      const qtyDiffPct = po.quantity > 0 ? (Math.abs(inv.quantity - po.quantity) / po.quantity) * 100 : 0;

      let status = "MATCHED";
      let reason: string | null = null;
      if (qtyDiffPct > req.quantityTolerancePct) {
        hardException = true;
        status = "QUANTITY_VARIANCE_EXCEEDED";
        reason = `SKU ${sku} quantity variance exceeds ${req.quantityTolerancePct}%`;
        exceptions.push(reason);
      } else if (priceDiffPct > req.unitPriceTolerancePct) {
        hardException = true;
        status = "PRICE_VARIANCE_EXCEEDED";
        reason = `SKU ${sku} price variance ${priceDiffPct.toFixed(2)}% exceeds ${req.unitPriceTolerancePct}%`;
        exceptions.push(reason);
      } else if (variance !== 0) {
        status = "VARIANCE_WITHIN_TOLERANCE";
      }

      comparisons.push({
        sku,
        description: inv.description,
        poQuantity: po.quantity,
        invoiceQuantity: inv.quantity,
        poUnitPrice: po.unitPrice,
        invoiceUnitPrice: inv.unitPrice,
        poLineTotal: poTotal,
        invoiceLineTotal: invTotal,
        varianceAmount: variance,
        status,
        exceptionReason: reason,
      });
    } else if (inv) {
      hardException = true;
      const invTotal = Number((inv.quantity * inv.unitPrice).toFixed(2));
      invSubtotal += invTotal;
      const reason = `SKU ${sku} billed on invoice without matching PO line`;
      exceptions.push(reason);
      comparisons.push({
        sku,
        description: inv.description,
        poQuantity: 0,
        invoiceQuantity: inv.quantity,
        poUnitPrice: 0,
        invoiceUnitPrice: inv.unitPrice,
        poLineTotal: 0,
        invoiceLineTotal: invTotal,
        varianceAmount: invTotal,
        status: "MISSING_PO_LINE",
        exceptionReason: reason,
      });
    }
  }

  const taxDiff = Math.abs(req.invoiceTaxTotal - req.poTaxTotal);
  if (taxDiff > req.taxToleranceAbs) {
    hardException = true;
    exceptions.push(`Tax delta ${taxDiff.toFixed(2)} ${req.currency} exceeds ${req.taxToleranceAbs}`);
  }

  const poGrandTotal = Number((poSubtotal + req.poTaxTotal).toFixed(2));
  const invoiceGrandTotal = Number((invSubtotal + req.invoiceTaxTotal).toFixed(2));
  const totalVariance = Number((invoiceGrandTotal - poGrandTotal).toFixed(2));
  const decision = hardException
    ? "HOLD_FOR_HUMAN_APPROVAL"
    : totalVariance !== 0
      ? "APPROVE_WITHIN_TOLERANCE"
      : "AUTO_APPROVE";

  return {
    purchaseOrderNumber: req.purchaseOrderNumber,
    invoiceNumber: req.invoiceNumber,
    currency: req.currency,
    decision,
    poSubtotal: Number(poSubtotal.toFixed(2)),
    invoiceSubtotal: Number(invSubtotal.toFixed(2)),
    poTaxTotal: req.poTaxTotal,
    invoiceTaxTotal: req.invoiceTaxTotal,
    poGrandTotal,
    invoiceGrandTotal,
    totalVariance,
    exceptions,
    lineComparisons: comparisons,
    auditDigestSha256: "local-preview-run-backend-for-sha256-digest",
    evaluatedAtUtc: new Date().toISOString(),
    engineVersion: "1.0.0",
    executionMode: "LOCAL_PREVIEW",
  };
}

export function ReconciliationPreview() {
  const [selectedId, setSelectedId] = useState<string>("variance");
  const [tolerancePct, setTolerancePct] = useState<number>(0.5);
  const [loading, setLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [copiedDigest, setCopiedDigest] = useState(false);
  const [result, setResult] = useState<ReconcileResponse>(() =>
    computeLocalFallback(PRESETS[1].payload)
  );
  const [batchResult, setBatchResult] = useState<BatchReconcileResponse | null>(null);

  const activePreset = PRESETS.find((p) => p.id === selectedId) || PRESETS[0];

  const runCheck = async (preset: ScenarioPreset, tol: number) => {
    const payload: ReconcileRequest = {
      ...preset.payload,
      unitPriceTolerancePct: tol,
    };
    setBatchResult(null);
    setResult(computeLocalFallback(payload));
    setLoading(true);
    try {
      const live = await api.reconcilePreview(payload);
      setResult(live);
    } catch {
      // Deterministic local preview fallback stays visible if server is unreachable
    } finally {
      setLoading(false);
    }
  };

  const runBatchCheck = async () => {
    setBatchLoading(true);
    const items = PRESETS.map((preset) => ({
      ...preset.payload,
      unitPriceTolerancePct: tolerancePct,
    }));
    try {
      const live = await api.reconcileBatchPreview({ items });
      setBatchResult(live);
    } catch {
      const localResults = items.map(computeLocalFallback);
      setBatchResult({
        totalItems: localResults.length,
        autoApprovedCount: localResults.filter((r) => r.decision === "AUTO_APPROVE").length,
        approveWithinToleranceCount: localResults.filter((r) => r.decision === "APPROVE_WITHIN_TOLERANCE").length,
        holdForHumanApprovalCount: localResults.filter((r) => r.decision === "HOLD_FOR_HUMAN_APPROVAL").length,
        totalPoGrandSum: Number(localResults.reduce((s, r) => s + r.poGrandTotal, 0).toFixed(2)),
        totalInvoiceGrandSum: Number(localResults.reduce((s, r) => s + r.invoiceGrandTotal, 0).toFixed(2)),
        totalNetVarianceSum: Number(localResults.reduce((s, r) => s + r.totalVariance, 0).toFixed(2)),
        currencies: ["INR", "USD"],
        results: localResults,
        batchDigestSha256: "local-preview-run-backend-for-batch-sha256-digest",
        evaluatedAtUtc: new Date().toISOString(),
        engineVersion: "1.0.0",
        executionMode: "LOCAL_PREVIEW",
      });
    } finally {
      setBatchLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    const initialPayload: ReconcileRequest = {
      ...PRESETS[1].payload,
      unitPriceTolerancePct: 0.5,
    };
    api.reconcilePreview(initialPayload)
      .then((live) => {
        if (active) setResult(live);
      })
      .catch(() => {
        // Offline/local dev preview keeps deterministic browser calculation
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSelectScenario = (preset: ScenarioPreset) => {
    setSelectedId(preset.id);
    setTolerancePct(preset.payload.unitPriceTolerancePct);
    void runCheck(preset, preset.payload.unitPriceTolerancePct);
  };

  const handleCopyDigest = (digest: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(digest).then(() => {
        setCopiedDigest(true);
        window.setTimeout(() => setCopiedDigest(false), 1800);
      }).catch(() => undefined);
    }
  };

  return (
    <div className="overflow-hidden rounded-xl bg-[#141A20]">
      <div className="flex flex-col gap-5 border-b border-[#26313B] bg-[#1B232B] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#007A74]" aria-hidden="true" />
            <p className="font-mono text-xs font-medium text-[#94A3B8]">
              Illustrative sandbox fixture · Deterministic verification evaluator
            </p>
          </div>
          <h3 className="mt-1 text-lg font-semibold text-[#E8EDF2]">
            PO-to-Invoice Deterministic Evaluator
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectScenario(preset)}
              className={`min-h-[40px] rounded px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                selectedId === preset.id && !batchResult
                  ? "bg-[#007A74] text-white"
                  : "bg-[#141A20] text-[#94A3B8] hover:text-[#E8EDF2]"
              }`}
            >
              {preset.label}
            </button>
          ))}
          <button
            type="button"
            disabled={batchLoading}
            onClick={() => void runBatchCheck()}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded px-3.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
              batchResult
                ? "bg-[#007A74] text-white"
                : "bg-[#141A20] text-[#E8EDF2] hover:bg-[#007A74]/20"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {batchLoading ? "Running Batch..." : "Batch Audit (3 Pairs)"}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
      {batchResult ? (
        <motion.div
          key="batch-summary"
          initial={{ opacity: 0.72, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0.72 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
            <div>
              <h4 className="text-base font-semibold text-[#E8EDF2]">
                Rust Batch Reconciliation Summary
              </h4>
              <p className="mt-1 text-xs text-[#94A3B8]">
                Evaluated {batchResult.totalItems} PO-to-Invoice pairs · Execution: {batchResult.executionMode === "RUST_ENGINE" ? "Rust Engine" : batchResult.executionMode === "JAVA_FALLBACK" ? "Java Fallback" : "Local Preview"}
              </p>
            </div>
            <div className="flex flex-wrap gap-6 text-xs">
              <div>
                <span className="text-[#94A3B8]">Auto-Approved: </span>
                <strong className="tabular-nums text-[#22C55E]">{batchResult.autoApprovedCount}</strong>
              </div>
              <div>
                <span className="text-[#94A3B8]">Held for Review: </span>
                <strong className="tabular-nums text-[#EF4444]">{batchResult.holdForHumanApprovalCount}</strong>
              </div>
              <div>
                <span className="text-[#94A3B8]">Total Invoice Sum: </span>
                <strong className="tabular-nums text-[#E8EDF2]">{batchResult.totalInvoiceGrandSum.toFixed(2)}</strong>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-xs font-medium text-[#94A3B8]">
                  <th className="py-2.5 pr-4">PO / Invoice</th>
                  <th className="py-2.5 pr-4">PO Grand</th>
                  <th className="py-2.5 pr-4">Invoice Grand</th>
                  <th className="py-2.5 pr-4">Variance</th>
                  <th className="py-2.5">Verdict</th>
                </tr>
              </thead>
              <tbody>
                {batchResult.results.map((item) => (
                  <tr key={item.invoiceNumber}>
                    <td className="py-3 pr-4 font-medium text-[#E8EDF2]">
                      {item.purchaseOrderNumber} / {item.invoiceNumber}
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-[#94A3B8]">
                      {item.currency} {item.poGrandTotal.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 tabular-nums text-[#E8EDF2]">
                      {item.currency} {item.invoiceGrandTotal.toFixed(2)}
                    </td>
                    <td className={`py-3 pr-4 tabular-nums ${item.totalVariance === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"}`}>
                      {item.totalVariance > 0 ? "+" : ""}{item.totalVariance.toFixed(2)}
                    </td>
                    <td className="py-3 font-medium text-[#E8EDF2]">{item.decision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#26313B] bg-[#0B0F14] p-4 text-xs">
            <div className="min-w-0">
              <span className="text-[#94A3B8]">Combined Batch SHA-256 Digest: </span>
              <span className="break-all font-mono text-[#E8EDF2]">{batchResult.batchDigestSha256}</span>
            </div>
            <button
              type="button"
              onClick={() => handleCopyDigest(batchResult.batchDigestSha256)}
              className="inline-flex min-h-[30px] items-center gap-1 rounded border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              {copiedDigest ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
              <span>{copiedDigest ? "Copied" : "Copy"}</span>
            </button>
          </div>
        </motion.div>
      ) : (
      <motion.div
        key={`${result.purchaseOrderNumber}-${result.decision}-${tolerancePct}-${result.executionMode}`}
        initial={{ opacity: 0.72, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0.72 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="grid lg:grid-cols-12"
      >
        {/* Controls & Line Comparison */}
        <div className="min-w-0 p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5">
            <div className="flex flex-wrap items-center gap-6 text-xs text-[#94A3B8]">
              <span>
                PO: <strong className="text-[#E8EDF2]">{result.purchaseOrderNumber}</strong>
              </span>
              <span>
                Invoice: <strong className="text-[#E8EDF2]">{result.invoiceNumber}</strong>
              </span>
              <span>
                Currency: <strong className="text-[#E8EDF2]">{result.currency}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="tol-select" className="text-xs font-medium text-[#94A3B8]">
                Price Tolerance
              </label>
              <select
                id="tol-select"
                value={tolerancePct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTolerancePct(val);
                  void runCheck(activePreset, val);
                }}
                className="min-h-[40px] rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 font-mono text-xs font-medium text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                <option value={0}>0.00%</option>
                <option value={0.5}>0.50%</option>
                <option value={2}>2.00%</option>
                <option value={6}>6.00%</option>
              </select>
              <button
                type="button"
                disabled={loading}
                onClick={() => void runCheck(activePreset, tolerancePct)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#007A74] px-4 py-1.5 text-xs font-medium text-white transition-transform hover:bg-[#006863] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" /> {loading ? "Evaluating..." : "Evaluate"}
              </button>
            </div>
          </div>

          {/* Workflow Stage Progress Indicator */}
          <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg border border-[#26313B] bg-[#0B0F14] p-2.5 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#22C55E]" aria-hidden="true" />
              <span className="font-semibold text-[#E8EDF2]">MATCHED</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  result.exceptions.length > 0 || result.totalVariance !== 0 ? "bg-[#F59E0B]" : "bg-[#26313B]"
                }`}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#94A3B8]">VARIANCE</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2 w-2 rounded-full ${
                  result.decision === "HOLD_FOR_HUMAN_APPROVAL" ? "bg-[#EF4444]" : "bg-[#22C55E]"
                }`}
                aria-hidden="true"
              />
              <span className="font-semibold text-[#94A3B8]">HUMAN REVIEW</span>
            </div>
          </div>

          <div className="mt-2 sm:hidden">
            <p className="mb-2 text-xs font-medium text-[#94A3B8]">Line Item Reconciliation</p>
            <div className="space-y-2">
              {result.lineComparisons.map((line) => (
                <div key={line.sku} className="rounded-lg border border-[#26313B] bg-[#0B0F14] p-3 text-xs tabular-nums">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[#E8EDF2]">{line.sku}</span>
                    <span
                      className={`font-mono text-[11px] font-medium ${
                        line.status === "MATCHED"
                          ? "text-[#22C55E]"
                          : line.status === "VARIANCE_WITHIN_TOLERANCE"
                            ? "text-[#F59E0B]"
                            : "text-[#EF4444]"
                      }`}
                    >
                      {line.status}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="block text-[#94A3B8]">PO Total</span>
                      <span className="text-[#E8EDF2]">{line.poLineTotal.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="block text-[#94A3B8]">Invoice</span>
                      <span className="text-[#E8EDF2]">{line.invoiceLineTotal.toFixed(2)}</span>
                    </div>
                    <div>
                      <span className="block text-[#94A3B8]">Variance</span>
                      <span className={line.varianceAmount === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"}>
                        {line.varianceAmount > 0 ? "+" : ""}
                        {line.varianceAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-2 hidden overflow-x-auto sm:block">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-xs font-medium text-[#94A3B8]">
                  <th className="py-2.5 pr-3">SKU</th>
                  <th className="py-2.5 pr-3">PO Total</th>
                  <th className="py-2.5 pr-3">Invoice Total</th>
                  <th className="py-2.5 pr-3">Variance</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody>
                {result.lineComparisons.map((line) => (
                  <tr key={line.sku} className="tabular-nums">
                    <td className="py-3 pr-3 font-medium text-[#E8EDF2]">{line.sku}</td>
                    <td className="py-3 pr-3 text-[#94A3B8]">
                      {line.poLineTotal.toFixed(2)}
                    </td>
                    <td className="py-3 pr-3 text-[#E8EDF2]">
                      {line.invoiceLineTotal.toFixed(2)}
                    </td>
                    <td
                      className={`py-3 pr-3 ${
                        line.varianceAmount === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"
                      }`}
                    >
                      {line.varianceAmount > 0 ? "+" : ""}
                      {line.varianceAmount.toFixed(2)}
                    </td>
                    <td className="py-3 font-medium">
                      <span
                        className={
                          line.status === "MATCHED"
                            ? "text-[#22C55E]"
                            : line.status === "VARIANCE_WITHIN_TOLERANCE"
                              ? "text-[#F59E0B]"
                              : "text-[#EF4444]"
                        }
                      >
                        {line.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Decision & SHA-256 Digest */}
        <div className="min-w-0 flex flex-col justify-between border-t border-[#26313B] bg-[#0B0F14] p-6 lg:col-span-4 lg:border-l lg:border-t-0">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#94A3B8]">
                Deterministic Verdict
              </p>
              <span
                className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  result.decision === "AUTO_APPROVE"
                    ? "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]"
                    : result.decision === "APPROVE_WITHIN_TOLERANCE"
                      ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]"
                      : "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]"
                }`}
              >
                {result.decision === "AUTO_APPROVE"
                  ? "MATCHED"
                  : result.decision === "APPROVE_WITHIN_TOLERANCE"
                    ? "VARIANCE"
                    : "HUMAN REVIEW"}
              </span>
            </div>
            <div className="mt-3 flex items-start gap-2">
              {result.decision === "AUTO_APPROVE" ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
              ) : result.decision === "APPROVE_WITHIN_TOLERANCE" ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
              ) : (
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
              )}
              <span className="min-w-0 break-all text-sm font-semibold text-[#E8EDF2]">
                {result.decision}
              </span>
            </div>

            <dl className="mt-6 space-y-2.5 text-xs tabular-nums">
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">PO Grand Total</dt>
                <dd className="font-medium text-[#E8EDF2]">
                  {result.currency} {result.poGrandTotal.toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Invoice Grand Total</dt>
                <dd className="font-medium text-[#E8EDF2]">
                  {result.currency} {result.invoiceGrandTotal.toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Net Variance</dt>
                <dd
                  className={`font-medium ${
                    result.totalVariance === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"
                  }`}
                >
                  {result.totalVariance > 0 ? "+" : ""}
                  {result.totalVariance.toFixed(2)}
                </dd>
              </div>
            </dl>

            {result.exceptions.length > 0 && (
              <div className="mt-5 rounded bg-[#141A20] p-3.5">
                <p className="text-xs font-semibold text-[#EF4444]">
                  Flagged Exceptions
                </p>
                <ul className="mt-2 space-y-1 text-xs text-[#E8EDF2]">
                  {result.exceptions.map((ex, i) => (
                    <li key={i}>• {ex}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-[#26313B] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="text-[#94A3B8]">
                Audit Digest ({result.executionMode})
              </p>
              <span
                className={`font-medium ${
                  result.executionMode === "RUST_ENGINE"
                    ? "text-[#22C55E]"
                    : "text-[#F59E0B]"
                }`}
              >
                {result.executionMode === "RUST_ENGINE"
                  ? "Rust Engine"
                  : result.executionMode === "JAVA_FALLBACK"
                  ? "Java Fallback (Rust Offline)"
                  : "Local Preview"}
              </span>
            </div>
            <div className="mt-2 flex items-start justify-between gap-2 rounded-lg border border-[#26313B] bg-[#141A20] p-2.5">
              <p className="min-w-0 break-all font-mono text-[11px] text-[#E8EDF2]">
                {result.auditDigestSha256}
              </p>
              <button
                type="button"
                onClick={() => handleCopyDigest(result.auditDigestSha256)}
                aria-label="Copy SHA-256 digest"
                className="inline-flex shrink-0 items-center gap-1 rounded border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-[10px] font-medium text-[#94A3B8] hover:text-[#E8EDF2]"
              >
                {copiedDigest ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
                <span>{copiedDigest ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]" role="status" aria-live="polite">
              {result.executionMode === "RUST_ENGINE"
                ? "Backend-verified execution: the server returned this result from the Rust reconciliation engine."
                : result.executionMode === "JAVA_FALLBACK"
                  ? "Backend execution: the server returned this result using its Java fallback because the Rust engine was unavailable."
                  : "Local demonstration only: this result was calculated in your browser. It is not a server execution, persisted transaction, or backend audit record."}
            </p>
          </div>
        </div>
      </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
