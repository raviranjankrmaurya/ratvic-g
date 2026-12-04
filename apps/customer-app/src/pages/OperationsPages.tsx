import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Download, Eye, FileText, Plus, RefreshCw, ShieldAlert, Upload, ZoomIn, ZoomOut } from "lucide-react";
import {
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
  const [selectedFile, setSelectedFile] = useState<{ name: string; sizeKb: number; url: string; mime: string } | null>(null);
  const [sessionFiles, setSessionFiles] = useState<Record<string, { url: string; mime: string; name: string }>>({});
  const [viewerZoom, setViewerZoom] = useState(100);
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
    const url = URL.createObjectURL(file);
    const mime = file.type || (file.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
    setSelectedFile({ name: file.name, sizeKb: Math.max(1, Math.round(file.size / 1024)), url, mime });
    if (baseName) {
      setDocNumber(baseName);
      setSessionFiles((prev) => ({ ...prev, [baseName]: { url, mime, name: file.name } }));
    }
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
      if (selectedFile) {
        const key = docNumber.trim().toUpperCase();
        setSessionFiles((prev) => ({ ...prev, [key]: { url: selectedFile.url, mime: selectedFile.mime, name: selectedFile.name } }));
      }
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
                      onClick={() => {
                        setViewerZoom(100);
                        setInspectDoc(d);
                      }}
                      className="inline-flex items-center gap-1 border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
                    >
                      <Eye className="h-3 w-3" /> PDF / Fields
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

      {inspectDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={`Document Viewer ${inspectDoc.documentNumber}`}
          onClick={() => setInspectDoc(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden border border-[#26313B] bg-[#141A20] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26313B] px-5 py-3.5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#3DDC97]">
                  TWO-COLUMN DOCUMENT WORKSPACE
                </p>
                <h3 className="text-sm font-semibold text-[#E8EDF2]">
                  {inspectDoc.documentNumber} · {inspectDoc.vendorName} ({inspectDoc.documentType})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewerZoom((z) => Math.max(75, z - 25))}
                  aria-label="Zoom out"
                  className="border border-[#26313B] bg-[#0B0F14] p-1.5 text-[#94A3B8] hover:text-[#E8EDF2]"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono text-xs text-[#E8EDF2]">{viewerZoom}%</span>
                <button
                  type="button"
                  onClick={() => setViewerZoom((z) => Math.min(175, z + 25))}
                  aria-label="Zoom in"
                  className="border border-[#26313B] bg-[#0B0F14] p-1.5 text-[#94A3B8] hover:text-[#E8EDF2]"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setInspectDoc(null)}
                  className="border border-[#26313B] bg-[#0B0F14] px-3 py-1 font-mono text-xs text-[#94A3B8] hover:text-[#E8EDF2]"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid flex-1 overflow-y-auto divide-y divide-[#26313B] lg:grid-cols-12 lg:divide-x lg:divide-y-0">
              {/* Left: Interactive PDF / Image Document Viewer */}
              <div className="bg-[#0B0F14] p-4 lg:col-span-7">
                {(() => {
                  const fileEntry = sessionFiles[inspectDoc.documentNumber.toUpperCase()];
                  if (fileEntry?.mime.includes("pdf")) {
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                          <span>{fileEntry.name} (PDF)</span>
                          <a
                            href={fileEntry.url}
                            download={fileEntry.name}
                            className="inline-flex items-center gap-1 text-[#3DDC97] hover:underline"
                          >
                            <Download className="h-3 w-3" /> Download PDF
                          </a>
                        </div>
                        <iframe
                          src={fileEntry.url}
                          title={inspectDoc.documentNumber}
                          className="w-full border border-[#26313B] bg-white"
                          style={{ height: `${Math.round((460 * viewerZoom) / 100)}px` }}
                        />
                      </div>
                    );
                  }
                  if (fileEntry) {
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                          <span>{fileEntry.name}</span>
                          <a
                            href={fileEntry.url}
                            download={fileEntry.name}
                            className="inline-flex items-center gap-1 text-[#3DDC97] hover:underline"
                          >
                            <Download className="h-3 w-3" /> Download Image
                          </a>
                        </div>
                        <div className="max-h-[460px] overflow-auto border border-[#26313B] bg-[#141A20] p-3">
                          <img
                            src={fileEntry.url}
                            alt={inspectDoc.documentNumber}
                            style={{ width: `${viewerZoom}%` }}
                            className="mx-auto max-w-none object-contain"
                          />
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div className="flex h-full min-h-[380px] flex-col justify-between border border-[#26313B] bg-[#141A20] p-6">
                      <div>
                        <div className="flex items-center justify-between border-b border-[#26313B] pb-4">
                          <div className="flex items-center gap-2">
                            <FileText className="h-5 w-5 text-[#3DDC97]" />
                            <span className="font-mono text-xs font-semibold text-[#E8EDF2]">
                              {inspectDoc.documentType} RENDER
                            </span>
                          </div>
                          <span className="border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 font-mono text-[10px] text-[#3DDC97]">
                            {inspectDoc.extractionStatus}
                          </span>
                        </div>
                        <div
                          className="mt-4 space-y-3 origin-top-left transition-transform"
                          style={{ fontSize: `${Math.max(11, Math.round((12 * viewerZoom) / 100))}px` }}
                        >
                          <p className="font-mono text-[#94A3B8]">
                            DOCUMENT #: <strong className="text-[#E8EDF2]">{inspectDoc.documentNumber}</strong>
                          </p>
                          <p className="font-mono text-[#94A3B8]">
                            SUPPLIER: <strong className="text-[#E8EDF2]">{inspectDoc.vendorName}</strong>
                          </p>
                          <p className="font-mono text-[#94A3B8]">
                            STORAGE KEY: <span className="break-all text-[#3DDC97]">{inspectDoc.storageKey}</span>
                          </p>
                          <div className="border-t border-[#26313B] pt-3">
                            {(inspectDoc.lineItems || []).map((li, idx) => (
                              <div key={idx} className="flex justify-between py-1 font-mono text-xs">
                                <span className="text-[#E8EDF2]">{li.sku} ({li.quantity} × {li.unitPrice})</span>
                                <span className="text-[#3DDC97]">
                                  {inspectDoc.currency} {(li.quantity * li.unitPrice).toFixed(2)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                      <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 border border-dashed border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]">
                        <Upload className="h-3.5 w-3.5 text-[#3DDC97]" />
                        <span>Attach PDF / PNG / JPG source scan to preview inline</span>
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const u = URL.createObjectURL(f);
                            const m = f.type || (f.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "image/png");
                            setSessionFiles((prev) => ({
                              ...prev,
                              [inspectDoc.documentNumber.toUpperCase()]: { url: u, mime: m, name: f.name },
                            }));
                          }}
                        />
                      </label>
                    </div>
                  );
                })()}
              </div>

              {/* Right: Extracted Structured Invoice / PO Fields */}
              <div className="space-y-4 p-5 lg:col-span-5 font-mono text-xs">
                <div className="border border-[#26313B] bg-[#0B0F14] p-4 space-y-2">
                  <p className="text-[10px] uppercase tracking-wider text-[#3DDC97]">EXTRACTED FIELDS</p>
                  <p className="text-[#94A3B8]">Supplier: <span className="text-[#E8EDF2]">{inspectDoc.vendorName}</span></p>
                  <p className="text-[#94A3B8]">Number: <span className="text-[#E8EDF2]">{inspectDoc.documentNumber}</span></p>
                  <p className="text-[#94A3B8]">Grand Total: <span className="text-[#3DDC97]">{inspectDoc.currency} {inspectDoc.totalAmount.toFixed(2)}</span></p>
                  <p className="text-[#94A3B8]">Status: <span className="text-[#22C55E]">{inspectDoc.extractionStatus}</span></p>
                </div>

                <div>
                  <p className="mb-2 text-[11px] uppercase text-[#94A3B8]">Extracted Line Items</p>
                  {inspectDoc.lineItems && inspectDoc.lineItems.length > 0 ? (
                    <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#0B0F14]">
                      {inspectDoc.lineItems.map((li, i) => (
                        <div key={i} className="p-3">
                          <p className="text-[#E8EDF2]">{li.sku} — {li.description}</p>
                          <p className="mt-0.5 text-[#94A3B8]">Qty: {li.quantity} × Unit Price: {li.unitPrice}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[#94A3B8]">Summary document without itemized lines.</p>
                  )}
                </div>

                <PrimaryButton
                  type="button"
                  className="w-full"
                  onClick={() => {
                    const target = inspectDoc;
                    setInspectDoc(null);
                    navigate("/reconciliation", { state: { doc: target } });
                  }}
                >
                  Run PO Matching &amp; Discrepancy Check <ArrowRight className="h-3.5 w-3.5" />
                </PrimaryButton>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
