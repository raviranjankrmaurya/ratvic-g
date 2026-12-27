// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, CheckCircle2, RefreshCw } from "lucide-react";
import {
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import {
  CrmPageHeader,
  CrmToast,
  KpiCard,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
  formatLabel,
  formatMoney,
} from "../components/CrmPrimitives";

export default function OverviewDashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [rangeDays, setRangeDays] = useState<number>(30);
  const [ownerFilter, setOwnerFilter] = useState<string>("");
  const [togglingTaskId, setTogglingTaskId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);

  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ["crm", "overview", rangeDays, ownerFilter],
    placeholderData: (prev) => prev,
    queryFn: () =>
      apiClient.crm.getOverview({
        rangeDays: rangeDays || undefined,
        ownerEmail: ownerFilter.trim() || undefined,
      }),
  });

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (error || !data) {
    return (
      <ErrorState
        description="Unable to load live CRM metrics right now."
        onRetry={() => void refetch()}
      />
    );
  }

  const { kpis, pipelineFunnel, ownerPerformance, recentLeads, upcomingTasks, recentActivities, recentDeals, recentProposals, recentCampaigns } =
    data;

  const maxStageVal = Math.max(1, ...pipelineFunnel.map((s) => Number(s.valueUsd || 0)));

  return (
    <div className="space-y-6">
      <CrmPageHeader
        eyebrow="Revenue Operations"
        title="CRM Overview"
        description="Pipeline velocity, conversions, proposals, and campaign delivery."
        actions={
          <>
            <div className="inline-flex rounded-full border border-[#26313B] bg-[#141A20] p-1">
              {[
                { label: "7D", val: 7 },
                { label: "30D", val: 30 },
                { label: "90D", val: 90 },
                { label: "ALL", val: 0 },
              ].map((opt) => (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => setRangeDays(opt.val)}
                  className={`rounded-full px-3 py-1 font-mono text-xs transition-colors ${
                    rangeDays === opt.val
                      ? "bg-[#007A74] text-white"
                      : "text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              aria-label="Filter CRM overview by owner email"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              placeholder="Filter owner email..."
              className="rounded-full border border-[#26313B] bg-[#141A20] px-4 py-2 text-xs text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
            <SecondaryButton type="button" onClick={() => void refetch()}>
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
              Refresh
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => navigate("/leads")}>
              Open Leads <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </PrimaryButton>
          </>
        }
      />

      {/* 12 Interactive KPI Cards */}
      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <KpiCard label="Total Leads" value={kpis.totalLeads} hint={`${kpis.qualifiedLeads} qualified`} onClick={() => navigate("/leads")} />
        <KpiCard label="Lead Conversion" value={`${kpis.leadConversionRatePct}%`} hint={`${kpis.convertedLeads} converted`} accent="teal" onClick={() => navigate("/leads?stage=CONVERTED")} />
        <KpiCard label="Open Pipeline" value={formatMoney(kpis.openPipelineUsd)} hint={`${kpis.openDealsCount} active deals`} onClick={() => navigate("/pipeline")} />
        <KpiCard label="Weighted Pipeline" value={formatMoney(kpis.weightedPipelineUsd)} hint="Stage-probability adjusted" accent="teal" onClick={() => navigate("/pipeline")} />
        <KpiCard
          label="Closed Won Contracts"
          value={formatMoney(kpis.closedWonContractValueUsd)}
          hint="Signed contract value (non-ERP)"
          accent="green"
          onClick={() => navigate("/deals?stage=CLOSED_WON")}
        />
        <KpiCard
          label="Overdue Tasks"
          value={kpis.overdueTasksCount}
          hint={`${kpis.openTasksCount} open tasks`}
          accent={kpis.overdueTasksCount > 0 ? "amber" : "green"}
          onClick={() => navigate("/tasks")}
        />
        <KpiCard label="Active Companies" value={kpis.activeCompanies ?? kpis.totalCompanies} hint={`${kpis.customerCompanies} marked Customer`} onClick={() => navigate("/companies")} />
        <KpiCard label="Consented Contacts" value={kpis.consentedContacts} hint={`Of ${kpis.totalContacts} total`} accent="green" onClick={() => navigate("/contacts")} />
        <KpiCard label="Suppressed Emails" value={kpis.suppressedContacts} hint="Opted out or bounced" accent={kpis.suppressedContacts > 0 ? "red" : undefined} onClick={() => navigate("/email-campaigns")} />
        <KpiCard label="Pending Proposals" value={kpis.pendingProposalsCount} hint={`${formatMoney(kpis.acceptedProposalsUsd)} accepted`} onClick={() => navigate("/proposals")} />
        <KpiCard label="Emails Accepted" value={kpis.totalEmailsAccepted} hint={`${kpis.totalCampaigns} campaigns`} onClick={() => navigate("/email-campaigns")} />
        <KpiCard label="Confirmed Delivered" value={kpis.totalEmailsDelivered} hint={`${kpis.totalEmailsBounced} bounced (${kpis.emailBounceRatePct ?? 0}%)`} accent="teal" onClick={() => navigate("/email-campaigns")} />
      </div>

      {/* Pipeline Funnel + Owner Performance */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-[#26313B] pb-3.5">
            <div>
              <p className="text-xs font-medium text-[#007A74]">Revenue Pipeline Funnel</p>
              <h2 className="text-base font-semibold text-[#E8EDF2]">Stage Value Distribution</h2>
            </div>
            <button type="button" onClick={() => navigate("/pipeline")} className="text-xs font-medium text-[#007A74] hover:underline">
              Open Kanban →
            </button>
          </div>
          <div className="mt-4 space-y-3.5">
            {pipelineFunnel.map((s) => {
              const pct = Math.max(4, Math.round((Number(s.valueUsd || 0) / maxStageVal) * 100));
              return (
                <button
                  key={s.stage}
                  type="button"
                  onClick={() => navigate(`/deals?stage=${s.stage}`)}
                  className="block w-full text-left group"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#E8EDF2] group-hover:text-[#007A74]">{formatLabel(s.stage)}</span>
                    <span className="font-mono text-[#94A3B8]">
                      {s.count} deal(s) • {formatMoney(s.valueUsd)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[#0B0F14]">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        s.stage === "CLOSED_WON"
                          ? "bg-[#22C55E]"
                          : s.stage === "CLOSED_LOST"
                          ? "bg-[#EF4444]/70"
                          : "bg-[#007A74]"
                      }`}
                      style={{ width: `${s.count === 0 ? 0 : pct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6">
          <div className="border-b border-[#26313B] pb-3.5">
            <p className="text-xs font-medium text-[#007A74]">Team Performance</p>
            <h2 className="text-base font-semibold text-[#E8EDF2]">Owner Pipeline &amp; Closed Won</h2>
          </div>
          <div className="mt-3 divide-y divide-[#26313B]">
            {ownerPerformance.length === 0 ? (
              <p className="py-6 text-xs text-[#94A3B8]">No deal ownership data recorded in this range.</p>
            ) : (
              ownerPerformance.map((op) => (
                <div key={op.ownerEmail} className="py-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="truncate font-mono text-[#E8EDF2]">{op.ownerEmail}</span>
                    <span className="font-mono text-[#3DDC97]">{formatMoney(op.closedWonUsd)}</span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                    {op.dealCount} deals ({op.wonCount} won) • {formatMoney(op.pipelineUsd)} active
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Leads & Upcoming Tasks */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6">
          <div className="flex items-center justify-between border-b border-[#26313B] pb-3.5">
            <h2 className="text-base font-semibold text-[#E8EDF2]">Recent Inbound &amp; Sales Leads</h2>
            <button type="button" onClick={() => navigate("/leads")} className="text-xs font-medium text-[#007A74] hover:underline">
              View All →
            </button>
          </div>
          <div className="mt-3 divide-y divide-[#26313B]">
            {recentLeads.length === 0 ? (
              <p className="py-6 text-xs text-[#94A3B8]">No leads match the selected filter.</p>
            ) : (
              recentLeads.map((l) => (
                <div key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#E8EDF2]">{l.fullName}</p>
                    <p className="truncate text-[11px] text-[#94A3B8]">
                      {l.companyName} • {l.email}
                    </p>
                  </div>
                  <StatusPill status={l.qualificationStage} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6">
          <div className="flex items-center justify-between border-b border-[#26313B] pb-3.5">
            <h2 className="text-base font-semibold text-[#E8EDF2]">Upcoming Follow-up Tasks</h2>
            <button type="button" onClick={() => navigate("/tasks")} className="text-xs font-medium text-[#007A74] hover:underline">
              Manage Tasks →
            </button>
          </div>
          <div className="mt-3 divide-y divide-[#26313B]">
            {upcomingTasks.length === 0 ? (
              <p className="py-6 text-xs text-[#94A3B8]">All open tasks are complete.</p>
            ) : (
              upcomingTasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#E8EDF2]">{t.title}</p>
                    <p className="font-mono text-[11px] text-[#94A3B8]">
                      {t.assigneeEmail} • Due {t.dueDate || "Unscheduled"}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={togglingTaskId === t.id}
                    onClick={async () => {
                      setTogglingTaskId(t.id);
                      try {
                        await apiClient.crm.toggleTask(t.id);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: "Task updated" });
                      } catch (err) {
                        setToast({ variant: "error", title: "Task update failed", description: extractErrorMessage(err, "Try again.") });
                      } finally {
                        setTogglingTaskId(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-[#26313B] px-3 py-1 font-mono text-[10px] text-[#007A74] transition-colors hover:border-[#007A74] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" /> Complete
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Deals, Proposals, Campaigns, Activities */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6">
          <div className="flex items-center justify-between border-b border-[#26313B] pb-3.5">
            <h2 className="text-base font-semibold text-[#E8EDF2]">Recent Deals &amp; Proposals</h2>
            <button type="button" onClick={() => navigate("/proposals")} className="text-xs font-medium text-[#007A74] hover:underline">
              Proposals →
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            {recentDeals.length === 0 && recentProposals.length === 0 ? (
              <p className="py-6 text-xs text-[#94A3B8]">No deals or proposals recorded in this range.</p>
            ) : (
              <>
                {recentDeals.slice(0, 4).map((d) => (
                  <div key={d.id} className="flex items-center justify-between rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{d.title}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        {d.companyName} • {formatMoney(d.amountUsd, d.currency || "USD")} ({d.probability ?? 20}%)
                      </p>
                    </div>
                    <StatusPill status={d.stage} />
                  </div>
                ))}
                {recentProposals.slice(0, 2).map((p) => (
                  <div key={p.id} className="flex items-center justify-between rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{p.title}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">
                        {p.proposalNumber || "SOW"} v{p.version ?? 1} • {formatMoney(p.totalValueUsd, p.currency || "USD")}
                      </p>
                    </div>
                    <StatusPill status={p.status} />
                  </div>
                ))}
              </>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6">
          <div className="flex items-center justify-between border-b border-[#26313B] pb-3.5">
            <h2 className="text-base font-semibold text-[#E8EDF2]">Recent Activities &amp; Campaigns</h2>
            <button type="button" onClick={() => navigate("/activities")} className="text-xs font-medium text-[#007A74] hover:underline">
              Full Timeline →
            </button>
          </div>
          <div className="mt-3 divide-y divide-[#26313B]">
            {recentActivities.length === 0 && recentCampaigns.length === 0 ? (
              <p className="py-6 text-xs text-[#94A3B8]">No recent CRM activities or email campaigns in this range.</p>
            ) : (
              <>
                {recentActivities.slice(0, 5).map((a) => (
                  <div key={a.id} className="py-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] text-[#3DDC97]">{formatLabel(a.activityType)}</span>
                      <span className="font-mono text-[10px] text-[#94A3B8]">{formatDateShort(a.createdAt)}</span>
                    </div>
                    <p className="mt-0.5 text-[#E8EDF2]">{a.summary}</p>
                  </div>
                ))}
                {recentCampaigns.slice(0, 2).map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{c.name}</p>
                      <p className="font-mono text-[10px] text-[#94A3B8]">
                        Accepted: {c.sentCount} • Delivered: {c.deliveredCount} • Bounced: {c.bouncedCount}
                      </p>
                    </div>
                    <StatusPill status={c.status} />
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
