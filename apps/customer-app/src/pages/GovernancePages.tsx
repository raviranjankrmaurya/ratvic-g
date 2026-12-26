// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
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
  PrimaryButton,
  SecondaryButton,
  SelectField,
  Tabs,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import {
  PersonalSettingsSections,
  type PersonalSectionId,
} from "../components/settings/PersonalSettingsSections";
import {
  OrganizationSettingsSections,
  type OrganizationSectionId,
} from "../components/settings/OrganizationSettingsSections";
import {
  DangerZoneSections,
  type DangerSectionId,
} from "../components/settings/DangerZoneSections";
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
  const [inspectRun, setInspectRun] = useState<ReconciliationRunRecord | null>(null);
  const [toast, setToast] = useState<{
    variant: "success" | "error";
    title: string;
    msg?: string;
  } | null>(null);

  const { data: runs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const filtered = filter === "ALL" ? runs : runs.filter((r) => r.approvalStatus === filter);

  const decide = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED" | "REQUEST_CHANGES") => {
    const note = (notes[run.id] || "").trim();
    if (decision !== "APPROVED" && !note) {
      setToast({
        variant: "error",
        title: "Reviewer note required",
        msg: "Enter a specific reason before rejecting or requesting changes.",
      });
      return;
    }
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
                <div className="flex flex-wrap gap-3 pt-1">
                  <input
                    value={notes[run.id] || ""}
                    onChange={(e) => setNotes((p) => ({ ...p, [run.id]: e.target.value }))}
                    placeholder="Add reviewer approval or rejection note..."
                    className="min-w-[220px] flex-1 rounded border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
                  />
                  <button
                    type="button"
                    onClick={() => void decide(run, "APPROVED")}
                    className="inline-flex items-center gap-1.5 rounded border border-[#22C55E] bg-[#22C55E]/15 px-3 py-1.5 text-xs font-medium text-[#22C55E] hover:bg-[#22C55E]/25"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void decide(run, "REQUEST_CHANGES")}
                    className="inline-flex items-center gap-1.5 rounded border border-[#F59E0B] bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-medium text-[#F59E0B] hover:bg-[#F59E0B]/25"
                  >
                    Request Changes
                  </button>
                  <button
                    type="button"
                    onClick={() => void decide(run, "REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/25"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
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
            <a
              href={apiClient.app.exportAnalyticsCsvUrl(
                fromDate && toDate ? { from: fromDate, to: toDate } : { days }
              )}
              className="rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
            >
              Export CSV
            </a>
          </div>
        }
      />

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

type SettingsSectionId = PersonalSectionId | OrganizationSectionId | DangerSectionId;

export function OrganizationSettingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedSection = (searchParams.get("section") || "profile") as SettingsSectionId;
  const linkedNotice = searchParams.get("linked");
  const linkError = searchParams.get("link_error");

  const { data: org, isLoading, error, refetch } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const { data: account } = useQuery({ queryKey: ["auth", "me"], queryFn: apiClient.getMe });
  const { data: sessions = [] } = useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: apiClient.getSessions,
  });
  const { data: sessionSummary } = useQuery({
    queryKey: ["auth", "sessions-summary"],
    queryFn: apiClient.getSessionsSummary,
  });

  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(() => {
    if (linkedNotice) return { variant: "success", title: `Verified ${linkedNotice} account connected.` };
    if (linkError) return { variant: "error", title: `Could not connect external account (${linkError}).` };
    return null;
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  if (error || !org) {
    return (
      <ErrorState description="Failed to load organization settings." onRetry={() => void refetch()} />
    );
  }

  const roleUpper = (org.memberRole || "MEMBER").toUpperCase();
  const canManageOrg = roleUpper === "OWNER" || roleUpper === "ADMIN";
  const isOwner = roleUpper === "OWNER";

  const navGroups: Array<{
    groupLabel: string;
    tone?: "danger";
    items: Array<{ id: SettingsSectionId; label: string; visible: boolean }>;
  }> = [
    {
      groupLabel: "Personal",
      items: [
        { id: "profile", label: "Profile", visible: true },
        { id: "avatar", label: "Avatar & Photo", visible: true },
        { id: "security", label: "Login & Security", visible: true },
        { id: "connected-accounts", label: "Connected Accounts", visible: true },
        { id: "sessions", label: "Sessions", visible: true },
      ],
    },
    {
      groupLabel: "Organization",
      items: [
        { id: "org-profile", label: "Organization Profile", visible: true },
        { id: "org-branding", label: "Branding", visible: canManageOrg },
        { id: "workspaces", label: "Workspaces", visible: true },
        { id: "members", label: "Members & Invitations", visible: roleUpper !== "VIEWER" },
        { id: "roles", label: "Roles & Permissions", visible: true },
        { id: "integrations", label: "Integrations & AI", visible: canManageOrg },
      ],
    },
    {
      groupLabel: "Danger Zone",
      tone: "danger",
      items: [
        { id: "archive-workspace", label: "Archive Workspace", visible: isOwner },
        { id: "delete-organization", label: "Delete Organization", visible: isOwner },
        { id: "delete-account", label: "Delete Account", visible: true },
      ],
    },
  ];

  const allowedIds = new Set<SettingsSectionId>(
    navGroups.flatMap((g) => g.items.filter((i) => i.visible).map((i) => i.id))
  );
  const activeSection: SettingsSectionId = allowedIds.has(requestedSection) ? requestedSection : "profile";

  const selectSection = (nextId: SettingsSectionId) => {
    const next = new URLSearchParams(searchParams);
    next.set("section", nextId);
    next.delete("linked");
    next.delete("link_error");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ACCOUNT & ORGANIZATION"
        title="Settings"
        description="Manage your personal identity, built-in avatars, connected OAuth accounts, workspaces, team roles, and lifecycle controls."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-6 lg:grid-cols-[240px_1fr] lg:items-start">
        <nav aria-label="Settings sections" className="rounded-2xl border border-[#26313B] bg-[#141A20] p-2.5 space-y-3.5">
          {navGroups.map((grp) => {
            const visibleItems = grp.items.filter((i) => i.visible);
            if (visibleItems.length === 0) return null;
            return (
              <div key={grp.groupLabel} className="space-y-0.5">
                <p
                  className={`px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                    grp.tone === "danger" ? "text-[#EF4444]" : "text-[#94A3B8]"
                  }`}
                >
                  {grp.groupLabel}
                </p>
                {visibleItems.map((item) => {
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectSection(item.id)}
                      aria-current={active ? "page" : undefined}
                      className={`flex min-h-[34px] w-full items-center rounded-xl px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                        active
                          ? grp.tone === "danger"
                            ? "bg-[#EF4444]/15 text-[#EF4444]"
                            : "bg-[#007A74]/15 text-[#3DDC97]"
                          : "text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="min-w-0">
          {(activeSection === "profile" ||
            activeSection === "avatar" ||
            activeSection === "security" ||
            activeSection === "connected-accounts" ||
            activeSection === "sessions") && (
            <PersonalSettingsSections
              section={activeSection}
              account={account}
              sessions={sessions}
              sessionSummary={sessionSummary}
              onToast={setToast}
            />
          )}
          {(activeSection === "org-profile" ||
            activeSection === "org-branding" ||
            activeSection === "workspaces" ||
            activeSection === "members" ||
            activeSection === "roles" ||
            activeSection === "integrations") && (
            <OrganizationSettingsSections
              section={activeSection}
              org={org}
              account={account}
              onToast={setToast}
            />
          )}
          {(activeSection === "archive-workspace" ||
            activeSection === "delete-organization" ||
            activeSection === "delete-account") && (
            <DangerZoneSections
              section={activeSection}
              org={org}
              account={account}
              onToast={setToast}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export function UserManagementPage() {
  const qc = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<OrganizationMemberItem | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: members = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "members"],
    queryFn: apiClient.app.getMembers,
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ["app", "invitations"],
    queryFn: apiClient.app.getInvitations,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Team Members"
        description="Invite verified users and manage workspace roles across your organization."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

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
            onClick={async () => {
              if (!inviteEmail.trim()) {
                setToast({ variant: "error", title: "Email address is required." });
                return;
              }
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
              }
            }}
          >
            Send Invitation
          </PrimaryButton>
          <SecondaryButton
            type="button"
            className="py-2 text-xs"
            onClick={async () => {
              if (!inviteEmail.trim()) {
                setToast({ variant: "error", title: "Email address is required." });
                return;
              }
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
              }
            }}
          >
            Add Existing User
          </SecondaryButton>
        </div>
      </div>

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
                  {inv.status === "PENDING" && (
                    <SecondaryButton
                      type="button"
                      className="py-1 text-[11px]"
                      onClick={async () => {
                        try {
                          await apiClient.app.revokeInvitation(inv.id);
                          await qc.invalidateQueries({ queryKey: ["app", "invitations"] });
                          setToast({ variant: "success", title: `Revoked invitation for ${inv.email}` });
                        } catch (err) {
                          setToast({
                            variant: "error",
                            title: err instanceof ApiError ? err.message : "Revoke failed",
                          });
                        }
                      }}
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
                {m.memberRole !== "OWNER" && (
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    onClick={async () => {
                      const next = m.memberStatus === "DEACTIVATED" ? "ACTIVE" : "DEACTIVATED";
                      try {
                        await apiClient.app.updateMemberStatus(m.userId, next);
                        await qc.invalidateQueries({ queryKey: ["app", "members"] });
                        setToast({ variant: "success", title: `${m.email} marked ${next}` });
                      } catch (err) {
                        setToast({
                          variant: "error",
                          title: err instanceof ApiError ? err.message : "Status update failed",
                        });
                      }
                    }}
                  >
                    {m.memberStatus === "DEACTIVATED" ? "Reactivate" : "Deactivate"}
                  </SecondaryButton>
                )}
                <select
                  aria-label={`Role for ${m.email}`}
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
                <button
                  type="button"
                  onClick={() => setConfirmRemove(m)}
                  aria-label={`Remove ${m.email}`}
                  className="rounded border border-[#26313B] bg-[#0B0F14] p-2 text-[#94A3B8] hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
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
        confirmLabel="Remove Member"
        danger
        onConfirm={async () => {
          if (!confirmRemove) return;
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
          }
        }}
        onCancel={() => setConfirmRemove(null)}
      />
    </div>
  );
}
