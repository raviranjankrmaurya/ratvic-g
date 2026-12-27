// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { LoadingSkeleton, SecondaryButton } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import { formatMoney, formatTimestamp, KpiCard, QueryErrorBanner, StatusBadge } from "../components/AdminPrimitives";

export function OverviewPage() {
  const navigate = useNavigate();
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: apiClient.admin.getOverview,
  });

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (isError) return <QueryErrorBanner error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#007A74]">
            Control Plane Telemetry
          </p>
          <h1 className="mt-1 text-xl font-semibold text-[#E8EDF2]">
            Platform Operations &amp; Governance Overview
          </h1>
        </div>
        <SecondaryButton disabled={isFetching} onClick={() => void refetch()} className="px-3 py-1.5 text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} /> Refresh Telemetry
        </SecondaryButton>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Organizations"
          value={data.totalOrganizations}
          hint={`${data.activeOrganizations} active · ${data.suspendedOrganizations} suspended`}
          accent="teal"
          onClick={() => navigate("/organizations")}
        />
        <KpiCard
          label="Platform Users"
          value={data.totalUsers}
          hint={`${data.verifiedUsers} verified · ${data.adminUsers} admins`}
          onClick={() => navigate("/users")}
        />
        <KpiCard
          label="Active MRR"
          value={formatMoney(data.activeMrrUsd)}
          hint={`Collected ${formatMoney(data.totalCollectedUsd)} / Invoiced ${formatMoney(data.totalInvoicedUsd)}`}
          accent="mint"
          onClick={() => navigate("/billing")}
        />
        <KpiCard
          label="Security Alerts"
          value={data.openSecurityAlerts}
          hint={data.openSecurityAlerts > 0 ? "Requires triage in Audit Center" : "No unacknowledged alerts"}
          accent={data.openSecurityAlerts > 0 ? "red" : "mint"}
          onClick={() => navigate("/audit-security")}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="AI Agents Fleet"
          value={data.activeAgents}
          hint={`${data.emergencyDisabledAgents} emergency disabled`}
          accent={data.emergencyDisabledAgents > 0 ? "amber" : "teal"}
          onClick={() => navigate("/agents")}
        />
        <KpiCard
          label="ERP Integrations"
          value={data.connectedIntegrations}
          hint={`${data.pausedOrErroredIntegrations} paused or errored`}
          onClick={() => navigate("/integrations")}
        />
        <KpiCard
          label="Delivery Projects"
          value={data.totalProjects}
          hint={`${data.projectsAtRisk} at risk or blocked`}
          accent={data.projectsAtRisk > 0 ? "amber" : "teal"}
          onClick={() => navigate("/projects")}
        />
        <KpiCard
          label="Support Queue"
          value={data.openSupportTickets}
          hint={`${data.escalatedOrCriticalTickets} critical or escalated`}
          accent={data.escalatedOrCriticalTickets > 0 ? "red" : "teal"}
          onClick={() => navigate("/tickets")}
        />
      </div>

      {/* Runtime Health Probes & Security Signals */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          <div className="flex items-center justify-between border-b border-[#26313B] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#E8EDF2]">Infrastructure &amp; Runtime Probes</h3>
            <button
              type="button"
              onClick={() => navigate("/system-config")}
              className="text-xs font-medium text-[#007A74] hover:underline"
            >
              Manage Runtime →
            </button>
          </div>
          <div className="divide-y divide-[#26313B]">
            {(data.runtimeHealth || []).map((probe) => (
              <div key={probe.serviceName} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-mono text-[#E8EDF2]">{probe.serviceName}</p>
                    {probe.configurationStatus && (
                      <span className="font-mono text-[10px] text-[#94A3B8]">
                        ({probe.configurationStatus})
                      </span>
                    )}
                  </div>
                  <p className="truncate text-[11px] text-[#94A3B8]" title={probe.reason || probe.errorMessage || probe.endpointOrTarget || ""}>
                    {probe.reason || probe.errorMessage || probe.endpointOrTarget || "Probe verified"}
                  </p>
                  {probe.lastSuccessAt && (
                    <p className="font-mono text-[10px] text-[#94A3B8]/80">
                      Last healthy: {formatTimestamp(probe.lastSuccessAt)}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2.5">
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {probe.latencyMs !== null && probe.latencyMs !== undefined ? `${probe.latencyMs}ms` : ""}
                  </span>
                  <StatusBadge status={probe.status} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          <div className="flex items-center justify-between border-b border-[#26313B] px-5 py-3.5">
            <h3 className="text-sm font-semibold text-[#E8EDF2]">Open &amp; Recent Security Alerts</h3>
            <button
              type="button"
              onClick={() => navigate("/audit-security")}
              className="text-xs font-medium text-[#007A74] hover:underline"
            >
              Audit Center →
            </button>
          </div>
          {data.securityAlerts && data.securityAlerts.length > 0 ? (
            <div className="divide-y divide-[#26313B]">
              {data.securityAlerts.map((a) => (
                <div key={a.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#E8EDF2]">{a.summary}</p>
                    <p className="font-mono text-[11px] text-[#94A3B8]">
                      {a.actorEmail || "system"} · {formatTimestamp(a.createdAt)}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusBadge status={a.severity} />
                    <StatusBadge status={a.status} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-xs text-[#94A3B8]">
              No security alerts recorded in the control plane ledger.
            </div>
          )}
        </section>
      </div>

      {/* Recent Admin Activity */}
      <section className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
        <div className="flex items-center justify-between border-b border-[#26313B] px-5 py-3.5">
          <h3 className="text-sm font-semibold text-[#E8EDF2]">Recent Platform Audit Stream</h3>
          <span className="font-mono text-[11px] text-[#94A3B8]">
            Billing statuses: {Object.entries(data.subscriptionBreakdown || {}).map(([k, v]) => `${k}:${v}`).join(" · ") || "none"}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Event Type</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Target</th>
                <th className="px-4 py-2.5">Severity</th>
                <th className="px-4 py-2.5">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {(data.recentAdminActivity || []).map((ev) => (
                <tr key={ev.id} className="hover:bg-[#1B232B]">
                  <td className="px-4 py-2 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(ev.createdAt)}</td>
                  <td className="px-4 py-2 font-mono text-[#E8EDF2]">{ev.eventType}</td>
                  <td className="px-4 py-2 text-[#94A3B8]">{ev.actorEmail || "system"}</td>
                  <td className="px-4 py-2 font-mono text-[11px] text-[#94A3B8]">
                    {ev.resourceType || "—"}:{ev.resourceId ? ev.resourceId.slice(0, 8) : "—"}
                  </td>
                  <td className="px-4 py-2"><StatusBadge status={ev.severity || "INFO"} /></td>
                  <td className="px-4 py-2"><StatusBadge status={ev.outcome} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
