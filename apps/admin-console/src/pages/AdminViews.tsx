import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";
import { ErrorState, LoadingSkeleton, SectionHeading } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";

export function OrganizationsView() {
  const { data: orgs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "orgs"],
    queryFn: apiClient.admin.getOrganizations,
  });
  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="TENANT DIRECTORY" title="Organization Management" description="All customer organizations provisioned in PostgreSQL." />
      {isLoading ? <LoadingSkeleton /> : error ? <ErrorState description="Admin permission required." onRetry={() => void refetch()} /> : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">ORGANIZATION</th><th className="p-3">SLUG</th><th className="p-3">INDUSTRY</th><th className="p-3">MEMBERS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {orgs.map((o) => (
                <tr key={o.id}><td className="p-3 text-[#E8EDF2]">{o.name}</td><td className="p-3 text-[#94A3B8]">{o.slug}</td><td className="p-3 text-[#94A3B8]">{o.industry || "-"}</td><td className="p-3 text-[#3DDC97]">{o.memberCount}</td></tr>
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
  const { data: users = [], isLoading } = useQuery({ queryKey: ["admin", "users"], queryFn: apiClient.admin.getUsers });
  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="IDENTITY" title="User Management" description="Control global roles (MEMBER, CRM_MANAGER, ADMIN) and account status." />
      {isLoading ? <LoadingSkeleton /> : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">NAME</th><th className="p-3">EMAIL</th><th className="p-3">ROLE</th><th className="p-3">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3 text-[#E8EDF2]">{u.fullName}</td>
                  <td className="p-3 text-[#94A3B8]">{u.email}</td>
                  <td className="p-3">
                    <select
                      value={u.role}
                      onChange={async (e) => {
                        await apiClient.admin.updateUserRoleAndStatus(u.id, { role: e.target.value });
                        await qc.invalidateQueries({ queryKey: ["admin", "users"] });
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
                      value={u.accountStatus}
                      onChange={async (e) => {
                        await apiClient.admin.updateUserRoleAndStatus(u.id, { accountStatus: e.target.value });
                        await qc.invalidateQueries({ queryKey: ["admin", "users"] });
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

export function GlobalAgentsView() {
  const qc = useQueryClient();
  const { data: agents = [], isLoading } = useQuery({ queryKey: ["admin", "agents"], queryFn: apiClient.admin.getGlobalAgents });
  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SAFETY GOVERNANCE" title="Global Agent Management" description="Monitor cross-tenant agents and trigger emergency overrides." />
      {isLoading ? <LoadingSkeleton /> : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {agents.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{a.name}</p>
                <p className="font-mono text-xs text-[#94A3B8]">Status: {a.status} • Tools: {a.allowedTools.join(", ")}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.admin.disableAgentGlobally(a.id);
                  await qc.invalidateQueries({ queryKey: ["admin", "agents"] });
                }}
                className="inline-flex items-center gap-1.5 border border-[#EF4444] bg-[#EF4444]/15 px-3 py-1.5 font-mono text-xs text-[#EF4444]"
              >
                <ShieldAlert className="h-3.5 w-3.5" /> Emergency Disable
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function SupportAndProjectsView({ mode }: { mode: "tickets" | "projects" | "audit" | "cms" | "system" }) {
  const qc = useQueryClient();
  const { data: tickets = [] } = useQuery({ queryKey: ["admin", "tickets"], queryFn: apiClient.admin.getTickets, enabled: mode === "tickets" });
  const { data: projects = [] } = useQuery({ queryKey: ["admin", "projects"], queryFn: apiClient.admin.getProjects, enabled: mode === "projects" });
  const { data: logs = [] } = useQuery({ queryKey: ["admin", "audit"], queryFn: apiClient.admin.getGlobalAuditLogs, enabled: mode === "audit" });
  const { data: services = [] } = useQuery({ queryKey: ["public", "services"], queryFn: apiClient.getServices, enabled: mode === "cms" });
  const { data: articles = [] } = useQuery({ queryKey: ["public", "articles"], queryFn: () => apiClient.getArticles(), enabled: mode === "cms" });

  if (mode === "tickets") {
    return (
      <div className="space-y-6">
        <SectionHeading eyebrow="SUPPORT DESK" title="Support Tickets" />
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {tickets.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{t.subject}</p>
                <p className="font-mono text-xs text-[#94A3B8]">{t.organizationName} • {t.requesterEmail} • {t.priority}</p>
              </div>
              <select
                value={t.status}
                onChange={async (e) => {
                  await apiClient.admin.updateTicketStatus(t.id, e.target.value);
                  await qc.invalidateQueries({ queryKey: ["admin", "tickets"] });
                }}
                className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 font-mono text-xs text-[#3DDC97]"
              >
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "projects") {
    return (
      <div className="space-y-6">
        <SectionHeading eyebrow="DELIVERY" title="Client Implementation Projects" />
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <div key={p.id} className="border border-[#26313B] bg-[#141A20] p-5">
              <p className="font-mono text-xs text-[#3DDC97]">{p.status}</p>
              <h3 className="mt-1 text-base font-medium text-[#E8EDF2]">{p.name}</h3>
              <p className="mt-1 text-xs text-[#94A3B8]">{p.organizationName} — {p.phase}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (mode === "audit") {
    return (
      <div className="space-y-6">
        <SectionHeading eyebrow="SECURITY" title="Global Audit & Security Ledger" />
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs font-mono">
            <thead><tr className="border-b border-[#26313B] text-[#94A3B8]"><th className="p-3">EVENT</th><th className="p-3">OUTCOME</th><th className="p-3">TIME</th></tr></thead>
            <tbody className="divide-y divide-[#26313B]">
              {logs.map((l) => (
                <tr key={l.id}><td className="p-3 text-[#E8EDF2]">{l.eventType}</td><td className="p-3 text-[#3DDC97]">{l.outcome}</td><td className="p-3 text-[#94A3B8]">{l.createdAt}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (mode === "cms") {
    return (
      <div className="space-y-6">
        <SectionHeading eyebrow="CONTENT" title="CMS & Product Catalog" description="Backed by Flyway-seeded PostgreSQL CMS tables." />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="border border-[#26313B] bg-[#141A20] p-5">
            <h3 className="font-mono text-xs text-[#3DDC97]">PUBLISHED SERVICES ({services.length})</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#E8EDF2]">{services.map((s) => <li key={s.id}>{s.title}</li>)}</ul>
          </div>
          <div className="border border-[#26313B] bg-[#141A20] p-5">
            <h3 className="font-mono text-xs text-[#3DDC97]">PUBLISHED ARTICLES ({articles.length})</h3>
            <ul className="mt-3 space-y-2 text-sm text-[#E8EDF2]">{articles.map((a) => <li key={a.id}>{a.title}</li>)}</ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="PLATFORM" title="System Configuration & Billing Posture" />
      <div className="grid gap-4 md:grid-cols-3 font-mono text-xs">
        <div className="border border-[#26313B] bg-[#141A20] p-5"><p className="text-[#94A3B8]">POSTGRES RLS</p><p className="mt-2 text-[#22C55E]">ENABLED ON TENANT TABLES</p></div>
        <div className="border border-[#26313B] bg-[#141A20] p-5"><p className="text-[#94A3B8]">RUST ENGINE</p><p className="mt-2 text-[#3DDC97]">DETERMINISTIC DECIMAL + POLICY</p></div>
        <div className="border border-[#26313B] bg-[#141A20] p-5"><p className="text-[#94A3B8]">AUTH TOKENS</p><p className="mt-2 text-[#E8EDF2]">HTTPONLY + ROTATING FAMILIES</p></div>
      </div>
    </div>
  );
}
