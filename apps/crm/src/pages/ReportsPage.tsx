// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { ErrorState, LoadingSkeleton, SecondaryButton } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import { CrmPageHeader, CrmToast, KpiCard, extractErrorMessage, formatMoney } from "../components/CrmPrimitives";

export default function ReportsPage() {
  const [rangeDays, setRangeDays] = useState(0);
  const [ownerEmail, setOwnerEmail] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);

  const { data: r, isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "reports", rangeDays, ownerEmail],
    placeholderData: (prev) => prev,
    queryFn: () =>
      apiClient.crm.getReports({
        rangeDays: rangeDays || undefined,
        ownerEmail: ownerEmail.trim() || undefined,
      }),
  });

  if (isLoading) return <LoadingSkeleton rows={5} />;
  if (error || !r) return <ErrorState description="Failed to load CRM reports." onRetry={() => void refetch()} />;

  const leadsBySource = Object.entries(r.leadsBySource ?? {});

  return (
    <div className="space-y-6">
      <CrmPageHeader
        eyebrow="REVENUE & GROWTH TELEMETRY"
        title="Analytics & Reports"
        description="Real-time commercial conversion rates, pipeline quality, proposal acceptance, and verified email deliverability."
        actions={
          <>
            <div className="inline-flex overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
              {[
                { label: "30D", val: 30 },
                { label: "90D", val: 90 },
                { label: "ALL TIME", val: 0 },
              ].map((o) => (
                <button
                  key={o.label}
                  type="button"
                  onClick={() => setRangeDays(o.val)}
                  className={`px-3 py-1.5 font-mono text-xs ${
                    rangeDays === o.val ? "bg-[#007A74] text-[#E8EDF2]" : "text-[#94A3B8] hover:bg-[#1B232B]"
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <input
              aria-label="Filter reports by owner email"
              value={ownerEmail}
              onChange={(e) => setOwnerEmail(e.target.value)}
              placeholder="Filter owner email..."
              className="rounded-xl border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#E8EDF2]"
            />
            <SecondaryButton type="button" onClick={() => window.print()}>
              <Printer className="mr-1.5 h-3.5 w-3.5" /> Print / PDF
            </SecondaryButton>
            <SecondaryButton
              type="button"
              onClick={() => {
                setExportError(null);
                const sp = new URLSearchParams();
                if (rangeDays) sp.set("rangeDays", String(rangeDays));
                if (ownerEmail.trim()) sp.set("ownerEmail", ownerEmail.trim());
                const qs = sp.toString();
                void apiClient
                  .downloadFile(`/api/v1/crm/reports/export${qs ? `?${qs}` : ""}`, "crm-reports.csv")
                  .catch((err) => setExportError(extractErrorMessage(err, "Could not export CRM report CSV.")));
              }}
            >
              <Download className="mr-1.5 h-3.5 w-3.5 text-[#3DDC97]" /> Export CSV
            </SecondaryButton>
          </>
        }
      />

      {exportError && <CrmToast variant="error" title="Export failed" description={exportError} onDismiss={() => setExportError(null)} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Lead Conversion Rate" value={`${r.leadConversionRatePct ?? 0}%`} hint={`${r.convertedLeads} / ${r.totalLeads} leads converted`} accent="teal" />
        <KpiCard label="Open Pipeline Value" value={formatMoney(r.openPipelineUsd)} hint={`${r.totalDeals} active/tracked deals`} />
        <KpiCard label="Weighted Pipeline" value={formatMoney(r.weightedPipelineUsd ?? 0)} hint="Probability-adjusted forecast" accent="teal" />
        <KpiCard label="Closed Won Contracts" value={formatMoney(r.closedWonUsd)} hint={`Win Rate: ${r.winRatePct ?? 0}% • Lost: ${formatMoney(r.closedLostUsd ?? 0)}`} accent="green" />
        <KpiCard label="Average Deal Size" value={formatMoney(r.averageDealSizeUsd ?? 0)} hint={`Avg Cycle: ${r.avgSalesCycleDays ?? 0} days`} />
        <KpiCard label="Accepted Proposals" value={formatMoney(r.acceptedProposalsUsd)} hint={`Acceptance Rate: ${r.proposalAcceptanceRatePct ?? 0}%`} accent="green" />
        <KpiCard label="Consented Audience" value={r.consentedContacts} hint={`${r.suppressedContacts} suppressed out of ${r.totalContacts}`} accent="teal" />
        <KpiCard
          label="Email Deliverability"
          value={`${r.totalEmailsDelivered} / ${r.totalEmailsAccepted ?? r.totalEmailsSent}`}
          hint={`${r.totalEmailsBounced} bounced (${r.emailBounceRatePct ?? 0}%) • ${r.totalEmailsComplained ?? 0} complained`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-5">
          <p className="font-mono text-xs text-[#3DDC97]">ACQUISITION CHANNELS</p>
          <h2 className="mt-1 text-sm font-semibold text-[#E8EDF2]">Leads by Source</h2>
          <div className="mt-4 space-y-2.5 text-xs">
            {leadsBySource.length === 0 ? (
              <p className="text-[#94A3B8]">No lead source data recorded yet.</p>
            ) : (
              leadsBySource.map(([src, cnt]) => (
                <div key={src} className="flex items-center justify-between border-b border-[#26313B] pb-2">
                  <span className="font-mono text-[#E8EDF2]">{src}</span>
                  <span className="font-mono text-[#3DDC97]">{cnt}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-5">
          <p className="font-mono text-xs text-[#3DDC97]">OUTREACH &amp; COMPLIANCE FUNNEL</p>
          <h2 className="mt-1 text-sm font-semibold text-[#E8EDF2]">Resend Campaign Verification</h2>
          <div className="mt-4 space-y-2.5 text-xs">
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Provider Accepted (Sent)</span>
              <span className="font-mono text-[#E8EDF2]">{r.totalEmailsAccepted ?? r.totalEmailsSent}</span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Webhook Confirmed Delivered</span>
              <span className="font-mono text-[#22C55E]">{r.totalEmailsDelivered}</span>
            </div>
            <div className="flex justify-between border-b border-[#26313B] pb-2">
              <span className="text-[#94A3B8]">Hard Bounces</span>
              <span className="font-mono text-[#EF4444]">{r.totalEmailsBounced}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94A3B8]">Global Suppression List</span>
              <span className="font-mono text-[#F59E0B]">{r.suppressedContacts}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
