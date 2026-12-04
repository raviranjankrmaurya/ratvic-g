import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EmptyState,
  LoadingSkeleton,
  PrimaryButton,
  SectionHeading,
  StatsSection,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";

export function ApprovalsPage() {
  const qc = useQueryClient();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const { data: runs = [], isLoading } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const pending = runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL");

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="HUMAN AUTHORITY GATE"
        title="Pending Reconciliation Approvals"
        description="Automated payments are never released without signed human review on variance exceptions."
      />
      {isLoading ? (
        <LoadingSkeleton />
      ) : pending.length === 0 ? (
        <EmptyState
          title="No pending approvals"
          description="All reconciliation runs are either auto-cleared or already reviewed."
        />
      ) : (
        <div className="space-y-4">
          {pending.map((run) => (
            <div key={run.id} className="border border-[#26313B] bg-[#141A20] p-5 space-y-3">
              <div className="flex flex-wrap justify-between font-mono text-xs">
                <span className="text-[#E8EDF2]">
                  {run.purchaseOrderNumber} / {run.invoiceNumber}
                </span>
                <span className="text-[#F59E0B]">Variance: {run.currency} {run.totalVariance.toFixed(2)}</span>
              </div>
              <div className="flex flex-wrap gap-3">
                <input
                  value={notes[run.id] || ""}
                  onChange={(e) => setNotes((p) => ({ ...p, [run.id]: e.target.value }))}
                  placeholder="Approval audit note..."
                  className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.app.decideApproval(run.id, "APPROVED", notes[run.id] || "Approved");
                    await qc.invalidateQueries({ queryKey: ["app"] });
                  }}
                  className="border border-[#22C55E] bg-[#22C55E]/15 px-3 py-1.5 font-mono text-xs text-[#22C55E]"
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.app.decideApproval(run.id, "REJECTED", notes[run.id] || "Rejected");
                    await qc.invalidateQueries({ queryKey: ["app"] });
                  }}
                  className="border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 font-mono text-xs text-[#EF4444]"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AnalyticsPage() {
  const { data: runs = [] } = useQuery({
    queryKey: ["app", "reconciliations"],
    queryFn: apiClient.app.getReconciliations,
  });

  const total = runs.length;
  const approved = runs.filter((r) => r.approvalStatus === "APPROVED" || r.approvalStatus === "AUTO_CLEARED").length;
  const rejected = runs.filter((r) => r.approvalStatus === "REJECTED").length;
  const pending = runs.filter((r) => r.approvalStatus === "PENDING_APPROVAL").length;

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="OPERATIONAL TELEMETRY" title="Analytics" description="Live totals derived from your organization's PostgreSQL records." />
      <StatsSection
        items={[
          { label: "TOTAL EVALUATIONS", value: String(total), note: "Executed via Rust Engine" },
          { label: "CLEARED / APPROVED", value: String(approved), note: "Auto-matched or signed off" },
          { label: "PENDING REVIEW", value: String(pending), note: "Held for human authority" },
          { label: "REJECTED INVOICES", value: String(rejected), note: "Blocked from ERP posting" },
        ]}
      />
    </div>
  );
}

export function AuditLogsPage() {
  const [search, setSearch] = useState("");
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["app", "audit-logs"],
    queryFn: apiClient.app.getAuditLogs,
  });

  const filtered = logs.filter(
    (l) =>
      !search.trim() ||
      l.eventType.toLowerCase().includes(search.toLowerCase()) ||
      l.outcome.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SECURITY LEDGER" title="Audit Logs" description="Immutable append-only activity log for your account and workspace." />
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter by event type or outcome..."
        className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
      />
      {isLoading ? (
        <LoadingSkeleton />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">EVENT</th>
                <th className="p-3">RESOURCE</th>
                <th className="p-3">OUTCOME</th>
                <th className="p-3">TIMESTAMP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-[#E8EDF2]">{l.eventType}</td>
                  <td className="p-3 text-[#94A3B8]">{l.resourceType || "-"}</td>
                  <td className="p-3 text-[#3DDC97]">{l.outcome}</td>
                  <td className="p-3 text-[#94A3B8]">{l.createdAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function OrganizationSettingsPage() {
  const { data: onboarding } = useQuery({
    queryKey: ["onboarding"],
    queryFn: apiClient.getOnboarding,
  });
  const [companyName, setCompanyName] = useState("");
  const [industry, setIndustry] = useState("");
  const [toast, setToast] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="CONFIGURATION" title="Organization Settings" description="Update your workspace profile and deployment metadata." />
      {toast && <Toast variant="success" title={toast} onDismiss={() => setToast(null)} />}
      <div className="max-w-xl space-y-4 border border-[#26313B] bg-[#141A20] p-6">
        <TextInput
          id="org-name"
          label="Company Name"
          value={companyName || onboarding?.companyName || ""}
          onChange={(e) => setCompanyName(e.target.value)}
        />
        <TextInput
          id="org-ind"
          label="Industry"
          value={industry || onboarding?.industry || ""}
          onChange={(e) => setIndustry(e.target.value)}
        />
        <PrimaryButton
          type="button"
          onClick={async () => {
            await apiClient.saveOnboarding({
              companyName: companyName || onboarding?.companyName || "Workspace",
              industry: industry || onboarding?.industry || "Manufacturing",
              skip: false,
            });
            setToast("Organization settings persisted to PostgreSQL.");
          }}
        >
          Save Settings
        </PrimaryButton>
      </div>
    </div>
  );
}

export function UserManagementPage() {
  const qc = useQueryClient();
  const { data: members = [], isLoading } = useQuery({
    queryKey: ["app", "members"],
    queryFn: apiClient.app.getMembers,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="ACCESS CONTROL" title="User Management" description="Manage organization member roles and approval permissions." />
      {isLoading ? (
        <LoadingSkeleton />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {members.map((m) => (
            <div key={m.userId} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{m.fullName}</p>
                <p className="font-mono text-xs text-[#94A3B8]">{m.email}</p>
              </div>
              <select
                value={m.memberRole}
                onChange={async (e) => {
                  await apiClient.app.updateMemberRole(m.userId, e.target.value);
                  await qc.invalidateQueries({ queryKey: ["app", "members"] });
                }}
                className="border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 font-mono text-xs text-[#E8EDF2]"
              >
                <option value="OWNER">OWNER</option>
                <option value="ADMIN">ADMIN</option>
                <option value="APPROVER">APPROVER</option>
                <option value="MEMBER">MEMBER</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
