// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GitBranch, Plus, RefreshCw, ShieldAlert } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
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
  const [modelProvider, setModelProvider] = useState("Managed AI Gateway");
  const [maxSpend, setMaxSpend] = useState("25");
  const [selectedTools, setSelectedTools] = useState<string[]>([
    "erp_read_po",
    "reconcile_invoice",
    "flag_exception",
  ]);
  const [confirmEmergency, setConfirmEmergency] = useState(false);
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
      await apiClient.app.createAgent({
        name: name.trim(),
        purpose: purpose.trim(),
        modelProvider,
        requireHumanApproval: true,
        allowedTools: selectedTools.length > 0 ? selectedTools : ["erp_read_po"],
        maxSpendPerRunUsd: Number(maxSpend) || 25,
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
    }
  };

  const handleEmergencyStop = async () => {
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
          <PrimaryButton type="button" onClick={() => void handleCreate()} className="py-2 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add AI Agent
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
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#E8EDF2]">{a.name}</h3>
                <StatusBadge status={a.status} />
              </div>
              <p className="text-xs leading-relaxed text-[#94A3B8]">{a.purpose}</p>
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
              <div className="flex items-center justify-between border-t border-[#26313B] pt-3">
                <span className="text-xs text-[#94A3B8]">
                  {a.modelProvider} · Max ${a.maxSpendPerRunUsd}/run
                </span>
                <SecondaryButton
                  type="button"
                  className="py-1.5 text-xs"
                  onClick={async () => {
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
                    }
                  }}
                >
                  {a.status === "ACTIVE" ? "Pause Agent" : "Activate Agent"}
                </SecondaryButton>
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
                      onClick={async () => {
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
                        }
                      }}
                    >
                      Retry Resume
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
        confirmLabel="Pause All Agents"
        danger
        onConfirm={() => void handleEmergencyStop()}
        onCancel={() => setConfirmEmergency(false)}
      />
    </div>
  );
}

export function AutomationsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [triggerType, setTriggerType] = useState("ERP_EVENT");
  const [targetSystem, setTargetSystem] = useState("SAP S/4HANA");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: items = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "automations"],
    queryFn: apiClient.app.getAutomations,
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
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full py-2 text-xs"
            onClick={async () => {
              if (!name.trim()) {
                setToast({ variant: "error", title: "Workflow name is required." });
                return;
              }
              try {
                await apiClient.app.createAutomation({
                  name: name.trim(),
                  triggerType,
                  targetSystem,
                });
                setName("");
                await qc.invalidateQueries({ queryKey: ["app", "automations"] });
                setToast({ variant: "success", title: "Automation workflow created" });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Failed to create workflow",
                });
              }
            }}
          >
            <Plus className="h-3.5 w-3.5" /> Add Workflow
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
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  {w.triggerType.replace(/_/g, " ")} &rarr; {w.targetSystem} · {w.runCount} runs completed
                </p>
              </div>
              <SecondaryButton
                type="button"
                className="py-1.5 text-xs"
                onClick={async () => {
                  try {
                    await apiClient.app.toggleAutomation(w.id);
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    setToast({ variant: "success", title: `${w.name} updated` });
                  } catch (err) {
                    setToast({
                      variant: "error",
                      title: err instanceof ApiError ? err.message : "Toggle failed",
                    });
                  }
                }}
              >
                {w.enabled ? "Pause" : "Enable"}
              </SecondaryButton>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function IntegrationsPage() {
  const qc = useQueryClient();
  const [provider, setProvider] = useState("Oracle NetSuite");
  const [category, setCategory] = useState("ERP");
  const [endpointUrl, setEndpointUrl] = useState("https://erp-gateway.company.example/v2");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: items = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "integrations"],
    queryFn: apiClient.app.getIntegrations,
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
            onClick={async () => {
              if (!provider.trim()) {
                setToast({ variant: "error", title: "System name is required." });
                return;
              }
              try {
                await apiClient.app.createIntegration({
                  provider: provider.trim(),
                  category,
                  endpointUrl: endpointUrl.trim(),
                });
                await qc.invalidateQueries({ queryKey: ["app"] });
                setToast({ variant: "success", title: `Connected ${provider.trim()}` });
              } catch (err) {
                setToast({
                  variant: "error",
                  title: err instanceof ApiError ? err.message : "Connection failed",
                });
              }
            }}
          >
            Connect System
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
              className="flex items-center justify-between gap-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <p className="text-sm font-semibold text-[#E8EDF2]">{c.provider}</p>
                  <StatusBadge status={c.status} />
                </div>
                <p className="text-xs text-[#94A3B8]">{c.category}</p>
                {c.lastSyncedAt && (
                  <p className="font-mono text-[11px] text-[#94A3B8]">
                    Last synced: {new Date(c.lastSyncedAt).toLocaleString()}
                  </p>
                )}
              </div>
              <SecondaryButton
                type="button"
                className="py-1.5 text-xs"
                onClick={async () => {
                  try {
                    await apiClient.app.syncIntegration(c.id);
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    setToast({ variant: "success", title: `${c.provider} synced` });
                  } catch (err) {
                    setToast({
                      variant: "error",
                      title: err instanceof ApiError ? err.message : "Sync failed",
                    });
                  }
                }}
              >
                <RefreshCw className="h-3.5 w-3.5" /> Sync Now
              </SecondaryButton>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
