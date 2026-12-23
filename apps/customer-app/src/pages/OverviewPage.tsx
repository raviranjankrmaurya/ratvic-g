// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  CheckSquare,
  Download,
  FileText,
  GitBranch,
  Plug,
  RefreshCw,
  Scale,
} from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  Toast,
} from "../../../../packages/ui/src";
import type {
  AuditLogRecord,
  ReconciliationRunRecord,
  UserProfile,
} from "../../../../packages/types/src";
import { apiClient } from "../lib/api";
import {
  ActivityTimeline,
  DataTable,
  DateRangePicker,
  PageHeader,
  StatCard,
  StatusBadge,
  type ActivityEventItem,
  type DataColumn,
  type DateRangeValue,
} from "../components/ui/DashboardPrimitives";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatAuditActivity(log: AuditLogRecord): ActivityEventItem {
  const eventMap: Record<string, { label: string; to: string }> = {
    DOCUMENT_UPLOADED: { label: "Document uploaded", to: "/documents" },
    DOCUMENT_INGESTED: { label: "Document processed", to: "/documents" },
    DOCUMENT_UPDATED: { label: "Document details updated", to: "/documents" },
    RECONCILIATION_RUN_SAVED: { label: "Invoice reconciled", to: "/reconciliation" },
    RECONCILIATION_APPROVED: { label: "Approval completed", to: "/approvals" },
    RECONCILIATION_REJECTED: { label: "Exception flagged", to: "/exceptions" },
    AGENT_CREATED: { label: "AI agent enabled", to: "/agents" },
    AGENT_STATUS_CHANGED: { label: "AI agent status updated", to: "/agents" },
    EMERGENCY_DISABLE_ALL_AGENTS: { label: "AI agents paused safely", to: "/agents" },
    ORGANIZATION_CREATED: { label: "Workspace created", to: "/settings" },
    ORGANIZATION_UPDATED: { label: "Organization settings updated", to: "/settings" },
    MEMBER_INVITED: { label: "Team member invited", to: "/members" },
    MEMBER_ROLE_UPDATED: { label: "Team role updated", to: "/members" },
  };
  const mapped = eventMap[log.eventType] || {
    label: log.eventType
      .toLowerCase()
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase()),
    to: "/audit-logs",
  };
  const resource = (log.resourceType || "Workspace")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  return {
    id: log.id,
    description: mapped.label,
    actor: `${resource}${log.resourceId ? ` · #${log.resourceId.slice(0, 8)}` : ""}`,
    timestamp: new Date(log.createdAt).toLocaleString([], {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    status: log.outcome,
    to: mapped.to,
  };
}

export default function OverviewPage({ user }: { user?: UserProfile | null }) {
  const navigate = useNavigate();
  const [range, setRange] = useState<DateRangeValue>("30d");
  const [actionToast, setActionToast] = useState<string | null>(null);

  const daysParam = range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 90 : undefined;

  const overviewQuery = useQuery({
    queryKey: ["app", "overview", range],
    queryFn: () => apiClient.app.getOverview(daysParam),
  });

  const runsQuery = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const docsQuery = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const autosQuery = useQuery({
    queryKey: ["app", "automations"],
    queryFn: apiClient.app.getAutomations,
  });

  const integrationsQuery = useQuery({
    queryKey: ["app", "integrations"],
    queryFn: apiClient.app.getIntegrations,
  });

  const auditsQuery = useQuery({
    queryKey: ["app", "audit-logs"],
    queryFn: apiClient.app.getAuditLogs,
  });

  const stats = overviewQuery.data;
  const runs = runsQuery.data ?? [];
  const documents = docsQuery.data ?? [];
  const automations = autosQuery.data ?? [];
  const integrations = integrationsQuery.data ?? [];
  const audits = auditsQuery.data ?? [];

  const windowStats = useMemo(() => {
    const days = range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 90 : null;
    const now = Date.now();
    const cutoff = days ? now - days * 86_400_000 : null;
    const prevCutoff = days ? now - days * 2 * 86_400_000 : null;

    const currentRuns = cutoff
      ? runs.filter((r) => {
          const t = Date.parse(r.createdAt);
          return Number.isNaN(t) || t >= cutoff;
        })
      : runs;

    const prevRunsCount =
      cutoff && prevCutoff
        ? runs.filter((r) => {
            const t = Date.parse(r.createdAt);
            return !Number.isNaN(t) && t >= prevCutoff && t < cutoff;
          }).length
        : 0;

    const currentDocs = cutoff
      ? documents.filter((d) => {
          const t = Date.parse(d.createdAt);
          return Number.isNaN(t) || t >= cutoff;
        })
      : documents;

    const prevDocsCount =
      cutoff && prevCutoff
        ? documents.filter((d) => {
            const t = Date.parse(d.createdAt);
            return !Number.isNaN(t) && t >= prevCutoff && t < cutoff;
          }).length
        : 0;

    return { currentRuns, prevRunsCount, currentDocs, prevDocsCount };
  }, [runs, documents, range]);

  const metrics = useMemo(() => {
    const currentRuns = windowStats.currentRuns;
    const matched = currentRuns.filter(
      (r) => r.decision === "AUTO_APPROVE" || r.approvalStatus === "APPROVED"
    ).length;
    const needsReview = currentRuns.filter(
      (r) =>
        r.approvalStatus === "PENDING_APPROVAL" ||
        r.decision === "APPROVE_WITHIN_TOLERANCE" ||
        r.decision === "HOLD_FOR_HUMAN_APPROVAL"
    ).length;
    const mismatched = currentRuns.filter((r) => r.approvalStatus === "REJECTED").length;
    const processingDocs = windowStats.currentDocs.filter((d) =>
      ["PENDING", "PROCESSING", "UPLOADING", "VALIDATING"].includes(d.extractionStatus.toUpperCase())
    ).length;
    const failedDocs = windowStats.currentDocs.filter((d) =>
      ["FAILED", "ERROR"].includes(d.extractionStatus.toUpperCase())
    ).length;
    const openExceptions = currentRuns.filter(
      (r) =>
        (r.exceptions.length > 0 || Math.abs(r.totalVariance) > 0) &&
        r.approvalStatus === "PENDING_APPROVAL"
    ).length;
    const enabledAutomations = automations.filter((a) => a.enabled).length;
    const totalPoValue = currentRuns.reduce((sum, r) => sum + r.poGrandTotal, 0);
    const totalInvValue = currentRuns.reduce((sum, r) => sum + r.invoiceGrandTotal, 0);
    const totalVariance = currentRuns.reduce((sum, r) => sum + Math.abs(r.totalVariance), 0);

    return {
      totalRuns: currentRuns.length,
      matched,
      needsReview,
      mismatched,
      processingDocs,
      failedDocs,
      openExceptions,
      enabledAutomations,
      totalPoValue,
      totalInvValue,
      totalVariance,
    };
  }, [windowStats, automations]);

  const handleRefreshAll = async () => {
    await Promise.all([
      overviewQuery.refetch(),
      runsQuery.refetch(),
      docsQuery.refetch(),
      autosQuery.refetch(),
      integrationsQuery.refetch(),
      auditsQuery.refetch(),
    ]);
    setActionToast("Operations data refreshed.");
  };

  const exportOverviewCsv = () => {
    if (runsQuery.isError) {
      setActionToast("Unable to export while reconciliation data failed to load.");
      return;
    }
    if (windowStats.currentRuns.length === 0) {
      setActionToast("No reconciliation runs available to export for this date range.");
      return;
    }
    const rows = [
      [
        "Run ID",
        "Purchase Order",
        "Invoice",
        "Currency",
        "PO Total",
        "Invoice Total",
        "Variance",
        "Outcome",
        "Approval Status",
        "Date",
      ],
      ...windowStats.currentRuns.map((r) => [
        r.id,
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
    const csv = rows
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ratvic-operations-${range}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setActionToast(`Exported ${windowStats.currentRuns.length} reconciliation run(s).`);
  };

  const firstName = user?.fullName?.trim().split(/\s+/)[0] || "Team";

  const formatPeriodDelta = (currentCount: number, prevCount: number): string | undefined => {
    if (range === "all" || prevCount === 0) return undefined;
    const diff = currentCount - prevCount;
    return `${diff >= 0 ? "+" : ""}${diff} vs prior ${range}`;
  };

  const kpiLoading =
    overviewQuery.isLoading ||
    runsQuery.isLoading ||
    docsQuery.isLoading ||
    autosQuery.isLoading;
  const kpiError =
    overviewQuery.isError || runsQuery.isError || docsQuery.isError || autosQuery.isError;
  const anyRefreshing =
    overviewQuery.isFetching ||
    runsQuery.isFetching ||
    docsQuery.isFetching ||
    autosQuery.isFetching ||
    integrationsQuery.isFetching ||
    auditsQuery.isFetching;

  const totalDocsAllTime = stats?.totalDocumentsCount ?? documents.length;
  const docsInRangeCount = windowStats.currentDocs.length;
  const docsDeltaLabel =
    formatPeriodDelta(docsInRangeCount, windowStats.prevDocsCount) ||
    (range !== "all" && totalDocsAllTime > docsInRangeCount
      ? `${totalDocsAllTime} total all-time`
      : undefined);

  const statusBreakdown = [
    { label: "Matched", count: metrics.matched, color: "bg-[#22C55E]" },
    { label: "Needs Review", count: metrics.needsReview, color: "bg-[#F59E0B]" },
    { label: "Mismatched", count: metrics.mismatched, color: "bg-[#EF4444]" },
    { label: "Processing", count: metrics.processingDocs, color: "bg-[#3B82F6]" },
    { label: "Failed", count: metrics.failedDocs, color: "bg-[#EF4444]/70" },
  ];
  const distTotal = Math.max(
    statusBreakdown.reduce((acc, s) => acc + s.count, 0),
    1
  );

  const pendingActions = useMemo(() => {
    const items: {
      id: string;
      title: string;
      subtitle: string;
      countLabel: string;
      to: string;
      tone: "warning" | "error" | "info";
      icon: typeof AlertTriangle;
    }[] = [];

    if (metrics.openExceptions > 0) {
      items.push({
        id: "act-exceptions",
        title: "Invoices needing review",
        subtitle: "Price, quantity, or tax variances require verification.",
        countLabel: `${metrics.openExceptions} open`,
        to: "/exceptions?status=OPEN",
        tone: "warning",
        icon: AlertTriangle,
      });
    }
    if (stats && stats.pendingApprovals > 0) {
      items.push({
        id: "act-approvals",
        title: "Pending reviewer approvals",
        subtitle: "Transactions waiting for authorized team sign-off.",
        countLabel: `${stats.pendingApprovals} pending`,
        to: "/approvals?status=PENDING_APPROVAL",
        tone: "warning",
        icon: CheckSquare,
      });
    }
    if (metrics.failedDocs > 0) {
      items.push({
        id: "act-failed-docs",
        title: "Failed document processing jobs",
        subtitle: "Documents requiring manual review or re-upload.",
        countLabel: `${metrics.failedDocs} failed`,
        to: "/documents",
        tone: "error",
        icon: FileText,
      });
    }
    const integrationIssues = integrations.filter((i) => i.status !== "CONNECTED").length;
    if (integrationIssues > 0) {
      items.push({
        id: "act-integrations",
        title: "Integration connection issues",
        subtitle: "Reconnect paused or failing business system connectors.",
        countLabel: `${integrationIssues} issue${integrationIssues === 1 ? "" : "s"}`,
        to: "/integrations",
        tone: "error",
        icon: Plug,
      });
    }
    return items;
  }, [metrics.openExceptions, metrics.failedDocs, stats, integrations]);

  const activityItems = useMemo(() => audits.slice(0, 6).map(formatAuditActivity), [audits]);

  const runColumns: DataColumn<ReconciliationRunRecord>[] = [
    {
      key: "id",
      header: "Run ID",
      sortValue: (r) => r.id,
      render: (r) => (
        <span className="font-mono text-[11px] text-[#94A3B8]">#{r.id.slice(0, 8)}</span>
      ),
    },
    {
      key: "invoice",
      header: "Document",
      sortValue: (r) => r.invoiceNumber,
      render: (r) => <span className="font-mono font-medium text-[#E8EDF2]">{r.invoiceNumber}</span>,
    },
    {
      key: "po",
      header: "Purchase Order",
      sortValue: (r) => r.purchaseOrderNumber,
      render: (r) => <span className="font-mono text-[#E8EDF2]">{r.purchaseOrderNumber}</span>,
    },
    {
      key: "variance",
      header: "Difference",
      sortValue: (r) => Math.abs(r.totalVariance),
      render: (r) => (
        <span className={`font-mono ${r.totalVariance === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"}`}>
          {r.currency} {Math.abs(r.totalVariance).toFixed(2)}
        </span>
      ),
    },
    {
      key: "decision",
      header: "Result",
      sortValue: (r) => r.decision,
      render: (r) => <StatusBadge status={r.decision} />,
    },
    {
      key: "status",
      header: "Status",
      sortValue: (r) => r.approvalStatus,
      render: (r) => <StatusBadge status={r.approvalStatus} />,
    },
    {
      key: "date",
      header: "Date",
      sortValue: (r) => Date.parse(r.createdAt) || 0,
      render: (r) => (
        <span className="text-[#94A3B8]">
          {new Date(r.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (r) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate(
              r.approvalStatus === "PENDING_APPROVAL"
                ? "/approvals?status=PENDING_APPROVAL"
                : "/reconciliation"
            );
          }}
          className="inline-flex items-center gap-1 rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 text-[11px] font-medium text-[#007A74] transition-colors hover:border-[#007A74]"
        >
          Review <ArrowRight className="h-3 w-3" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operations Overview"
        title={`${getGreeting()}, ${firstName}`}
        description="Live reconciliation, documents, and approvals."
        actions={
          <>
            <DateRangePicker value={range} onChange={setRange} />
            <SecondaryButton
              type="button"
              onClick={() => void handleRefreshAll()}
              className="py-2 text-xs"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${anyRefreshing ? "animate-spin" : ""}`} /> Refresh
            </SecondaryButton>
            <SecondaryButton type="button" onClick={exportOverviewCsv} className="py-2 text-xs">
              <Download className="h-3.5 w-3.5" /> Export Report
            </SecondaryButton>
            <Link to="/reconciliation">
              <PrimaryButton type="button" className="py-2 text-xs">
                Run Reconciliation <ArrowRight className="h-3.5 w-3.5" />
              </PrimaryButton>
            </Link>
          </>
        }
      />

      {actionToast && (
        <Toast variant="info" title={actionToast} onDismiss={() => setActionToast(null)} />
      )}

      {kpiLoading ? (
        <LoadingSkeleton rows={3} />
      ) : kpiError || !stats ? (
        <ErrorState
          title="Unable to load workspace metrics"
          description="There was a problem communicating with the operations API. Metrics are hidden to avoid showing inaccurate counts."
          onRetry={() => void handleRefreshAll()}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            title="Documents Processed"
            value={String(docsInRangeCount)}
            description={
              docsInRangeCount === 0
                ? "No documents uploaded in this period yet."
                : "Documents successfully received and processed."
            }
            icon={FileText}
            to={`/documents?range=${range}`}
            deltaLabel={docsDeltaLabel}
            deltaTone={docsInRangeCount > 0 ? "success" : "neutral"}
          />
          <StatCard
            title="Invoices Reconciled"
            value={String(metrics.totalRuns)}
            description={
              metrics.totalRuns === 0
                ? "No reconciliation runs completed in this period."
                : "Invoices successfully matched against purchase orders."
            }
            icon={Scale}
            to="/reconciliation"
            deltaLabel={formatPeriodDelta(windowStats.currentRuns.length, windowStats.prevRunsCount)}
            deltaTone="info"
            progressPct={
              metrics.totalRuns > 0 ? Math.round((metrics.matched / metrics.totalRuns) * 100) : undefined
            }
          />
          <StatCard
            title="Pending Exceptions"
            value={String(metrics.openExceptions)}
            description="Transactions requiring additional review."
            icon={AlertTriangle}
            to={`/exceptions?status=${metrics.openExceptions > 0 ? "OPEN" : "ALL"}`}
            accentClass={metrics.openExceptions > 0 ? "text-[#F59E0B]" : "text-[#22C55E]"}
            deltaLabel={metrics.openExceptions === 0 ? "No open exceptions" : "Action needed"}
            deltaTone={metrics.openExceptions === 0 ? "success" : "warning"}
          />
          <StatCard
            title="Pending Approvals"
            value={String(stats.pendingApprovals)}
            description="Items awaiting authorized reviewer approval."
            icon={CheckSquare}
            to={`/approvals?status=${stats.pendingApprovals > 0 ? "PENDING_APPROVAL" : "ALL"}`}
            accentClass={stats.pendingApprovals > 0 ? "text-[#F59E0B]" : "text-[#22C55E]"}
            deltaLabel={stats.pendingApprovals === 0 ? "All caught up" : "Review queue"}
            deltaTone={stats.pendingApprovals === 0 ? "success" : "warning"}
          />
          <StatCard
            title="Active Automations"
            value={
              automations.length === 0
                ? "Not configured"
                : `${metrics.enabledAutomations} / ${automations.length}`
            }
            description={
              automations.length === 0
                ? "No automated workflows set up yet. Open Automations to configure your first workflow."
                : "Automated workflows currently enabled."
            }
            icon={GitBranch}
            to="/automations"
            deltaLabel={automations.length === 0 ? "Setup available" : undefined}
            deltaTone="neutral"
            progressPct={
              automations.length > 0 && metrics.enabledAutomations > 0
                ? Math.round((metrics.enabledAutomations / automations.length) * 100)
                : undefined
            }
          />
          <StatCard
            title="Active AI Agents"
            value={String(stats.activeAgents)}
            description={
              stats.activeAgents === 0
                ? "No active AI agents enabled. Configure agents for your workspace."
                : "AI agents enabled for your organization."
            }
            icon={Bot}
            to="/agents"
            deltaLabel={stats.activeAgents === 0 ? "Not active" : undefined}
            deltaTone="neutral"
          />
        </div>
      )}

      {/* Analytics + Pending Actions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-[#007A74]">
                Reconciliation Overview
              </p>
              <h2 className="mt-1 text-base font-semibold text-[#E8EDF2]">
                Transaction Status Distribution
              </h2>
            </div>
            <Link to="/analytics" className="text-xs font-medium text-[#007A74] hover:underline">
              View Analytics &rarr;
            </Link>
          </div>

          {runsQuery.isLoading || docsQuery.isLoading ? (
            <LoadingSkeleton rows={3} />
          ) : runsQuery.isError || docsQuery.isError ? (
            <ErrorState
              description="Unable to load transaction distribution metrics."
              onRetry={() => void handleRefreshAll()}
            />
          ) : metrics.totalRuns === 0 && metrics.processingDocs === 0 && metrics.failedDocs === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#26313B] bg-[#0B0F14] px-6 py-10 text-center">
              <div className="rounded-full border border-[#26313B] bg-[#141A20] p-3">
                <Scale className="h-5 w-5 text-[#3DDC97]" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-[#E8EDF2]">
                Your reconciliation analytics will appear here
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#94A3B8]">
                Upload purchase orders and supplier invoices, then run a comparison to track match
                rates and variances across your workspace.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Link to="/reconciliation">
                  <PrimaryButton type="button" className="py-2 text-xs">
                    Run Reconciliation
                  </PrimaryButton>
                </Link>
                <Link to="/documents">
                  <SecondaryButton type="button" className="py-2 text-xs">
                    Go to Documents
                  </SecondaryButton>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#0B0F14]">
                {statusBreakdown.map((item) => {
                  const widthPct = (item.count / distTotal) * 100;
                  if (widthPct <= 0) return null;
                  return (
                    <motion.div
                      key={item.label}
                      initial={{ width: 0 }}
                      animate={{ width: `${widthPct}%` }}
                      transition={{ duration: 0.4 }}
                      className={`h-full ${item.color}`}
                      title={`${item.label}: ${item.count}`}
                    />
                  );
                })}
              </div>

              <div className="space-y-3">
                {statusBreakdown.map((item) => {
                  const pct = Math.round((item.count / distTotal) * 100);
                  return (
                    <div key={item.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#E8EDF2]">{item.label}</span>
                        <span className="font-mono text-[#94A3B8]">
                          {item.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#0B0F14]">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${pct}%` }}
                          transition={{ duration: 0.35 }}
                          className={`h-full rounded-full ${item.color}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="grid gap-3 border-t border-[#26313B] pt-4 sm:grid-cols-3 text-xs">
                <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5">
                  <p className="text-[#94A3B8]">Purchase Orders Evaluated</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#E8EDF2]">
                    {metrics.totalPoValue.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5">
                  <p className="text-[#94A3B8]">Invoices Evaluated</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#E8EDF2]">
                    {metrics.totalInvValue.toFixed(2)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5">
                  <p className="text-[#94A3B8]">Total Variance</p>
                  <p className="mt-1 font-mono text-sm font-semibold text-[#F59E0B]">
                    {metrics.totalVariance.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Dedicated Pending Actions & Recent Activity */}
        <div className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#E8EDF2]">Pending Actions</h2>
              {!runsQuery.isError && !integrationsQuery.isError && !docsQuery.isError && (
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  {pendingActions.length} item{pendingActions.length === 1 ? "" : "s"}
                </span>
              )}
            </div>

            {runsQuery.isLoading || docsQuery.isLoading || integrationsQuery.isLoading ? (
              <LoadingSkeleton rows={2} />
            ) : runsQuery.isError || docsQuery.isError || integrationsQuery.isError ? (
              <ErrorState
                description="Unable to check pending actions right now."
                onRetry={() => void handleRefreshAll()}
              />
            ) : pendingActions.length === 0 ? (
              <div className="flex items-center gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 text-xs">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
                <div>
                  <p className="font-medium text-[#E8EDF2]">You&apos;re all caught up.</p>
                  <p className="text-[#94A3B8]">No approvals or discrepancies require attention.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {pendingActions.map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.id}
                      to={act.to}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5 transition-colors hover:border-[#007A74]"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <Icon
                          className={`mt-0.5 h-4 w-4 shrink-0 ${
                            act.tone === "error" ? "text-[#EF4444]" : "text-[#F59E0B]"
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-[#E8EDF2]">{act.title}</p>
                          <p className="mt-0.5 text-[11px] text-[#94A3B8]">{act.subtitle}</p>
                        </div>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-[#007A74]">
                        {act.countLabel}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#E8EDF2]">Recent Activity</h2>
              <Link to="/audit-logs" className="text-xs font-medium text-[#007A74] hover:underline">
                View All &rarr;
              </Link>
            </div>

            {auditsQuery.isLoading ? (
              <LoadingSkeleton rows={3} />
            ) : auditsQuery.isError ? (
              <ErrorState
                description="Unable to load recent workspace activity."
                onRetry={() => void auditsQuery.refetch()}
              />
            ) : activityItems.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                Document uploads, reconciliation checks, and team approvals will appear here.
              </p>
            ) : (
              <ActivityTimeline items={activityItems} />
            )}
          </div>
        </div>
      </div>

      {/* Recent Reconciliation Runs */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#E8EDF2]">Recent Reconciliation Runs</h2>
            <p className="text-xs text-[#94A3B8]">
              Latest purchase order and invoice comparisons across your selected date range.
            </p>
          </div>
          <Link to="/reconciliation" className="text-xs font-medium text-[#3DDC97] hover:underline">
            Open Reconciliation Workspace &rarr;
          </Link>
        </div>

        {runsQuery.isLoading ? (
          <LoadingSkeleton rows={3} />
        ) : runsQuery.isError ? (
          <ErrorState
            description="Could not load reconciliation runs."
            onRetry={() => void runsQuery.refetch()}
          />
        ) : windowStats.currentRuns.length === 0 ? (
          <EmptyState
            title="Your reconciliation history will appear here"
            description="Upload documents to start your first reconciliation and track automated match outcomes."
            action={
              <Link to="/reconciliation">
                <PrimaryButton type="button" className="py-2 text-xs">
                  Run Reconciliation
                </PrimaryButton>
              </Link>
            }
          />
        ) : (
          <DataTable
            data={windowStats.currentRuns}
            columns={runColumns}
            rowKey={(r) => r.id}
            pageSize={6}
            onRowClick={(r) =>
              navigate(
                r.approvalStatus === "PENDING_APPROVAL"
                  ? "/approvals?status=PENDING_APPROVAL"
                  : "/reconciliation"
              )
            }
          />
        )}
      </div>
    </div>
  );
}
