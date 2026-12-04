import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import { ErrorState, LoadingSkeleton, SectionHeading, StatsSection } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";

export default function OverviewPage() {
  const { data: stats, isLoading, error, refetch } = useQuery({
    queryKey: ["app", "overview"],
    queryFn: apiClient.app.getOverview,
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="OPERATIONS OVERVIEW"
        title="Governed AI & Reconciliation Control Plane"
        description="Real-time metrics computed directly from PostgreSQL organization records."
        rightSlot={
          <Link
            to="/reconciliation"
            className="inline-flex items-center gap-2 border border-[#007A74] bg-[#007A74] px-4 py-2 text-xs font-medium text-[#E8EDF2]"
          >
            Run Reconciliation <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      {isLoading ? (
        <LoadingSkeleton rows={2} />
      ) : error || !stats ? (
        <ErrorState description="Could not load workspace overview metrics." onRetry={() => void refetch()} />
      ) : (
        <StatsSection
          items={[
            { label: "ACTIVE AI AGENTS", value: String(stats.activeAgents), note: "Allowlist & spend-capped" },
            { label: "PENDING APPROVALS", value: String(stats.pendingApprovals), note: "Human sign-off required" },
            { label: "DOCUMENTS INGESTED", value: String(stats.documentsProcessed), note: "Tenant-isolated storage" },
            { label: "CONNECTED ADAPTERS", value: String(stats.connectedIntegrations), note: "ERP & ledger endpoints" },
          ]}
        />
      )}

      <div className="border border-[#26313B] bg-[#141A20] p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-medium text-[#E8EDF2]">Recent Reconciliation Runs</h3>
          <Link to="/approvals" className="font-mono text-xs text-[#3DDC97] hover:underline">
            Review Approvals &rarr;
          </Link>
        </div>
        {runs.length === 0 ? (
          <p className="mt-4 text-sm text-[#94A3B8]">
            No reconciliation runs recorded yet. Launch the Invoice Reconciliation workbench to execute your first Rust-verified run.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                  <th className="py-2 pr-4">PO / INVOICE</th>
                  <th className="py-2 pr-4">TOTALS</th>
                  <th className="py-2 pr-4">VARIANCE</th>
                  <th className="py-2 pr-4">DECISION</th>
                  <th className="py-2">APPROVAL</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26313B] font-mono">
                {runs.slice(0, 6).map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4 text-[#E8EDF2]">
                      {r.purchaseOrderNumber} / {r.invoiceNumber}
                    </td>
                    <td className="py-3 pr-4 text-[#94A3B8]">
                      {r.currency} {r.invoiceGrandTotal.toFixed(2)}
                    </td>
                    <td className="py-3 pr-4 text-[#F59E0B]">{r.totalVariance.toFixed(2)}</td>
                    <td className="py-3 pr-4 text-[#E8EDF2]">{r.decision}</td>
                    <td className="py-3 text-[#3DDC97]">{r.approvalStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
