// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cpu, ShieldOff } from "lucide-react";
import { Drawer, LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { AdminAgentItem, AgentWorkflowRunItem } from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatMoney,
  formatTimestamp,
  PaginationBar,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

const PAGE_SIZE = 10;

export function AgentsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AdminAgentItem | null>(null);
  const [emergencyTarget, setEmergencyTarget] = useState<AdminAgentItem | null>(null);
  const [pendingStatusToggle, setPendingStatusToggle] = useState<{ agent: AdminAgentItem; nextStatus: string } | null>(null);
  const [pendingToolRevoke, setPendingToolRevoke] = useState<{ agent: AdminAgentItem; tool: string } | null>(null);
  const [newToolInput, setNewToolInput] = useState("");
  const [govSpendCap, setGovSpendCap] = useState("");
  const [govMonthlyBudget, setGovMonthlyBudget] = useState("");
  const [govRequireApproval, setGovRequireApproval] = useState(true);
  const [selectedWorkflow, setSelectedWorkflow] = useState<AgentWorkflowRunItem | null>(null);

  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-agents"],
    queryFn: apiClient.admin.getGlobalAgents,
  });

  const { data: workflowTelemetry } = useQuery({
    queryKey: ["admin-agent-workflows"],
    queryFn: apiClient.admin.getGlobalAgentWorkflows,
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.admin.updateGlobalAgentStatus(id, status),
    onSuccess: (updated) => {
      setPendingStatusToggle(null);
      if (selected && selected.id === updated.id) setSelected({ ...selected, ...updated });
      void qc.invalidateQueries({ queryKey: ["admin-agents"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const emergencyDisable = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiClient.admin.disableAgentGlobally(id, reason),
    onSuccess: (updated) => {
      setEmergencyTarget(null);
      if (selected && selected.id === updated.id) setSelected({ ...selected, ...updated });
      void qc.invalidateQueries({ queryKey: ["admin-agents"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const revokeTool = useMutation({
    mutationFn: ({ agent, toolToRemove }: { agent: AdminAgentItem; toolToRemove: string }) =>
      apiClient.admin.updateAgentGovernance(agent.id, {
        allowedTools: agent.allowedTools.filter((t) => t !== toolToRemove),
      }),
    onSuccess: (updated) => {
      setPendingToolRevoke(null);
      if (selected && selected.id === updated.id) setSelected({ ...selected, ...updated });
      void qc.invalidateQueries({ queryKey: ["admin-agents"] });
    },
  });

  const updateGovernance = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) =>
      apiClient.admin.updateAgentGovernance(id, body),
    onSuccess: (updated) => {
      setNewToolInput("");
      if (selected && selected.id === updated.id) setSelected({ ...selected, ...updated });
      void qc.invalidateQueries({ queryKey: ["admin-agents"] });
    },
  });

  function openInspect(agent: AdminAgentItem) {
    setSelected(agent);
    setGovSpendCap(String(agent.maxSpendPerRunUsd));
    setGovMonthlyBudget(String(agent.monthlyBudgetUsd ?? 500));
    setGovRequireApproval(Boolean(agent.requireHumanApproval));
    setNewToolInput("");
  }

  const filtered = data.filter((a) => {
    const matchStatus = statusFilter === "ALL" || a.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      a.name.toLowerCase().includes(q) ||
      a.purpose.toLowerCase().includes(q) ||
      (a.organizationName || "").toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Agent Factory" title="AI Agents Fleet" />
      <FilterToolbar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(0);
        }}
        searchPlaceholder="Search agent name, organization, purpose..."
        filters={
          <select
            aria-label="Filter AI agents by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
          >
            <option value="ALL">All Agent States</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="PAUSED">PAUSED</option>
            <option value="DISABLED_EMERGENCY">DISABLED_EMERGENCY</option>
          </select>
        }
      />

      {(updateStatus.isError || emergencyDisable.isError || revokeTool.isError || updateGovernance.isError) && (
        <QueryErrorBanner error={updateStatus.error || emergencyDisable.error || revokeTool.error || updateGovernance.error} />
      )}

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <QueryErrorBanner error={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyStateBox title="No AI agents match filter" description="Customer workspaces have no matching agents deployed." />
      ) : (
        <div className="space-y-3">
          {paged.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={a.status} />
                  {a.operationalReadiness && <StatusBadge status={a.operationalReadiness} />}
                  <p className="font-medium text-[#E8EDF2]">{a.name}</p>
                  <span className="font-mono text-[11px] text-[#3DDC97]">
                    {a.organizationName || a.organizationId.slice(0, 8)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">{a.purpose}</p>
                {a.readinessReasons && a.readinessReasons.length > 0 && (
                  <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                    Readiness: {a.readinessReasons.join(" · ")}
                  </p>
                )}
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Model: {a.modelProvider} · Spend cap: {formatMoney(a.maxSpendPerRunUsd)}/run · Approval:{" "}
                  {a.requireHumanApproval ? "REQUIRED" : "AUTO"} · Tools: {a.allowedTools.join(", ") || "none"}
                </p>
                {a.disabledReason && (
                  <p className="mt-1 font-mono text-[11px] text-[#EF4444]">
                    Disabled reason: {a.disabledReason} ({a.disabledByEmail || "admin"})
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <SecondaryButton onClick={() => openInspect(a)} className="px-3 py-1.5 text-xs">
                  <Cpu className="h-3.5 w-3.5" /> Inspect
                </SecondaryButton>
                <SecondaryButton
                  disabled={updateStatus.isPending}
                  onClick={() =>
                    setPendingStatusToggle({
                      agent: a,
                      nextStatus: a.status === "ACTIVE" ? "PAUSED" : "ACTIVE",
                    })
                  }
                  className="px-3 py-1.5 text-xs"
                >
                  {a.status === "ACTIVE" ? "Pause" : "Activate"}
                </SecondaryButton>
                {a.status !== "DISABLED_EMERGENCY" && (
                  <SecondaryButton
                    onClick={() => setEmergencyTarget(a)}
                    className="border-[#EF4444]/60 px-3 py-1.5 text-xs text-[#EF4444]"
                  >
                    <ShieldOff className="h-3.5 w-3.5" /> Emergency Disable
                  </SecondaryButton>
                )}
              </div>
            </div>
          ))}
          <PaginationBar page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <Drawer open={Boolean(selected)} title={selected ? `Agent Governance: ${selected.name}` : ""} onClose={() => setSelected(null)}>
        {selected && (
          <div className="space-y-4 text-xs">
            {(updateStatus.isError || revokeTool.isError || updateGovernance.isError) && (
              <QueryErrorBanner error={updateStatus.error || revokeTool.error || updateGovernance.error} />
            )}
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#E8EDF2]">{selected.organizationName || selected.organizationId}</span>
                <StatusBadge status={selected.status} />
              </div>
              <p className="text-[#94A3B8]">Model Provider: <span className="text-[#E8EDF2]">{selected.modelProvider}</span></p>
              <p className="text-[#94A3B8]">Per-Run Spend Cap: <span className="font-mono text-[#E8EDF2]">{formatMoney(selected.maxSpendPerRunUsd)}</span></p>
              <p className="text-[#94A3B8]">Monthly Budget: <span className="font-mono text-[#E8EDF2]">{formatMoney(selected.monthlyBudgetUsd ?? 500)}</span></p>
              <p className="text-[#94A3B8]">Last Updated: <span className="font-mono text-[#E8EDF2]">{formatTimestamp(selected.updatedAt)}</span></p>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-3">
              <p className="font-mono text-[11px] uppercase text-[#94A3B8]">Tool Permissions Allowlist (Click to Revoke)</p>
              {selected.allowedTools.length === 0 ? (
                <p className="text-[#94A3B8]">No tools permitted — agent execution denied by policy gate.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {selected.allowedTools.map((tool) => (
                    <button
                      key={tool}
                      type="button"
                      disabled={revokeTool.isPending}
                      onClick={() => setPendingToolRevoke({ agent: selected, tool })}
                      className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 font-mono text-[11px] text-[#E8EDF2] hover:border-[#EF4444] hover:text-[#EF4444]"
                    >
                      {tool} ×
                    </button>
                  ))}
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  aria-label="Add permitted tool"
                  value={newToolInput}
                  onChange={(e) => setNewToolInput(e.target.value)}
                  placeholder="Add tool (e.g. reconcile_invoice)"
                  className="flex-1 border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-[11px] text-[#E8EDF2]"
                />
                <SecondaryButton
                  disabled={!newToolInput.trim() || updateGovernance.isPending}
                  onClick={() => {
                    const nextTool = newToolInput.trim();
                    const nextList = selected.allowedTools.includes(nextTool)
                      ? selected.allowedTools
                      : [...selected.allowedTools, nextTool];
                    updateGovernance.mutate({ id: selected.id, body: { allowedTools: nextList } });
                  }}
                  className="px-3 py-1.5 text-xs"
                >
                  Add Tool
                </SecondaryButton>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-3">
              <p className="font-mono text-[11px] uppercase text-[#94A3B8]">Spend &amp; Approval Controls</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  id="ag-spend-cap"
                  label="Max Spend / Run (USD)"
                  type="number"
                  value={govSpendCap}
                  onChange={(e) => setGovSpendCap(e.target.value)}
                />
                <TextInput
                  id="ag-monthly-cap"
                  label="Monthly Budget (USD)"
                  type="number"
                  value={govMonthlyBudget}
                  onChange={(e) => setGovMonthlyBudget(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-[#E8EDF2]">
                <input
                  type="checkbox"
                  checked={govRequireApproval}
                  onChange={(e) => setGovRequireApproval(e.target.checked)}
                />
                Require human approval before consequential execution
              </label>
              <PrimaryButton
                disabled={updateGovernance.isPending}
                onClick={() =>
                  updateGovernance.mutate({
                    id: selected.id,
                    body: {
                      maxSpendPerRunUsd: Number(govSpendCap || selected.maxSpendPerRunUsd),
                      monthlyBudgetUsd: Number(govMonthlyBudget || selected.monthlyBudgetUsd || 500),
                      requireHumanApproval: govRequireApproval,
                    },
                  })
                }
                className="px-3 py-1.5 text-xs"
              >
                {updateGovernance.isPending ? "Saving..." : "Save Governance Policy"}
              </PrimaryButton>
            </div>

            <div className="flex flex-wrap gap-2">
              <PrimaryButton
                disabled={updateStatus.isPending}
                onClick={() =>
                  setPendingStatusToggle({
                    agent: selected,
                    nextStatus: selected.status === "ACTIVE" ? "PAUSED" : "ACTIVE",
                  })
                }
                className="px-3 py-1.5 text-xs"
              >
                {selected.status === "ACTIVE" ? "Pause Agent" : "Activate Agent"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(emergencyTarget)}
        danger
        requireReason
        reasonLabel="Incident / Governance Reason"
        title={`Emergency Disable: ${emergencyTarget?.name}`}
        description="Immediately blocks backend policy evaluation for this AI agent across the customer tenant until explicitly reactivated by an administrator."
        confirmLabel="Execute Emergency Stop"
        disabled={emergencyDisable.isPending}
        onCancel={() => { if (!emergencyDisable.isPending) setEmergencyTarget(null); }}
        onConfirm={(reason) => {
          if (emergencyTarget) {
            emergencyDisable.mutate({ id: emergencyTarget.id, reason });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingStatusToggle)}
        danger={pendingStatusToggle?.nextStatus === "PAUSED"}
        title={`${pendingStatusToggle?.nextStatus === "PAUSED" ? "Pause" : "Activate"} Agent: ${pendingStatusToggle?.agent.name}`}
        description="Changing agent execution status alters automated policy evaluation availability immediately."
        confirmLabel={pendingStatusToggle?.nextStatus === "PAUSED" ? "Pause Agent" : "Activate Agent"}
        disabled={updateStatus.isPending}
        onCancel={() => { if (!updateStatus.isPending) setPendingStatusToggle(null); }}
        onConfirm={() => {
          if (pendingStatusToggle) {
            updateStatus.mutate({ id: pendingStatusToggle.agent.id, status: pendingStatusToggle.nextStatus });
          }
        }}
      />

      {workflowTelemetry && (
        <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
              Agent Factory Stack & Recent Orchestration Runs
            </h3>
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#0B0F14] px-2.5 py-0.5 text-[#E8EDF2]"
                title={String(workflowTelemetry.stackHealth.docling?.reason || "")}
              >
                Docling <StatusBadge status={String(workflowTelemetry.stackHealth.docling?.status || "UNKNOWN")} />
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#0B0F14] px-2.5 py-0.5 text-[#E8EDF2]"
                title={String(workflowTelemetry.stackHealth.liteLlm?.reason || "")}
              >
                LiteLLM <StatusBadge status={String(workflowTelemetry.stackHealth.liteLlm?.status || "UNKNOWN")} />
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#0B0F14] px-2.5 py-0.5 text-[#E8EDF2]"
                title={String(workflowTelemetry.stackHealth.langGraphOrchestrator?.reason || "")}
              >
                LangGraph <StatusBadge status={String(workflowTelemetry.stackHealth.langGraphOrchestrator?.status || "UNKNOWN")} />
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#0B0F14] px-2.5 py-0.5 text-[#E8EDF2]">
                Langfuse <StatusBadge status={workflowTelemetry.stackHealth.langfuseEnabled ? "HEALTHY" : "DISABLED"} />
              </span>
            </div>
          </div>

          {workflowTelemetry.workflows.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">No governed reconciliation workflow runs recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#26313B] text-[11px] text-[#94A3B8]">
                  <tr>
                    <th className="py-2 pr-3">Organization</th>
                    <th className="py-2 pr-3">Stage</th>
                    <th className="py-2 pr-3">Classification</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Trace ID</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#26313B]/60">
                  {workflowTelemetry.workflows.slice(0, 12).map((wf) => (
                    <tr
                      key={wf.id}
                      onClick={() => setSelectedWorkflow(wf)}
                      className="cursor-pointer hover:bg-[#1B232B]"
                    >
                      <td className="py-2 pr-3 text-[#E8EDF2]">{wf.organizationName || wf.organizationId}</td>
                      <td className="py-2 pr-3 font-mono text-[11px] text-[#94A3B8]">{wf.currentStage}</td>
                      <td className="py-2 pr-3 text-[#94A3B8]">{wf.discrepancyClassification || "—"}</td>
                      <td className="py-2 pr-3"><StatusBadge status={wf.status} /></td>
                      <td className="py-2 font-mono text-[11px] text-[#94A3B8]">{wf.langfuseTraceId || "Inspect →"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingToolRevoke)}
        danger
        title={`Revoke Tool Permission: ${pendingToolRevoke?.tool}`}
        description={`Removing "${pendingToolRevoke?.tool}" prevents agent "${pendingToolRevoke?.agent.name}" from invoking this tool in automated policy evaluations.`}
        confirmLabel="Revoke Tool"
        disabled={revokeTool.isPending}
        onCancel={() => { if (!revokeTool.isPending) setPendingToolRevoke(null); }}
        onConfirm={() => {
          if (pendingToolRevoke) {
            revokeTool.mutate({ agent: pendingToolRevoke.agent, toolToRemove: pendingToolRevoke.tool });
          }
        }}
      />

      <Modal open={Boolean(selectedWorkflow)} title={selectedWorkflow ? `Workflow Run: ${selectedWorkflow.workflowName}` : ""} onClose={() => setSelectedWorkflow(null)}>
        {selectedWorkflow && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#E8EDF2]">{selectedWorkflow.organizationName || selectedWorkflow.organizationId}</span>
                <StatusBadge status={selectedWorkflow.status} />
              </div>
              <p className="text-[#94A3B8]">Stage: <span className="font-mono text-[#E8EDF2]">{selectedWorkflow.currentStage}</span> · Mode: {selectedWorkflow.executionMode}</p>
              {selectedWorkflow.recommendedAction && (
                <p className="text-[#94A3B8]">Recommendation: <span className="text-[#E8EDF2]">{selectedWorkflow.recommendedAction}</span></p>
              )}
              {selectedWorkflow.exceptionSummary && (
                <p className="text-[#F59E0B]">{selectedWorkflow.exceptionSummary}</p>
              )}
              {selectedWorkflow.resumeLastError && (
                <p className="text-[#EF4444]">Resume Error: {selectedWorkflow.resumeLastError}</p>
              )}
            </div>
            {(selectedWorkflow.steps || []).length > 0 && (
              <div className="space-y-2">
                <p className="font-mono text-[11px] uppercase text-[#94A3B8]">Orchestration Steps</p>
                {selectedWorkflow.steps!.map((st) => (
                  <div key={st.id} className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[#E8EDF2]">{st.stepOrder}. {st.stageName}</span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">{st.status} · {st.durationMs}ms</span>
                    </div>
                    {st.summary && <p className="mt-1 text-[11px] text-[#94A3B8]">{st.summary}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
