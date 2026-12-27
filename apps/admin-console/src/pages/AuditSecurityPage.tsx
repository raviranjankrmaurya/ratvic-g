// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Eye, RefreshCw, ShieldCheck } from "lucide-react";
import { Drawer, LoadingSkeleton, PrimaryButton, SecondaryButton, Tabs } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { AuditLedgerRow, SecurityAlertItem } from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatTimestamp,
  KpiCard,
  PaginationBar,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

export function AuditSecurityPage() {
  const qc = useQueryClient();
  const [subTab, setSubTab] = useState("ledger");
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("");
  const [outcomeFilter, setOutcomeFilter] = useState("");
  const [eventTypeFilter, setEventTypeFilter] = useState("");
  const [actorEmailFilter, setActorEmailFilter] = useState("");
  const [page, setPage] = useState(0);
  const [alertPage, setAlertPage] = useState(0);
  const [alertStatusFilter, setAlertStatusFilter] = useState("");
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<unknown>(null);
  const [exportNotice, setExportNotice] = useState<{
    exportedCount: number;
    totalCount: number;
    exportLimit: number;
    truncated: boolean;
    format: "JSON" | "CSV";
  } | null>(null);
  const [inspectedLog, setInspectedLog] = useState<AuditLedgerRow | null>(null);
  const [alertTarget, setAlertTarget] = useState<{ alert: SecurityAlertItem; nextStatus: string } | null>(null);

  const pageSize = 20;
  const alertPageSize = 25;

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-audit-ledger", search, severityFilter, outcomeFilter, eventTypeFilter, actorEmailFilter, page, alertPage, alertStatusFilter],
    queryFn: () =>
      apiClient.admin.queryAuditLedger({
        q: search || undefined,
        eventType: eventTypeFilter.trim() || undefined,
        actorEmail: actorEmailFilter.trim() || undefined,
        severity: severityFilter || undefined,
        outcome: outcomeFilter || undefined,
        page,
        size: pageSize,
        alertPage,
        alertSize: alertPageSize,
        alertStatus: alertStatusFilter || undefined,
      }),
  });

  const disposableAuditQuery = useQuery({
    queryKey: ["admin-disposable-email-audit"],
    queryFn: apiClient.admin.getDisposableEmailAudit,
    enabled: subTab === "disposable-emails",
  });

  const refreshBlocklist = useMutation({
    mutationFn: apiClient.admin.refreshDisposableBlocklist,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-disposable-email-audit"] });
    },
  });

  const updateAlert = useMutation({
    mutationFn: ({ id, status, resolutionNote }: { id: string; status: string; resolutionNote?: string }) =>
      apiClient.admin.updateSecurityAlert(id, status, resolutionNote),
    onSuccess: () => {
      setAlertTarget(null);
      void qc.invalidateQueries({ queryKey: ["admin-audit-ledger"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  async function exportJson() {
    if (!data) return;
    setExporting(true);
    setExportError(null);
    try {
      const full = await apiClient.admin.exportAuditLedgerJson({
        q: search || undefined,
        eventType: eventTypeFilter.trim() || undefined,
        actorEmail: actorEmailFilter.trim() || undefined,
        severity: severityFilter || undefined,
        outcome: outcomeFilter || undefined,
      });
      const blob = new Blob([JSON.stringify(full, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ratvic-audit-ledger-filtered-${full.exportedCount}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setExportNotice({
        exportedCount: full.exportedCount,
        totalCount: full.totalCount,
        exportLimit: full.exportLimit,
        truncated: full.truncated,
        format: "JSON",
      });
    } catch (err) {
      setExportError(err);
    } finally {
      setExporting(false);
    }
  }

  async function exportCsv() {
    if (!data) return;
    setExporting(true);
    setExportError(null);
    try {
      const sp = new URLSearchParams({ format: "csv" });
      if (search) sp.set("q", search);
      if (eventTypeFilter.trim()) sp.set("eventType", eventTypeFilter.trim());
      if (actorEmailFilter.trim()) sp.set("actorEmail", actorEmailFilter.trim());
      if (severityFilter) sp.set("severity", severityFilter);
      if (outcomeFilter) sp.set("outcome", outcomeFilter);
      const expectedCount = Math.min(data.totalCount, 500);
      const { headers } = await apiClient.downloadFileWithHeaders(
        `/api/v1/admin/audit-ledger/export?${sp.toString()}`,
        `ratvic-audit-ledger-filtered-${expectedCount}.csv`
      );
      const returnedHdr = Number(headers.get("X-Export-Returned-Count") ?? "");
      const totalHdr = Number(headers.get("X-Export-Total-Count") ?? "");
      const limitHdr = Number(headers.get("X-Export-Limit") ?? "");
      const truncatedHdr = headers.get("X-Export-Truncated");
      const exportedCount = Number.isFinite(returnedHdr) && returnedHdr >= 0 ? returnedHdr : expectedCount;
      const totalCount = Number.isFinite(totalHdr) && totalHdr >= 0 ? totalHdr : data.totalCount;
      const exportLimit = Number.isFinite(limitHdr) && limitHdr > 0 ? limitHdr : 500;
      const truncated = truncatedHdr !== null ? truncatedHdr === "true" : totalCount > exportLimit;
      setExportNotice({
        exportedCount,
        totalCount,
        exportLimit,
        truncated,
        format: "CSV",
      });
    } catch (err) {
      setExportError(err);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Control Plane Security" title="Audit & Security" />
      {data && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard label="Matched Audit Records" value={data.totalCount} hint="Server-side filtered ledger count" />
            <KpiCard label="Open Security Alerts" value={data.openAlertsCount} accent={data.openAlertsCount > 0 ? "red" : "mint"} />
            <KpiCard label="Critical Events" value={data.criticalEventsCount} accent={data.criticalEventsCount > 0 ? "red" : "teal"} />
            <KpiCard label="High Severity Events" value={data.highSeverityEventsCount} accent={data.highSeverityEventsCount > 0 ? "amber" : "teal"} />
          </div>
          <div className="flex items-center gap-2 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] px-4 py-2.5 text-xs text-[#94A3B8]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#3DDC97]" />
            <span>{data.ledgerGuaranteeNote} Secret values (passwords, tokens, API keys) are strictly redacted before display or export.</span>
          </div>
        </>
      )}

      <Tabs
        activeId={subTab}
        onChange={setSubTab}
        items={[
          { id: "ledger", label: "Audit Event Ledger" },
          { id: "alerts", label: `Security Alerts (${data?.openAlertsCount ?? 0} Open)` },
          { id: "disposable-emails", label: "Disposable Email Audit" },
        ]}
      />

      {subTab === "ledger" && (
        <div className="space-y-4">
          <FilterToolbar
            search={search}
            onSearchChange={(v) => {
              setSearch(v);
              setPage(0);
            }}
            searchPlaceholder="Search event type, actor email, resource, IP..."
            filters={
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  aria-label="Filter audit events by event type"
                  value={eventTypeFilter}
                  onChange={(e) => {
                    setEventTypeFilter(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Event type..."
                  className="w-36 border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2]"
                />
                <input
                  type="text"
                  aria-label="Filter audit events by actor email"
                  value={actorEmailFilter}
                  onChange={(e) => {
                    setActorEmailFilter(e.target.value);
                    setPage(0);
                  }}
                  placeholder="Actor email..."
                  className="w-40 border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
                />
                <select
                  aria-label="Filter audit events by severity"
                  value={severityFilter}
                  onChange={(e) => {
                    setSeverityFilter(e.target.value);
                    setPage(0);
                  }}
                  className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
                >
                  <option value="">All Severities</option>
                  <option value="CRITICAL">CRITICAL</option>
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="INFO">INFO</option>
                </select>
                <select
                  aria-label="Filter audit events by outcome"
                  value={outcomeFilter}
                  onChange={(e) => {
                    setOutcomeFilter(e.target.value);
                    setPage(0);
                  }}
                  className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
                >
                  <option value="">All Outcomes</option>
                  <option value="SUCCESS">SUCCESS</option>
                  <option value="DENY">DENY</option>
                  <option value="FAILED">FAILED</option>
                </select>
              </div>
            }
            rightAction={
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] text-[#94A3B8]">Max export: 500 rows</span>
                <SecondaryButton
                  onClick={() => void exportCsv()}
                  disabled={exporting || !data || data.items.length === 0}
                  className="px-3 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </SecondaryButton>
                <SecondaryButton
                  onClick={() => void exportJson()}
                  disabled={exporting || !data || data.items.length === 0}
                  className="px-3 py-1.5 text-xs"
                >
                  <Download className="h-3.5 w-3.5" /> {exporting ? "Exporting..." : "Export Redacted JSON"}
                </SecondaryButton>
              </div>
            }
          />

          {Boolean(exportError) && <QueryErrorBanner error={exportError} />}

          {exportNotice && (
            <div
              role="status"
              className={`rounded-2xl border px-4 py-2.5 text-xs ${
                exportNotice.truncated
                  ? "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]"
                  : "border-[#22C55E]/30 bg-[#22C55E]/10 text-[#3DDC97]"
              }`}
            >
              Exported <strong>{exportNotice.exportedCount}</strong> of{" "}
              <strong>{exportNotice.totalCount}</strong> matching audit records ({exportNotice.format}).
              {exportNotice.truncated
                ? ` Results were truncated at the ${exportNotice.exportLimit}-record safety limit; narrow your date, severity, or event filters to export older records.`
                : " Full matching filter set exported without truncation."}
            </div>
          )}

          {isLoading ? (
            <LoadingSkeleton rows={6} />
          ) : isError ? (
            <QueryErrorBanner error={error} onRetry={() => void refetch()} />
          ) : !data || data.items.length === 0 ? (
            <EmptyStateBox title="No audit events match filter" description="Broaden severity, outcome, or text filters to inspect control-plane logs." />
          ) : (
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
                    <tr>
                      <th className="px-4 py-2.5">Timestamp</th>
                      <th className="px-4 py-2.5">Event Type</th>
                      <th className="px-4 py-2.5">Actor</th>
                      <th className="px-4 py-2.5">Organization / Resource</th>
                      <th className="px-4 py-2.5">Severity</th>
                      <th className="px-4 py-2.5">Outcome</th>
                      <th className="px-4 py-2.5 text-right">Inspector</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26313B]">
                    {data.items.map((l) => (
                      <tr key={l.id} className="hover:bg-[#1B232B]">
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(l.createdAt)}</td>
                        <td className="px-4 py-2.5 font-mono text-[#E8EDF2]">{l.eventType}</td>
                        <td className="px-4 py-2.5 text-[#94A3B8]">{l.actorEmail || l.ipAddress || "system"}</td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#94A3B8]">
                          {l.organizationName ? `${l.organizationName} · ` : ""}
                          {l.resourceType || "—"}:{l.resourceId ? l.resourceId.slice(0, 8) : "—"}
                        </td>
                        <td className="px-4 py-2.5"><StatusBadge status={l.severity || "INFO"} /></td>
                        <td className="px-4 py-2.5"><StatusBadge status={l.outcome} /></td>
                        <td className="px-4 py-2.5 text-right">
                          <SecondaryButton onClick={() => setInspectedLog(l)} className="px-2.5 py-1 text-xs">
                            <Eye className="h-3.5 w-3.5" /> Inspect
                          </SecondaryButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <PaginationBar page={data.page} pageSize={data.size} total={data.totalCount} onPageChange={setPage} />
            </div>
          )}
        </div>
      )}

      {subTab === "alerts" && data && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-3 text-[#94A3B8]">
              <span>
                Showing bounded alert page ({data.alerts.length} of {data.alertsFilteredCount ?? data.alerts.length} matching · {data.criticalAlertsCount ?? 0} total critical)
              </span>
            </div>
            <select
              aria-label="Filter security alerts by status"
              value={alertStatusFilter}
              onChange={(e) => {
                setAlertStatusFilter(e.target.value);
                setAlertPage(0);
              }}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
            >
              <option value="">All Alert Statuses</option>
              <option value="OPEN">OPEN</option>
              <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
              <option value="INVESTIGATING">INVESTIGATING</option>
              <option value="RESOLVED">RESOLVED</option>
            </select>
          </div>
          {updateAlert.isError && <QueryErrorBanner error={updateAlert.error} />}
          {data.alerts.length === 0 ? (
            <EmptyStateBox title="No security alerts flagged" description="High-severity authentication, role escalation, or policy-block events automatically open alerts here." />
          ) : (
            <>
            {data.alerts.map((alert) => (
              <div key={alert.id} className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={alert.severity} />
                    <StatusBadge status={alert.status} />
                    {(alert.occurrenceCount ?? 1) > 1 && (
                      <span className="border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                        {alert.occurrenceCount}× CLUSTERED
                      </span>
                    )}
                    <p className="font-medium text-[#E8EDF2]">{alert.summary}</p>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    Actor: {alert.actorEmail || "system"} · Triggered: {formatTimestamp(alert.firstSeenAt || alert.createdAt)}
                    {alert.lastSeenAt && alert.lastSeenAt !== alert.createdAt ? ` · Last Seen: ${formatTimestamp(alert.lastSeenAt)}` : ""}
                  </p>
                  {alert.resolutionNote && (
                    <p className="mt-1 text-[#3DDC97]">Resolution: {alert.resolutionNote} ({alert.resolvedByEmail})</p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {alert.status === "OPEN" && (
                    <SecondaryButton
                      onClick={() => setAlertTarget({ alert, nextStatus: "ACKNOWLEDGED" })}
                      className="px-3 py-1.5 text-xs"
                    >
                      Acknowledge
                    </SecondaryButton>
                  )}
                  {(alert.status === "OPEN" || alert.status === "ACKNOWLEDGED") && (
                    <SecondaryButton
                      onClick={() => setAlertTarget({ alert, nextStatus: "INVESTIGATING" })}
                      className="px-3 py-1.5 text-xs text-[#F59E0B]"
                    >
                      Investigate
                    </SecondaryButton>
                  )}
                  {alert.status !== "RESOLVED" && (
                    <PrimaryButton
                      onClick={() => setAlertTarget({ alert, nextStatus: "RESOLVED" })}
                      className="px-3 py-1.5 text-xs"
                    >
                      Resolve Alert
                    </PrimaryButton>
                  )}
                </div>
              </div>
            ))}
            {(data.alertsFilteredCount ?? data.alerts.length) > (data.alertSize ?? alertPageSize) && (
              <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
                <PaginationBar
                  page={data.alertPage ?? alertPage}
                  pageSize={data.alertSize ?? alertPageSize}
                  total={data.alertsFilteredCount ?? data.alerts.length}
                  onPageChange={setAlertPage}
                />
              </div>
            )}
            </>
          )}
        </div>
      )}

      {subTab === "disposable-emails" && (
        <div className="space-y-4">
          {disposableAuditQuery.isLoading ? (
            <LoadingSkeleton rows={4} />
          ) : disposableAuditQuery.isError ? (
            <QueryErrorBanner error={disposableAuditQuery.error} onRetry={() => void disposableAuditQuery.refetch()} />
          ) : disposableAuditQuery.data ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard label="Accounts Scanned" value={disposableAuditQuery.data.totalUsersScanned} hint="Non-destructive inventory" />
                <KpiCard
                  label="Flagged Disposable Accounts"
                  value={disposableAuditQuery.data.flaggedCount}
                  accent={disposableAuditQuery.data.flaggedCount > 0 ? "amber" : "mint"}
                  hint="Requires permanent email update"
                />
                <KpiCard
                  label="Protected Domains"
                  value={disposableAuditQuery.data.blocklistStatus.loadedDomainCount}
                  hint={`Status: ${disposableAuditQuery.data.blocklistStatus.lastRefreshStatus}`}
                  accent="teal"
                />
                <KpiCard
                  label="Blocked Attempts"
                  value={disposableAuditQuery.data.recentBlockedAttempts.length}
                  hint="Recent denied registrations/updates"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs text-[#94A3B8]">
                <p className="min-w-0 flex-1">{disposableAuditQuery.data.policyNote}</p>
                <SecondaryButton
                  onClick={() => refreshBlocklist.mutate()}
                  disabled={refreshBlocklist.isPending}
                  className="shrink-0 px-3 py-1.5 text-xs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshBlocklist.isPending ? "animate-spin" : ""}`} />
                  {refreshBlocklist.isPending ? "Refreshing..." : "Refresh Blocklist Now"}
                </SecondaryButton>
              </div>
              {refreshBlocklist.isError && <QueryErrorBanner error={refreshBlocklist.error} />}
              {disposableAuditQuery.data.flaggedUsers.length === 0 ? (
                <EmptyStateBox
                  title="No existing disposable accounts detected"
                  description="All scanned accounts use non-disposable or approved email domains."
                />
              ) : (
                <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
                        <tr>
                          <th className="px-4 py-2.5">Account</th>
                          <th className="px-4 py-2.5">Domain</th>
                          <th className="px-4 py-2.5">Role</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#26313B]">
                        {disposableAuditQuery.data.flaggedUsers.map((u) => (
                          <tr key={u.userId} className="hover:bg-[#1B232B]">
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-[#E8EDF2]">{u.fullName}</p>
                              <p className="font-mono text-[11px] text-[#94A3B8]">{u.email}</p>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-[#F59E0B]">{u.domain || "—"}</td>
                            <td className="px-4 py-2.5"><StatusBadge status={u.role} /></td>
                            <td className="px-4 py-2.5"><StatusBadge status={u.accountStatus} /></td>
                            <td className="px-4 py-2.5 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(u.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      )}

      {/* Structured Redacted JSON Inspector Drawer */}
      <Drawer
        open={Boolean(inspectedLog)}
        title={inspectedLog ? `Audit Inspector: ${inspectedLog.eventType}` : ""}
        onClose={() => setInspectedLog(null)}
      >
        {inspectedLog && (
          <div className="space-y-4 text-xs">
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <StatusBadge status={inspectedLog.severity || "INFO"} />
                <StatusBadge status={inspectedLog.outcome} />
              </div>
              <p className="text-[#94A3B8]">Event ID: <span className="font-mono text-[#E8EDF2]">{inspectedLog.id}</span></p>
              <p className="text-[#94A3B8]">Actor Email: <span className="font-mono text-[#E8EDF2]">{inspectedLog.actorEmail || "—"}</span></p>
              <p className="text-[#94A3B8]">IP Address: <span className="font-mono text-[#E8EDF2]">{inspectedLog.ipAddress || "—"}</span></p>
              <p className="text-[#94A3B8]">Correlation ID: <span className="font-mono text-[#3DDC97]">{inspectedLog.correlationId || "—"}</span></p>
              <p className="text-[#94A3B8]">Recorded At: <span className="font-mono text-[#E8EDF2]">{formatTimestamp(inspectedLog.createdAt)}</span></p>
            </div>
            <div>
              <p className="mb-2 font-mono text-[11px] uppercase text-[#94A3B8]">Redacted Metadata Payload</p>
              <pre className="overflow-x-auto border border-[#26313B] bg-[#0B0F14] p-3 font-mono text-[11px] text-[#3DDC97]">
                {JSON.stringify(inspectedLog.metadataJson, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(alertTarget)}
        requireReason={alertTarget?.nextStatus === "RESOLVED"}
        reasonLabel="Resolution Summary"
        title={`Update Security Alert → ${alertTarget?.nextStatus}`}
        description="Triaging this alert updates the alert workflow record only. The original underlying audit_logs event remains completely untouched."
        confirmLabel={alertTarget?.nextStatus === "RESOLVED" ? "Mark Resolved" : "Acknowledge Alert"}
        disabled={updateAlert.isPending}
        onCancel={() => { if (!updateAlert.isPending) setAlertTarget(null); }}
        onConfirm={(reason) => {
          if (alertTarget) {
            updateAlert.mutate({
              id: alertTarget.alert.id,
              status: alertTarget.nextStatus,
              resolutionNote: reason || undefined,
            });
          }
        }}
      />
    </div>
  );
}
