// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  Eye,
  FileText,
  Scale,
  Trash2,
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
  SelectField,
  Tabs,
  TextInput,
  Toast,
  TwoFactorSecurityPanel,
  useSystemThemeSync,
  type ThemePreference,
} from "../../../../packages/ui/src";
import type {
  AuditLogRecord,
  OrganizationMemberItem,
  ReconciliationRunRecord,
} from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";
import {
  ConfirmationDialog,
  DataTable,
  DiscrepancyCard,
  FilterBar,
  PageHeader,
  ReconciliationSummary,
  SearchInput,
  StatCard,
  StatusBadge,
  type DataColumn,
} from "../components/ui/DashboardPrimitives";

export function ApprovalsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialFilter = searchParams.get("status") || "PENDING_APPROVAL";
  const [filter, setFilter] = useState(
    ["PENDING_APPROVAL", "APPROVED", "REJECTED", "CHANGES_REQUESTED", "ALL"].includes(initialFilter)
      ? initialFilter
      : "PENDING_APPROVAL"
  );
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [decidingRunId, setDecidingRunId] = useState<string | null>(null);
  const [inspectRun, setInspectRun] = useState<ReconciliationRunRecord | null>(null);
  const [toast, setToast] = useState<{
    variant: "success" | "error";
    title: string;
    msg?: string;
  } | null>(null);

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const canApprove = ["OWNER", "ADMIN"].includes((org?.memberRole || "").toUpperCase());

  const { data: runs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const filtered = filter === "ALL" ? runs : runs.filter((r) => r.approvalStatus === filter);

  const decide = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED" | "REQUEST_CHANGES") => {
    if (decidingRunId) return;
    const note = (notes[run.id] || "").trim();
    if (decision !== "APPROVED" && !note) {
      setToast({
        variant: "error",
        title: "Reviewer note required",
        msg: "Enter a specific reason before rejecting or requesting changes.",
      });
      return;
    }
    setDecidingRunId(run.id);
    try {
      await apiClient.app.decideApproval(
        run.id,
        decision,
        note || `Marked ${decision.toLowerCase()} by authorized reviewer`
      );
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `${run.invoiceNumber} ${decision.toLowerCase().replace(/_/g, " ")}`,
        msg: "Decision saved and recorded in the workspace audit log.",
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: "Approval update failed",
        msg: err instanceof ApiError ? err.message : "Could not record approval decision.",
      });
    } finally {
      setDecidingRunId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="FINANCIAL APPROVALS"
        title="Approvals"
        description="Authorize or reject invoices flagged for price, quantity, or tax review before payment release."
      />
      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          description={toast.msg}
          onDismiss={() => setToast(null)}
        />
      )}

      <Tabs
        items={[
          {
            id: "PENDING_APPROVAL",
            label: `Needs Review (${runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length})`,
          },
          {
            id: "APPROVED",
            label: `Approved (${runs.filter((r) => r.approvalStatus === "APPROVED").length})`,
          },
          {
            id: "REJECTED",
            label: `Rejected (${runs.filter((r) => r.approvalStatus === "REJECTED").length})`,
          },
          {
            id: "CHANGES_REQUESTED",
            label: `Changes Req (${runs.filter((r) => r.approvalStatus === "CHANGES_REQUESTED").length})`,
          },
          { id: "ALL", label: "All Decisions" },
        ]}
        activeId={filter}
        onChange={setFilter}
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Could not load approvals queue." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="You're all caught up."
          description="No approvals currently require your attention."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((run) => (
            <div
              key={run.id}
              className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-semibold text-[#E8EDF2]">
                    {run.purchaseOrderNumber} {run.goodsReceiptNumber ? `→ ${run.goodsReceiptNumber}` : ""} / {run.invoiceNumber}
                  </span>
                  {run.reconciliationStatus && <StatusBadge status={run.reconciliationStatus} />}
                  <StatusBadge status={run.approvalStatus} />
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs text-[#F59E0B]">
                    Difference: {run.currency} {Math.abs(run.totalVariance).toFixed(2)}
                  </span>
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    onClick={() => setInspectRun(run)}
                  >
                    <Eye className="h-3.5 w-3.5" /> Inspect Line Diffs
                  </SecondaryButton>
                </div>
              </div>

              {run.exceptions.length > 0 && (
                <div className="rounded border border-[#F59E0B]/40 bg-[#0B0F14] p-3 text-xs text-[#E8EDF2]">
                  {run.exceptions.map((ex, idx) => (
                    <p key={idx}>• {ex}</p>
                  ))}
                </div>
              )}

              {run.approvalStatus === "PENDING_APPROVAL" ? (
                canApprove ? (
                  <div className="flex flex-wrap gap-3 pt-1">
                    <input
                      aria-label={`Reviewer note for ${run.invoiceNumber}`}
                      value={notes[run.id] || ""}
                      onChange={(e) => setNotes((p) => ({ ...p, [run.id]: e.target.value }))}
                      placeholder="Add reviewer approval or rejection note..."
                      className="min-w-[220px] flex-1 rounded border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
                    />
                    <button
                      type="button"
                      disabled={decidingRunId === run.id}
                      onClick={() => void decide(run, "APPROVED")}
                      className="inline-flex items-center gap-1.5 rounded border border-[#22C55E] bg-[#22C55E]/15 px-3 py-1.5 text-xs font-medium text-[#22C55E] hover:bg-[#22C55E]/25 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> {decidingRunId === run.id ? "Saving..." : "Approve"}
                    </button>
                    <button
                      type="button"
                      disabled={decidingRunId === run.id}
                      onClick={() => void decide(run, "REQUEST_CHANGES")}
                      className="inline-flex items-center gap-1.5 rounded border border-[#F59E0B] bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-medium text-[#F59E0B] hover:bg-[#F59E0B]/25 disabled:opacity-50"
                    >
                      Request Changes
                    </button>
                    <button
                      type="button"
                      disabled={decidingRunId === run.id}
                      onClick={() => void decide(run, "REJECTED")}
                      className="inline-flex items-center gap-1.5 rounded border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/25 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                ) : (
                  <p className="text-xs text-[#94A3B8]">
                    Only workspace Owners or Admins can authorize or reject pending approvals.
                  </p>
                )
              ) : (
                <div className="space-y-1 text-xs text-[#94A3B8]">
                  {run.reviewedByEmail && (
                    <p>
                      Reviewed by <span className="font-medium text-[#E8EDF2]">{run.reviewedByEmail}</span>
                      {run.reviewNotes ? ` — ${run.reviewNotes}` : ""}
                    </p>
                  )}
                  {run.requestedChangesNote && (
                    <p className="text-[#F59E0B]">Requested changes: {run.requestedChangesNote}</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={inspectRun !== null}
        title={inspectRun ? `Line Comparison: ${inspectRun.invoiceNumber}` : "Line Comparison"}
        onClose={() => setInspectRun(null)}
      >
        {inspectRun && (
          <div className="space-y-4">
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
            {inspectRun.lineComparisons.map((lc, i) => (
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
            ))}
          </div>
        )}
      </Drawer>
    </div>
  );
}

export function AnalyticsPage() {
  const [days, setDays] = useState<number>(30);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);
  const { data: analytics, isLoading, error, refetch } = useQuery({
    queryKey: ["app", "analytics", days, fromDate, toDate],
    placeholderData: (prev) => prev,
    queryFn: () =>
      apiClient.app.getAnalytics(
        fromDate && toDate ? { from: fromDate, to: toDate } : { days }
      ),
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  if (error || !analytics) {
    return (
      <ErrorState
        description="Could not load workspace analytics."
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="INSIGHTS"
        title="Analytics"
        description="Live reconciliation match rates, financial volume, and operational throughput for your organization."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {[7, 30, 90, 365].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setFromDate("");
                  setToDate("");
                  setDays(d);
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  !fromDate && days === d
                    ? "border-[#007A74] bg-[#007A74]/15 text-[#3DDC97]"
                    : "border-[#26313B] bg-[#141A20] text-[#94A3B8]"
                }`}
              >
                {d === 365 ? "12M" : `${d}D`}
              </button>
            ))}
            <input
              aria-label="Analytics start date"
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-[#26313B] bg-[#141A20] px-2 py-1 text-xs text-[#E8EDF2]"
            />
            <input
              aria-label="Analytics end date"
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-[#26313B] bg-[#141A20] px-2 py-1 text-xs text-[#E8EDF2]"
            />
            <SecondaryButton
              type="button"
              className="py-1.5 text-xs"
              onClick={() => {
                setExportError(null);
                const sp = new URLSearchParams();
                if (fromDate && toDate) {
                  sp.set("from", fromDate);
                  sp.set("to", toDate);
                } else if (days > 0) {
                  sp.set("days", String(days));
                }
                const qs = sp.toString();
                void apiClient
                  .downloadFile(`/api/v1/app/analytics/export${qs ? `?${qs}` : ""}`, "ratvic-analytics.csv")
                  .catch((err) => {
                    setExportError(err instanceof ApiError ? err.message : "Could not export analytics CSV.");
                  });
              }}
            >
              Export CSV
            </SecondaryButton>
          </div>
        }
      />

      {exportError && <Toast variant="error" title={exportError} onDismiss={() => setExportError(null)} />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Invoices Reconciled"
          value={String(analytics.totalRuns)}
          description="Total purchase order and invoice comparisons completed."
          icon={Scale}
        />
        <StatCard
          title="Straight-Through Match Rate"
          value={`${analytics.autoClearanceRatePct}%`}
          description={`${analytics.autoClearedRuns} invoices matched without exceptions.`}
          icon={CheckCircle2}
          progressPct={analytics.autoClearanceRatePct}
        />
        <StatCard
          title="Purchase Order Volume"
          value={analytics.totalReconciledPoValue.toFixed(2)}
          description="Cumulative PO value evaluated in workspace."
          icon={FileText}
        />
        <StatCard
          title="Flagged Discrepancy Value"
          value={analytics.totalAbsoluteVariance.toFixed(2)}
          description={`${analytics.pendingApprovals} items awaiting reviewer decision.`}
          icon={Activity}
          accentClass="text-[#F59E0B]"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 space-y-4 text-xs">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">Reconciliation Outcome Breakdown</h2>
          <div className="space-y-3">
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Matched Automatically</span>
              <span className="font-mono font-medium text-[#22C55E]">{analytics.autoClearedRuns}</span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Reviewer Approved</span>
              <span className="font-mono font-medium text-[#E8EDF2]">{analytics.approvedRuns}</span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Pending Review</span>
              <span className="font-mono font-medium text-[#F59E0B]">{analytics.pendingApprovals}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Rejected / Mismatched</span>
              <span className="font-mono font-medium text-[#EF4444]">{analytics.rejectedRuns}</span>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 space-y-4 text-xs">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">Workspace Utilization</h2>
          <div className="space-y-3">
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Documents Stored ({analytics.verifiedDocumentsCount ?? 0} verified)</span>
              <span className="font-mono font-medium text-[#E8EDF2]">
                {analytics.documentsCount} ({analytics.purchaseOrdersCount ?? 0} PO / {analytics.goodsReceiptsCount ?? 0} GRN)
              </span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Active AI Agents</span>
              <span className="font-mono font-medium text-[#3DDC97]">{analytics.activeAgentsCount}</span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Enabled Automations / Connected Integrations</span>
              <span className="font-mono font-medium text-[#E8EDF2]">
                {analytics.enabledAutomationsCount} / {analytics.connectedIntegrationsCount ?? 0}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Total Invoice Volume Audited</span>
              <span className="font-mono font-medium text-[#E8EDF2]">
                {analytics.totalReconciledInvoiceValue.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AuditLogsPage() {
  const [search, setSearch] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("ALL");
  const [selectedLog, setSelectedLog] = useState<AuditLogRecord | null>(null);

  const { data: logs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "audit-logs"],
    queryFn: apiClient.app.getAuditLogs,
  });

  const filtered = logs.filter((l) => {
    const matchesOutcome = outcomeFilter === "ALL" || l.outcome === outcomeFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      l.eventType.toLowerCase().includes(q) ||
      (l.resourceType || "").toLowerCase().includes(q) ||
      l.outcome.toLowerCase().includes(q);
    return matchesOutcome && matchesSearch;
  });

  const columns: DataColumn<AuditLogRecord>[] = [
    {
      key: "event",
      header: "Activity Event",
      sortValue: (l) => l.eventType,
      render: (l) => (
        <span className="font-medium text-[#E8EDF2]">
          {l.eventType
            .toLowerCase()
            .replace(/_/g, " ")
            .replace(/\b\w/g, (c) => c.toUpperCase())}
        </span>
      ),
    },
    {
      key: "resource",
      header: "Record Type",
      sortValue: (l) => l.resourceType || "",
      render: (l) => <span className="font-mono text-[#94A3B8]">{l.resourceType || "Workspace"}</span>,
    },
    {
      key: "outcome",
      header: "Status",
      sortValue: (l) => l.outcome,
      render: (l) => <StatusBadge status={l.outcome} />,
    },
    {
      key: "timestamp",
      header: "Date & Time",
      sortValue: (l) => Date.parse(l.createdAt) || 0,
      render: (l) => (
        <span className="font-mono text-[#94A3B8]">{new Date(l.createdAt).toLocaleString()}</span>
      ),
    },
    {
      key: "action",
      header: "Details",
      align: "right",
      render: (l) => (
        <button
          type="button"
          onClick={() => setSelectedLog(l)}
          className="rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
        >
          Inspect
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="INSIGHTS"
        title="Audit Logs"
        description="Complete chronological log of document updates, approvals, agent actions, and access changes."
      />

      <FilterBar
        rightSlot={
          <select
            aria-label="Filter by outcome"
            value={outcomeFilter}
            onChange={(e) => setOutcomeFilter(e.target.value)}
            className="rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
          >
            <option value="ALL">All Statuses</option>
            <option value="SUCCESS">Completed</option>
            <option value="HOLD_FOR_HUMAN_APPROVAL">Needs Review</option>
            <option value="AUTO_APPROVE">Matched</option>
          </select>
        }
      >
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Search events, records, or status..."
          className="w-full sm:w-72"
        />
      </FilterBar>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Could not load workspace audit logs." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No audit events found" description="Try clearing the search filter." />
      ) : (
        <DataTable data={filtered} columns={columns} rowKey={(l) => l.id} pageSize={10} />
      )}

      <Drawer
        open={selectedLog !== null}
        title={selectedLog ? selectedLog.eventType.replace(/_/g, " ") : "Audit Entry"}
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog && (
          <div className="space-y-3 text-xs">
            <div className="rounded overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <p className="text-[#94A3B8]">
                Record: <span className="text-[#E8EDF2]">{selectedLog.resourceType || "Workspace"}</span>
              </p>
              <p className="text-[#94A3B8]">
                Timestamp:{" "}
                <span className="text-[#E8EDF2]">
                  {new Date(selectedLog.createdAt).toLocaleString()}
                </span>
              </p>
              <div className="flex items-center gap-2">
                <span className="text-[#94A3B8]">Status:</span>
                <StatusBadge status={selectedLog.outcome} />
              </div>
            </div>
            <pre className="overflow-x-auto rounded overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 font-mono text-xs text-[#3DDC97]">
              {JSON.stringify(selectedLog, null, 2)}
            </pre>
          </div>
        )}
      </Drawer>
    </div>
  );
}

export function OrganizationSettingsPage() {
  const qc = useQueryClient();
  const { preference, effectiveTheme, setPreference } = useSystemThemeSync();
  const { data: org, isLoading, error, refetch } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const canManageOrgRole = Boolean(org && ["OWNER", "ADMIN"].includes((org.memberRole || "").toUpperCase()));
  const [usageFrom, setUsageFrom] = useState("");
  const [usageTo, setUsageTo] = useState("");
  const [usagePage, setUsagePage] = useState(0);
  const { data: account } = useQuery({ queryKey: ["auth", "me"], queryFn: apiClient.getMe });
  const { data: aiSettings, refetch: refetchAiSettings } = useQuery({
    queryKey: ["app", "ai-settings"],
    queryFn: apiClient.app.getAiSettings,
    enabled: canManageOrgRole,
  });
  const { data: aiPolicy, refetch: refetchAiPolicy } = useQuery({
    queryKey: ["app", "ai-policy"],
    queryFn: apiClient.app.getAiGatewayPolicy,
    enabled: canManageOrgRole,
  });
  const { data: aiUsage, refetch: refetchAiUsage } = useQuery({
    queryKey: ["app", "ai-usage", usageFrom, usageTo, usagePage],
    queryFn: () =>
      apiClient.app.getAiUsage({
        from: usageFrom || undefined,
        to: usageTo || undefined,
        page: usagePage,
        size: 10,
      }),
    enabled: canManageOrgRole,
  });
  const { data: sessions = [] } = useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: apiClient.getSessions,
  });
  const { data: sessionSummary } = useQuery({
    queryKey: ["auth", "sessions-summary"],
    queryFn: apiClient.getSessionsSummary,
  });

  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [country, setCountry] = useState("");
  const [website, setWebsite] = useState("");
  const [primaryContact, setPrimaryContact] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [gstin, setGstin] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("INR");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [confirmOverwriteOpen, setConfirmOverwriteOpen] = useState(false);
  const [savingOrg, setSavingOrg] = useState(false);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveConfirmInput, setArchiveConfirmInput] = useState("");
  const [archivingOrg, setArchivingOrg] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [sessionConfirmTarget, setSessionConfirmTarget] = useState<
    null | { mode: "OTHER" } | { mode: "ALL" } | { mode: "SINGLE"; id: string; label: string }
  >(null);
  const [sessionActionPending, setSessionActionPending] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const [provider, setProvider] = useState<"" | "OPENAI" | "GEMINI" | "ANTHROPIC" | "OPENAI_COMPATIBLE">("");
  const [model, setModel] = useState("");
  const [customEndpoint, setCustomEndpoint] = useState("");
  const [allowedFallbacks, setAllowedFallbacks] = useState<string[]>([]);
  const [isDefaultCred, setIsDefaultCred] = useState(true);
  const [apiKey, setApiKey] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [removingKey, setRemovingKey] = useState(false);
  const [confirmDeleteAiKey, setConfirmDeleteAiKey] = useState(false);
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [routingMode, setRoutingMode] = useState<"DIRECT" | "LITELLM_PROXY">("DIRECT");
  const [preferredModel, setPreferredModel] = useState("");
  const [fallbackModel, setFallbackModel] = useState("");
  const [dailyBudgetUsd, setDailyBudgetUsd] = useState("25");
  const [maxRequestsPerMinute, setMaxRequestsPerMinute] = useState("30");
  const [allowFallbackModels, setAllowFallbackModels] = useState(true);
  const [redactPiiInTraces, setRedactPiiInTraces] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  useEffect(() => {
    if (org) {
      setName(org.name || "");
      setIndustry(org.industry || "");
      setCompanySize(org.companySize || "");
      setCountry(org.country || "");
      setWebsite(org.website || "");
      setPrimaryContact(org.primaryContact || "");
      setBusinessEmail(org.businessEmail || "");
      setGstin(org.gstin || "");
      setBillingAddress(org.billingAddress || "");
      setDefaultCurrency(org.defaultCurrency || "INR");
      setTimezone(org.timezone || "Asia/Kolkata");
    }
  }, [org]);

  useEffect(() => {
    if (account) {
      setProfileName(account.fullName || "");
      setJobTitle(account.jobTitle || "");
      setAvatarUrl(account.avatarUrl || "");
      setAvatarImgFailed(false);
    }
  }, [account]);
  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) {
        URL.revokeObjectURL(avatarPreviewUrl);
      }
    };
  }, [avatarPreviewUrl]);
  useEffect(() => {
    if (!aiSettings) return;
    if (aiSettings.configured && aiSettings.provider) {
      setProvider(aiSettings.provider as "OPENAI" | "GEMINI" | "ANTHROPIC" | "OPENAI_COMPATIBLE");
      setModel(String(aiSettings.model || ""));
      setCustomEndpoint(String(aiSettings.customEndpoint || ""));
      setAllowedFallbacks(
        Array.isArray(aiSettings.allowedFallbackProviders)
          ? aiSettings.allowedFallbackProviders.map(String)
          : []
      );
      setIsDefaultCred(aiSettings.isDefault !== false);
    } else if (!aiSettings.configured) {
      setProvider("");
      setModel("");
      setCustomEndpoint("");
      setAllowedFallbacks([]);
      setIsDefaultCred(true);
    }
  }, [aiSettings]);

  useEffect(() => {
    if (aiPolicy) {
      setRoutingMode(aiPolicy.routingMode === "LITELLM_PROXY" ? "LITELLM_PROXY" : "DIRECT");
      setPreferredModel(String(aiPolicy.preferredModel || ""));
      setFallbackModel(String(aiPolicy.fallbackModel || ""));
      setDailyBudgetUsd(String(aiPolicy.dailyBudgetUsd ?? 25));
      setMaxRequestsPerMinute(String(aiPolicy.maxRequestsPerMinute ?? 30));
      setAllowFallbackModels(aiPolicy.allowFallbackModels !== false);
      setRedactPiiInTraces(aiPolicy.redactPiiInTraces !== false);
    }
  }, [aiPolicy]);

  if (isLoading) return <LoadingSkeleton rows={3} />;
  if (error || !org) {
    return (
      <ErrorState description="Failed to load organization settings." onRetry={() => void refetch()} />
    );
  }

  const canManageOrg = ["OWNER", "ADMIN"].includes((org.memberRole || "").toUpperCase());

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Organization Settings"
        description="Manage workspace and personal profiles, AI credentials, appearance and active sessions."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="min-w-0 space-y-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#E8EDF2]">Workspace Profile</h2>
            {org.profileCompletionPct != null && (
              <p className="mt-1 text-[11px] text-[#94A3B8]">
                Profile completeness: <span className="font-mono text-[#3DDC97]">{org.profileCompletionPct}%</span>
                {org.missingProfileFields && org.missingProfileFields.length > 0
                  ? ` · Missing: ${org.missingProfileFields.join(", ")}`
                  : ""}
              </p>
            )}
          </div>
          <span className="font-mono text-[11px] text-[#3DDC97]">Role: {org.memberRole}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="org-name" label="Workspace Name *" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-size" label="Company Size" value={companySize} onChange={(e) => setCompanySize(e.target.value)} placeholder="e.g. 51-200" disabled={!canManageOrg} />
          <TextInput id="org-country" label="Country *" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. India" disabled={!canManageOrg} />
          <TextInput id="org-website" label="Company Website" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Optional HTTPS website URL" disabled={!canManageOrg} />
          <TextInput id="org-contact" label="Primary Contact *" value={primaryContact} onChange={(e) => setPrimaryContact(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-business-email" label="Business Email *" type="email" value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-gstin" label="GSTIN / Tax ID *" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="15-character GSTIN" maxLength={15} disabled={!canManageOrg} />
          <SelectField id="org-ccy" label="Default Currency" value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value)} disabled={!canManageOrg}>
            <option value="INR">INR — Indian Rupee</option>
            <option value="USD">USD — US Dollar</option>
            <option value="EUR">EUR — Euro</option>
            <option value="GBP">GBP — British Pound</option>
            <option value="AED">AED — UAE Dirham</option>
          </SelectField>
          <SelectField id="org-tz" label="Workspace Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} disabled={!canManageOrg}>
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="UTC">UTC</option>
            <option value="America/New_York">America/New_York</option>
            <option value="Europe/London">Europe/London</option>
            <option value="Asia/Singapore">Asia/Singapore</option>
          </SelectField>
          <label className="block text-xs text-[#94A3B8] sm:col-span-2">Billing Address *<textarea value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} maxLength={1000} rows={3} disabled={!canManageOrg} className="mt-1 min-h-24 w-full rounded border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] disabled:opacity-60" placeholder="Registered legal billing address" /></label>
        </div>
        {canManageOrg ? (
          <PrimaryButton
            type="button"
            className="py-2 text-xs"
            disabled={savingOrg}
            onClick={async () => {
              if (savingOrg) return;
              const hasExistingProfile = Boolean(org.businessEmail || org.gstin || org.billingAddress);
              if (hasExistingProfile) {
                setConfirmOverwriteOpen(true);
                return;
              }
              setSavingOrg(true);
              try {
                await apiClient.app.updateOrganization({ name, industry, companySize, country, website, primaryContact, businessEmail, gstin, billingAddress, defaultCurrency, timezone });
                await qc.invalidateQueries({ queryKey: ["app"] });
                setToast({ variant: "success", title: "Organization settings updated." });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Permission denied or save failed.",
                });
              } finally {
                setSavingOrg(false);
              }
            }}
          >
            {savingOrg ? "Saving..." : "Save Workspace Settings"}
          </PrimaryButton>
        ) : (
          <p className="text-xs text-[#94A3B8]">
            Only workspace owners or admins can modify organization profile settings.
          </p>
        )}
      </div>

      <ConfirmationDialog
        open={confirmOverwriteOpen}
        title="Confirm Organization Profile Update"
        description="Saving changes updates your saved tax, billing, currency, and timezone metadata and records a workspace audit entry."
        confirmLabel={savingOrg ? "Saving..." : "Confirm Save"}
        onConfirm={async () => {
          if (savingOrg) return;
          setSavingOrg(true);
          try {
            await apiClient.app.updateOrganization({ name, industry, companySize, country, website, primaryContact, businessEmail, gstin, billingAddress, defaultCurrency, timezone });
            setConfirmOverwriteOpen(false);
            await qc.invalidateQueries({ queryKey: ["app"] });
            setToast({ variant: "success", title: "Organization settings updated." });
          } catch (err) {
            setToast({
              variant: "error",
              title: err instanceof ApiError ? err.message : "Permission denied or save failed.",
            });
          } finally {
            setSavingOrg(false);
          }
        }}
        onCancel={() => {
          if (!savingOrg) setConfirmOverwriteOpen(false);
        }}
      />

      {canManageOrg && (org.memberRole || "").toUpperCase() === "OWNER" && (
        <section className="space-y-3 rounded-md border border-red-900/60 bg-[#141A20] p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-red-300">Archive Workspace</h2>
          <p className="text-xs text-[#94A3B8]">Archiving disables workspace access while preserving all documents, reconciliation ledgers, and audit history cleanly.</p>
          <SecondaryButton
            type="button"
            className="py-2 text-xs border-red-900 text-red-300"
            onClick={() => {
              setArchiveConfirmInput("");
              setArchiveModalOpen(true);
            }}
          >
            Archive Workspace
          </SecondaryButton>
          <Modal
            open={archiveModalOpen}
            title="Confirm Workspace Archival"
            onClose={() => {
              if (!archivingOrg) setArchiveModalOpen(false);
            }}
          >
            <div className="space-y-4 text-xs text-[#94A3B8]">
              <p>
                Type the exact workspace name <strong className="text-[#E8EDF2]">{org.name}</strong> to archive this organization.
                You must belong to another active workspace.
              </p>
              <TextInput
                id="archive-confirm-name"
                label="Workspace Name Confirmation"
                value={archiveConfirmInput}
                onChange={(e) => setArchiveConfirmInput(e.target.value)}
                placeholder={org.name}
              />
              <div className="flex justify-end gap-2">
                <SecondaryButton type="button" disabled={archivingOrg} onClick={() => setArchiveModalOpen(false)}>Cancel</SecondaryButton>
                <PrimaryButton
                  type="button"
                  disabled={archivingOrg || archiveConfirmInput.trim() !== org.name.trim()}
                  onClick={async () => {
                    if (archivingOrg) return;
                    setArchivingOrg(true);
                    try {
                      await apiClient.app.archiveOrganization(archiveConfirmInput.trim());
                      setArchiveModalOpen(false);
                      await qc.invalidateQueries({ queryKey: ["app"] });
                      setToast({ variant: "success", title: "Workspace archived. Switch to another active workspace." });
                    } catch (err) {
                      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Workspace archive failed." });
                    } finally {
                      setArchivingOrg(false);
                    }
                  }}
                >
                  {archivingOrg ? "Archiving..." : "Confirm Archive"}
                </PrimaryButton>
              </div>
            </div>
          </Modal>
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="min-w-0 space-y-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
          <div className="border-b border-[#26313B] pb-3"><h2 className="text-sm font-semibold text-[#E8EDF2]">Personal Account Profile</h2><p className="mt-1 text-xs text-[#94A3B8]">Edit your profile details. Login email is permanently read-only.</p></div>
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5">
            {(() => {
              const effectiveAvatar = avatarPreviewUrl || (avatarUrl && (avatarUrl.startsWith("https://") || avatarUrl.startsWith("/api/v1/auth/avatar/")) ? avatarUrl : "");
              const initials = (profileName || account?.fullName || "U")
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .slice(0, 2)
                .map((p) => p[0]?.toUpperCase() || "")
                .join("") || "U";
              if (effectiveAvatar && !avatarImgFailed) {
                return (
                  <img
                    src={effectiveAvatar}
                    alt={`${profileName || account?.fullName || "User"} avatar preview`}
                    onError={() => setAvatarImgFailed(true)}
                    className="h-14 w-14 shrink-0 rounded-full border border-[#26313B] object-cover"
                  />
                );
              }
              return (
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#007A74] text-sm font-semibold text-white">
                  {initials}
                </div>
              );
            })()}
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="text-xs font-medium text-[#E8EDF2]">Profile Photo</p>
              <p className="text-[11px] text-[#94A3B8]">PNG, JPEG, or WEBP up to 2 MB. Stored securely per account.</p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="Upload profile photo"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
                      setToast({ variant: "error", title: "Only PNG, JPEG, and WEBP images are allowed." });
                      return;
                    }
                    if (file.size > 2 * 1024 * 1024) {
                      setToast({ variant: "error", title: "Profile image must be 2 MB or smaller." });
                      return;
                    }
                    const objectUrl = URL.createObjectURL(file);
                    setAvatarPreviewUrl(objectUrl);
                    setAvatarImgFailed(false);
                    setUploadingAvatar(true);
                    try {
                      const updated = await apiClient.uploadAvatar(file);
                      setAvatarUrl(updated.avatarUrl || "");
                      await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                      setToast({ variant: "success", title: "Profile photo uploaded." });
                    } catch (err) {
                      setToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Could not upload profile photo.",
                      });
                    } finally {
                      setUploadingAvatar(false);
                      setAvatarPreviewUrl(null);
                    }
                  }}
                />
                <SecondaryButton
                  type="button"
                  className="py-1.5 px-3 text-xs"
                  disabled={uploadingAvatar || removingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                >
                  {uploadingAvatar ? "Uploading..." : avatarUrl ? "Replace Photo" : "Upload Photo"}
                </SecondaryButton>
                {avatarUrl && (
                  <SecondaryButton
                    type="button"
                    className="py-1.5 px-3 text-xs text-[#EF4444] hover:border-[#EF4444]/60"
                    disabled={uploadingAvatar || removingAvatar}
                    onClick={async () => {
                      setRemovingAvatar(true);
                      try {
                        await apiClient.deleteAvatar();
                        setAvatarUrl("");
                        setAvatarImgFailed(false);
                        await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                        setToast({ variant: "success", title: "Profile photo removed." });
                      } catch (err) {
                        setToast({
                          variant: "error",
                          title: err instanceof ApiError ? err.message : "Could not remove profile photo.",
                        });
                      } finally {
                        setRemovingAvatar(false);
                      }
                    }}
                  >
                    {removingAvatar ? "Removing..." : "Remove"}
                  </SecondaryButton>
                )}
              </div>
            </div>
          </div>
          <TextInput id="account-email-readonly" label="Login Email (cannot be changed)" value={account?.email || ""} disabled />
          <TextInput id="account-full-name" label="Full Name" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
          <TextInput id="account-job-title" label="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          <TextInput
            id="account-avatar"
            label="Profile Photo URL (Optional HTTPS override)"
            value={avatarUrl.startsWith("/api/v1/auth/avatar/") ? "" : avatarUrl}
            onChange={(e) => {
              setAvatarImgFailed(false);
              setAvatarUrl(e.target.value);
            }}
            placeholder={avatarUrl.startsWith("/api/v1/auth/avatar/") ? "Using uploaded account photo (paste HTTPS URL to override)" : "https://..."}
          />
          <PrimaryButton
            type="button"
            className="py-2 text-xs"
            disabled={savingProfile || !profileName.trim() || uploadingAvatar || removingAvatar}
            onClick={async () => {
              if (savingProfile) return;
              setSavingProfile(true);
              try {
                await apiClient.updateMe({ fullName: profileName.trim(), jobTitle, avatarUrl });
                await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                setToast({ variant: "success", title: "Profile updated. Email remains unchanged." });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Profile update failed." });
              } finally {
                setSavingProfile(false);
              }
            }}
          >
            {savingProfile ? "Saving Profile..." : "Save Personal Profile"}
          </PrimaryButton>
        </section>
        <section className="min-w-0 space-y-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
          <div className="border-b border-[#26313B] pb-3">
            <h2 className="text-sm font-semibold text-[#E8EDF2]">AI Provider Credentials &amp; Gateway Policy (BYOK)</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">Workspace Owner/Admin only. Plaintext keys are encrypted at rest and never returned after saving.</p>
          </div>
          {canManageOrg ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-[#94A3B8]">Provider
                <select
                  value={provider}
                  onChange={(e) => {
                    const next = e.target.value as typeof provider;
                    setProvider(next);
                    const defaults = (aiSettings?.defaultModels as Record<string, string> | undefined) || {};
                    if (next && defaults[next]) {
                      setModel(defaults[next]);
                    } else if (!model.trim()) {
                      if (next === "OPENAI") setModel("gpt-4o-mini");
                      else if (next === "GEMINI") setModel("gemini-2.5-flash");
                      else if (next === "ANTHROPIC") setModel("claude-3-7-sonnet-latest");
                    }
                  }}
                  className="mt-1 min-h-10 w-full rounded border border-[#26313B] bg-[#0B0F14] px-3 text-sm text-[#E8EDF2]"
                >
                  <option value="">Select provider...</option>
                  <option value="OPENAI">OpenAI</option>
                  <option value="GEMINI">Google Gemini</option>
                  <option value="ANTHROPIC">Anthropic</option>
                  <option value="OPENAI_COMPATIBLE">OpenAI-Compatible Endpoint</option>
                </select>
              </label>
              <TextInput
                id="byok-model"
                label="Model ID"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="Select provider or enter supported model ID"
              />
            </div>
            {provider === "OPENAI_COMPATIBLE" && (
              <TextInput
                id="byok-endpoint"
                label="Custom HTTPS Endpoint *"
                value={customEndpoint}
                onChange={(e) => setCustomEndpoint(e.target.value)}
                placeholder="https://api.example.com/v1"
              />
            )}
            <TextInput
              id="byok-key"
              label="API Key"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder={aiSettings?.configured ? "Enter a new key to rotate (leave blank to keep)" : "Paste provider API key"}
            />
            <div className="space-y-2 rounded border border-[#26313B] bg-[#0B0F14] p-3 text-xs">
              <label className="flex items-center gap-2 text-[#E8EDF2]">
                <input type="checkbox" checked={isDefaultCred} onChange={(e) => setIsDefaultCred(e.target.checked)} />
                Set as default organization provider
              </label>
              <div>
                <p className="text-[11px] text-[#94A3B8]">Allowed fallback providers (optional)</p>
                <div className="mt-1.5 flex flex-wrap gap-3">
                  {["OPENAI", "GEMINI", "ANTHROPIC", "OPENAI_COMPATIBLE"]
                    .filter((p) => p !== provider)
                    .map((fb) => (
                      <label key={fb} className="flex items-center gap-1.5 text-[11px] text-[#E8EDF2]">
                        <input
                          type="checkbox"
                          checked={allowedFallbacks.includes(fb)}
                          onChange={(e) =>
                            setAllowedFallbacks((prev) =>
                              e.target.checked ? [...prev, fb] : prev.filter((x) => x !== fb)
                            )
                          }
                        />
                        {fb}
                      </label>
                    ))}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <PrimaryButton
                type="button"
                className="py-2 text-xs"
                disabled={!provider || (!apiKey.trim() && !aiSettings?.configured) || (provider === "OPENAI_COMPATIBLE" && !customEndpoint.trim()) || savingKey}
                onClick={async () => {
                  if (!provider) return;
                  setSavingKey(true);
                  try {
                    await apiClient.app.saveByok({
                      provider,
                      model: model.trim() || undefined,
                      ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {}),
                      ...(provider === "OPENAI_COMPATIBLE" ? { customEndpoint: customEndpoint.trim() } : {}),
                      allowedFallbackProviders: allowedFallbacks,
                      isDefault: isDefaultCred,
                    });
                    setApiKey("");
                    await refetchAiSettings();
                    setToast({ variant: "success", title: "Encrypted provider settings saved. Run Verify to test live reachability." });
                  } catch (err) {
                    setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Could not save provider settings." });
                  } finally {
                    setSavingKey(false);
                  }
                }}
              >
                {savingKey ? "Saving..." : aiSettings?.configured ? "Save / Update Credential" : "Save Provider Key"}
              </PrimaryButton>
              <SecondaryButton
                type="button"
                className="py-2 text-xs"
                disabled={!aiSettings?.configured || verifyingKey}
                onClick={async () => {
                  setVerifyingKey(true);
                  try {
                    await apiClient.app.verifyAiSettings();
                    await refetchAiSettings();
                    setToast({ variant: "success", title: "Provider key verified against live provider API." });
                  } catch (err) {
                    await refetchAiSettings();
                    setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Provider verification failed." });
                  } finally {
                    setVerifyingKey(false);
                  }
                }}
              >
                {verifyingKey ? "Verifying..." : "Verify Provider Key"}
              </SecondaryButton>
              <SecondaryButton
                type="button"
                className="py-2 text-xs text-[#EF4444]"
                disabled={!aiSettings?.configured || removingKey}
                onClick={() => setConfirmDeleteAiKey(true)}
              >
                {removingKey ? "Removing..." : "Remove Key"}
              </SecondaryButton>
            </div>
            {(() => {
              const credState = String(aiSettings?.connectionState || aiSettings?.status || "NOT_CONFIGURED");
              const stateColor = ["VERIFIED", "CONNECTED", "ACTIVE"].includes(credState)
                ? "text-[#3DDC97]"
                : ["VERIFICATION_FAILED", "INVALID", "EXPIRED"].includes(credState)
                  ? "text-[#EF4444]"
                  : credState === "NOT_CONFIGURED"
                    ? "text-[#94A3B8]"
                    : "text-[#F59E0B]";
              return (
                <div className="rounded border border-[#26313B] bg-[#0B0F14] p-3 text-xs space-y-1">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-medium text-[#E8EDF2]">Credential state</span>
                    <span className={`font-mono ${stateColor}`}>{credState}</span>
                  </div>
                  <p className="text-[#94A3B8]">
                    {aiSettings?.configured
                      ? `Provider: ${String(aiSettings.provider)} · Model: ${String(aiSettings.model)} · Fingerprint: ${String(aiSettings.keyFingerprint || "not available")}`
                      : "No provider credential configured yet."}
                  </p>
                  {Boolean(aiSettings?.lastVerifiedAt) && (
                    <p className="font-mono text-[11px] text-[#94A3B8]">
                      Last verified: {new Date(String(aiSettings?.lastVerifiedAt)).toLocaleString()}
                    </p>
                  )}
                  {Boolean(aiSettings?.lastVerificationError) && (
                    <p className="text-[#EF4444]">Last error: {String(aiSettings?.lastVerificationError)}</p>
                  )}
                  <p className="text-[#94A3B8]">Verification sends a minimal request to the selected provider. Keys are never returned to the browser.</p>
                </div>
              );
            })()}

            <div className="rounded border border-[#26313B] bg-[#0B0F14] p-3.5 text-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-[#E8EDF2]">AI Gateway Routing &amp; Spend Policy</span>
                <span className="font-mono text-[10px] text-[#94A3B8]">
                  LiteLLM: {aiPolicy?.liteLlmEnabled ? "ON" : "DIRECT"} · Langfuse: {aiPolicy?.langfuseEnabled ? "ON" : "OFF"}
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <SelectField id="pol-mode" label="Routing Mode" value={routingMode} onChange={(e) => setRoutingMode(e.target.value === "LITELLM_PROXY" ? "LITELLM_PROXY" : "DIRECT")}>
                  <option value="DIRECT">DIRECT (Backend HTTPS)</option>
                  <option value="LITELLM_PROXY">LITELLM_PROXY</option>
                </SelectField>
                <TextInput id="pol-pref" label="Preferred Model" value={preferredModel} onChange={(e) => setPreferredModel(e.target.value)} placeholder="Optional override" />
                <TextInput id="pol-fb" label="Fallback Model" value={fallbackModel} onChange={(e) => setFallbackModel(e.target.value)} placeholder="Optional fallback" />
                <TextInput id="pol-budget" label="Daily Spend Cap (USD)" type="number" step="0.01" value={dailyBudgetUsd} onChange={(e) => setDailyBudgetUsd(e.target.value)} />
                <TextInput id="pol-rpm" label="Max Requests / Min" type="number" value={maxRequestsPerMinute} onChange={(e) => setMaxRequestsPerMinute(e.target.value)} />
              </div>
              {policyError && (
                <p role="alert" className="rounded border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]">
                  {policyError}
                </p>
              )}
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-1.5 text-[11px] text-[#E8EDF2]">
                  <input type="checkbox" checked={allowFallbackModels} onChange={(e) => setAllowFallbackModels(e.target.checked)} />
                  Allow fallback models
                </label>
                <label className="flex items-center gap-1.5 text-[11px] text-[#E8EDF2]">
                  <input type="checkbox" checked={redactPiiInTraces} onChange={(e) => setRedactPiiInTraces(e.target.checked)} />
                  Redact PII in telemetry traces
                </label>
              </div>
              <SecondaryButton
                type="button"
                className="py-1.5 text-xs"
                disabled={savingPolicy}
                onClick={async () => {
                  const trimmedBudget = dailyBudgetUsd.trim();
                  const parsedBudget = Number(trimmedBudget);
                  if (!trimmedBudget || Number.isNaN(parsedBudget) || parsedBudget < 0) {
                    setPolicyError("Daily spend budget must be a non-negative USD number.");
                    return;
                  }
                  const trimmedRpm = maxRequestsPerMinute.trim();
                  const parsedRpm = Number(trimmedRpm);
                  if (!trimmedRpm || !Number.isInteger(parsedRpm) || parsedRpm < 1 || parsedRpm > 5000) {
                    setPolicyError("Requests per minute must be an integer between 1 and 5000.");
                    return;
                  }
                  setSavingPolicy(true);
                  setPolicyError(null);
                  try {
                    await apiClient.app.updateAiGatewayPolicy({
                      routingMode,
                      preferredModel: preferredModel.trim(),
                      fallbackModel: fallbackModel.trim(),
                      dailyBudgetUsd: parsedBudget,
                      maxRequestsPerMinute: parsedRpm,
                      allowFallbackModels,
                      redactPiiInTraces,
                    });
                    await refetchAiPolicy();
                    setToast({ variant: "success", title: "AI Gateway policy updated." });
                  } catch (err) {
                    const msg = err instanceof ApiError ? err.message : "Failed to save AI policy.";
                    setPolicyError(msg);
                    setToast({ variant: "error", title: msg });
                  } finally {
                    setSavingPolicy(false);
                  }
                }}
              >
                {savingPolicy ? "Saving Policy..." : "Save Gateway Policy"}
              </SecondaryButton>
            </div>

            <div className="rounded border border-[#26313B] bg-[#0B0F14] p-3 text-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-[#E8EDF2]">AI usage (workspace total)</span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="date"
                    aria-label="AI usage from date"
                    value={usageFrom}
                    onChange={(e) => { setUsageFrom(e.target.value); setUsagePage(0); }}
                    className="rounded border border-[#26313B] bg-[#141A20] px-2 py-1 text-[11px] text-[#E8EDF2]"
                  />
                  <input
                    type="date"
                    aria-label="AI usage to date"
                    value={usageTo}
                    onChange={(e) => { setUsageTo(e.target.value); setUsagePage(0); }}
                    className="rounded border border-[#26313B] bg-[#141A20] px-2 py-1 text-[11px] text-[#E8EDF2]"
                  />
                  <button type="button" className="text-[#3DDC97] underline" onClick={() => void refetchAiUsage()}>Refresh</button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <div><p className="text-[#94A3B8]">Requests</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.requests ?? 0}</p></div>
                <div><p className="text-[#94A3B8]">Failed</p><p className="font-mono text-[#EF4444]">{aiUsage?.totals?.failed_requests ?? 0}</p></div>
                <div><p className="text-[#94A3B8]">Input tokens</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.input_tokens ?? 0}</p></div>
                <div><p className="text-[#94A3B8]">Output tokens</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.output_tokens ?? 0}</p></div>
                <div><p className="text-[#94A3B8]">Total tokens</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.total_tokens ?? 0}</p></div>
              </div>
              {(aiUsage?.events || []).length > 0 && (
                <div className="space-y-1.5 border-t border-[#26313B] pt-2">
                  <p className="text-[11px] text-[#94A3B8]">Recent requests ({aiUsage?.totalEvents ?? aiUsage?.events?.length ?? 0} total)</p>
                  <div className="max-h-36 space-y-1 overflow-y-auto">
                    {aiUsage!.events!.map((ev, idx) => (
                      <div key={String(ev.id || idx)} className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                        <span>{String(ev.provider)}/{String(ev.model)} · {String(ev.request_status || "SUCCESS")}</span>
                        <span className="text-[#E8EDF2]">{Number(ev.total_tokens || 0)} tok · {Number(ev.latency_ms || 0)}ms</span>
                      </div>
                    ))}
                  </div>
                  {(aiUsage?.totalEvents ?? 0) > 10 && (
                    <div className="flex justify-end gap-2 pt-1">
                      <SecondaryButton type="button" className="py-1 px-2 text-[11px]" disabled={usagePage === 0} onClick={() => setUsagePage((p) => Math.max(0, p - 1))}>Prev</SecondaryButton>
                      <SecondaryButton type="button" className="py-1 px-2 text-[11px]" disabled={(usagePage + 1) * 10 >= (aiUsage?.totalEvents ?? 0)} onClick={() => setUsagePage((p) => p + 1)}>Next</SecondaryButton>
                    </div>
                  )}
                </div>
              )}
              <p className="text-[#94A3B8]">Only provider-reported token counts are summed. Requests without usage metadata are recorded but not estimated.</p>
            </div>
            <ConfirmationDialog
              open={confirmDeleteAiKey}
              danger
              title="Disconnect AI Provider Credential"
              description="Removing the saved BYOK credential disables AI completions for this workspace until another key is configured and verified."
              confirmLabel={removingKey ? "Removing..." : "Remove Key"}
              onCancel={() => { if (!removingKey) setConfirmDeleteAiKey(false); }}
              onConfirm={async () => {
                setRemovingKey(true);
                try {
                  await apiClient.app.deleteAiSettings();
                  setConfirmDeleteAiKey(false);
                  setApiKey("");
                  setProvider("");
                  setModel("");
                  setCustomEndpoint("");
                  setAllowedFallbacks([]);
                  await refetchAiSettings();
                  setToast({ variant: "success", title: "Provider key disconnected." });
                } catch (err) {
                  setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Could not remove key." });
                } finally {
                  setRemovingKey(false);
                }
              }}
            />
          </> : <p className="text-xs text-[#94A3B8]">Only workspace owners or admins can manage AI provider credentials.</p>}
        </section>
      </div>

      <section className="max-w-2xl space-y-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#E8EDF2]">Appearance</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Choose Light or Dark theme surfaces (currently {effectiveTheme}).
            </p>
          </div>
          <span className="font-mono text-[11px] uppercase text-[#3DDC97]">
            {preference}
          </span>
        </div>
        <div role="radiogroup" aria-label="Theme Preference" className="grid gap-2.5 sm:grid-cols-2">
          {(
            [
              { id: "light", label: "Light", desc: "Always light surfaces" },
              { id: "dark", label: "Dark", desc: "Always dark obsidian" },
            ] as { id: ThemePreference; label: string; desc: string }[]
          ).map((opt) => {
            const active = preference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPreference(opt.id)}
                className={`min-h-[44px] rounded border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] ${
                  active
                    ? "border-[#007A74] bg-[#007A74]/15"
                    : "border-[#26313B] bg-[#0B0F14] hover:border-[#007A74]"
                }`}
              >
                <p className="text-xs font-medium text-[#E8EDF2]">{opt.label}</p>
                <p className="mt-0.5 text-[11px] text-[#94A3B8]">{opt.desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      <TwoFactorSecurityPanel
        client={apiClient}
        onStatusChanged={() => qc.invalidateQueries({ queryKey: ["auth", "me"] })}
      />

      <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#E8EDF2]">
              Active Sessions ({sessions.length})
            </h3>
            <p className="text-xs text-[#94A3B8]">
              {sessionSummary
                ? `${sessionSummary.distinctIpCount} distinct IPs · ${sessionSummary.distinctDeviceCount} devices · ${sessionSummary.advisory}`
                : "Review devices signed in to your account and sign out inactive sessions."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <SecondaryButton
              type="button"
              className="py-2 text-xs"
              disabled={sessions.length <= 1 || sessionActionPending}
              onClick={() => setSessionConfirmTarget({ mode: "OTHER" })}
            >
              Revoke Other Sessions
            </SecondaryButton>
            <SecondaryButton
              type="button"
              className="py-2 text-xs"
              disabled={sessions.length === 0 || sessionActionPending}
              onClick={() => setSessionConfirmTarget({ mode: "ALL" })}
            >
              Revoke All Sessions
            </SecondaryButton>
          </div>
        </div>
        <div className="divide-y divide-[#26313B] overflow-hidden rounded border border-[#26313B] bg-[#0B0F14]">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
            >
              <div>
                <div className="flex items-center gap-2">
                  <p className="font-medium text-[#E8EDF2]">{s.userAgent || "Browser Session"}</p>
                  {s.current && (
                    <span className="rounded-full border border-[#3DDC97]/40 bg-[#3DDC97]/10 px-2 py-0.5 font-mono text-[10px] text-[#3DDC97]">
                      CURRENT
                    </span>
                  )}
                </div>
                <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                  IP: {s.ipAddress || "Unknown"} · Expires:{" "}
                  {new Date(s.expiresAt).toLocaleDateString()}
                </p>
              </div>
              {!s.current && (
                <button
                  type="button"
                  disabled={sessionActionPending}
                  onClick={() =>
                    setSessionConfirmTarget({
                      mode: "SINGLE",
                      id: s.id,
                      label: s.userAgent || s.ipAddress || "this device",
                    })
                  }
                  className="rounded border border-[#EF4444]/60 px-2.5 py-1 text-xs text-[#EF4444] hover:bg-[#EF4444]/10 disabled:opacity-50"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
        <ConfirmationDialog
          open={sessionConfirmTarget !== null}
          title={
            sessionConfirmTarget?.mode === "ALL"
              ? "Revoke All Active Sessions?"
              : sessionConfirmTarget?.mode === "OTHER"
                ? "Revoke Other Active Sessions?"
                : "Revoke Device Session?"
          }
          description={
            sessionConfirmTarget?.mode === "ALL"
              ? "This signs out every device immediately, including your current browser session."
              : sessionConfirmTarget?.mode === "OTHER"
                ? "All other devices will be signed out while preserving your current browser session."
                : `Sign out ${sessionConfirmTarget?.mode === "SINGLE" ? sessionConfirmTarget.label : "this session"} immediately?`
          }
          confirmLabel={sessionActionPending ? "Revoking..." : "Confirm Revoke"}
          danger
          onCancel={() => {
            if (!sessionActionPending) setSessionConfirmTarget(null);
          }}
          onConfirm={async () => {
            if (!sessionConfirmTarget || sessionActionPending) return;
            setSessionActionPending(true);
            try {
              if (sessionConfirmTarget.mode === "OTHER") {
                const res = await apiClient.revokeOtherSessions();
                setToast({ variant: "success", title: `Revoked ${res.revokedCount} other session(s). Current session preserved.` });
              } else if (sessionConfirmTarget.mode === "ALL") {
                await apiClient.revokeAllSessions();
                setToast({ variant: "success", title: "All active sessions revoked." });
              } else {
                await apiClient.revokeSession(sessionConfirmTarget.id);
                setToast({ variant: "success", title: "Session revoked." });
              }
              setSessionConfirmTarget(null);
              await qc.invalidateQueries({ queryKey: ["auth"] });
            } catch (err) {
              setToast({
                variant: "error",
                title: err instanceof ApiError ? err.message : "Failed to revoke session(s).",
              });
            } finally {
              setSessionActionPending(false);
            }
          }}
        />
      </div>
    </div>
  );
}

export function UserManagementPage() {
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [acceptInviteToken, setAcceptInviteToken] = useState(() => searchParams.get("inviteToken") || "");
  const [acceptingInvite, setAcceptingInvite] = useState(false);
  const [invitingMember, setInvitingMember] = useState(false);
  const [addingMember, setAddingMember] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<OrganizationMemberItem | null>(null);
  const [removingMember, setRemovingMember] = useState(false);
  const [confirmRevokeInvite, setConfirmRevokeInvite] = useState<{ id: string; email: string } | null>(null);
  const [confirmToggleMember, setConfirmToggleMember] = useState<{ userId: string; email: string; nextStatus: "ACTIVE" | "DEACTIVATED" } | null>(null);
  const [memberActionPending, setMemberActionPending] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const orgRole = (org?.memberRole || "").toUpperCase();
  const isViewer = orgRole === "VIEWER";
  const canManageMembers = orgRole === "OWNER" || orgRole === "ADMIN";

  const { data: members = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "members"],
    queryFn: apiClient.app.getMembers,
    enabled: Boolean(org) && !isViewer,
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ["app", "invitations"],
    queryFn: apiClient.app.getInvitations,
    enabled: Boolean(org) && !isViewer,
  });

  const handleAcceptInvitation = async () => {
    const cleanToken = acceptInviteToken.trim();
    if (!cleanToken || acceptingInvite) return;
    setAcceptingInvite(true);
    try {
      await apiClient.app.acceptInvitation(cleanToken);
      setAcceptInviteToken("");
      if (searchParams.has("inviteToken")) {
        const next = new URLSearchParams(searchParams);
        next.delete("inviteToken");
        setSearchParams(next);
      }
      await qc.invalidateQueries({ queryKey: ["app"] });
      await qc.invalidateQueries({ queryKey: ["auth"] });
      setToast({ variant: "success", title: "Invitation accepted. Workspace access is now active." });
    } catch (err) {
      setToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Could not accept invitation token.",
      });
    } finally {
      setAcceptingInvite(false);
    }
  };

  const acceptInvitationPanel = (
    <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-3">
      <div>
        <h3 className="text-sm font-semibold text-[#E8EDF2]">Accept Workspace Invitation</h3>
        <p className="mt-0.5 text-xs text-[#94A3B8]">
          Paste a one-time invitation token shared by a workspace owner or admin to join their organization.
        </p>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[220px] flex-1">
          <TextInput
            id="accept-invite-token"
            label="Invitation Token"
            value={acceptInviteToken}
            onChange={(e) => setAcceptInviteToken(e.target.value)}
            placeholder="Paste invitation token..."
          />
        </div>
        <PrimaryButton
          type="button"
          className="py-2 text-xs"
          disabled={acceptingInvite || !acceptInviteToken.trim()}
          onClick={() => void handleAcceptInvitation()}
        >
          {acceptingInvite ? "Accepting..." : "Accept Invitation"}
        </PrimaryButton>
      </div>
    </div>
  );

  if (org && isViewer) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="ADMINISTRATION"
          title="Team Members"
          description="Invite verified users and manage workspace roles across your organization."
        />
        {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}
        {acceptInvitationPanel}
        <div className="rounded-2xl border border-[#EF4444]/40 bg-[#141A20] p-6 text-xs text-[#94A3B8]">
          <p className="font-mono text-[#EF4444]">403 · PERMISSION DENIED</p>
          <p className="mt-1 text-sm font-semibold text-[#E8EDF2]">Member directory restricted</p>
          <p className="mt-1">Viewer roles do not have permission to inspect or manage team members.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Team Members"
        description="Invite verified users and manage workspace roles across your organization."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}
      {acceptInvitationPanel}

      {canManageMembers && (
      <div className="grid gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-3">
        <TextInput
          id="inv-email"
          label="Team Member Email"
          type="email"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          placeholder="controller@company.in"
        />
        <SelectField
          id="inv-role"
          label="Workspace Role"
          value={inviteRole}
          onChange={(e) => setInviteRole(e.target.value)}
        >
          <option value="ADMIN">Admin</option>
          <option value="OPERATOR">Operator</option>
          <option value="MEMBER">Member</option>
          <option value="VIEWER">Viewer</option>
        </SelectField>
        <div className="flex flex-wrap items-end gap-2">
          <PrimaryButton
            type="button"
            className="flex-1 py-2 text-xs"
            disabled={invitingMember || addingMember}
            onClick={async () => {
              if (invitingMember) return;
              if (!inviteEmail.trim()) {
                setToast({ variant: "error", title: "Email address is required." });
                return;
              }
              setInvitingMember(true);
              try {
                const res = await apiClient.app.createInvitation({ email: inviteEmail.trim(), role: inviteRole });
                setInviteEmail("");
                setPendingToken(res.acceptToken);
                await qc.invalidateQueries({ queryKey: ["app", "invitations"] });
                setToast({ variant: "success", title: "Workspace invitation created" });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Invitation failed",
                });
              } finally {
                setInvitingMember(false);
              }
            }}
          >
            {invitingMember ? "Sending..." : "Send Invitation"}
          </PrimaryButton>
          <SecondaryButton
            type="button"
            className="py-2 text-xs"
            disabled={invitingMember || addingMember}
            onClick={async () => {
              if (addingMember) return;
              if (!inviteEmail.trim()) {
                setToast({ variant: "error", title: "Email address is required." });
                return;
              }
              setAddingMember(true);
              try {
                await apiClient.app.inviteMember({ email: inviteEmail.trim(), role: inviteRole });
                setInviteEmail("");
                await qc.invalidateQueries({ queryKey: ["app", "members"] });
                setToast({ variant: "success", title: "Existing user added to workspace" });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Direct add failed (try Send Invitation)",
                });
              } finally {
                setAddingMember(false);
              }
            }}
          >
            {addingMember ? "Adding..." : "Add Existing User"}
          </SecondaryButton>
        </div>
      </div>
      )}

      {pendingToken && (
        <div className="rounded-xl border border-[#3DDC97]/40 bg-[#3DDC97]/5 p-4 text-xs">
          <p className="font-semibold text-[#E8EDF2]">One-time Invitation Token Generated</p>
          <p className="mt-1 text-[#94A3B8]">
            Share this invitation token securely with the invited teammate. It expires automatically in 7 days and is not displayed again after leaving this view.
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 rounded border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-[11px] text-[#3DDC97]">
            <span className="truncate">{pendingToken}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(pendingToken);
                setToast({ variant: "success", title: "Invitation token copied" });
              }}
              className="shrink-0 text-[#E8EDF2] hover:underline"
            >
              Copy Token
            </button>
          </div>
        </div>
      )}

      {invitations.length > 0 && (
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 space-y-3">
          <h3 className="text-sm font-semibold text-[#E8EDF2]">Pending & Historical Invitations</h3>
          <div className="divide-y divide-[#26313B] overflow-hidden rounded border border-[#26313B] bg-[#0B0F14]">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
                <div>
                  <span className="font-medium text-[#E8EDF2]">{inv.email}</span>
                  <span className="ml-2 font-mono text-[11px] text-[#94A3B8]">{inv.memberRole}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={inv.status} />
                  {canManageMembers && inv.status === "PENDING" && (
                    <SecondaryButton
                      type="button"
                      className="py-1 text-[11px]"
                      disabled={memberActionPending}
                      onClick={() => setConfirmRevokeInvite({ id: inv.id, email: inv.email })}
                    >
                      Revoke
                    </SecondaryButton>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState
          description="Failed to load organization members."
          onRetry={() => void refetch()}
        />
      ) : members.length === 0 ? (
        <EmptyState
          title="No team members yet"
          description="Invite finance controllers or operations reviewers above."
        />
      ) : (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {members.map((m) => (
            <div key={m.userId} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-[#E8EDF2]">{m.fullName}</p>
                  {m.memberStatus && <StatusBadge status={m.memberStatus} />}
                </div>
                <p className="text-xs text-[#94A3B8]">{m.email}</p>
              </div>
              <div className="flex items-center gap-2">
                {canManageMembers && m.memberRole !== "OWNER" && (
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    disabled={memberActionPending}
                    onClick={() => {
                      const nextStatus: "ACTIVE" | "DEACTIVATED" = m.memberStatus === "DEACTIVATED" ? "ACTIVE" : "DEACTIVATED";
                      setConfirmToggleMember({ userId: m.userId, email: m.email, nextStatus });
                    }}
                  >
                    {m.memberStatus === "DEACTIVATED" ? "Reactivate" : "Deactivate"}
                  </SecondaryButton>
                )}
                <select
                  aria-label={`Role for ${m.email}`}
                  disabled={!canManageMembers}
                  value={m.memberRole}
                  onChange={async (e) => {
                    try {
                      await apiClient.app.updateMemberRole(m.userId, e.target.value);
                      await qc.invalidateQueries({ queryKey: ["app", "members"] });
                      setToast({ variant: "success", title: `Updated role for ${m.email}` });
                    } catch (err) {
                      setToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Role update rejected",
                      });
                    }
                  }}
                  className="rounded border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 font-mono text-xs text-[#E8EDF2]"
                >
                  <option value="OWNER">OWNER</option>
                  <option value="ADMIN">ADMIN</option>
                  <option value="OPERATOR">OPERATOR</option>
                  <option value="MEMBER">MEMBER</option>
                  <option value="VIEWER">VIEWER</option>
                </select>
                {canManageMembers && (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(m)}
                    aria-label={`Remove ${m.email}`}
                    className="rounded border border-[#26313B] bg-[#0B0F14] p-2 text-[#94A3B8] hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmationDialog
        open={confirmRemove !== null}
        title="Remove Team Member"
        description={
          confirmRemove
            ? `Revoke workspace access for ${confirmRemove.email}? This action takes effect immediately.`
            : ""
        }
        confirmLabel={removingMember ? "Removing..." : "Remove Member"}
        danger
        onConfirm={async () => {
          if (!confirmRemove || removingMember) return;
          setRemovingMember(true);
          try {
            await apiClient.app.removeMember(confirmRemove.userId);
            setConfirmRemove(null);
            await qc.invalidateQueries({ queryKey: ["app", "members"] });
            setToast({ variant: "success", title: "Member removed from workspace" });
          } catch (err) {
            setConfirmRemove(null);
            setToast({
              variant: "error",
              title: err instanceof ApiError ? err.message : "Removal blocked",
            });
          } finally {
            setRemovingMember(false);
          }
        }}
        onCancel={() => {
          if (!removingMember) setConfirmRemove(null);
        }}
      />

      <ConfirmationDialog
        open={confirmRevokeInvite !== null}
        title="Revoke Pending Invitation"
        description={
          confirmRevokeInvite
            ? `Revoke invitation for ${confirmRevokeInvite.email}? Its one-time token will stop working immediately.`
            : ""
        }
        confirmLabel={memberActionPending ? "Revoking..." : "Revoke Invitation"}
        danger
        onConfirm={async () => {
          if (!confirmRevokeInvite || memberActionPending) return;
          setMemberActionPending(true);
          try {
            await apiClient.app.revokeInvitation(confirmRevokeInvite.id);
            setConfirmRevokeInvite(null);
            await qc.invalidateQueries({ queryKey: ["app", "invitations"] });
            setToast({ variant: "success", title: `Revoked invitation for ${confirmRevokeInvite.email}` });
          } catch (err) {
            setConfirmRevokeInvite(null);
            setToast({
              variant: "error",
              title: err instanceof ApiError ? err.message : "Revoke failed",
            });
          } finally {
            setMemberActionPending(false);
          }
        }}
        onCancel={() => {
          if (!memberActionPending) setConfirmRevokeInvite(null);
        }}
      />

      <ConfirmationDialog
        open={confirmToggleMember !== null}
        title={confirmToggleMember?.nextStatus === "DEACTIVATED" ? "Deactivate Member Access?" : "Reactivate Member Access?"}
        description={
          confirmToggleMember
            ? `${confirmToggleMember.nextStatus === "DEACTIVATED" ? "Suspend" : "Restore"} workspace access for ${confirmToggleMember.email}.`
            : ""
        }
        confirmLabel={
          memberActionPending
            ? "Updating..."
            : confirmToggleMember?.nextStatus === "DEACTIVATED"
              ? "Deactivate"
              : "Reactivate"
        }
        danger={confirmToggleMember?.nextStatus === "DEACTIVATED"}
        onConfirm={async () => {
          if (!confirmToggleMember || memberActionPending) return;
          setMemberActionPending(true);
          try {
            await apiClient.app.updateMemberStatus(confirmToggleMember.userId, confirmToggleMember.nextStatus);
            setConfirmToggleMember(null);
            await qc.invalidateQueries({ queryKey: ["app", "members"] });
            setToast({ variant: "success", title: `${confirmToggleMember.email} marked ${confirmToggleMember.nextStatus}` });
          } catch (err) {
            setConfirmToggleMember(null);
            setToast({
              variant: "error",
              title: err instanceof ApiError ? err.message : "Status update failed",
            });
          } finally {
            setMemberActionPending(false);
          }
        }}
        onCancel={() => {
          if (!memberActionPending) setConfirmToggleMember(null);
        }}
      />
    </div>
  );
}
