// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, RotateCcw, Sliders } from "lucide-react";
import { LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { ConfigurationChangeHistoryItem, SystemConfigItem } from "../../../../packages/types/src";
import { ConfirmDialog, formatTimestamp, QueryErrorBanner, StatusBadge } from "../components/AdminPrimitives";

export function SystemConfigPage() {
  const qc = useQueryClient();
  const [editTarget, setEditTarget] = useState<SystemConfigItem | null>(null);
  const [draftValue, setDraftValue] = useState("");
  const [changeReason, setChangeReason] = useState("");
  const [rollbackTarget, setRollbackTarget] = useState<ConfigurationChangeHistoryItem | null>(null);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-system-config"],
    queryFn: apiClient.admin.getSystemConfig,
  });

  const refreshProbes = useMutation({
    mutationFn: apiClient.admin.refreshHealthProbes,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-system-config"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const saveConfig = useMutation({
    mutationFn: ({ configKey, configValue, reason }: { configKey: string; configValue: string; reason: string }) =>
      apiClient.admin.updateSystemConfig(configKey, configValue, reason),
    onSuccess: () => {
      setEditTarget(null);
      setChangeReason("");
      void qc.invalidateQueries({ queryKey: ["admin-system-config"] });
    },
  });

  const rollback = useMutation({
    mutationFn: ({ configKey, historyId, reason }: { configKey: string; historyId: string; reason: string }) =>
      apiClient.admin.rollbackSystemConfig(configKey, historyId, reason),
    onSuccess: () => {
      setRollbackTarget(null);
      void qc.invalidateQueries({ queryKey: ["admin-system-config"] });
    },
  });

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (isError) return <QueryErrorBanner error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  return (
    <div className="space-y-6">
      {/* Real-time Infrastructure & Runtime Health */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">LIVE DIAGNOSTIC PROBES</p>
            <h3 className="text-sm font-semibold text-[#E8EDF2]">Infrastructure &amp; Engine Runtime Health</h3>
          </div>
          <SecondaryButton
            disabled={refreshProbes.isPending}
            onClick={() => refreshProbes.mutate()}
            className="px-3 py-1.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshProbes.isPending ? "animate-spin" : ""}`} /> Run Live Probes
          </SecondaryButton>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {(data.healthChecks || []).map((probe) => {
            const message = probe.reason || probe.errorMessage;
            const messageBoxClass =
              probe.status === "HEALTHY"
                ? "border-[#22C55E]/30 bg-[#22C55E]/5 text-[#3DDC97]"
                : probe.status === "DISABLED"
                  ? "border-[#26313B] bg-[#0B0F14] text-[#94A3B8]"
                  : probe.status === "DEGRADED"
                    ? "border-[#F59E0B]/40 bg-[#F59E0B]/5 text-[#F59E0B]"
                    : "border-[#EF4444]/30 bg-[#EF4444]/5 text-[#EF4444]";
            return (
              <div key={probe.serviceName} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-medium text-[#E8EDF2]">{probe.serviceName}</span>
                  <StatusBadge status={probe.status} />
                </div>
                <p className="mt-2 truncate font-mono text-[11px] text-[#94A3B8]" title={probe.endpointOrTarget || ""}>
                  Target: {probe.endpointOrTarget || "—"}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Config: {probe.configurationStatus || "—"} · Mode: {probe.deploymentMode || "—"}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Latency: {probe.latencyMs ?? 0} ms · Checked: {formatTimestamp(probe.lastCheckedAt)}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Last Healthy: {probe.lastSuccessAt ? formatTimestamp(probe.lastSuccessAt) : "Never"}
                </p>
                {message && (
                  <p className={`mt-2 rounded-lg border p-2 font-mono text-[11px] ${messageBoxClass}`}>
                    {message}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Typed System Configuration Registry */}
      <section className="space-y-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">SERVER-ENFORCED POLICY PARAMETERS</p>
          <h3 className="text-sm font-semibold text-[#E8EDF2]">Typed System Configuration Registry</h3>
        </div>

        {saveConfig.isError && <QueryErrorBanner error={saveConfig.error} />}

        <div className="space-y-2.5">
          {data.configs.map((c) => (
            <div key={c.configKey} className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-medium text-[#3DDC97]">{c.configKey}</span>
                  <span className="border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#94A3B8]">
                    {c.dataType || "STRING"} {c.allowedRange ? `(${c.allowedRange})` : ""}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-[#94A3B8]">{c.category}</span>
                </div>
                <p className="mt-1 text-[#E8EDF2]">{c.description}</p>
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Current: <span className="text-[#E8EDF2]">{c.configValue}</span> · Default: {c.defaultValue || "—"} · Last updated by{" "}
                  {c.updatedByEmail || "system"} ({formatTimestamp(c.updatedAt)})
                </p>
              </div>
              <SecondaryButton
                onClick={() => {
                  setEditTarget(c);
                  setDraftValue(c.configValue);
                  setChangeReason("");
                }}
                className="px-3 py-1.5 text-xs"
              >
                <Sliders className="h-3.5 w-3.5" /> Configure
              </SecondaryButton>
            </div>
          ))}
        </div>
      </section>

      {/* Configuration Change History & Safe Rollback */}
      <section className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
        <div className="border-b border-[#26313B] px-4 py-3">
          <h3 className="text-sm font-semibold text-[#E8EDF2]">Configuration Change History</h3>
        </div>
        {(data.changeHistory || []).length === 0 ? (
          <p className="p-6 text-center text-xs text-[#94A3B8]">No configuration changes recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-2.5">Key</th>
                  <th className="px-4 py-2.5">Previous → New</th>
                  <th className="px-4 py-2.5">Reason</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Changed At</th>
                  <th className="px-4 py-2.5 text-right">Rollback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26313B]">
                {(data.changeHistory || []).map((h) => (
                  <tr key={h.id} className="hover:bg-[#1B232B]">
                    <td className="px-4 py-2 font-mono text-[#3DDC97]">{h.configKey}</td>
                    <td className="px-4 py-2 font-mono text-[#E8EDF2]">
                      {h.previousValue || "—"} → {h.newValue}
                    </td>
                    <td className="px-4 py-2 text-[#94A3B8]">{h.reason}</td>
                    <td className="px-4 py-2 text-[#94A3B8]">{h.changedByEmail || "system"}</td>
                    <td className="px-4 py-2 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(h.changedAt)}</td>
                    <td className="px-4 py-2 text-right">
                      {h.previousValue && h.previousValue !== "[REDACTED]" && (
                        <SecondaryButton onClick={() => setRollbackTarget(h)} className="px-2.5 py-1 text-xs">
                          <RotateCcw className="h-3 w-3" /> Revert to {h.previousValue}
                        </SecondaryButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={Boolean(editTarget)} title={editTarget ? `Update ${editTarget.configKey}` : ""} onClose={() => setEditTarget(null)}>
        {editTarget && (
          <div className="space-y-3 text-xs">
            <p className="text-[#94A3B8]">{editTarget.description}</p>
            <p className="font-mono text-[11px] text-[#3DDC97]">
              Type: {editTarget.dataType || "STRING"} {editTarget.allowedRange ? `· Allowed range: ${editTarget.allowedRange}` : ""}
            </p>
            <TextInput
              id="cfg-val"
              label="New Configuration Value *"
              value={draftValue}
              onChange={(e) => setDraftValue(e.target.value)}
            />
            <TextInput
              id="cfg-reason"
              label="Change Justification (logged to audit ledger) *"
              value={changeReason}
              onChange={(e) => setChangeReason(e.target.value)}
              placeholder="e.g., Adjusted post-quarter reconciliation tolerance policy"
            />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setEditTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                disabled={!draftValue.trim() || !changeReason.trim() || saveConfig.isPending}
                onClick={() =>
                  saveConfig.mutate({
                    configKey: editTarget.configKey,
                    configValue: draftValue.trim(),
                    reason: changeReason.trim(),
                  })
                }
              >
                {saveConfig.isPending ? "Validating & Saving..." : "Apply Configuration"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(rollbackTarget)}
        requireReason
        reasonLabel="Rollback Reason"
        title={`Revert ${rollbackTarget?.configKey} to "${rollbackTarget?.previousValue}"`}
        description="Rolling back restores the previous value and writes a new entry in configuration change history and audit logs."
        confirmLabel="Execute Rollback"
        onCancel={() => setRollbackTarget(null)}
        onConfirm={(reason) => {
          if (rollbackTarget) {
            rollback.mutate({ configKey: rollbackTarget.configKey, historyId: rollbackTarget.id, reason });
          }
        }}
      />
    </div>
  );
}
