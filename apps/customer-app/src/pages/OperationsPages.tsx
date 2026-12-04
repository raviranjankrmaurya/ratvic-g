import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Eye, Plus, RefreshCw, ShieldAlert, Upload } from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SelectField,
  Tabs,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { DocumentRecordItem, LineItemInput } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";

const AVAILABLE_TOOLS = [
  "erp_read_po",
  "reconcile_invoice",
  "flag_exception",
  "document_parse",
  "export_audit",
];

export function AgentsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [modelProvider, setModelProvider] = useState("Spring AI Gateway");
  const [maxSpend, setMaxSpend] = useState("25");
  const [selectedTools, setSelectedTools] = useState<string[]>(["erp_read_po", "reconcile_invoice", "flag_exception"]);
  const [confirmEmergency, setConfirmEmergency] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: agents = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "agents"],
    queryFn: apiClient.app.getAgents,
  });

  const toggleTool = (tool: string) => {
    setSelectedTools((prev) =>
      prev.includes(tool) ? prev.filter((t) => t !== tool) : [...prev, tool]
    );
  };

  const handleCreate = async () => {
    if (!name.trim() || !purpose.trim()) {
      setToast({ variant: "error", title: "Agent name and bounded purpose are required." });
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
      setToast({ variant: "success", title: "Agent registered with tool allowlist & spend cap" });
    } catch (err) {
      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed to register agent" });
    }
  };

  const handleEmergencyStop = async () => {
    try {
      await apiClient.app.emergencyDisableAllAgents();
      setConfirmEmergency(false);
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: "Emergency kill-switch activated for all organization agents" });
    } catch (err) {
      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Kill-switch failed" });
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="AI GOVERNANCE"
        title="AI Agents & Tool Allowlists"
        description="Configure task-bounded agents with strict spend caps, allowed tools, and emergency disable controls."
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

      <div className="border border-[#26313B] bg-[#141A20] p-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <TextInput id="ag-name" label="Agent Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Customs Parity Verifier" />
          <TextInput id="ag-purpose" label="Bounded Purpose" value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="Validate packing list weights" />
          <TextInput id="ag-provider" label="Model Runtime" value={modelProvider} onChange={(e) => setModelProvider(e.target.value)} />
          <TextInput id="ag-spend" label="Spend Cap (USD/Run)" type="number" value={maxSpend} onChange={(e) => setMaxSpend(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#26313B] pt-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-xs text-[#94A3B8]">ALLOWLISTED TOOLS:</span>
            {AVAILABLE_TOOLS.map((tool) => (
              <label key={tool} className="inline-flex items-center gap-1.5 font-mono text-xs text-[#E8EDF2]">
                <input
                  type="checkbox"
                  checked={selectedTools.includes(tool)}
                  onChange={() => toggleTool(tool)}
                  className="accent-[#007A74]"
                />
                {tool}
              </label>
            ))}
          </div>
          <PrimaryButton type="button" onClick={() => void handleCreate()}>
            <Plus className="h-4 w-4" /> Register Agent
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={3} />
      ) : error ? (
        <ErrorState description="Failed to load organization AI agents." onRetry={() => void refetch()} />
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
                <span className="font-mono text-xs text-[#94A3B8]">
                  {a.modelProvider} • Max ${a.maxSpendPerRunUsd}/run
                </span>
                <SecondaryButton
                  type="button"
                  onClick={async () => {
                    try {
                      await apiClient.app.toggleAgentStatus(a.id, a.status === "ACTIVE" ? "PAUSED" : "ACTIVE");
                      await qc.invalidateQueries({ queryKey: ["app"] });
                      setToast({ variant: "success", title: `Agent ${a.name} updated` });
                    } catch (err) {
                      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Update failed" });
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
  const [triggerType, setTriggerType] = useState("ERP_EVENT");
  const [targetSystem, setTargetSystem] = useState("SAP S/4HANA");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: items = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "automations"],
    queryFn: apiClient.app.getAutomations,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="WORKFLOW ENGINE" title="Automations" description="Event-driven pipelines backed by PostgreSQL state." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <TextInput
          id="auto-name"
          label="Workflow Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="GRN Sync to Ledger"
        />
        <SelectField id="auto-trig" label="Trigger" value={triggerType} onChange={(e) => setTriggerType(e.target.value)}>
          <option value="ERP_EVENT">ERP_EVENT</option>
          <option value="DOCUMENT_UPLOAD">DOCUMENT_UPLOAD</option>
          <option value="WEBHOOK">WEBHOOK</option>
          <option value="SCHEDULED_AUDIT">SCHEDULED_AUDIT</option>
        </SelectField>
        <TextInput
          id="auto-target"
          label="Target System"
          value={targetSystem}
          onChange={(e) => setTargetSystem(e.target.value)}
        />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!name.trim()) {
                setToast({ variant: "error", title: "Workflow name is required." });
                return;
              }
              try {
                await apiClient.app.createAutomation({ name: name.trim(), triggerType, targetSystem });
                setName("");
                await qc.invalidateQueries({ queryKey: ["app", "automations"] });
                setToast({ variant: "success", title: "Automation workflow created" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            Add Workflow
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load automations." onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="No automation workflows" description="Add your first trigger-to-ERP workflow above." />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {items.map((w) => (
            <div key={w.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{w.name}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  {w.triggerType} &rarr; {w.targetSystem} • Runs: {w.runCount}
                </p>
              </div>
              <SecondaryButton
                type="button"
                onClick={async () => {
                  try {
                    await apiClient.app.toggleAutomation(w.id);
                    await qc.invalidateQueries({ queryKey: ["app", "automations"] });
                    setToast({ variant: "success", title: `${w.name} toggled` });
                  } catch (err) {
                    setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Toggle failed" });
                  }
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
  const [category, setCategory] = useState("ERP");
  const [endpointUrl, setEndpointUrl] = useState("https://erp-gateway.internal.example/v2");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: items = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "integrations"],
    queryFn: apiClient.app.getIntegrations,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="CONNECTORS" title="Enterprise Integrations" description="Manage ERP, EDI, and internal API adapters." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <TextInput id="int-prov" label="Provider / Adapter" value={provider} onChange={(e) => setProvider(e.target.value)} />
        <SelectField id="int-cat" label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="ERP">ERP</option>
          <option value="EDI">EDI</option>
          <option value="STORAGE">Object Storage</option>
          <option value="WEBHOOK">Webhook</option>
        </SelectField>
        <TextInput id="int-url" label="Endpoint URL" value={endpointUrl} onChange={(e) => setEndpointUrl(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!provider.trim()) {
                setToast({ variant: "error", title: "Provider name is required." });
                return;
              }
              try {
                await apiClient.app.createIntegration({ provider: provider.trim(), category, endpointUrl: endpointUrl.trim() });
                await qc.invalidateQueries({ queryKey: ["app"] });
                setToast({ variant: "success", title: `Connected ${provider.trim()}` });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            Connect Adapter
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load integrations." onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <EmptyState title="No integrations configured" description="Connect an ERP or EDI adapter above." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((c) => (
            <div key={c.id} className="flex items-center justify-between border border-[#26313B] bg-[#141A20] p-5">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{c.provider}</p>
                <p className="font-mono text-xs text-[#3DDC97]">
                  {c.category} • {c.status}
                </p>
                {c.lastSyncedAt && (
                  <p className="mt-1 font-mono text-[10px] text-[#94A3B8]">Last synced: {c.lastSyncedAt}</p>
                )}
              </div>
              <SecondaryButton
                type="button"
                onClick={async () => {
                  try {
                    await apiClient.app.syncIntegration(c.id);
                    await qc.invalidateQueries({ queryKey: ["app", "integrations"] });
                    setToast({ variant: "success", title: `${c.provider} synced` });
                  } catch (err) {
                    setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Sync failed" });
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

export function DocumentsPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [docType, setDocType] = useState("VENDOR_INVOICE");
  const [docNumber, setDocNumber] = useState("INV-2026-991");
  const [vendor, setVendor] = useState("Apex Industrial Valves");
  const [sku, setSku] = useState("VALVE-SS316");
  const [qty, setQty] = useState("100");
  const [unitPrice, setUnitPrice] = useState("478.00");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [inspectDoc, setInspectDoc] = useState<DocumentRecordItem | null>(null);
  const [selectedFile, setSelectedFile] = useState<{ name: string; sizeKb: number } | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const handleFileSelect = (file: File | undefined) => {
    if (!file) return;
    const allowed = ["application/pdf", "image/png", "image/jpeg", "image/jpg"];
    if (!allowed.includes(file.type) && !/\.(pdf|png|jpe?g)$/i.test(file.name)) {
      setToast({ variant: "error", title: "Unsupported file format. Allowed: PDF, PNG, JPG, JPEG." });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setToast({ variant: "error", title: "File exceeds 10 MB maximum limit." });
      return;
    }
    const baseName = file.name.replace(/\.[^.]+$/, "").toUpperCase().slice(0, 32);
    setSelectedFile({ name: file.name, sizeKb: Math.max(1, Math.round(file.size / 1024)) });
    if (baseName) setDocNumber(baseName);
    setToast({ variant: "success", title: `Attached ${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB) ready to ingest.` });
  };

  const { data: docs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["app", "documents"],
    queryFn: apiClient.app.getDocuments,
  });

  const filteredDocs = docs.filter((d) => {
    const matchesType = typeFilter === "ALL" || d.documentType === typeFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q || d.documentNumber.toLowerCase().includes(q) || d.vendorName.toLowerCase().includes(q);
    return matchesType && matchesQuery;
  });

  const handleIngest = async () => {
    if (!docNumber.trim() || !vendor.trim()) {
      setToast({ variant: "error", title: "Document number and vendor name are required." });
      return;
    }
    const lineItems: LineItemInput[] = [
      {
        sku: sku.trim() || "SKU-1",
        description: `${vendor.trim()} Component`,
        quantity: Number(qty) || 1,
        unitPrice: Number(unitPrice) || 0,
      },
    ];
    try {
      await apiClient.app.createDocument({
        documentType: docType,
        documentNumber: docNumber.trim(),
        vendorName: vendor.trim(),
        currency: "INR",
        lineItems,
      });
      await qc.invalidateQueries({ queryKey: ["app"] });
      setToast({ variant: "success", title: `Ingested ${docType} ${docNumber.trim()} with line items` });
    } catch (err) {
      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Document ingestion failed" });
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeading
        eyebrow="SECURE STORAGE"
        title="Documents"
        description="Organization-isolated purchase orders, vendor invoices, and packing lists with structured line items."
      />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="border border-[#26313B] bg-[#141A20] p-5 space-y-4">
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            handleFileSelect(e.dataTransfer.files?.[0]);
          }}
          className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-[#26313B] bg-[#0B0F14] px-4 py-5 text-center transition-colors hover:border-[#007A74]"
        >
          <input
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
            className="hidden"
            onChange={(e) => handleFileSelect(e.target.files?.[0])}
          />
          <Upload className="h-5 w-5 text-[#3DDC97]" />
          <p className="mt-2 text-xs font-medium text-[#E8EDF2]">
            {selectedFile ? `Attached: ${selectedFile.name} (${selectedFile.sizeKb} KB)` : "Drop PDF, PNG, JPG, or JPEG invoice/PO here or click to browse"}
          </p>
          <p className="mt-0.5 font-mono text-[10px] text-[#94A3B8]">
            Validated MIME &amp; 10 MB limit • Tenant-scoped PostgreSQL ingestion
          </p>
        </label>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField id="doc-type" label="Document Type" value={docType} onChange={(e) => setDocType(e.target.value)}>
            <option value="VENDOR_INVOICE">VENDOR_INVOICE</option>
            <option value="PURCHASE_ORDER">PURCHASE_ORDER</option>
            <option value="GOODS_RECEIPT">GOODS_RECEIPT</option>
            <option value="PACKING_LIST">PACKING_LIST</option>
            <option value="CONTRACT">CONTRACT</option>
          </SelectField>
          <TextInput id="doc-num" label="Document #" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
          <TextInput id="doc-ven" label="Vendor Name" value={vendor} onChange={(e) => setVendor(e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <TextInput id="doc-sku" label="Extracted SKU" value={sku} onChange={(e) => setSku(e.target.value)} />
          <TextInput id="doc-qty" label="Line Quantity" type="number" value={qty} onChange={(e) => setQty(e.target.value)} />
          <TextInput id="doc-price" label="Unit Price" type="number" step="0.01" value={unitPrice} onChange={(e) => setUnitPrice(e.target.value)} />
          <div className="flex items-end">
            <PrimaryButton type="button" className="w-full" onClick={() => void handleIngest()}>
              Ingest Document
            </PrimaryButton>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          items={[
            { id: "ALL", label: `All (${docs.length})` },
            { id: "PURCHASE_ORDER", label: "Purchase Orders" },
            { id: "VENDOR_INVOICE", label: "Vendor Invoices" },
            { id: "GOODS_RECEIPT", label: "Goods Receipts" },
            { id: "PACKING_LIST", label: "Packing Lists" },
          ]}
          activeId={typeFilter}
          onChange={setTypeFilter}
        />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search document # or vendor..."
          className="w-full max-w-xs border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#E8EDF2]"
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Could not load documents." onRetry={() => void refetch()} />
      ) : filteredDocs.length === 0 ? (
        <EmptyState title="No matching documents" description="Ingest a sample vendor invoice or purchase order above." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">NUMBER</th>
                <th className="p-3">TYPE</th>
                <th className="p-3">VENDOR</th>
                <th className="p-3">AMOUNT</th>
                <th className="p-3">STATUS</th>
                <th className="p-3 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {filteredDocs.map((d) => (
                <tr key={d.id}>
                  <td className="p-3 text-[#E8EDF2]">{d.documentNumber}</td>
                  <td className="p-3 text-[#94A3B8]">{d.documentType}</td>
                  <td className="p-3 text-[#E8EDF2]">{d.vendorName}</td>
                  <td className="p-3 text-[#3DDC97]">
                    {d.currency} {d.totalAmount.toFixed(2)}
                  </td>
                  <td className="p-3 text-[#22C55E]">{d.extractionStatus}</td>
                  <td className="p-3 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setInspectDoc(d)}
                      className="inline-flex items-center gap-1 border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
                    >
                      <Eye className="h-3 w-3" /> Lines
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate("/reconciliation", { state: { doc: d } })}
                      className="inline-flex items-center gap-1 border border-[#007A74] bg-[#007A74]/20 px-2 py-1 text-[11px] text-[#3DDC97]"
                    >
                      Reconcile <ArrowRight className="h-3 w-3" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer
        open={inspectDoc !== null}
        title={inspectDoc ? `${inspectDoc.documentNumber} (${inspectDoc.documentType})` : "Document Details"}
        onClose={() => setInspectDoc(null)}
      >
        {inspectDoc && (
          <div className="space-y-4 font-mono text-xs">
            <div className="border border-[#26313B] bg-[#141A20] p-4 space-y-1.5">
              <p className="text-[#E8EDF2]">Vendor: {inspectDoc.vendorName}</p>
              <p className="text-[#3DDC97]">
                Total: {inspectDoc.currency} {inspectDoc.totalAmount.toFixed(2)}
              </p>
              <p className="break-all text-[10px] text-[#94A3B8]">Storage Key: {inspectDoc.storageKey}</p>
            </div>
            <div>
              <p className="mb-2 text-[11px] uppercase text-[#94A3B8]">Extracted Line Items</p>
              {inspectDoc.lineItems && inspectDoc.lineItems.length > 0 ? (
                <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
                  {inspectDoc.lineItems.map((li, i) => (
                    <div key={i} className="p-3">
                      <p className="text-[#E8EDF2]">{li.sku} — {li.description}</p>
                      <p className="text-[#94A3B8]">Qty: {li.quantity} × Unit Price: {li.unitPrice}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-[#94A3B8]">Summary document without itemized lines.</p>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
