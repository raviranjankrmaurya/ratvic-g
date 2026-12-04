import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Eye, Trash2, XCircle } from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SelectField,
  StatsSection,
  Tabs,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { AuditLogRecord, OrganizationMemberItem, ReconciliationRunRecord } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";

export function ApprovalsPage() {
  const qc = useQueryClient();
  const [filter, setFilter] = useState("PENDING_APPROVAL");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [inspectRun, setInspectRun] = useState<ReconciliationRunRecord | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; msg?: string } | null>(null);

  const { data: runs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const filtered =
    filter === "ALL" ? runs : runs.filter((r) => r.approvalStatus === filter);

  const decide = async (run: ReconciliationRunRecord, decision: "APPROVED" | "REJECTED") => {
    try {
      await apiClient.app.decideApproval(run.id, decision, notes[run.id] || `Marked ${decision} via Approvals Gate`);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({
        variant: "success",
        title: `${run.invoiceNumber} ${decision}`,
        msg: "Signed approval decision persisted with audit log.",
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
      <SectionHeading
        eyebrow="HUMAN AUTHORITY GATE"
        title="Reconciliation Approvals"
        description="Automated payments are never released without signed human review on variance exceptions."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} description={toast.msg} onDismiss={() => setToast(null)} />}

      <Tabs
        items={[
          { id: "PENDING_APPROVAL", label: `Pending Review (${runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length})` },
          { id: "APPROVED", label: `Approved (${runs.filter((r) => r.approvalStatus === "APPROVED").length})` },
          { id: "REJECTED", label: `Rejected (${runs.filter((r) => r.approvalStatus === "REJECTED").length})` },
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
          title="No runs in this approval state"
          description="Select another tab or submit a reconciliation run to generate new approval items."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((run) => (
            <div key={run.id} className="border border-[#26313B] bg-[#141A20] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
                <span className="font-semibold text-[#E8EDF2]">
                  {run.purchaseOrderNumber} / {run.invoiceNumber}
                </span>
                <div className="flex items-center gap-3">
                  <span className="text-[#F59E0B]">
                    Variance: {run.currency} {run.totalVariance.toFixed(2)}
                  </span>
                  <span className="border border-[#007A74] bg-[#007A74]/20 px-2 py-0.5 text-[#3DDC97]">
                    {run.approvalStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => setInspectRun(run)}
                    className="inline-flex items-center gap-1 border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 text-[#94A3B8] hover:text-[#E8EDF2]"
                  >
                    <Eye className="h-3 w-3" /> Line Diffs
                  </button>
                </div>
              </div>

              {run.exceptions.length > 0 && (
                <div className="border border-[#EF4444]/40 bg-[#0B0F14] p-3 text-xs text-[#E8EDF2]">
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
                    placeholder="Approval audit note..."
                    className="flex-1 min-w-[220px] border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
                  />
                  <button
                    type="button"
                    onClick={() => void decide(run, "APPROVED")}
                    className="inline-flex items-center gap-1 border border-[#22C55E] bg-[#22C55E]/15 px-3 py-1.5 font-mono text-xs text-[#22C55E]"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void decide(run, "REJECTED")}
                    className="inline-flex items-center gap-1 border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 font-mono text-xs text-[#EF4444]"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              ) : (
                run.reviewedByEmail && (
                  <p className="font-mono text-[11px] text-[#94A3B8]">
                    Signed by <span className="text-[#E8EDF2]">{run.reviewedByEmail}</span>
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
        title={inspectRun ? `Variance Audit: ${inspectRun.invoiceNumber}` : "Variance Audit"}
        onClose={() => setInspectRun(null)}
      >
        {inspectRun && (
          <div className="space-y-4 font-mono text-xs">
            {inspectRun.lineComparisons.map((lc, i) => (
              <div key={i} className="border border-[#26313B] bg-[#141A20] p-3 space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#E8EDF2]">{lc.sku}</span>
                  <span className="text-[#F59E0B]">{lc.status}</span>
                </div>
                <p className="text-[#94A3B8]">
                  PO: {lc.poLineTotal.toFixed(2)} vs INV: {lc.invoiceLineTotal.toFixed(2)} (Δ {lc.varianceAmount.toFixed(2)})
                </p>
              </div>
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
    return <ErrorState description="Could not compute organization analytics." onRetry={() => void refetch()} />;
  }

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="OPERATIONAL TELEMETRY"
        title="Analytics"
        description="Live financial totals and reconciliation clearance metrics aggregated directly from PostgreSQL."
      />
      <StatsSection
        items={[
          { label: "TOTAL EVALUATIONS", value: String(analytics.totalRuns), note: "Executed via Rust Engine" },
          { label: "AUTO-CLEARANCE RATE", value: `${analytics.autoClearanceRatePct}%`, note: `${analytics.autoClearedRuns} straight-through matches` },
          { label: "TOTAL PO VOLUME", value: analytics.totalReconciledPoValue.toFixed(2), note: "Cumulative matched PO value" },
          { label: "ABS VARIANCE FLAGGED", value: analytics.totalAbsoluteVariance.toFixed(2), note: `${analytics.pendingApprovals} pending human sign-off` },
        ]}
      />

      <div className="grid gap-6 md:grid-cols-2">
        <div className="border border-[#26313B] bg-[#141A20] p-5 space-y-3 font-mono text-xs">
          <h3 className="text-[#3DDC97]">DECISION DISTRIBUTION</h3>
          <div className="space-y-2 text-[#E8EDF2]">
            <div className="flex justify-between"><span>Auto-Cleared</span><span>{analytics.autoClearedRuns}</span></div>
            <div className="flex justify-between"><span>Human Approved</span><span>{analytics.approvedRuns}</span></div>
            <div className="flex justify-between"><span>Pending Approval</span><span className="text-[#F59E0B]">{analytics.pendingApprovals}</span></div>
            <div className="flex justify-between"><span>Rejected / Blocked</span><span className="text-[#EF4444]">{analytics.rejectedRuns}</span></div>
          </div>
        </div>
        <div className="border border-[#26313B] bg-[#141A20] p-5 space-y-3 font-mono text-xs">
          <h3 className="text-[#3DDC97]">WORKSPACE CAPACITY</h3>
          <div className="space-y-2 text-[#E8EDF2]">
            <div className="flex justify-between"><span>Stored Documents</span><span>{analytics.documentsCount}</span></div>
            <div className="flex justify-between"><span>Active AI Agents</span><span>{analytics.activeAgentsCount}</span></div>
            <div className="flex justify-between"><span>Enabled Automations</span><span>{analytics.enabledAutomationsCount}</span></div>
            <div className="flex justify-between"><span>Total Invoiced Audited</span><span>{analytics.totalReconciledInvoiceValue.toFixed(2)}</span></div>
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

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SECURITY LEDGER" title="Audit Logs" description="Immutable PostgreSQL Row-Level Security audit trail for your active workspace." />
      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by event, resource, or outcome..."
          className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
        />
        <select
          value={outcomeFilter}
          onChange={(e) => setOutcomeFilter(e.target.value)}
          className="border border-[#26313B] bg-[#141A20] px-3 py-2 font-mono text-xs text-[#E8EDF2]"
        >
          <option value="ALL">All Outcomes</option>
          <option value="SUCCESS">SUCCESS</option>
          <option value="HOLD_FOR_HUMAN_APPROVAL">HOLD_FOR_HUMAN_APPROVAL</option>
          <option value="AUTO_APPROVE">AUTO_APPROVE</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Could not load workspace audit ledger." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No audit events found" description="Try clearing the search filter." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">EVENT</th>
                <th className="p-3">RESOURCE</th>
                <th className="p-3">OUTCOME</th>
                <th className="p-3">TIMESTAMP</th>
                <th className="p-3 text-right">METADATA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-[#E8EDF2]">{l.eventType}</td>
                  <td className="p-3 text-[#94A3B8]">{l.resourceType || "-"}</td>
                  <td className="p-3 text-[#3DDC97]">{l.outcome}</td>
                  <td className="p-3 text-[#94A3B8]">{l.createdAt}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedLog(l)}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={selectedLog !== null}
        title={selectedLog ? selectedLog.eventType : "Audit Entry"}
        onClose={() => setSelectedLog(null)}
      >
        {selectedLog && (
          <pre className="overflow-x-auto border border-[#26313B] bg-[#141A20] p-4 font-mono text-xs text-[#3DDC97]">
            {JSON.stringify(selectedLog, null, 2)}
          </pre>
        )}
      </Drawer>
    </div>
  );
}

export function OrganizationSettingsPage() {
  const qc = useQueryClient();
  const { data: org, isLoading, error, refetch } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });
  const { data: sessions = [] } = useQuery({
    queryKey: ["auth", "sessions"],
    queryFn: apiClient.getSessions,
  });

  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [country, setCountry] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  useEffect(() => {
    if (org) {
      setName(org.name || "");
      setIndustry(org.industry || "");
      setCompanySize(org.companySize || "");
      setCountry(org.country || "");
    }
  }, [org]);

  if (isLoading) return <LoadingSkeleton rows={3} />;
  if (error || !org) return <ErrorState description="Failed to load organization settings." onRetry={() => void refetch()} />;

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="CONFIGURATION & SECURITY"
        title="Organization Settings & Active Sessions"
        description={`Manage workspace metadata (requires OWNER or ADMIN org role; current role: ${org.memberRole}) and active refresh sessions.`}
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="max-w-2xl space-y-4 border border-[#26313B] bg-[#141A20] p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextInput id="org-name" label="Workspace Name" value={name} onChange={(e) => setName(e.target.value)} />
          <TextInput id="org-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
          <TextInput id="org-size" label="Company Size" value={companySize} onChange={(e) => setCompanySize(e.target.value)} placeholder="51-200" />
          <TextInput id="org-country" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="India" />
        </div>
        <PrimaryButton
          type="button"
          onClick={async () => {
            try {
              await apiClient.app.updateOrganization({ name, industry, companySize, country });
              await qc.invalidateQueries({ queryKey: ["app"] });
              setToast({ variant: "success", title: "Organization settings updated in PostgreSQL." });
            } catch (err) {
              setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Permission denied or save failed." });
            }
          }}
        >
          Save Workspace Settings
        </PrimaryButton>
      </div>

      <div className="border border-[#26313B] bg-[#141A20] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-medium text-[#E8EDF2]">Active Refresh Token Sessions ({sessions.length})</h3>
            <p className="text-xs text-[#94A3B8]">Revoke individual token families or terminate all active sessions.</p>
          </div>
          <SecondaryButton
            type="button"
            onClick={async () => {
              await apiClient.revokeAllSessions();
              await qc.invalidateQueries({ queryKey: ["auth"] });
              setToast({ variant: "success", title: "All active sessions revoked." });
            }}
          >
            Revoke All Sessions
          </SecondaryButton>
        </div>
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#0B0F14]">
          {sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 p-3 font-mono text-xs">
              <div>
                <p className="text-[#E8EDF2]">{s.userAgent || "Browser Session"}</p>
                <p className="text-[#94A3B8]">IP: {s.ipAddress || "unknown"} • Expires: {s.expiresAt}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.revokeSession(s.id);
                  await qc.invalidateQueries({ queryKey: ["auth", "sessions"] });
                  setToast({ variant: "success", title: "Session revoked." });
                }}
                className="border border-[#EF4444]/60 px-2.5 py-1 text-[#EF4444] hover:bg-[#EF4444]/10"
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
      <SectionHeading eyebrow="ACCESS CONTROL" title="User Management" description="Manage organization member roles, invite verified users, and enforce RBAC permissions." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-3">
        <TextInput
          id="inv-email"
          label="Registered User Email"
          type="email"
          value={inviteEmail}
          onChange={(e) => setInviteEmail(e.target.value)}
          placeholder="controller@company.in"
        />
        <SelectField id="inv-role" label="Workspace Role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
          <option value="ADMIN">ADMIN</option>
          <option value="OPERATOR">OPERATOR</option>
          <option value="MEMBER">MEMBER</option>
          <option value="VIEWER">VIEWER</option>
        </SelectField>
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!inviteEmail.trim()) {
                setToast({ variant: "error", title: "Email address is required." });
                return;
              }
              try {
                await apiClient.app.inviteMember({ email: inviteEmail.trim(), role: inviteRole });
                setInviteEmail("");
                await qc.invalidateQueries({ queryKey: ["app", "members"] });
                setToast({ variant: "success", title: "Member added to organization" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Invite failed" });
              }
            }}
          >
            Add Member
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load organization members." onRetry={() => void refetch()} />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {members.map((m) => (
            <div key={m.userId} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{m.fullName}</p>
                <p className="font-mono text-xs text-[#94A3B8]">{m.email}</p>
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
                      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Role change rejected" });
                    }
                  }}
                  className="border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 font-mono text-xs text-[#E8EDF2]"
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
                  className="border border-[#26313B] bg-[#0B0F14] p-2 text-[#94A3B8] hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={confirmRemove !== null}
        title="Remove Organization Member"
        onClose={() => setConfirmRemove(null)}
      >
        {confirmRemove && (
          <div className="space-y-4">
            <p className="text-sm text-[#94A3B8]">
              Revoke workspace access for <span className="text-[#E8EDF2]">{confirmRemove.email}</span>?
            </p>
            <div className="flex justify-end gap-3">
              <SecondaryButton type="button" onClick={() => setConfirmRemove(null)}>Cancel</SecondaryButton>
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiClient.app.removeMember(confirmRemove.userId);
                    setConfirmRemove(null);
                    await qc.invalidateQueries({ queryKey: ["app", "members"] });
                    setToast({ variant: "success", title: "Member removed from workspace" });
                  } catch (err) {
                    setConfirmRemove(null);
                    setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Removal blocked" });
                  }
                }}
                className="border border-[#EF4444] bg-[#EF4444] px-4 py-2 text-sm font-medium text-[#0B0F14]"
              >
                Remove Member
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
