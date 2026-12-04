import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, Plus, RefreshCw } from "lucide-react";
import {
  EmptyState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import { apiClient, ApiError } from "../lib/api";

export function AgentsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [confirmEmergency, setConfirmEmergency] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: agents = [], isLoading } = useQuery({
    queryKey: ["app", "agents"],
    queryFn: apiClient.app.getAgents,
  });

  const handleCreate = async () => {
    if (!name.trim() || !purpose.trim()) return;
    try {
      await apiClient.app.createAgent({
        name,
        purpose,
        modelProvider: "Spring AI Gateway",
        requireHumanApproval: true,
        allowedTools: ["erp_read_po", "reconcile_invoice"],
        maxSpendPerRunUsd: 25,
      });
      setName("");
      setPurpose("");
      await qc.invalidateQueries({ queryKey: ["app", "agents"] });
      setToast({ variant: "success", title: "Agent registered with tool allowlist" });
    } catch (err) {
      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
    }
  };

  const handleEmergencyStop = async () => {
    await apiClient.app.emergencyDisableAllAgents();
    setConfirmEmergency(false);
    await qc.invalidateQueries({ queryKey: ["app", "agents"] });
    setToast({ variant: "success", title: "Emergency kill-switch activated for all organization agents" });
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="AI GOVERNANCE"
        title="AI Agents & Tool Allowlists"
        description="Configure task-bounded agents with strict spend caps and emergency disable controls."
        rightSlot={
          <button
            type="button"
            onClick={() => setConfirmEmergency(true)}
            className="inline-flex items-center gap-1.5 border border-[#EF4444] bg-[#EF4444]/15 px-4 py-2 font-mono text-xs text-[#EF4444]"
          >
            <ShieldAlert className="h-4 w-4" /> Emergency Disable All
          </button>
        }
      />

      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-4 border border-[#26313B] bg-[#141A20] p-5 sm:grid-cols-3">
        <TextInput id="ag-name" label="Agent Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Customs Parity Verifier" />
        <TextInput id="ag-purpose" label="Bounded Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Validate packing list weights" />
        <div className="flex items-end">
          <PrimaryButton type="button" onClick={() => void handleCreate()} className="w-full">
            <Plus className="h-4 w-4" /> Register Agent
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : agents.length === 0 ? (
        <EmptyState title="No AI agents configured" description="Register an allowlisted agent above." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {agents.map((a) => (
            <div key={a.id} className="border border-[#26313B] bg-[#141A20] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-medium text-[#E8EDF2]">{a.name}</h3>
                <span className={`font-mono text-xs ${a.status === "ACTIVE" ? "text-[#22C55E]" : "text-[#EF4444]"}`}>
                  {a.status}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#94A3B8]">{a.purpose}</p>
              <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                {a.allowedTools.map((t) => (
                  <span key={t} className="border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 text-[#3DDC97]">
                    {t}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between border-t border-[#26313B] pt-3">
                <span className="font-mono text-xs text-[#94A3B8]">Max ${a.maxSpendPerRunUsd}/run</span>
                <SecondaryButton
                  type="button"
                  onClick={async () => {
                    await apiClient.app.toggleAgentStatus(a.id, a.status === "ACTIVE" ? "PAUSED" : "ACTIVE");
                    await qc.invalidateQueries({ queryKey: ["app", "agents"] });
                  }}
                >
                  {a.status === "ACTIVE" ? "Pause Agent" : "Activate Agent"}
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={confirmEmergency} title="Confirm Emergency Kill-Switch" onClose={() => setConfirmEmergency(false)}>
        <p className="text-sm text-[#94A3B8]">
          This will immediately transition every AI agent in your organization to <code className="text-[#EF4444]">DISABLED_EMERGENCY</code> and write an audit log entry.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <SecondaryButton type="button" onClick={() => setConfirmEmergency(false)}>Cancel</SecondaryButton>
          <button
            type="button"
            onClick={() => void handleEmergencyStop()}
            className="border border-[#EF4444] bg-[#EF4444] px-4 py-2 text-sm font-medium text-[#0B0F14]"
          >
            Disable All Agents
          </button>
        </div>
      </Modal>
    </div>
  );
}

export function AutomationsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["app", "automations"],
    queryFn: apiClient.app.getAutomations,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="WORKFLOW ENGINE" title="Automations" description="Event-driven pipelines backed by PostgreSQL state." />
      <div className="flex gap-3 border border-[#26313B] bg-[#141A20] p-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New workflow name (e.g. GRN Sync to Ledger)"
          className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
        />
        <PrimaryButton
          type="button"
          onClick={async () => {
            if (!name.trim()) return;
            await apiClient.app.createAutomation({ name, triggerType: "ERP_EVENT", targetSystem: "SAP S/4HANA" });
            setName("");
            await qc.invalidateQueries({ queryKey: ["app", "automations"] });
          }}
        >
          Add Workflow
        </PrimaryButton>
      </div>
      {isLoading ? (
        <LoadingSkeleton />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {items.map((w) => (
            <div key={w.id} className="flex items-center justify-between p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{w.name}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  {w.triggerType} &rarr; {w.targetSystem} • Runs: {w.runCount}
                </p>
              </div>
              <SecondaryButton
                type="button"
                onClick={async () => {
                  await apiClient.app.toggleAutomation(w.id);
                  await qc.invalidateQueries({ queryKey: ["app", "automations"] });
                }}
              >
                {w.enabled ? "Enabled" : "Disabled"}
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
  const { data: items = [], isLoading } = useQuery({
    queryKey: ["app", "integrations"],
    queryFn: apiClient.app.getIntegrations,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="CONNECTORS" title="Enterprise Integrations" description="Manage ERP, EDI, and internal API adapters." />
      <div className="flex gap-3 border border-[#26313B] bg-[#141A20] p-4">
        <input
          value={provider}
          onChange={(e) => setProvider(e.target.value)}
          className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
        />
        <PrimaryButton
          type="button"
          onClick={async () => {
            await apiClient.app.createIntegration({ provider, category: "ERP" });
            await qc.invalidateQueries({ queryKey: ["app", "integrations"] });
          }}
        >
          Connect Adapter
        </PrimaryButton>
      </div>
      {isLoading ? (
        <LoadingSkeleton />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((c) => (
            <div key={c.id} className="flex items-center justify-between border border-[#26313B] bg-[#141A20] p-5">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{c.provider}</p>
                <p className="font-mono text-xs text-[#3DDC97]">{c.status}</p>
              </div>
              <SecondaryButton
                type="button"
                onClick={async () => {
                  await apiClient.app.syncIntegration(c.id);
                  await qc.invalidateQueries({ queryKey: ["app", "integrations"] });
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

export function DocumentsPage() {
  const qc = useQueryClient();
  const [docNumber, setDocNumber] = useState("INV-2026-991");
  const [vendor, setVendor] = useState("Apex Industrial Valves");
  const [amount, setAmount] = useState("53100.00");

  const { data: docs = [], isLoading } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SECURE STORAGE" title="Documents" description="Organization-isolated purchase orders, vendor invoices, and packing lists." />
      <div className="grid gap-4 border border-[#26313B] bg-[#141A20] p-5 sm:grid-cols-4">
        <TextInput id="doc-num" label="Document #" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
        <TextInput id="doc-ven" label="Vendor Name" value={vendor} onChange={(e) => setVendor(e.target.value)} />
        <TextInput id="doc-amt" label="Total Amount" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              await apiClient.app.createDocument({
                documentType: "VENDOR_INVOICE",
                documentNumber: docNumber,
                vendorName: vendor,
                currency: "INR",
                totalAmount: Number(amount) || 0,
              });
              await qc.invalidateQueries({ queryKey: ["app", "documents"] });
            }}
          >
            Ingest Document
          </PrimaryButton>
        </div>
      </div>
      {isLoading ? (
        <LoadingSkeleton />
      ) : docs.length === 0 ? (
        <EmptyState title="No documents uploaded" description="Ingest a sample vendor invoice or purchase order above." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">NUMBER</th>
                <th className="p-3">TYPE</th>
                <th className="p-3">VENDOR</th>
                <th className="p-3">TOTAL</th>
                <th className="p-3">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {docs.map((d) => (
                <tr key={d.id}>
                  <td className="p-3 text-[#E8EDF2]">{d.documentNumber}</td>
                  <td className="p-3 text-[#94A3B8]">{d.documentType}</td>
                  <td className="p-3 text-[#E8EDF2]">{d.vendorName}</td>
                  <td className="p-3 text-[#E8EDF2]">{d.currency} {d.totalAmount.toFixed(2)}</td>
                  <td className="p-3 text-[#3DDC97]">{d.extractionStatus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
