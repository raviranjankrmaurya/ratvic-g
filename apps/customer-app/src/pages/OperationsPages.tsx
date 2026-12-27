// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GitBranch, Plus, RefreshCw, ShieldAlert } from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { AgentConfigItem, IntegrationConnectorItem } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";
import {
  ConfirmationDialog,
  PageHeader,
  StatusBadge,
} from "../components/ui/DashboardPrimitives";

const AVAILABLE_TOOLS = [
  { id: "erp_read_po", label: "Read Purchase Orders" },
  { id: "reconcile_invoice", label: "Compare Invoices" },
  { id: "flag_exception", label: "Flag Discrepancies" },
  { id: "document_parse", label: "Extract Documents" },
  { id: "export_audit", label: "Export Reports" },
];

export function AgentsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [operationalRole, setOperationalRole] = useState("RECONCILIATION_ANALYST");
  const [modelProvider, setModelProvider] = useState("Managed AI Gateway");
  const [maxSpend, setMaxSpend] = useState("25");
  const [timeoutMs, setTimeoutMs] = useState("15000");
  const [maxRetries, setMaxRetries] = useState("2");
  const [selectedTools, setSelectedTools] = useState<string[]>([
    "erp_read_po",
    "reconcile_invoice",
    "flag_exception",
  ]);
  const [confirmEmergency, setConfirmEmergency] = useState(false);
  const [creatingAgent, setCreatingAgent] = useState(false);
  const [togglingAgentId, setTogglingAgentId] = useState<string | null>(null);
  const [emergencyStopping, setEmergencyStopping] = useState(false);
  const [savingAgentVersion, setSavingAgentVersion] = useState(false);
  const [rollingBackVersion, setRollingBackVersion] = useState<number | null>(null);
  const [retryingWfId, setRetryingWfId] = useState<string | null>(null);
  const [editingAgent, setEditingAgent] = useState<AgentConfigItem | null>(null);
  const [versionsAgent, setVersionsAgent] = useState<AgentConfigItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editPurpose, setEditPurpose] = useState("");
  const [editRole, setEditRole] = useState("RECONCILIATION_ANALYST");
  const [editProvider, setEditProvider] = useState("");
  const [editSpend, setEditSpend] = useState("25");
  const [editTimeout, setEditTimeout] = useState("15000");
  const [editRetries, setEditRetries] = useState("2");
  const [wfAgentId, setWfAgentId] = useState("");
  const [wfPoDocId, setWfPoDocId] = useState("");
  const [wfInvDocId, setWfInvDocId] = useState("");
  const [wfSubmitting, setWfSubmitting] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: agents = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "agents"],
    queryFn: apiClient.app.getAgents,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const { data: workflows = [], refetch: refetchWorkflows } = useQuery({
    queryKey: ["app", "agent-workflows"],
    queryFn: apiClient.app.getAgentWorkflows,
  });

  const { data: agentVersions = [] } = useQuery({
    queryKey: ["app", "agent-versions", versionsAgent?.id],
    queryFn: () => apiClient.app.getAgentVersions(versionsAgent!.id),
    enabled: Boolean(versionsAgent?.id),
  });

  const verifiedPos = documents.filter(
    (d) => d.documentType === "PURCHASE_ORDER" && d.extractionStatus === "HUMAN_VERIFIED"
  );
  const verifiedInvoices = documents.filter(
    (d) => (d.documentType === "INVOICE" || d.documentType === "VENDOR_INVOICE") && d.extractionStatus === "HUMAN_VERIFIED"
  );

  const handleLaunchWorkflow = async () => {
    const chosenAgentId = wfAgentId || agents.find((a) => a.status === "ACTIVE")?.id || "";
    const chosenPoId = wfPoDocId || verifiedPos[0]?.id || "";
    const chosenInvId = wfInvDocId || verifiedInvoices[0]?.id || "";
    if (!chosenAgentId || !chosenPoId || !chosenInvId) {
      setToast({
        variant: "error",
        title: "Select an ACTIVE agent plus human-verified PO and Invoice documents.",
      });
      return;
    }
    setWfSubmitting(true);
    try {
      await apiClient.app.startReconciliationWorkflow({
        agentId: chosenAgentId,
        purchaseOrderDocumentId: chosenPoId,
        invoiceDocumentId: chosenInvId,
        idempotencyKey: `ui-${chosenAgentId}-${chosenPoId}-${chosenInvId}-${Date.now()}`,
      });
      await qc.invalidateQueries({ queryKey: ["app"] });
      await refetchWorkflows();
      setToast({
        variant: "success",
        title: "Workflow completed deterministic check and queued for human approval.",
      });
    } catch (err) {
      setToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Could not launch reconciliation workflow",
      });
    } finally {
      setWfSubmitting(false);
    }
  };

  const toggleTool = (tool: string) => {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  };

  const handleCreate = async () => {
    if (!name.trim() || !purpose.trim()) {
      setToast({ variant: "error", title: "Agent name and purpose are required." });
      return;
    }
    try {
      if (creatingAgent) return;
      setCreatingAgent(true);
      try {
        await apiClient.app.createAgent({
          name: name.trim(),
          purpose: purpose.trim(),
          operationalRole: operationalRole.trim() || "RECONCILIATION_ANALYST",
          modelProvider,
          requireHumanApproval: true,
          allowedTools: selectedTools.length > 0 ? selectedTools : ["erp_read_po"],
          maxSpendPerRunUsd: Number(maxSpend) || 25,
          timeoutMs: Number(timeoutMs) || 15000,
          maxRetries: Number(maxRetries) || 2,
        });
        setName("");
        setPurpose("");
        await qc.invalidateQueries({ queryKey: ["app", "agents"] });
        setToast({ variant: "success", title: "AI agent enabled for your organization" });
      } catch (err) {
        setToast({
          variant: "error",
          title: err instanceof ApiError ? err.message : "Failed to register agent",
        });
      } finally {
        setCreatingAgent(false);
      }
    };

  const handleEmergencyStop = async () => {
    if (emergencyStopping) return;
    setEmergencyStopping(true);
    try {
      await apiClient.app.emergencyDisableAllAgents();
      setConfirmEmergency(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: "All organization AI agents paused immediately" });
    } catch (err) {
      setToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Could not pause agents",
      });
    } finally {
      setEmergencyStopping(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="WORKSPACE AI"
        title="AI Agents"
        description="Configure task-specific AI agents with permitted capabilities, per-run spend limits, and instant safety controls."
        actions={
          <button
            type="button"
            onClick={() => setConfirmEmergency(true)}
            className="inline-flex items-center gap-1.5 rounded border border-[#EF4444]/60 bg-[#EF4444]/10 px-4 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/20"
          >
            <ShieldAlert className="h-4 w-4" /> Pause All Agents
          </button>
        }
      />

      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <TextInput
            id="ag-name"
            label="Agent Name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Customs Parity Reviewer"
          />
          <TextInput
            id="ag-purpose"
            label="Operational Role"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            placeholder="Validate packing list weights"
          />
          <TextInput
            id="ag-provider"
            label="AI Service Profile"
            value={modelProvider}
            onChange={(e) => setModelProvider(e.target.value)}
          />
          <TextInput
            id="ag-spend"
            label="Run Budget Limit (USD)"
            type="number"
            value={maxSpend}
            onChange={(e) => setMaxSpend(e.target.value)}
          />
          <SelectField
            id="ag-role"
            label="Operational Specialty"
            value={operationalRole}
            onChange={(e) => setOperationalRole(e.target.value)}
          >
            <option value="RECONCILIATION_ANALYST">Reconciliation Analyst</option>
            <option value="DOCUMENT_EXTRACTOR">Document Extractor</option>
            <option value="EXCEPTION_TRIAGE">Exception Triage</option>
            <option value="ERP_SYNC_OPERATOR">ERP Sync Operator</option>
          </SelectField>
          <TextInput
            id="ag-timeout"
            label="Timeout (ms)"
            type="number"
            value={timeoutMs}
            onChange={(e) => setTimeoutMs(e.target.value)}
          />
          <TextInput
            id="ag-retries"
            label="Max Retries"
            type="number"
            value={maxRetries}
            onChange={(e) => setMaxRetries(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#26313B] pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-medium text-[#94A3B8]">Permitted Actions:</span>
            {AVAILABLE_TOOLS.map((tool) => (
              <label
                key={tool.id}
                className="inline-flex items-center gap-1.5 text-xs text-[#E8EDF2]"
              >
                <input
                  type="checkbox"
                  checked={selectedTools.includes(tool.id)}
                  onChange={() => toggleTool(tool.id)}
                  className="accent-[#007A74]"
                />
                {tool.label}
              </label>
            ))}
          </div>
          <PrimaryButton type="button" disabled={creatingAgent} onClick={() => void handleCreate()} className="py-2 text-xs">
            <Plus className="h-3.5 w-3.5" /> {creatingAgent ? "Adding..." : "Add AI Agent"}
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState description="Failed to load organization AI agents." onRetry={() => void refetch()} />
      ) : agents.length === 0 ? (
        <EmptyState
          title="No AI agents configured yet"
          description="Add a task-bounded AI agent above to assist your operations team."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {agents.map((a) => (
            <div key={a.id} className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-semibold text-[#E8EDF2]">{a.name}</h3>
                  <span className="font-mono text-[10px] text-[#94A3B8]">v{a.version ?? 1}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {a.operationalReadiness && <StatusBadge status={a.operationalReadiness} />}
                  <StatusBadge status={a.status} />
                </div>
              </div>
              <p className="text-xs leading-relaxed text-[#94A3B8]">{a.purpose}</p>
              {a.readinessReasons && a.readinessReasons.length > 0 && (
                <p className="text-[11px] text-[#F59E0B]">{a.readinessReasons.join(" · ")}</p>
              )}
              <div className="flex flex-wrap gap-1.5">
                {a.allowedTools.map((t) => {
                  const label = AVAILABLE_TOOLS.find((item) => item.id === t)?.label || t.replace(/_/g, " ");
                  return (
                    <span
                      key={t}
                      className="rounded border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 text-[11px] text-[#3DDC97]"
                    >
                      {label}
                    </span>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#26313B] pt-3">
                <span className="text-xs text-[#94A3B8]">
                  {a.modelProvider} · Max ${a.maxSpendPerRunUsd}/run · {a.timeoutMs ?? 15000}ms · {a.maxRetries ?? 2} retries
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    onClick={() => setVersionsAgent(a)}
                  >
                    Versions
                  </SecondaryButton>
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    onClick={() => {
                      setEditingAgent(a);
                      setEditName(a.name);
                      setEditPurpose(a.purpose);
                      setEditRole(a.operationalRole || "RECONCILIATION_ANALYST");
                      setEditProvider(a.modelProvider);
                      setEditSpend(String(a.maxSpendPerRunUsd));
                      setEditTimeout(String(a.timeoutMs ?? 15000));
                      setEditRetries(String(a.maxRetries ?? 2));
                    }}
                  >
                    Edit
                  </SecondaryButton>
                  <SecondaryButton
                    type="button"
                    className="py-1.5 text-xs"
                    disabled={togglingAgentId === a.id}
                    onClick={async () => {
                      if (togglingAgentId === a.id) return;
                      setTogglingAgentId(a.id);
                      try {
                        await apiClient.app.toggleAgentStatus(
                          a.id,
                          a.status === "ACTIVE" ? "PAUSED" : "ACTIVE"
                        );
                        await qc.invalidateQueries({ queryKey: ["app"] });
                        setToast({ variant: "success", title: `${a.name} updated` });
                      } catch (err) {
                        setToast({
                          variant: "error",
                          title: err instanceof ApiError ? err.message : "Update failed",
                        });
                      } finally {
                        setTogglingAgentId(null);
                      }
                    }}
                  >
                    {togglingAgentId === a.id ? "Updating..." : a.status === "ACTIVE" ? "Pause Agent" : "Activate Agent"}
                  </SecondaryButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-[#3DDC97]" />
            <h3 className="text-sm font-semibold text-[#E8EDF2]">
              Governed Reconciliation Workflows
            </h3>
          </div>
          <span className="font-mono text-[11px] text-[#94A3B8]">
            Rust math + mandatory human sign-off
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-4">
          <SelectField
            id="wf-agent"
            label="Active Agent"
            value={wfAgentId || agents.find((a) => a.status === "ACTIVE")?.id || ""}
            onChange={(e) => setWfAgentId(e.target.value)}
            options={[
              { value: "", label: "Select agent..." },
              ...agents.map((a) => ({ value: a.id, label: `${a.name} (${a.status})` })),
            ]}
          />
          <SelectField
            id="wf-po"
            label="Verified PO"
            value={wfPoDocId || verifiedPos[0]?.id || ""}
            onChange={(e) => setWfPoDocId(e.target.value)}
            options={[
              { value: "", label: "Select PO..." },
              ...verifiedPos.map((d) => ({ value: d.id, label: `${d.documentNumber} · ${d.vendorName}` })),
            ]}
          />
          <SelectField
            id="wf-inv"
            label="Verified Invoice"
            value={wfInvDocId || verifiedInvoices[0]?.id || ""}
            onChange={(e) => setWfInvDocId(e.target.value)}
            options={[
              { value: "", label: "Select Invoice..." },
              ...verifiedInvoices.map((d) => ({ value: d.id, label: `${d.documentNumber} · ${d.vendorName}` })),
            ]}
          />
          <div className="flex items-end">
            <PrimaryButton
              type="button"
              disabled={wfSubmitting}
              onClick={() => void handleLaunchWorkflow()}
              className="w-full py-2.5 text-xs"
            >
              {wfSubmitting ? "Running Graph..." : "Run Governed Workflow"}
            </PrimaryButton>
          </div>
        </div>

        {workflows.length > 0 && (
          <div className="divide-y divide-[#26313B] border-t border-[#26313B] pt-2">
            {workflows.slice(0, 6).map((wf) => (
              <div key={wf.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[#E8EDF2]">{wf.workflowName}</span>
                    <StatusBadge status={wf.status} />
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">
                    Stage: {wf.currentStage}
                    {wf.discrepancyClassification ? ` · ${wf.discrepancyClassification}` : ""}
                    {wf.recommendedAction ? ` · Next: ${wf.recommendedAction}` : ""}
                    {wf.resumeStatus && wf.resumeStatus !== "NOT_REQUIRED" ? ` · Resume: ${wf.resumeStatus}` : ""}
                  </p>
                  {wf.resumeLastError && (
                    <p className="text-[11px] text-[#EF4444]">{wf.resumeLastError}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  {wf.status === "RESUME_FAILED" && (
                    <SecondaryButton
                      type="button"
                      className="py-1 text-[11px]"
                      disabled={retryingWfId === wf.id}
                      onClick={async () => {
                        if (retryingWfId === wf.id) return;
                        setRetryingWfId(wf.id);
                        try {
                          await apiClient.app.retryAgentWorkflowResume(wf.id);
                          await qc.invalidateQueries({ queryKey: ["app"] });
                          await refetchWorkflows();
                          setToast({ variant: "success", title: "Workflow resume retried cleanly." });
                        } catch (err) {
                          setToast({
                            variant: "error",
                            title: err instanceof ApiError ? err.message : "Resume retry failed",
                          });
                        } finally {
                          setRetryingWfId(null);
                        }
                      }}
                    >
                      {retryingWfId === wf.id ? "Retrying..." : "Retry Resume"}
                    </SecondaryButton>
                  )}
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {wf.executionMode}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmationDialog
        open={confirmEmergency}
        title="Pause All Organization AI Agents"
        description="This immediately pauses every active AI agent in your organization and records the action in your audit log."
        confirmLabel={emergencyStopping ? "Pausing..." : "Pause All Agents"}
        danger
        onConfirm={() => {
          if (!emergencyStopping) void handleEmergencyStop();
        }}
        onCancel={() => {
          if (!emergencyStopping) setConfirmEmergency(false);
        }}
      />

      {editingAgent && (
        <Modal
          open={Boolean(editingAgent)}
          title={`Edit Agent: ${editingAgent.name}`}
          onClose={() => setEditingAgent(null)}
        >
          <div className="space-y-4">
            <TextInput id="edit-ag-name" label="Agent Name" value={editName} onChange={(e) => setEditName(e.target.value)} />
            <TextInput id="edit-ag-purpose" label="Operational Role" value={editPurpose} onChange={(e) => setEditPurpose(e.target.value)} />
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput id="edit-ag-prov" label="AI Service Profile" value={editProvider} onChange={(e) => setEditProvider(e.target.value)} />
              <TextInput id="edit-ag-role" label="Specialty" value={editRole} onChange={(e) => setEditRole(e.target.value)} />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <TextInput id="edit-ag-spend" label="Budget (USD)" type="number" value={editSpend} onChange={(e) => setEditSpend(e.target.value)} />
              <TextInput id="edit-ag-timeout" label="Timeout (ms)" type="number" value={editTimeout} onChange={(e) => setEditTimeout(e.target.value)} />
              <TextInput id="edit-ag-retries" label="Max Retries" type="number" value={editRetries} onChange={(e) => setEditRetries(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" disabled={savingAgentVersion} onClick={() => setEditingAgent(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={savingAgentVersion}
                onClick={async () => {
                  if (savingAgentVersion) return;
                  setSavingAgentVersion(true);
                  try {
                    await apiClient.app.updateAgent(editingAgent.id, {
                      name: editName.trim(),
                      purpose: editPurpose.trim(),
                      operationalRole: editRole.trim(),
                      modelProvider: editProvider.trim(),
                      maxSpendPerRunUsd: Number(editSpend) || 25,
                      timeoutMs: Number(editTimeout) || 15000,
                      maxRetries: Number(editRetries) || 2,
                    });
                    setEditingAgent(null);
                    await qc.invalidateQueries({ queryKey: ["app", "agents"] });
                    setToast({ variant: "success", title: "Agent configuration updated & version snapshotted" });
                  } catch (err) {
                    setToast({
                      variant: "error",
                      title: err instanceof ApiError ? err.message : "Could not update agent",
                    });
                  } finally {
                    setSavingAgentVersion(false);
                  }
                }}
              >
                {savingAgentVersion ? "Saving..." : "Save New Version"}
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      )}

      <Drawer
        open={Boolean(versionsAgent)}
        title={versionsAgent ? `Version History · ${versionsAgent.name}` : "Versions"}
        onClose={() => setVersionsAgent(null)}
      >
        {versionsAgent && (
          <div className="space-y-3 text-xs">
            <p className="text-[#94A3B8]">
              Current active version: <span className="font-mono text-[#3DDC97]">v{versionsAgent.version ?? 1}</span>
            </p>
            {agentVersions.length === 0 ? (
              <p className="text-[#94A3B8]">No prior snapshots recorded yet.</p>
            ) : (
              agentVersions.map((ver) => (
                <div key={ver.id} className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-[#E8EDF2]">v{ver.version} · {ver.name}</span>
                    {ver.version !== versionsAgent.version && (
                      <SecondaryButton
                        type="button"
                        className="py-1 text-[11px]"
                        disabled={rollingBackVersion !== null}
                        onClick={async () => {
                          if (rollingBackVersion !== null) return;
                          setRollingBackVersion(ver.version);
                          try {
                            await apiClient.app.rollbackAgent(versionsAgent.id, ver.version);
                            setVersionsAgent(null);
                            await qc.invalidateQueries({ queryKey: ["app", "agents"] });
                            setToast({ variant: "success", title: `Rolled back ${versionsAgent.name} to v${ver.version}` });
                          } catch (err) {
                            setToast({
                              variant: "error",
                              title: err instanceof ApiError ? err.message : "Rollback failed",
                            });
                          } finally {
                            setRollingBackVersion(null);
                          }
                        }}
                      >
                        {rollingBackVersion === ver.version ? "Rolling back..." : `Rollback to v${ver.version}`}
                      </SecondaryButton>
                    )}
                  </div>
                  <p className="text-[#94A3B8]">{ver.purpose}</p>
                  <p className="font-mono text-[10px] text-[#64748B]">
                    {ver.modelProvider} · ${ver.maxSpendPerRunUsd}/run · {new Date(ver.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </div>
        )}
      </Drawer>
    </div>
  );
}

export function AutomationsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [triggerType, setTriggerType] = useState("ERP_EVENT");
  const [targetSystem, setTargetSystem] = useState("SAP S/4HANA");
  const [conditionExpr, setConditionExpr] = useState("");
  const [timeoutMs, setTimeoutMs] = useState("15000");
  const [maxRetries, setMaxRetries] = useState("3");
  const [execDrawerAutoId, setExecDrawerAutoId] = useState<string | null>(null);
  const [creatingAuto, setCreatingAuto] = useState(false);
  const [runningAutoId, setRunningAutoId] = useState<string | null>(null);
  const [togglingAutoId, setTogglingAutoId] = useState<string | null>(null);
  const [retryingExecId, setRetryingExecId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: items = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "automations"],
    queryFn: apiClient.app.getAutomations,
  });

  const { data: executions = [], refetch: refetchExecutions } = useQuery({
    queryKey: ["app", "automation-executions", execDrawerAutoId],
    queryFn: () => apiClient.app.getAutomationExecutions(execDrawerAutoId || undefined),
    enabled: Boolean(execDrawerAutoId),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="WORKFLOWS"
        title="Automations"
        description="Automated workflows connecting document uploads, invoice checks, and your business systems."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <TextInput
          id="auto-name"
          label="Workflow Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Goods Receipt Sync"
        />
        <SelectField
          id="auto-trig"
          label="Trigger Event"
          value={triggerType}
          onChange={(e) => setTriggerType(e.target.value)}
        >
          <option value="ERP_EVENT">ERP Update</option>
          <option value="DOCUMENT_UPLOAD">Document Upload</option>
          <option value="WEBHOOK">External Webhook</option>
          <option value="SCHEDULED_AUDIT">Scheduled Review</option>
        </SelectField>
        <TextInput
          id="auto-target"
          label="Destination System"
          value={targetSystem}
          onChange={(e) => setTargetSystem(e.target.value)}
        />
        <TextInput
          id="auto-cond"
          label="Condition Expression (optional)"
          value={conditionExpr}
          onChange={(e) => setConditionExpr(e.target.value)}
          placeholder="amount > 10000"
        />
        <TextInput
          id="auto-timeout"
          label="Timeout (ms)"
          type="number"
          value={timeoutMs}
          onChange={(e) => setTimeoutMs(e.target.value)}
        />
        <TextInput
          id="auto-retries"
          label="Max Retries"
          type="number"
          value={maxRetries}
          onChange={(e) => setMaxRetries(e.target.value)}
        />
        <div className="flex items-end sm:col-span-2">
          <PrimaryButton
            type="button"
            className="w-full py-2 text-xs"
            disabled={creatingAuto}
            onClick={async () => {
              if (creatingAuto) return;
              if (!name.trim()) {
                setToast({ variant: "error", title: "Workflow name is required." });
                return;
              }
              setCreatingAuto(true);
              try {
                await apiClient.app.createAutomation({
                  name: name.trim(),
                  triggerType,
                  targetSystem,
                  conditionExpr: conditionExpr.trim() || undefined,
                  timeoutMs: Number(timeoutMs) || 15000,
                  maxRetries: Number(maxRetries) || 3,
                });
                setName("");
                setConditionExpr("");
                await qc.invalidateQueries({ queryKey: ["app", "automations"] });
                setToast({ variant: "success", title: "Automation workflow created" });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Failed to create workflow",
                });
              } finally {
                setCreatingAuto(false);
              }
            }}
          >
            <Plus className="h-3.5 w-3.5" /> {creatingAuto ? "Adding..." : "Add Workflow"}
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load automations." onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No automation workflows configured"
          description="Create your first automated workflow above to streamline repetitive operations."
        />
      ) : (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {items.map((w) => (
            <div key={w.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2.5">
                  <p className="text-sm font-medium text-[#E8EDF2]">{w.name}</p>
                  <StatusBadge
                    status={w.enabled ? "ACTIVE" : "PAUSED"}
                    label={w.enabled ? "Enabled" : "Paused"}
                  />
                  {w.lastStatus && <StatusBadge status={w.lastStatus} />}
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  {w.triggerType.replace(/_/g, " ")} &rarr; {w.targetSystem} · {w.runCount} runs · Timeout {w.timeoutMs ?? 15000}ms · {w.maxRetries ?? 3} retries
                  {w.conditionExpr ? ` · Condition: ${w.conditionExpr}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  disabled={!w.enabled || runningAutoId === w.id}
                  onClick={async () => {
                    if (runningAutoId === w.id) return;
                    setRunningAutoId(w.id);
                    try {
                      const exec = await apiClient.app.executeAutomation(w.id, { triggerEvent: w.triggerType });
                      await qc.invalidateQueries({ queryKey: ["app", "automations"] });
                      setExecDrawerAutoId(w.id);
                      setToast({
                        variant: exec.status === "SUCCEEDED" ? "success" : "error",
                        title: `Execution ${exec.status}: ${exec.resultSummary || exec.errorMessage || w.name}`,
                      });
                    } catch (err) {
                      setToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Execution failed",
                      });
                    } finally {
                      setRunningAutoId(null);
                    }
                  }}
                >
                  {runningAutoId === w.id ? "Running..." : "Run Now"}
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  onClick={() => setExecDrawerAutoId(w.id)}
                >
                  History & DLQ
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  disabled={togglingAutoId === w.id}
                  onClick={async () => {
                    if (togglingAutoId === w.id) return;
                    setTogglingAutoId(w.id);
                    try {
                      await apiClient.app.toggleAutomation(w.id);
                      await qc.invalidateQueries({ queryKey: ["app"] });
                      setToast({ variant: "success", title: `${w.name} updated` });
                    } catch (err) {
                      setToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Toggle failed",
                      });
                    } finally {
                      setTogglingAutoId(null);
                    }
                  }}
                >
                  {togglingAutoId === w.id ? "Updating..." : w.enabled ? "Pause" : "Enable"}
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(execDrawerAutoId)}
        title="Workflow Execution History & Retries"
        onClose={() => setExecDrawerAutoId(null)}
      >
        <div className="space-y-3 text-xs">
          {executions.length === 0 ? (
            <p className="text-[#94A3B8]">No executions recorded for this workflow yet.</p>
          ) : (
            executions.map((ex) => (
              <div key={ex.id} className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[#E8EDF2]">
                    {ex.triggerEvent} · Attempt {ex.attemptCount}/{ex.maxAttempts}
                  </span>
                  <StatusBadge status={ex.status} />
                </div>
                {ex.resultSummary && <p className="text-[#94A3B8]">{ex.resultSummary}</p>}
                {ex.errorMessage && <p className="text-[#EF4444]">{ex.errorMessage}</p>}
                <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                  <span className="font-mono">{new Date(ex.createdAt).toLocaleString()}</span>
                  {(ex.status === "FAILED" || ex.status === "DEAD_LETTER") && (
                    <SecondaryButton
                      type="button"
                      className="py-1 text-[11px]"
                      disabled={retryingExecId === ex.id}
                      onClick={async () => {
                        if (retryingExecId === ex.id) return;
                        setRetryingExecId(ex.id);
                        try {
                          await apiClient.app.retryAutomationExecution(ex.id);
                          await refetchExecutions();
                          await qc.invalidateQueries({ queryKey: ["app", "automations"] });
                          setToast({ variant: "success", title: "Execution retried" });
                        } catch (err) {
                          setToast({
                            variant: "error",
                            title: err instanceof ApiError ? err.message : "Retry failed",
                          });
                        } finally {
                          setRetryingExecId(null);
                        }
                      }}
                    >
                      {retryingExecId === ex.id ? "Retrying..." : "Retry Execution"}
                    </SecondaryButton>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </Drawer>
    </div>
  );
}

export function IntegrationsPage() {
  const qc = useQueryClient();
  const [provider, setProvider] = useState("Oracle NetSuite");
  const [category, setCategory] = useState("ERP");
  const [endpointUrl, setEndpointUrl] = useState("");
  const [credTarget, setCredTarget] = useState<IntegrationConnectorItem | null>(null);
  const [credAuthType, setCredAuthType] = useState("API_KEY");
  const [credSecret, setCredSecret] = useState("");
  const [credUrl, setCredUrl] = useState("");
  const [logsTarget, setLogsTarget] = useState<IntegrationConnectorItem | null>(null);
  const [creatingInteg, setCreatingInteg] = useState(false);
  const [verifyingIntegId, setVerifyingIntegId] = useState<string | null>(null);
  const [syncingIntegId, setSyncingIntegId] = useState<string | null>(null);
  const [savingCreds, setSavingCreds] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: items = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "integrations"],
    queryFn: apiClient.app.getIntegrations,
  });

  const { data: integrationLogs = [] } = useQuery({
    queryKey: ["app", "integration-logs", logsTarget?.id],
    queryFn: () => apiClient.app.getIntegrationLogs(logsTarget!.id),
    enabled: Boolean(logsTarget?.id),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="CONNECTED SYSTEMS"
        title="Integrations"
        description="Connect your business systems to streamline purchase orders, invoices, and approvals."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <TextInput
          id="int-prov"
          label="Business System"
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
        />
        <SelectField
          id="int-cat"
          label="Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="ERP">ERP</option>
          <option value="EDI">EDI</option>
          <option value="STORAGE">Document Storage</option>
          <option value="WEBHOOK">Webhook</option>
        </SelectField>
        <TextInput
          id="int-url"
          label="Connection Endpoint"
          value={endpointUrl}
          onChange={(e) => setEndpointUrl(e.target.value)}
        />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full py-2 text-xs"
            disabled={creatingInteg}
            onClick={async () => {
              if (creatingInteg) return;
              if (!provider.trim()) {
                setToast({ variant: "error", title: "System name is required." });
                return;
              }
              setCreatingInteg(true);
              try {
                await apiClient.app.createIntegration({
                  provider: provider.trim(),
                  category,
                  endpointUrl: endpointUrl.trim(),
                });
                setEndpointUrl("");
                await qc.invalidateQueries({ queryKey: ["app"] });
                setToast({ variant: "success", title: `Registered ${provider.trim()} (unverified). Configure credentials and test connectivity.` });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Connection failed",
                });
              } finally {
                setCreatingInteg(false);
              }
            }}
          >
            {creatingInteg ? "Connecting..." : "Connect System"}
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load integrations." onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="Connect your business systems to streamline operations."
          description="Add your ERP, ledger, or storage integration above to automatically sync documents."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#E8EDF2]">{c.provider}</p>
                  <div className="flex items-center gap-1.5">
                    {c.verificationStatus && <StatusBadge status={c.verificationStatus} />}
                    <StatusBadge status={c.status} />
                  </div>
                </div>
                <p className="text-xs text-[#94A3B8]">
                  {c.category}
                  {c.endpointUrl ? ` · ${c.endpointUrl}` : " · No endpoint configured"}
                </p>
                {c.keyFingerprint && (
                  <p className="font-mono text-[11px] text-[#3DDC97]">
                    Encrypted Credential: {c.authType || "SECRET"} ({c.keyFingerprint})
                  </p>
                )}
                {c.lastErrorMessage && (
                  <p className="text-[11px] text-[#EF4444]">Last error: {c.lastErrorMessage}</p>
                )}
                {c.lastSyncedAt && (
                  <p className="font-mono text-[11px] text-[#94A3B8]">
                    Last synced: {new Date(c.lastSyncedAt).toLocaleString()}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 border-t border-[#26313B] pt-3">
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  onClick={() => {
                    setCredTarget(c);
                    setCredAuthType(c.authType || "API_KEY");
                    setCredUrl(c.endpointUrl || "");
                    setCredSecret("");
                  }}
                >
                  Credentials
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  disabled={verifyingIntegId === c.id}
                  onClick={async () => {
                    if (verifyingIntegId === c.id) return;
                    setVerifyingIntegId(c.id);
                    try {
                      const updated = await apiClient.app.verifyIntegration(c.id, true);
                      await qc.invalidateQueries({ queryKey: ["app"] });
                      setToast({
                        variant: updated.verificationStatus === "VERIFIED" ? "success" : "error",
                        title:
                          updated.verificationStatus === "VERIFIED"
                            ? `${c.provider} connectivity verified`
                            : `${c.provider} probe failed: ${updated.lastErrorMessage || "Unreachable"}`,
                      });
                    } catch (err) {
                      setToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Verification failed",
                      });
                    } finally {
                      setVerifyingIntegId(null);
                    }
                  }}
                >
                  {verifyingIntegId === c.id ? "Testing..." : "Test Connection"}
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  onClick={() => setLogsTarget(c)}
                >
                  Logs
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  disabled={syncingIntegId === c.id}
                  onClick={async () => {
                    if (syncingIntegId === c.id) return;
                    setSyncingIntegId(c.id);
                    try {
                      await apiClient.app.syncIntegration(c.id);
                      await qc.invalidateQueries({ queryKey: ["app"] });
                      setToast({ variant: "success", title: `${c.provider} synced` });
                    } catch (err) {
                      setToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Sync failed",
                      });
                    } finally {
                      setSyncingIntegId(null);
                    }
                  }}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncingIntegId === c.id ? "animate-spin" : ""}`} />{" "}
                  {syncingIntegId === c.id ? "Syncing..." : "Sync"}
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      )}

      {credTarget && (
        <Modal
          open={Boolean(credTarget)}
          title={`Configure Credentials · ${credTarget.provider}`}
          onClose={() => setCredTarget(null)}
        >
          <div className="space-y-4">
            <TextInput
              id="cred-url"
              label="HTTPS Endpoint URL"
              value={credUrl}
              onChange={(e) => setCredUrl(e.target.value)}
              placeholder="https://erp-gateway.your-company.com/api"
            />
            <SelectField
              id="cred-auth-type"
              label="Authentication Scheme"
              value={credAuthType}
              onChange={(e) => setCredAuthType(e.target.value)}
            >
              <option value="API_KEY">API Key / Bearer Token</option>
              <option value="OAUTH2">OAuth2 Client Credentials</option>
              <option value="WEBHOOK_HMAC">Webhook HMAC Secret</option>
            </SelectField>
            <TextInput
              id="cred-secret"
              label="Encrypted Secret / Token (write-only)"
              type="password"
              value={credSecret}
              onChange={(e) => setCredSecret(e.target.value)}
              placeholder={credTarget.keyFingerprint ? "Leave blank to keep existing key" : "Paste secret"}
            />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" disabled={savingCreds} onClick={() => setCredTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={savingCreds}
                onClick={async () => {
                  if (savingCreds) return;
                  setSavingCreds(true);
                  try {
                    await apiClient.app.updateIntegrationCredentials(credTarget.id, {
                      authType: credAuthType,
                      endpointUrl: credUrl.trim() || undefined,
                      secret: credSecret.trim() || undefined,
                    });
                    setCredTarget(null);
                    setCredSecret("");
                    await qc.invalidateQueries({ queryKey: ["app", "integrations"] });
                    setToast({ variant: "success", title: "Encrypted credentials stored safely." });
                  } catch (err) {
                    setToast({
                      variant: "error",
                      title: err instanceof ApiError ? err.message : "Failed to store credentials",
                    });
                  } finally {
                    setSavingCreds(false);
                  }
                }}
              >
                {savingCreds ? "Saving..." : "Save Credentials"}
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      )}

      <Drawer
        open={Boolean(logsTarget)}
        title={logsTarget ? `Sync & Connectivity Logs · ${logsTarget.provider}` : "Logs"}
        onClose={() => setLogsTarget(null)}
      >
        <div className="space-y-3 text-xs">
          {integrationLogs.length === 0 ? (
            <p className="text-[#94A3B8]">No connectivity probes or sync attempts recorded yet.</p>
          ) : (
            integrationLogs.map((log) => (
              <div key={log.id} className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-semibold text-[#E8EDF2]">{log.operation}</span>
                  <StatusBadge status={log.status} />
                </div>
                {log.summary && <p className="text-[#94A3B8]">{log.summary}</p>}
                {log.errorDetail && <p className="text-[#EF4444]">{log.errorDetail}</p>}
                <p className="font-mono text-[10px] text-[#64748B]">
                  {log.httpStatus ? `HTTP ${log.httpStatus} · ` : ""}
                  {log.latencyMs != null ? `${log.latencyMs}ms · ` : ""}
                  {new Date(log.createdAt).toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </Drawer>
    </div>
  );
}
