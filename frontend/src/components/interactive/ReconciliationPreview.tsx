import { useState } from "react";
import { Play, ShieldAlert, CheckCircle2, AlertTriangle } from "lucide-react";
import { api } from "../../lib/api";
import type { ReconcileRequest, ReconcileResponse } from "../../types/api";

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
  const [result, setResult] = useState<ReconcileResponse>(() =>
    computeLocalFallback(PRESETS[1].payload)
  );

  const activePreset = PRESETS.find((p) => p.id === selectedId) || PRESETS[0];

  const runCheck = async (preset: ScenarioPreset, tol: number) => {
    const payload: ReconcileRequest = {
      ...preset.payload,
      unitPriceTolerancePct: tol,
    };
    setResult(computeLocalFallback(payload));
    setLoading(true);
    try {
      const live = await api.reconcilePreview(payload);
      setResult(live);
    } catch {
      // Deterministic local preview result is already displayed
    } finally {
      setLoading(false);
    }
  };

  const handleSelectScenario = (preset: ScenarioPreset) => {
    setSelectedId(preset.id);
    setTolerancePct(preset.payload.unitPriceTolerancePct);
    void runCheck(preset, preset.payload.unitPriceTolerancePct);
  };

  return (
    <div className="overflow-hidden border border-[#26313B] bg-[#141A20]">
      <div className="flex flex-col gap-4 border-b border-[#26313B] p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3DDC97]">
            BACKEND VERIFICATION · LOCAL PREVIEW FALLBACK
          </p>
          <h3 className="mt-1 text-base font-semibold text-[#E8EDF2]">
            PO-to-Invoice Deterministic Evaluator
          </h3>
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectScenario(preset)}
              className={`min-h-[40px] border px-3.5 py-2 font-sans text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] ${
                selectedId === preset.id
                  ? "border-[#007A74] bg-[#007A74]/25 text-[#E8EDF2]"
                  : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E8EDF2]"
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid divide-y divide-[#26313B] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
        {/* Controls & Line Comparison */}
        <div className="min-w-0 p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#26313B] pb-4">
            <div className="flex items-center gap-6 font-mono text-xs text-[#94A3B8]">
              <span>
                PO: <strong className="text-[#E8EDF2]">{result.purchaseOrderNumber}</strong>
              </span>
              <span>
                INV: <strong className="text-[#E8EDF2]">{result.invoiceNumber}</strong>
              </span>
              <span>
                CCY: <strong className="text-[#E8EDF2]">{result.currency}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="tol-select" className="font-mono text-xs text-[#94A3B8]">
                Price Tol:
              </label>
              <select
                id="tol-select"
                value={tolerancePct}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTolerancePct(val);
                  void runCheck(activePreset, val);
                }}
                className="min-h-[40px] border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 font-sans text-xs font-medium text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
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
                className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#007A74] bg-[#007A74] px-4 py-1.5 font-sans text-xs font-medium text-white hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" /> {loading ? "Evaluating..." : "Evaluate"}
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-[#94A3B8] sm:hidden">
            <span>Line Item Reconciliation</span>
            <span className="text-[#3DDC97]">Swipe columns &rarr;</span>
          </div>
          <div className="mt-2 overflow-x-auto border border-[#26313B] sm:mt-4 sm:border-0">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26313B] font-mono text-[11px] uppercase text-[#94A3B8]">
                  <th className="py-2 pr-3">SKU</th>
                  <th className="py-2 pr-3">PO Total</th>
                  <th className="py-2 pr-3">Invoice Total</th>
                  <th className="py-2 pr-3">Variance</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26313B] font-mono">
                {result.lineComparisons.map((line) => (
                  <tr key={line.sku}>
                    <td className="py-3 pr-3 text-[#E8EDF2]">{line.sku}</td>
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
                    <td className="py-3">
                      <span
                        className={`inline-block border px-2 py-0.5 text-[10px] ${
                          line.status === "MATCHED"
                            ? "border-[#22C55E]/40 text-[#22C55E]"
                            : line.status === "VARIANCE_WITHIN_TOLERANCE"
                              ? "border-[#F59E0B]/40 text-[#F59E0B]"
                              : "border-[#EF4444]/40 text-[#EF4444]"
                        }`}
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
        <div className="min-w-0 flex flex-col justify-between bg-[#0B0F14] p-5 lg:col-span-4">
          <div className="min-w-0">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#94A3B8]">
              DETERMINISTIC VERDICT
            </p>
            <div className="mt-3 flex items-start gap-2">
              {result.decision === "AUTO_APPROVE" ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 text-[#22C55E] shrink-0" />
              ) : result.decision === "APPROVE_WITHIN_TOLERANCE" ? (
                <AlertTriangle className="mt-0.5 h-5 w-5 text-[#F59E0B] shrink-0" />
              ) : (
                <ShieldAlert className="mt-0.5 h-5 w-5 text-[#EF4444] shrink-0" />
              )}
              <span className="min-w-0 break-all font-mono text-xs font-semibold text-[#E8EDF2] sm:text-sm">
                {result.decision}
              </span>
            </div>

            <dl className="mt-5 space-y-2 border-t border-[#26313B] pt-4 font-mono text-xs">
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">PO Grand Total</dt>
                <dd className="text-[#E8EDF2]">
                  {result.currency} {result.poGrandTotal.toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Invoice Grand Total</dt>
                <dd className="text-[#E8EDF2]">
                  {result.currency} {result.invoiceGrandTotal.toFixed(2)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#94A3B8]">Net Variance</dt>
                <dd
                  className={
                    result.totalVariance === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"
                  }
                >
                  {result.totalVariance > 0 ? "+" : ""}
                  {result.totalVariance.toFixed(2)}
                </dd>
              </div>
            </dl>

            {result.exceptions.length > 0 && (
              <div className="mt-4 border border-[#EF4444]/40 bg-[#141A20] p-3">
                <p className="font-mono text-[10px] uppercase text-[#EF4444]">
                  Flagged Exceptions
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-[#E8EDF2]">
                  {result.exceptions.map((ex, i) => (
                    <li key={i}>• {ex}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-[#26313B] pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase text-[#94A3B8]">
                Audit Digest ({result.executionMode})
              </p>
              <span
                className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${
                  result.executionMode === "RUST_ENGINE"
                    ? "border-[#22C55E]/40 text-[#22C55E]"
                    : "border-[#F59E0B]/40 text-[#F59E0B]"
                }`}
              >
                {result.executionMode === "RUST_ENGINE"
                  ? "Rust Engine"
                  : result.executionMode === "JAVA_FALLBACK"
                  ? "Java Fallback (Rust Offline)"
                  : "Local Preview"}
              </span>
            </div>
            <p className="mt-1 break-all font-mono text-[11px] text-[#3DDC97]">
              {result.auditDigestSha256}
            </p>
            <p className="mt-2 text-[11px] leading-relaxed text-[#94A3B8]" role="status" aria-live="polite">
              {result.executionMode === "RUST_ENGINE"
                ? "Backend-verified execution: the server returned this result from the Rust reconciliation engine."
                : result.executionMode === "JAVA_FALLBACK"
                  ? "Backend execution: the server returned this result using its Java fallback because the Rust engine was unavailable."
                  : "Local demonstration only: this result was calculated in your browser. It is not a server execution, persisted transaction, or backend audit record."}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
