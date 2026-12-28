// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link2 } from "lucide-react";
import { Drawer, LoadingSkeleton, SecondaryButton } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { AdminIntegrationItem } from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatTimestamp,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

export function IntegrationsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selected, setSelected] = useState<AdminIntegrationItem | null>(null);
  const [pendingToggle, setPendingToggle] = useState<{ conn: AdminIntegrationItem; nextStatus: string } | null>(null);

  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-integrations"],
    queryFn: apiClient.admin.getGlobalIntegrations,
  });

  const update = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.admin.updateGlobalIntegrationStatus(id, status),
    onSuccess: (updated) => {
      setPendingToggle(null);
      if (selected && selected.id === updated.id) setSelected({ ...selected, ...updated });
      void qc.invalidateQueries({ queryKey: ["admin-integrations"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const verify = useMutation({
    mutationFn: (id: string) => apiClient.admin.verifyGlobalIntegration(id),
    onSuccess: (updated) => {
      if (selected && selected.id === updated.id) setSelected({ ...selected, ...updated });
      void qc.invalidateQueries({ queryKey: ["admin-integrations"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const filtered = data.filter((i) => {
    const matchStatus = statusFilter === "ALL" || i.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      i.provider.toLowerCase().includes(q) ||
      i.category.toLowerCase().includes(q) ||
      (i.organizationName || "").toLowerCase().includes(q) ||
      (i.endpointUrl || "").toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Connectors & Telemetry" title="Integrations" />
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search connector provider, organization, category..."
        filters={
          <select
            aria-label="Filter connectors by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
          >
            <option value="ALL">All Connector States</option>
            <option value="CONNECTED">CONNECTED</option>
            <option value="CONFIGURED">CONFIGURED</option>
            <option value="NOT_CONNECTED">NOT_CONNECTED</option>
            <option value="SYNCING">SYNCING</option>
            <option value="PAUSED">PAUSED</option>
            <option value="DISABLED">DISABLED</option>
            <option value="DISCONNECTED">DISCONNECTED</option>
            <option value="ERROR">ERROR</option>
          </select>
        }
      />

      {(update.isError || verify.isError) && <QueryErrorBanner error={update.error || verify.error} />}

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <QueryErrorBanner error={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyStateBox title="No integrations configured" description="Tenant ERP and webhook connectors will appear here once provisioned." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Endpoint / Env</th>
                <th className="px-4 py-3">Sync Frequency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {filtered.map((conn) => (
                <tr key={conn.id} className="hover:bg-[#1B232B]">
                  <td className="px-4 py-3">
                    <p className="font-medium text-[#E8EDF2]">{conn.provider}</p>
                    <p className="font-mono text-[11px] text-[#94A3B8]">{conn.category}</p>
                  </td>
                  <td className="px-4 py-3 text-[#E8EDF2]">
                    {conn.organizationName || conn.organizationId.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#94A3B8]">
                    {conn.endpointUrl || "Webhook managed"} · {conn.environment || "PRODUCTION"}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#94A3B8]">
                    {conn.syncFrequency || "HOURLY"} (retries: {conn.retryCount ?? 0})
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={conn.status} />
                      {conn.verificationStatus && <StatusBadge status={conn.verificationStatus} />}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      <SecondaryButton onClick={() => setSelected(conn)} className="px-2.5 py-1 text-xs">
                        <Link2 className="h-3.5 w-3.5" /> Inspect
                      </SecondaryButton>
                      <SecondaryButton
                        disabled={verify.isPending}
                        onClick={() => verify.mutate(conn.id)}
                        className="px-2.5 py-1 text-xs"
                      >
                        Verify
                      </SecondaryButton>
                      <SecondaryButton
                        disabled={update.isPending}
                        onClick={() =>
                          setPendingToggle({
                            conn,
                            nextStatus: conn.status === "CONNECTED" ? "PAUSED" : "CONNECTED",
                          })
                        }
                        className="px-2.5 py-1 text-xs"
                      >
                        {conn.status === "CONNECTED" ? "Pause" : "Connect"}
                      </SecondaryButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer open={Boolean(selected)} title={selected ? `Connector: ${selected.provider}` : ""} onClose={() => setSelected(null)}>
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#E8EDF2]">{selected.organizationName || selected.organizationId}</span>
                <StatusBadge status={selected.status} />
              </div>
              <p className="text-[#94A3B8]">Endpoint: <span className="font-mono text-[#E8EDF2]">{selected.endpointUrl || "—"}</span></p>
              <p className="text-[#94A3B8]">Secret Reference: <span className="font-mono text-[#3DDC97]">{selected.secretRef || "vault://unconfigured (masked)"}</span></p>
              <p className="text-[#94A3B8]">Last Synced: <span className="font-mono text-[#E8EDF2]">{formatTimestamp(selected.lastSyncedAt)}</span></p>
              {selected.lastErrorMessage && (
                <p className="text-[#EF4444]">Last Error: {selected.lastErrorMessage}</p>
              )}
            </div>
            <p className="text-[11px] text-[#94A3B8]">
              Plaintext OAuth tokens and API secrets are never transmitted or rendered in the admin UI.
            </p>
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={Boolean(pendingToggle)}
        danger={pendingToggle?.nextStatus === "PAUSED"}
        title={`${pendingToggle?.nextStatus === "PAUSED" ? "Pause" : "Enable"} Connector: ${pendingToggle?.conn.provider}`}
        description={
          pendingToggle?.nextStatus === "PAUSED"
            ? "Pausing this connector halts automated ERP sync for this tenant organization."
            : "Enabling requires verified endpoint URL and encrypted secret configuration."
        }
        confirmLabel={pendingToggle?.nextStatus === "PAUSED" ? "Pause Connector" : "Mark Connected"}
        disabled={update.isPending}
        onCancel={() => { if (!update.isPending) setPendingToggle(null); }}
        onConfirm={() => {
          if (pendingToggle) {
            update.mutate({ id: pendingToggle.conn.id, status: pendingToggle.nextStatus });
          }
        }}
      />
    </div>
  );
}
