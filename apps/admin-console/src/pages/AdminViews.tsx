import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ShieldAlert } from "lucide-react";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  Modal,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SelectField,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { AgentConfigItem } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";

export function OrganizationsView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("Manufacturing");
  const [country, setCountry] = useState("India");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: orgs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "orgs"],
    queryFn: apiClient.admin.getOrganizations,
  });

  const filtered = orgs.filter((o) => {
    const q = search.trim().toLowerCase();
    return !q || o.name.toLowerCase().includes(q) || o.slug.toLowerCase().includes(q) || (o.industry || "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="TENANT DIRECTORY" title="Organization Management" description="Provision and inspect all customer organizations across PostgreSQL." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <TextInput id="adm-org-name" label="Organization Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Zenith Export Logistics" />
        <TextInput id="adm-org-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
        <TextInput id="adm-org-country" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!name.trim()) {
                setToast({ variant: "error", title: "Organization name is required." });
                return;
              }
              try {
                await apiClient.admin.createOrganization({ name: name.trim(), industry, country });
                setName("");
                await qc.invalidateQueries({ queryKey: ["admin", "orgs"] });
                setToast({ variant: "success", title: "Customer organization provisioned" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Provisioning failed" });
              }
            }}
          >
            <Plus className="h-4 w-4" /> Provision Org
          </PrimaryButton>
        </div>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter organizations by name, slug, or industry..."
        className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Admin permission required." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matching organizations" description="Provision a new tenant organization or clear filters." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">ORGANIZATION</th>
                <th className="p-3">SLUG</th>
                <th className="p-3">INDUSTRY</th>
                <th className="p-3">COUNTRY</th>
                <th className="p-3">MEMBERS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td className="p-3 text-[#E8EDF2]">{o.name}</td>
                  <td className="p-3 text-[#94A3B8]">{o.slug}</td>
                  <td className="p-3 text-[#94A3B8]">{o.industry || "-"}</td>
                  <td className="p-3 text-[#94A3B8]">{o.country || "-"}</td>
                  <td className="p-3 text-[#3DDC97]">{o.memberCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function UsersView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: users = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "users"],
    queryFn: apiClient.admin.getUsers,
  });

  const filtered = users.filter((u) => {
    const matchesRole = roleFilter === "ALL" || u.role === roleFilter;
    const q = search.trim().toLowerCase();
    return matchesRole && (!q || u.email.toLowerCase().includes(q) || u.fullName.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="IDENTITY" title="User Management" description="Control global roles (MEMBER, CRM_MANAGER, ADMIN) and account suspension status." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search user name or email..."
          className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
        />
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="border border-[#26313B] bg-[#141A20] px-3 py-2 font-mono text-xs text-[#E8EDF2]"
        >
          <option value="ALL">All Roles</option>
          <option value="MEMBER">MEMBER</option>
          <option value="CRM_MANAGER">CRM_MANAGER</option>
          <option value="ADMIN">ADMIN</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load users." onRetry={() => void refetch()} />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">NAME</th>
                <th className="p-3">EMAIL</th>
                <th className="p-3">ROLE</th>
                <th className="p-3">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 text-[#E8EDF2]">{u.fullName}</td>
                  <td className="p-3 text-[#94A3B8]">{u.email}</td>
                  <td className="p-3">
                    <select
                      aria-label={`Role for ${u.email}`}
                      value={u.role}
                      onChange={async (e) => {
                        try {
                          await apiClient.admin.updateUserRoleAndStatus(u.id, { role: e.target.value });
                          await qc.invalidateQueries({ queryKey: ["admin", "users"] });
                          setToast({ variant: "success", title: `Updated role for ${u.email}` });
                        } catch (err) {
                          setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Update failed" });
                        }
                      }}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-xs text-[#E8EDF2]"
                    >
                      <option value="MEMBER">MEMBER</option>
                      <option value="CRM_MANAGER">CRM_MANAGER</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                  </td>
                  <td className="p-3">
                    <select
                      aria-label={`Status for ${u.email}`}
                      value={u.accountStatus}
                      onChange={async (e) => {
                        try {
                          await apiClient.admin.updateUserRoleAndStatus(u.id, { accountStatus: e.target.value });
                          await qc.invalidateQueries({ queryKey: ["admin", "users"] });
                          setToast({ variant: "success", title: `Updated status for ${u.email}` });
                        } catch (err) {
                          setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Update failed" });
                        }
                      }}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-xs text-[#3DDC97]"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                      <option value="SUSPENDED">SUSPENDED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function ProductsView() {
  const qc = useQueryClient();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Financial Automation");
  const [version, setVersion] = useState("1.0.0");
  const [monthlyUsd, setMonthlyUsd] = useState("1500");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: products = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "products"],
    queryFn: apiClient.admin.getProducts,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SKU CATALOG" title="Product Management" description="Manage licensed RATVIC platform modules and release lifecycle stages." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-5">
        <TextInput id="prod-code" label="Product Code" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ratvic-edi-bridge" />
        <TextInput id="prod-name" label="Module Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="EDI Customs Bridge" />
        <TextInput id="prod-cat" label="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
        <div className="grid grid-cols-2 gap-2">
          <TextInput id="prod-ver" label="Version" value={version} onChange={(e) => setVersion(e.target.value)} />
          <TextInput id="prod-usd" label="USD/mo" type="number" value={monthlyUsd} onChange={(e) => setMonthlyUsd(e.target.value)} />
        </div>
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!code.trim() || !name.trim()) {
                setToast({ variant: "error", title: "Product code and name are required." });
                return;
              }
              try {
                await apiClient.admin.createProduct({
                  code: code.trim(),
                  name: name.trim(),
                  category,
                  version,
                  releaseStatus: "BETA",
                  defaultMonthlyUsd: Number(monthlyUsd) || 1000,
                });
                setCode("");
                setName("");
                await qc.invalidateQueries({ queryKey: ["admin", "products"] });
                setToast({ variant: "success", title: "Platform product added" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed to create product" });
              }
            }}
          >
            <Plus className="h-4 w-4" /> Add Product
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load platform products." onRetry={() => void refetch()} />
      ) : products.length === 0 ? (
        <EmptyState title="No platform products" description="Add a module above." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#26313B] text-[#94A3B8]">
                <th className="p-3">CODE</th>
                <th className="p-3">NAME</th>
                <th className="p-3">VERSION</th>
                <th className="p-3">LIST PRICE</th>
                <th className="p-3">RELEASE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="p-3 text-[#3DDC97]">{p.code}</td>
                  <td className="p-3 text-[#E8EDF2]">{p.name}</td>
                  <td className="p-3 text-[#94A3B8]">{p.version}</td>
                  <td className="p-3 text-[#E8EDF2]">${p.defaultMonthlyUsd.toFixed(2)}/mo</td>
                  <td className="p-3">
                    <select
                      value={p.releaseStatus}
                      onChange={async (e) => {
                        try {
                          await apiClient.admin.updateProductStatus(p.id, e.target.value);
                          await qc.invalidateQueries({ queryKey: ["admin", "products"] });
                          setToast({ variant: "success", title: `Updated ${p.code} release status` });
                        } catch (err) {
                          setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
                        }
                      }}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-xs text-[#E8EDF2]"
                    >
                      <option value="GA">GA</option>
                      <option value="BETA">BETA</option>
                      <option value="DEPRECATED">DEPRECATED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function GlobalAgentsView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [confirmDisable, setConfirmDisable] = useState<AgentConfigItem | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: agents = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "agents"],
    queryFn: apiClient.admin.getGlobalAgents,
  });

  const filtered = agents.filter((a) => {
    const q = search.trim().toLowerCase();
    return !q || a.name.toLowerCase().includes(q) || a.status.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SAFETY GOVERNANCE" title="Agent Management" description="Monitor cross-tenant agents, manage operational state, and trigger emergency overrides." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter global agents by name or status..."
        className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load global agents." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No agents registered" description="Customer organizations have not created agents yet." />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {filtered.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{a.name}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  Org: {a.organizationId.slice(0, 8)} • Status:{" "}
                  <span className={a.status === "ACTIVE" ? "text-[#22C55E]" : "text-[#EF4444]"}>{a.status}</span> • Tools:{" "}
                  {a.allowedTools.join(", ")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <SecondaryButton
                  type="button"
                  onClick={async () => {
                    try {
                      await apiClient.admin.updateGlobalAgentStatus(a.id, a.status === "ACTIVE" ? "PAUSED" : "ACTIVE");
                      await qc.invalidateQueries({ queryKey: ["admin", "agents"] });
                      setToast({ variant: "success", title: `Agent ${a.name} state updated` });
                    } catch (err) {
                      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
                    }
                  }}
                >
                  {a.status === "ACTIVE" ? "Pause" : "Activate"}
                </SecondaryButton>
                <button
                  type="button"
                  onClick={() => setConfirmDisable(a)}
                  className="inline-flex items-center gap-1.5 border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 font-mono text-xs text-[#EF4444]"
                >
                  <ShieldAlert className="h-3.5 w-3.5" /> Emergency Disable
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={confirmDisable !== null}
        title="Confirm Global Agent Emergency Override"
        onClose={() => setConfirmDisable(null)}
      >
        {confirmDisable && (
          <div className="space-y-4">
            <p className="text-sm text-[#94A3B8]">
              Immediately halt <span className="text-[#E8EDF2]">{confirmDisable.name}</span> (`DISABLED_EMERGENCY`) across its customer tenant?
            </p>
            <div className="flex justify-end gap-3">
              <SecondaryButton type="button" onClick={() => setConfirmDisable(null)}>Cancel</SecondaryButton>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.admin.disableAgentGlobally(confirmDisable.id);
                  setConfirmDisable(null);
                  await qc.invalidateQueries({ queryKey: ["admin", "agents"] });
                  setToast({ variant: "success", title: "Agent disabled globally" });
                }}
                className="border border-[#EF4444] bg-[#EF4444] px-4 py-2 text-sm font-medium text-[#0B0F14]"
              >
                Confirm Override
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function GlobalIntegrationsView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: integrations = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "integrations"],
    queryFn: apiClient.admin.getGlobalIntegrations,
  });

  const filtered = integrations.filter((i) => {
    const matchesStatus = statusFilter === "ALL" || i.status === statusFilter;
    const q = search.trim().toLowerCase();
    return matchesStatus && (!q || i.provider.toLowerCase().includes(q) || i.category.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="CONNECTOR OPS" title="Integration Management" description="Monitor and govern cross-tenant ERP, EDI, and webhook adapters." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="flex flex-wrap gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search provider or category..."
          className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
        />
        <SelectField id="int-flt" label="" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="ALL">All Statuses</option>
          <option value="CONNECTED">CONNECTED</option>
          <option value="PAUSED">PAUSED</option>
          <option value="DISCONNECTED">DISCONNECTED</option>
        </SelectField>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load global integrations." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No integrations found" description="No tenant connectors match your filter." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#26313B] text-[#94A3B8]">
                <th className="p-3">PROVIDER</th>
                <th className="p-3">CATEGORY</th>
                <th className="p-3">TENANT ORG</th>
                <th className="p-3">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {filtered.map((conn) => (
                <tr key={conn.id}>
                  <td className="p-3 text-[#E8EDF2]">{conn.provider}</td>
                  <td className="p-3 text-[#94A3B8]">{conn.category}</td>
                  <td className="p-3 text-[#94A3B8]">{conn.organizationId.slice(0, 8)}...</td>
                  <td className="p-3">
                    <select
                      value={conn.status}
                      onChange={async (e) => {
                        try {
                          await apiClient.admin.updateGlobalIntegrationStatus(conn.id, e.target.value);
                          await qc.invalidateQueries({ queryKey: ["admin", "integrations"] });
                          setToast({ variant: "success", title: `${conn.provider} status updated` });
                        } catch (err) {
                          setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
                        }
                      }}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-xs text-[#3DDC97]"
                    >
                      <option value="CONNECTED">CONNECTED</option>
                      <option value="PAUSED">PAUSED</option>
                      <option value="DISCONNECTED">DISCONNECTED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
