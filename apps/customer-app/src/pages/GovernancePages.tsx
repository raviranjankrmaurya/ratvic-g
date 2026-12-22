// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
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
    ["PENDING_APPROVAL", "APPROVED", "REJECTED", "ALL"].includes(initialFilter)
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

  const decide = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED") => {
    try {
      await apiClient.app.decideApproval(
        run.id,
        decision,
        notes[run.id] || `Marked ${decision.toLowerCase()} by authorized reviewer`
      );
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `${run.invoiceNumber} ${decision === "APPROVED" ? "approved" : "rejected"}`,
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
              className="rounded-md border border-[#26313B] bg-[#141A20] p-5 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="font-mono text-sm font-semibold text-[#E8EDF2]">
                    {run.purchaseOrderNumber} / {run.invoiceNumber}
                  </span>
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
                    onClick={() => void decide(run, "REJECTED")}
                    className="inline-flex items-center gap-1.5 rounded border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/25"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              ) : (
                run.reviewedByEmail && (
                  <p className="text-xs text-[#94A3B8]">
                    Reviewed by <span className="font-medium text-[#E8EDF2]">{run.reviewedByEmail}</span>
                    {run.reviewNotes ? ` — ${run.reviewNotes}` : ""}
                  </p>
                )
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
  const { data: analytics, isLoading, error, refetch } = useQuery({
    queryKey: ["app", "analytics"],
    queryFn: apiClient.app.getAnalytics,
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
        <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6 space-y-4 text-xs">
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
        <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6 space-y-4 text-xs">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">Workspace Utilization</h2>
          <div className="space-y-3">
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Documents Stored</span>
              <span className="font-mono font-medium text-[#E8EDF2]">{analytics.documentsCount}</span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Active AI Agents</span>
              <span className="font-mono font-medium text-[#3DDC97]">{analytics.activeAgentsCount}</span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Enabled Automations</span>
              <span className="font-mono font-medium text-[#E8EDF2]">{analytics.enabledAutomationsCount}</span>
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
            className="rounded-md border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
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
            <div className="rounded border border-[#26313B] bg-[#141A20] p-4 space-y-2">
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
            <pre className="overflow-x-auto rounded border border-[#26313B] bg-[#141A20] p-4 font-mono text-xs text-[#3DDC97]">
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
  const { data: account } = useQuery({ queryKey: ["auth", "me"], queryFn: apiClient.getMe });
  const { data: aiSettings, refetch: refetchAiSettings } = useQuery({ queryKey: ["app", "ai-settings"], queryFn: apiClient.app.getAiSettings });
  const { data: aiUsage, refetch: refetchAiUsage } = useQuery({ queryKey: ["app", "ai-usage"], queryFn: apiClient.app.getAiUsage, enabled: ["OWNER", "ADMIN"].includes((org?.memberRole || "").toUpperCase()) });
  const { data: sessions = [] } = useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: apiClient.getSessions,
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
  const [profileName, setProfileName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [provider, setProvider] = useState<"OPENAI" | "GEMINI" | "ANTHROPIC">("OPENAI");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [removingKey, setRemovingKey] = useState(false);
  const [verifyingKey, setVerifyingKey] = useState(false);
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
    }
  }, [org]);

  useEffect(() => {
    if (account) { setProfileName(account.fullName || ""); setJobTitle(account.jobTitle || ""); setAvatarUrl(account.avatarUrl || ""); }
  }, [account]);
  useEffect(() => {
    if (aiSettings?.provider) setProvider(aiSettings.provider as "OPENAI" | "GEMINI" | "ANTHROPIC");
    if (aiSettings?.model) setModel(String(aiSettings.model));
  }, [aiSettings]);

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

      <div className="min-w-0 space-y-4 rounded-md border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
        <div className="flex items-center justify-between border-b border-[#26313B] pb-3">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">Workspace Profile</h2>
          <span className="font-mono text-[11px] text-[#3DDC97]">Role: {org.memberRole}</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="org-name" label="Workspace Name" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-size" label="Company Size" value={companySize} onChange={(e) => setCompanySize(e.target.value)} placeholder="51-200" disabled={!canManageOrg} />
          <TextInput id="org-country" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="India" disabled={!canManageOrg} />
          <TextInput id="org-website" label="Company Website" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://company.com" disabled={!canManageOrg} />
          <TextInput id="org-contact" label="Primary Contact" value={primaryContact} onChange={(e) => setPrimaryContact(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-business-email" label="Business Email" type="email" value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} disabled={!canManageOrg} />
          <TextInput id="org-gstin" label="GSTIN" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="15-character GSTIN" maxLength={15} disabled={!canManageOrg} />
          <label className="block text-xs text-[#94A3B8] sm:col-span-2">Billing Address<textarea value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} maxLength={1000} rows={3} disabled={!canManageOrg} className="mt-1 min-h-24 w-full rounded border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] disabled:opacity-60" placeholder="Registered billing address" /></label>
        </div>
        {canManageOrg ? (
          <PrimaryButton
            type="button"
            className="py-2 text-xs"
            onClick={async () => {
              try {
                await apiClient.app.updateOrganization({ name, industry, companySize, country, website, primaryContact, businessEmail, gstin, billingAddress });
                await qc.invalidateQueries({ queryKey: ["app"] });
                setToast({ variant: "success", title: "Organization settings updated." });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Permission denied or save failed.",
                });
              }
            }}
          >
            Save Workspace Settings
          </PrimaryButton>
        ) : (
          <p className="text-xs text-[#94A3B8]">
            Only workspace owners or admins can modify organization profile settings.
          </p>
        )}
      </div>

      {canManageOrg && (org.memberRole || "").toUpperCase() === "OWNER" && (
        <section className="space-y-3 rounded-md border border-red-900/60 bg-[#141A20] p-5 sm:p-6">
          <h2 className="text-sm font-semibold text-red-300">Archive Workspace</h2>
          <p className="text-xs text-[#94A3B8]">Archiving disables workspace access but preserves documents, financial records and audit history. You must have another active workspace. Only the owner can do this.</p>
          <SecondaryButton type="button" className="py-2 text-xs border-red-900 text-red-300" onClick={async () => {
            const confirmation = window.prompt(`To archive this workspace, type its exact name: ${org.name}`);
            if (confirmation === null) return;
            try {
              await apiClient.app.archiveOrganization(confirmation);
              await qc.invalidateQueries({ queryKey: ["app"] });
              setToast({ variant: "success", title: "Workspace archived. Switch to another active workspace." });
            } catch (err) {
              setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Workspace archive failed." });
            }
          }}>Archive Workspace</SecondaryButton>
        </section>
      )}

      <div className="max-w-2xl space-y-4 rounded-md border border-[#26313B] bg-[#141A20] p-6">
        <div className="grid gap-5 xl:grid-cols-2">
        <section className="min-w-0 space-y-4 rounded-md border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
          <div className="border-b border-[#26313B] pb-3"><h2 className="text-sm font-semibold text-[#E8EDF2]">Personal Account Profile</h2><p className="mt-1 text-xs text-[#94A3B8]">Edit your profile details. Sign-in email is permanently read-only.</p></div>
          <TextInput id="account-email-readonly" label="Sign-in Email (cannot be changed)" value={account?.email || ""} disabled />
          <TextInput id="account-full-name" label="Full Name" value={profileName} onChange={(e) => setProfileName(e.target.value)} />
          <TextInput id="account-job-title" label="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          <TextInput id="account-avatar" label="Profile Photo URL (HTTPS)" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
          <PrimaryButton type="button" className="py-2 text-xs" disabled={!profileName.trim()} onClick={async () => {
            try { await apiClient.updateMe({ fullName: profileName.trim(), jobTitle, avatarUrl }); await qc.invalidateQueries({ queryKey: ["auth", "me"] }); setToast({ variant: "success", title: "Profile updated. Email remains unchanged." }); }
            catch (err) { setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Profile update failed." }); }
          }}>Save Personal Profile</PrimaryButton>
        </section>
        <section className="min-w-0 space-y-4 rounded-md border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
          <div className="border-b border-[#26313B] pb-3"><h2 className="text-sm font-semibold text-[#E8EDF2]">AI Provider Credentials (BYOK)</h2><p className="mt-1 text-xs text-[#94A3B8]">Workspace Owner/Admin only. Plaintext keys are never returned after saving.</p></div>
          {canManageOrg ? <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-[#94A3B8]">Provider<select value={provider} onChange={(e) => setProvider(e.target.value as typeof provider)} className="mt-1 min-h-10 w-full rounded border border-[#26313B] bg-[#0B0F14] px-3 text-sm text-[#E8EDF2]"><option value="OPENAI">OpenAI</option><option value="GEMINI">Gemini</option><option value="ANTHROPIC">Anthropic</option></select></label>
              <TextInput id="byok-model" label="Model ID" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Provider model identifier" />
            </div>
            <TextInput id="byok-key" label="API Key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={aiSettings?.configured ? "Enter a new key to rotate" : "Paste provider API key"} />
            <div className="flex flex-wrap gap-2">
              <PrimaryButton type="button" className="py-2 text-xs" disabled={!apiKey.trim() || savingKey} onClick={async () => {
                setSavingKey(true); try { await apiClient.app.saveByok({ provider, model: model.trim() || undefined, apiKey }); setApiKey(""); await refetchAiSettings(); setToast({ variant: "success", title: "Encrypted provider key saved. Verify it before use." }); }
                catch (err) { setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Could not save key." }); } finally { setSavingKey(false); }
              }}>{savingKey ? "Saving..." : "Save / Update Key"}</PrimaryButton>
              <SecondaryButton type="button" className="py-2 text-xs" disabled={!aiSettings?.configured || verifyingKey || aiSettings?.status === "ACTIVE"} onClick={async () => {
                setVerifyingKey(true); try { await apiClient.app.verifyAiSettings(); await refetchAiSettings(); setToast({ variant: "success", title: "Provider key verified and active." }); }
                catch (err) { await refetchAiSettings(); setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Provider verification failed." }); } finally { setVerifyingKey(false); }
              }}>{verifyingKey ? "Verifying..." : "Verify Provider Key"}</SecondaryButton>
              <SecondaryButton type="button" className="py-2 text-xs" disabled={!aiSettings?.configured || removingKey} onClick={async () => {
                setRemovingKey(true); try { await apiClient.app.deleteAiSettings(); setApiKey(""); await refetchAiSettings(); setToast({ variant: "success", title: "Provider key disconnected." }); }
                catch (err) { setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Could not remove key." }); } finally { setRemovingKey(false); }
              }}>{removingKey ? "Removing..." : "Remove Key"}</SecondaryButton>
            </div>
            <div className="rounded border border-[#26313B] bg-[#0B0F14] p-3 text-xs"><div className="flex flex-wrap justify-between gap-2"><span className="font-medium text-[#E8EDF2]">Credential state</span><span className={`font-mono ${aiSettings?.status === "ACTIVE" ? "text-[#3DDC97]" : aiSettings?.status === "INVALID" ? "text-red-400" : "text-[#F59E0B]"}`}>{String(aiSettings?.status || "NOT_CONFIGURED")}</span></div><p className="mt-1 text-[#94A3B8]">{aiSettings?.configured ? `Provider: ${String(aiSettings.provider)} · Model: ${String(aiSettings.model)} · Fingerprint: ${String(aiSettings.keyFingerprint || "not available")}` : "No provider credential configured."}</p><p className="mt-2 text-[#94A3B8]">Verification sends a minimal request to the selected provider. Keys are never returned to the browser.</p></div>
            <div className="rounded border border-[#26313B] bg-[#0B0F14] p-3 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2"><span className="font-medium text-[#E8EDF2]">AI usage (workspace total)</span><button type="button" className="text-[#3DDC97] underline" onClick={() => void refetchAiUsage()}>Refresh</button></div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div><p className="text-[#94A3B8]">Requests</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.requests ?? 0}</p></div>
                <div><p className="text-[#94A3B8]">Input tokens</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.input_tokens ?? 0}</p></div>
                <div><p className="text-[#94A3B8]">Output tokens</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.output_tokens ?? 0}</p></div>
                <div><p className="text-[#94A3B8]">Total tokens</p><p className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.total_tokens ?? 0}</p></div>
              </div>
              <p className="text-[#94A3B8]">Only provider-reported token counts are summed. Requests without usage metadata are recorded but not estimated.</p>
            </div>
          </> : <p className="text-xs text-[#94A3B8]">Only workspace owners or admins can manage AI provider credentials.</p>}
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
          <div>
            <h2 className="text-sm font-semibold text-[#E8EDF2]">Appearance</h2>
            <p className="mt-0.5 text-xs text-[#94A3B8]">
              Defaults to your operating system preference (currently {effectiveTheme}).
            </p>
          </div>
          <span className="font-mono text-[11px] uppercase text-[#3DDC97]">
            {preference}
          </span>
        </div>
        <div role="radiogroup" aria-label="Theme Preference" className="grid gap-2.5 sm:grid-cols-3">
          {(
            [
              { id: "system", label: "System", desc: "Follow OS setting" },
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
      </div>

      <div className="rounded-md border border-[#26313B] bg-[#141A20] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#E8EDF2]">
              Active Sessions ({sessions.length})
            </h3>
            <p className="text-xs text-[#94A3B8]">
              Review devices signed in to your account and sign out inactive sessions.
            </p>
          </div>
          <SecondaryButton
            type="button"
            className="py-2 text-xs"
            onClick={async () => {
              await apiClient.revokeAllSessions();
              await qc.invalidateQueries({ queryKey: ["auth"] });
              setToast({ variant: "success", title: "All other active sessions revoked." });
            }}
          >
            Revoke All Sessions
          </SecondaryButton>
        </div>
        <div className="divide-y divide-[#26313B] overflow-hidden rounded border border-[#26313B] bg-[#0B0F14]">
          {sessions.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs"
            >
              <div>
                <p className="font-medium text-[#E8EDF2]">{s.userAgent || "Browser Session"}</p>
                <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                  IP: {s.ipAddress || "Unknown"} · Expires:{" "}
                  {new Date(s.expiresAt).toLocaleDateString()}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.revokeSession(s.id);
                  await qc.invalidateQueries({ queryKey: ["auth", "sessions"] });
                  setToast({ variant: "success", title: "Session revoked." });
                }}
                className="rounded border border-[#EF4444]/60 px-2.5 py-1 text-xs text-[#EF4444] hover:bg-[#EF4444]/10"
              >
                Revoke
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function UserManagementPage() {
  const qc = useQueryClient();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [confirmRemove, setConfirmRemove] = useState<OrganizationMemberItem | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: members = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "members"],
    queryFn: apiClient.app.getMembers,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Team Members"
        description="Invite verified users and manage workspace roles across your organization."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 rounded-md border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-3">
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
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full py-2 text-xs"
            onClick={async () => {
              if (!inviteEmail.trim()) {
                setToast({ variant: "error", title: "Email address is required." });
                return;
              }
              try {
                await apiClient.app.inviteMember({ email: inviteEmail.trim(), role: inviteRole });
                setInviteEmail("");
                await qc.invalidateQueries({ queryKey: ["app", "members"] });
                setToast({ variant: "success", title: "Team member added to workspace" });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Invite failed",
                });
              }
            }}
          >
            Add Team Member
          </PrimaryButton>
        </div>
      </div>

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
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-md border border-[#26313B] bg-[#141A20]">
          {members.map((m) => (
            <div key={m.userId} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{m.fullName}</p>
                <p className="text-xs text-[#94A3B8]">{m.email}</p>
              </div>
              <div className="flex items-center gap-2">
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
