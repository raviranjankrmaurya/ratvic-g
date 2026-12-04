import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckSquare,
  Download,
  FileText,
  GitBranch,
  Info,
  RefreshCw,
  Scale,
} from "lucide-react";
import { ErrorState, LoadingSkeleton, PrimaryButton, SecondaryButton } from "../../../../packages/ui/src";
import type { UserProfile } from "../../../../packages/types/src";
import { apiClient } from "../lib/api";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function OverviewPage({ user }: { user?: UserProfile | null }) {
  const [range, setRange] = useState<"7d" | "30d" | "90d" | "all">("30d");

  const { data: stats, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["app", "overview"],
    queryFn: apiClient.app.getOverview,
  });

  const { data: runs = [] } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const { data: automations = [] } = useQuery({
    queryKey: ["app", "automations"],
    queryFn: apiClient.app.getAutomations,
  });

  const { data: audits = [] } = useQuery({
    queryKey: ["app", "audit-logs"],
    queryFn: apiClient.app.getAuditLogs,
  });

  const filteredRuns = useMemo(() => {
    if (range === "all") return runs;
    const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
    const cutoff = Date.now() - days * 86_400_000;
    return runs.filter((r) => {
      const t = Date.parse(r.createdAt);
      return Number.isNaN(t) || t >= cutoff;
    });
  }, [runs, range]);

  const metrics = useMemo(() => {
    const total = filteredRuns.length;
    const autoApproved = filteredRuns.filter((r) => r.decision === "AUTO_APPROVE").length;
    const withinTol = filteredRuns.filter((r) => r.decision === "APPROVE_WITHIN_TOLERANCE").length;
    const held = filteredRuns.filter((r) => r.decision === "HOLD_FOR_HUMAN_APPROVAL").length;
    const openExceptions = filteredRuns.filter(
      (r) => (r.exceptions.length > 0 || Math.abs(r.totalVariance) > 0) && r.approvalStatus === "PENDING_APPROVAL"
    ).length;
    const enabledAutomations = automations.filter((a) => a.enabled).length;
    const totalPoValue = filteredRuns.reduce((sum, r) => sum + r.poGrandTotal, 0);
    const totalInvValue = filteredRuns.reduce((sum, r) => sum + r.invoiceGrandTotal, 0);
    const totalVariance = filteredRuns.reduce((sum, r) => sum + Math.abs(r.totalVariance), 0);
    return {
      total,
      autoApproved,
      withinTol,
      held,
      openExceptions,
      enabledAutomations,
      totalPoValue,
      totalInvValue,
      totalVariance,
    };
  }, [filteredRuns, automations]);

  const exportOverviewCsv = () => {
    const rows = [
      ["PO Number", "Invoice Number", "Currency", "PO Grand Total", "Invoice Grand Total", "Variance", "Decision", "Approval Status", "Created At"],
      ...filteredRuns.map((r) => [
        r.purchaseOrderNumber,
        r.invoiceNumber,
        r.currency,
        r.poGrandTotal.toFixed(2),
        r.invoiceGrandTotal.toFixed(2),
        r.totalVariance.toFixed(2),
        r.decision,
        r.approvalStatus,
        r.createdAt,
      ]),
    ];
    const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ratvic-operations-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const firstName = user?.fullName?.trim().split(/\s+/)[0] || "Operator";

  const kpiCards = [
    {
      label: "Documents Processed",
      value: stats ? String(stats.documentsProcessed) : "0",
      hint: "Count of POs, invoices, and GRNs ingested in this tenant.",
      icon: FileText,
      to: "/documents",
      tone: "text-[#3DDC97]",
    },
    {
      label: "Invoices Reconciled",
      value: String(metrics.total),
      hint: `Deterministic Rust & fallback runs in selected window (${range}).`,
      icon: Scale,
      to: "/reconciliation",
      tone: "text-[#3DDC97]",
    },
    {
      label: "Pending Exceptions",
      value: String(metrics.openExceptions),
      hint: "Open runs with flagged SKU, price, quantity, or tax discrepancies.",
      icon: AlertTriangle,
      to: "/exceptions",
      tone: metrics.openExceptions > 0 ? "text-[#F59E0B]" : "text-[#22C55E]",
    },
    {
      label: "Pending Approvals",
      value: stats ? String(stats.pendingApprovals) : "0",
      hint: "Runs awaiting explicit reviewer sign-off in Approvals Gate.",
      icon: CheckSquare,
      to: "/approvals",
      tone: stats && stats.pendingApprovals > 0 ? "text-[#F59E0B]" : "text-[#22C55E]",
    },
    {
      label: "Active Automations",
      value: `${metrics.enabledAutomations} / ${automations.length}`,
      hint: "Enabled event-driven pipelines configured for this workspace.",
      icon: GitBranch,
      to: "/automations",
      tone: "text-[#3DDC97]",
    },
    {
      label: "Active AI Agents",
      value: stats ? String(stats.activeAgents) : "0",
      hint: "Allowlisted & spend-capped agents currently in ACTIVE state.",
      icon: Bot,
      to: "/agents",
      tone: "text-[#3DDC97]",
    },
  ];

  const distTotal = Math.max(metrics.total, 1);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 border-b border-[#26313B] pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            OPERATIONS CONTROL PLANE
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#E8EDF2] sm:text-3xl">
            {getGreeting()}, {firstName}
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Here&apos;s what&apos;s happening across your operations.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex border border-[#26313B] bg-[#141A20] p-0.5 font-mono text-xs">
            {(["7d", "30d", "90d", "all"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className={`px-2.5 py-1 uppercase transition-colors ${
                  range === r ? "bg-[#007A74] text-[#E8EDF2]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <SecondaryButton type="button" onClick={() => void refetch()}>
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} /> Refresh
          </SecondaryButton>
          <SecondaryButton type="button" onClick={exportOverviewCsv}>
            <Download className="h-3.5 w-3.5" /> Export Report
          </SecondaryButton>
          <Link to="/reconciliation">
            <PrimaryButton type="button">
              Run Reconciliation <ArrowRight className="h-3.5 w-3.5" />
            </PrimaryButton>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : error || !stats ? (
        <ErrorState description="Could not load workspace overview metrics." onRetry={() => void refetch()} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                to={card.to}
                className="group border border-[#26313B] bg-[#141A20] p-5 transition-colors hover:border-[#007A74]"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
                    {card.label}
                  </span>
                  <span title={card.hint} className="inline-flex items-center gap-1 text-[#94A3B8]">
                    <Info className="h-3 w-3" />
                    <Icon className={`h-4 w-4 ${card.tone}`} />
                  </span>
                </div>
                <p className="mt-3 font-mono text-2xl font-semibold text-[#E8EDF2]">{card.value}</p>
                <p className="mt-1.5 text-xs text-[#94A3B8]">{card.hint}</p>
              </Link>
            );
          })}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Reconciliation Status Distribution */}
        <div className="border border-[#26313B] bg-[#141A20] p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">
                DETERMINISTIC OUTCOMES ({range.toUpperCase()})
              </p>
              <h2 className="mt-1 text-base font-medium text-[#E8EDF2]">
                Reconciliation Status Distribution
              </h2>
            </div>
            <Link to="/analytics" className="font-mono text-xs text-[#3DDC97] hover:underline">
              Full Analytics &rarr;
            </Link>
          </div>

          {metrics.total === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              No reconciliation runs in the selected period. Run the Invoice Reconciliation workbench to generate live deterministic distributions.
            </p>
          ) : (
            <div className="space-y-4">
              {[
                { label: "AUTO_APPROVE", count: metrics.autoApproved, color: "bg-[#22C55E]" },
                { label: "APPROVE_WITHIN_TOLERANCE", count: metrics.withinTol, color: "bg-[#3DDC97]" },
                { label: "HOLD_FOR_HUMAN_APPROVAL", count: metrics.held, color: "bg-[#F59E0B]" },
              ].map((bar) => {
                const pct = Math.round((bar.count / distTotal) * 100);
                return (
                  <div key={bar.label} className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-[#E8EDF2]">{bar.label}</span>
                      <span className="text-[#94A3B8]">
                        {bar.count} runs ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[#0B0F14]">
                      <div className={`h-full ${bar.color}`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}

              <div className="grid gap-3 border-t border-[#26313B] pt-4 sm:grid-cols-3 font-mono text-xs">
                <div>
                  <p className="text-[10px] uppercase text-[#94A3B8]">PO Totals Evaluated</p>
                  <p className="mt-1 text-[#E8EDF2]">{metrics.totalPoValue.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#94A3B8]">Invoice Totals</p>
                  <p className="mt-1 text-[#E8EDF2]">{metrics.totalInvValue.toFixed(2)}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#94A3B8]">Absolute Variance</p>
                  <p className="mt-1 text-[#F59E0B]">{metrics.totalVariance.toFixed(2)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Pending Actions & Audit Activity */}
        <div className="border border-[#26313B] bg-[#141A20] p-6 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-medium text-[#E8EDF2]">Recent Activity &amp; Pending Actions</h2>
            <Link to="/audit-logs" className="font-mono text-xs text-[#3DDC97] hover:underline">
              Audit Logs &rarr;
            </Link>
          </div>

          {audits.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              Organization actions (uploads, exceptions, approvals, agent status changes) will appear here in chronological order.
            </p>
          ) : (
            <div className="divide-y divide-[#26313B]">
              {audits.slice(0, 6).map((log) => (
                <div key={log.id} className="flex items-start justify-between gap-3 py-2.5 text-xs">
                  <div className="flex min-w-0 items-start gap-2">
                    <Activity className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3DDC97]" />
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[#E8EDF2]">{log.eventType}</p>
                      <p className="truncate text-[11px] text-[#94A3B8]">
                        {log.resourceType || "WORKSPACE"} {log.resourceId || ""}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[#94A3B8]">
                    {new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Runs Table */}
      <div className="border border-[#26313B] bg-[#141A20] p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-medium text-[#E8EDF2]">Recent Reconciliation Runs</h3>
          <Link to="/approvals" className="font-mono text-xs text-[#3DDC97] hover:underline">
            Review Approvals &rarr;
          </Link>
        </div>
        {filteredRuns.length === 0 ? (
          <p className="mt-4 text-sm text-[#94A3B8]">
            No reconciliation runs recorded yet. Launch Invoice Reconciliation to run your first Rust-verified comparison.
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
                {filteredRuns.slice(0, 8).map((r) => (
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
