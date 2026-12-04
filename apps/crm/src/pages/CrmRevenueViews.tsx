import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SectionHeading,
  SelectField,
  StatsSection,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import { apiClient, ApiError } from "../lib/api";

export function ActivitiesView() {
  const qc = useQueryClient();
  const [activityType, setActivityType] = useState("CALL");
  const [summary, setSummary] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: activities = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "activities"],
    queryFn: apiClient.crm.getActivities,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="TIMELINE" title="Activities" description="Automated deal transitions, lead conversions, and operator call/meeting logs." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <SelectField id="act-type" label="Activity Type" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
          <option value="CALL">CALL</option>
          <option value="ARCHITECTURE_DEMO">ARCHITECTURE_DEMO</option>
          <option value="NOTE">NOTE</option>
          <option value="EMAIL">EMAIL</option>
        </SelectField>
        <div className="sm:col-span-2">
          <TextInput id="act-sum" label="Summary" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Completed SAP PO schema walkthrough with controller" />
        </div>
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!summary.trim()) {
                setToast({ variant: "error", title: "Summary is required." });
                return;
              }
              try {
                await apiClient.crm.createActivity({ activityType, summary: summary.trim() });
                setSummary("");
                await qc.invalidateQueries({ queryKey: ["crm", "activities"] });
                setToast({ variant: "success", title: "Activity logged" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            Log Activity
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load activity log." onRetry={() => void refetch()} />
      ) : activities.length === 0 ? (
        <EmptyState title="No CRM activities recorded yet" description="Log a call, demo, or convert a lead to populate the activity timeline." />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {activities.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="font-mono text-[11px] text-[#3DDC97]">{a.activityType}</p>
                <p className="mt-1 text-sm text-[#E8EDF2]">{a.summary}</p>
              </div>
              <div className="text-right font-mono text-[11px] text-[#94A3B8]">
                <p>{a.actorEmail}</p>
                <p>{a.createdAt}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProposalsView() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [dealId, setDealId] = useState("");
  const [totalValueUsd, setTotalValueUsd] = useState("48000");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: proposals = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "proposals"],
    queryFn: apiClient.crm.getProposals,
  });
  const { data: deals = [] } = useQuery({ queryKey: ["crm", "deals"], queryFn: apiClient.crm.getDeals });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="COMMERCIAL SOW" title="Proposals" description="Draft, issue, and track acceptance of enterprise architecture proposals." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <TextInput id="prop-title" label="Proposal Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="3-Way PO Reconciliation Pod SOW" />
        <SelectField id="prop-deal" label="Linked Deal (Optional)" value={dealId} onChange={(e) => setDealId(e.target.value)}>
          <option value="">-- Unlinked --</option>
          {deals.map((d) => (
            <option key={d.id} value={d.id}>
              {d.title} (${d.amountUsd})
            </option>
          ))}
        </SelectField>
        <TextInput id="prop-val" label="Value (USD)" type="number" value={totalValueUsd} onChange={(e) => setTotalValueUsd(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!title.trim()) {
                setToast({ variant: "error", title: "Proposal title is required." });
                return;
              }
              try {
                await apiClient.crm.createProposal({
                  title: title.trim(),
                  dealId: dealId || undefined,
                  totalValueUsd: Number(totalValueUsd) || 0,
                  status: "DRAFT",
                });
                setTitle("");
                await qc.invalidateQueries({ queryKey: ["crm"] });
                setToast({ variant: "success", title: "Proposal saved" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            Create Proposal
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load proposals." onRetry={() => void refetch()} />
      ) : proposals.length === 0 ? (
        <EmptyState title="No proposals drafted" description="Draft a commercial SOW proposal above." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#26313B] text-[#94A3B8]">
                <th className="p-3">PROPOSAL</th>
                <th className="p-3">VALUE</th>
                <th className="p-3">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {proposals.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 text-[#E8EDF2]">{p.title}</td>
                  <td className="p-3 text-[#3DDC97]">${Number(p.totalValueUsd).toLocaleString()}</td>
                  <td className="p-3">
                    <select
                      value={p.status}
                      onChange={async (e) => {
                        await apiClient.crm.updateProposalStatus(p.id, e.target.value);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: `Proposal marked ${e.target.value}` });
                      }}
                      className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-xs text-[#E8EDF2]"
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="SENT">SENT</option>
                      <option value="ACCEPTED">ACCEPTED</option>
                      <option value="DECLINED">DECLINED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ReportsView() {
  const { data: report, isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "reports"],
    queryFn: apiClient.crm.getReports,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  if (error || !report) return <ErrorState description="Failed to generate CRM reports." onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="REVENUE & OUTREACH TELEMETRY" title="Reports" description="Real-time CRM conversion, pipeline value, proposal acceptance, and consented email delivery aggregates." />

      <StatsSection
        items={[
          { label: "OPEN PIPELINE (USD)", value: `$${Number(report.openPipelineUsd).toLocaleString()}`, note: `${report.totalDeals} active deals` },
          { label: "CLOSED WON (USD)", value: `$${Number(report.closedWonUsd).toLocaleString()}`, note: "Recognized wins" },
          { label: "CONSENTED CONTACTS", value: `${report.consentedContacts} / ${report.totalContacts}`, note: `${report.suppressedContacts} suppressed` },
          { label: "EMAILS DELIVERED", value: `${report.totalEmailsDelivered} / ${report.totalEmailsSent}`, note: `${report.totalEmailsBounced} bounced/failed` },
        ]}
      />

      <div className="grid gap-6 md:grid-cols-2 font-mono text-xs">
        <div className="border border-[#26313B] bg-[#141A20] p-5 space-y-2.5">
          <h3 className="text-[#3DDC97]">FUNNEL &amp; PROPOSALS</h3>
          <div className="flex justify-between text-[#E8EDF2]"><span>Inbound Leads</span><span>{report.totalLeads}</span></div>
          <div className="flex justify-between text-[#E8EDF2]"><span>Converted Leads</span><span>{report.convertedLeads}</span></div>
          <div className="flex justify-between text-[#E8EDF2]"><span>Company Accounts</span><span>{report.totalCompanies}</span></div>
          <div className="flex justify-between text-[#E8EDF2]"><span>Accepted Proposals USD</span><span className="text-[#22C55E]">${Number(report.acceptedProposalsUsd).toLocaleString()}</span></div>
        </div>
        <div className="border border-[#26313B] bg-[#141A20] p-5 space-y-2.5">
          <h3 className="text-[#3DDC97]">RESEND CAMPAIGN TELEMETRY</h3>
          <div className="flex justify-between text-[#E8EDF2]"><span>Total Campaigns</span><span>{report.totalCampaigns}</span></div>
          <div className="flex justify-between text-[#E8EDF2]"><span>Total Dispatched</span><span>{report.totalEmailsSent}</span></div>
          <div className="flex justify-between text-[#E8EDF2]"><span>Delivered cleanly</span><span className="text-[#22C55E]">{report.totalEmailsDelivered}</span></div>
          <div className="flex justify-between text-[#E8EDF2]"><span>Suppressed Contacts</span><span className="text-[#EF4444]">{report.suppressedContacts}</span></div>
        </div>
      </div>
    </div>
  );
}
