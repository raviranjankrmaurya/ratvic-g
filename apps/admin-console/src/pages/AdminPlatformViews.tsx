import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import {
  Drawer,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SectionHeading,
  SelectField,
  StatsSection,
  Tabs,
  TextAreaField,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { AuditLogRecord } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";

export function ProjectsView() {
  const qc = useQueryClient();
  const [orgName, setOrgName] = useState("");
  const [name, setName] = useState("");
  const [phase, setPhase] = useState("Architecture Scoping");
  const [ownerEmail, setOwnerEmail] = useState("operations@ratvic.in");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: projects = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "projects"],
    queryFn: apiClient.admin.getProjects,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="DELIVERY" title="Client Implementation Projects" description="Track enterprise rollout phases and delivery health." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-5">
        <TextInput id="prj-org" label="Organization" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Customer Corp" />
        <TextInput id="prj-name" label="Project Title" value={name} onChange={(e) => setName(e.target.value)} placeholder="SAP 3-Way Match Rollout" />
        <TextInput id="prj-phase" label="Current Phase" value={phase} onChange={(e) => setPhase(e.target.value)} />
        <TextInput id="prj-owner" label="Owner Email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!orgName.trim() || !name.trim()) {
                setToast({ variant: "error", title: "Organization and project title are required." });
                return;
              }
              try {
                await apiClient.admin.createProject({
                  organizationName: orgName.trim(),
                  name: name.trim(),
                  phase,
                  status: "ON_TRACK",
                  ownerEmail,
                });
                setOrgName("");
                setName("");
                await qc.invalidateQueries({ queryKey: ["admin", "projects"] });
                setToast({ variant: "success", title: "Implementation project created" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            <Plus className="h-4 w-4" /> Add Project
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load delivery projects." onRetry={() => void refetch()} />
      ) : projects.length === 0 ? (
        <EmptyState title="No delivery projects" description="Create an implementation project above." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {projects.map((p) => (
            <div key={p.id} className="border border-[#26313B] bg-[#141A20] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs text-[#3DDC97]">{p.status}</p>
                <select
                  value={p.status}
                  onChange={async (e) => {
                    await apiClient.admin.updateProject(p.id, { status: e.target.value });
                    await qc.invalidateQueries({ queryKey: ["admin", "projects"] });
                    setToast({ variant: "success", title: `Project ${p.name} status updated` });
                  }}
                  className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-xs text-[#E8EDF2]"
                >
                  <option value="ON_TRACK">ON_TRACK</option>
                  <option value="AT_RISK">AT_RISK</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
              <h3 className="text-base font-medium text-[#E8EDF2]">{p.name}</h3>
              <p className="text-xs text-[#94A3B8]">
                {p.organizationName} — {p.phase} (Owner: {p.ownerEmail})
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function BillingView() {
  const qc = useQueryClient();
  const [orgName, setOrgName] = useState("");
  const [planTier, setPlanTier] = useState("ENTERPRISE_VPC");
  const [monthlyUsd, setMonthlyUsd] = useState("3500");
  const [seatLimit, setSeatLimit] = useState("40");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: subs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "billing"],
    queryFn: apiClient.admin.getBillingSubscriptions,
  });

  const activeMrr = subs
    .filter((s) => s.billingStatus === "ACTIVE")
    .reduce((acc, s) => acc + s.monthlyUsd, 0);

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="COMMERCIAL OPS" title="Billing & Subscriptions" description="Manage customer enterprise plans, seat allocations, and invoice standing." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <StatsSection
        items={[
          { label: "ACTIVE MRR (USD)", value: `$${activeMrr.toFixed(2)}`, note: "PostgreSQL subscription ledger" },
          { label: "TOTAL CONTRACTS", value: String(subs.length), note: "Provisioned tenant subscriptions" },
          { label: "ACTIVE ACCOUNTS", value: String(subs.filter((s) => s.billingStatus === "ACTIVE").length), note: "Current billing standing" },
          { label: "PAST DUE / PENDING", value: String(subs.filter((s) => s.billingStatus !== "ACTIVE").length), note: "Requires finance follow-up" },
        ]}
      />

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-5">
        <TextInput id="bill-org" label="Organization" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Customer Name" />
        <SelectField id="bill-plan" label="Plan Tier" value={planTier} onChange={(e) => setPlanTier(e.target.value)}>
          <option value="ENTERPRISE_VPC">ENTERPRISE_VPC</option>
          <option value="GROWTH">GROWTH</option>
          <option value="STARTER">STARTER</option>
        </SelectField>
        <TextInput id="bill-usd" label="Monthly USD" type="number" value={monthlyUsd} onChange={(e) => setMonthlyUsd(e.target.value)} />
        <TextInput id="bill-seats" label="Seat Limit" type="number" value={seatLimit} onChange={(e) => setSeatLimit(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!orgName.trim()) {
                setToast({ variant: "error", title: "Organization name is required." });
                return;
              }
              try {
                await apiClient.admin.createBillingSubscription({
                  organizationName: orgName.trim(),
                  planTier,
                  monthlyUsd: Number(monthlyUsd) || 2500,
                  seatLimit: Number(seatLimit) || 25,
                  billingStatus: "ACTIVE",
                });
                setOrgName("");
                await qc.invalidateQueries({ queryKey: ["admin", "billing"] });
                setToast({ variant: "success", title: "Billing subscription recorded" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            Add Subscription
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load billing records." onRetry={() => void refetch()} />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#26313B] text-[#94A3B8]">
                <th className="p-3">ORGANIZATION</th>
                <th className="p-3">PLAN</th>
                <th className="p-3">MRR</th>
                <th className="p-3">SEATS</th>
                <th className="p-3">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {subs.map((s) => (
                <tr key={s.id}>
                  <td className="p-3 text-[#E8EDF2]">{s.organizationName}</td>
                  <td className="p-3 text-[#94A3B8]">{s.planTier}</td>
                  <td className="p-3 text-[#3DDC97]">${s.monthlyUsd.toFixed(2)}</td>
                  <td className="p-3 text-[#E8EDF2]">{s.seatLimit}</td>
                  <td className="p-3">
                    <select
                      value={s.billingStatus}
                      onChange={async (e) => {
                        await apiClient.admin.updateBillingSubscription(s.id, { billingStatus: e.target.value });
                        await qc.invalidateQueries({ queryKey: ["admin", "billing"] });
                        setToast({ variant: "success", title: `Updated billing status for ${s.organizationName}` });
                      }}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-xs text-[#E8EDF2]"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="PENDING_INVOICE">PENDING_INVOICE</option>
                      <option value="PAST_DUE">PAST_DUE</option>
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

export function TicketsView() {
  const qc = useQueryClient();
  const [orgName, setOrgName] = useState("");
  const [requesterEmail, setRequesterEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [priority, setPriority] = useState("HIGH");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: tickets = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "tickets"],
    queryFn: apiClient.admin.getTickets,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SUPPORT DESK" title="Support Tickets" description="Track customer engineering escalations and SLA resolution status." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-5">
        <TextInput id="tk-org" label="Organization" value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Acme Mfg" />
        <TextInput id="tk-email" label="Requester Email" value={requesterEmail} onChange={(e) => setRequesterEmail(e.target.value)} placeholder="ops@acme.example" />
        <TextInput id="tk-subj" label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="SAP RFC Timeout" />
        <SelectField id="tk-prio" label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
          <option value="CRITICAL">CRITICAL</option>
          <option value="HIGH">HIGH</option>
          <option value="MEDIUM">MEDIUM</option>
          <option value="LOW">LOW</option>
        </SelectField>
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!orgName.trim() || !subject.trim()) {
                setToast({ variant: "error", title: "Organization and subject are required." });
                return;
              }
              try {
                await apiClient.admin.createTicket({
                  organizationName: orgName.trim(),
                  requesterEmail: requesterEmail.trim() || "support@ratvic.in",
                  subject: subject.trim(),
                  priority,
                });
                setOrgName("");
                setSubject("");
                await qc.invalidateQueries({ queryKey: ["admin", "tickets"] });
                setToast({ variant: "success", title: "Support ticket logged" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            Create Ticket
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load support tickets." onRetry={() => void refetch()} />
      ) : tickets.length === 0 ? (
        <EmptyState title="No support tickets" description="Queue is clear." />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {tickets.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{t.subject}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  {t.organizationName} • {t.requesterEmail} • {t.priority}
                </p>
              </div>
              <select
                value={t.status}
                onChange={async (e) => {
                  await apiClient.admin.updateTicketStatus(t.id, e.target.value);
                  await qc.invalidateQueries({ queryKey: ["admin", "tickets"] });
                  setToast({ variant: "success", title: "Ticket status updated" });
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
      )}
    </div>
  );
}

export function CmsView() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("articles");
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Architecture");
  const [excerpt, setExcerpt] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: summary, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "cms"],
    queryFn: apiClient.admin.getCmsSummary,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="CONTENT OPS" title="CMS & Public Catalog" description="Manage public corporate website services, solutions, industries, case studies, and insights." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="border border-[#26313B] bg-[#141A20] p-5 space-y-4">
        <p className="font-mono text-xs text-[#3DDC97]">PUBLISH INSIGHTS ARTICLE TO POSTGRESQL</p>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextInput id="cms-title" label="Article Title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="PostgreSQL RLS Patterns for ERP Automation" />
          <SelectField id="cms-cat" label="Category" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Architecture">Architecture</option>
            <option value="Security">Security</option>
            <option value="Operations">Operations</option>
          </SelectField>
          <TextInput id="cms-ex" label="Short Excerpt" value={excerpt} onChange={(e) => setExcerpt(e.target.value)} placeholder="Enforcing multi-tenant isolation at database session level." />
        </div>
        <TextAreaField id="cms-body" label="Markdown Body" rows={3} value={bodyMarkdown} onChange={(e) => setBodyMarkdown(e.target.value)} placeholder="## Isolation Pattern&#10;&#10;Bind session settings inside transaction boundaries." />
        <PrimaryButton
          type="button"
          onClick={async () => {
            if (!title.trim()) {
              setToast({ variant: "error", title: "Article title is required." });
              return;
            }
            try {
              await apiClient.admin.publishArticle({
                title: title.trim(),
                category,
                excerpt: excerpt.trim() || "Engineering field note from RATVIC.",
                bodyMarkdown: bodyMarkdown.trim() || "## Overview\n\nEngineering architecture note.",
                readTimeMinutes: 5,
              });
              setTitle("");
              setExcerpt("");
              setBodyMarkdown("");
              await qc.invalidateQueries({ queryKey: ["admin", "cms"] });
              setToast({ variant: "success", title: "Article published to live Insights catalog" });
            } catch (err) {
              setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Publish failed" });
            }
          }}
        >
          Publish Article
        </PrimaryButton>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error || !summary ? (
        <ErrorState description="Failed to load CMS summary." onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-4">
          <Tabs
            items={[
              { id: "articles", label: `Articles (${summary.articles.length})` },
              { id: "services", label: `Services (${summary.services.length})` },
              { id: "industries", label: `Industries (${summary.industries.length})` },
              { id: "caseStudies", label: `Case Studies (${summary.caseStudies.length})` },
            ]}
            activeId={tab}
            onChange={setTab}
          />
          <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
            {tab === "articles" &&
              summary.articles.map((a) => (
                <div key={a.id} className="p-4 flex justify-between text-xs">
                  <span className="text-[#E8EDF2]">{a.title}</span>
                  <span className="font-mono text-[#3DDC97]">{a.category}</span>
                </div>
              ))}
            {tab === "services" &&
              summary.services.map((s) => (
                <div key={s.id} className="p-4 flex justify-between text-xs">
                  <span className="text-[#E8EDF2]">{s.title}</span>
                  <span className="font-mono text-[#94A3B8]">{s.deliveryModel}</span>
                </div>
              ))}
            {tab === "industries" &&
              summary.industries.map((i) => (
                <div key={i.id} className="p-4 flex justify-between text-xs">
                  <span className="text-[#E8EDF2]">{i.title}</span>
                  <span className="font-mono text-[#94A3B8]">{i.slug}</span>
                </div>
              ))}
            {tab === "caseStudies" &&
              summary.caseStudies.map((c) => (
                <div key={c.id} className="p-4 flex justify-between text-xs">
                  <span className="text-[#E8EDF2]">{c.title}</span>
                  <span className="font-mono text-[#3DDC97]">{c.classificationLabel}</span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function AuditSecurityView() {
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<AuditLogRecord | null>(null);
  const { data: logs = [], isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "audit"],
    queryFn: apiClient.admin.getGlobalAuditLogs,
  });

  const filtered = logs.filter((l) => {
    const q = search.trim().toLowerCase();
    return !q || l.eventType.toLowerCase().includes(q) || l.outcome.toLowerCase().includes(q) || (l.resourceType || "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="SECURITY" title="Audit & Security Ledger" description="Platform-wide security events, admin actions, and tenant audit entries." />
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Filter events, resources, or outcomes..."
        className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
      />
      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load global audit log." onRetry={() => void refetch()} />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs font-mono">
            <thead>
              <tr className="border-b border-[#26313B] text-[#94A3B8]">
                <th className="p-3">EVENT</th>
                <th className="p-3">RESOURCE</th>
                <th className="p-3">OUTCOME</th>
                <th className="p-3">TIMESTAMP</th>
                <th className="p-3 text-right">INSPECT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {filtered.map((l) => (
                <tr key={l.id}>
                  <td className="p-3 text-[#E8EDF2]">{l.eventType}</td>
                  <td className="p-3 text-[#94A3B8]">{l.resourceType || "-"}</td>
                  <td className="p-3 text-[#3DDC97]">{l.outcome}</td>
                  <td className="p-3 text-[#94A3B8]">{l.createdAt}</td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => setSelected(l)}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
                    >
                      JSON
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Drawer open={selected !== null} title={selected?.eventType || "Audit Record"} onClose={() => setSelected(null)}>
        {selected && (
          <pre className="overflow-x-auto border border-[#26313B] bg-[#141A20] p-4 font-mono text-xs text-[#3DDC97]">
            {JSON.stringify(selected, null, 2)}
          </pre>
        )}
      </Drawer>
    </div>
  );
}

export function SystemConfigView() {
  const qc = useQueryClient();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin", "system-config"],
    queryFn: apiClient.admin.getSystemConfig,
  });

  if (isLoading) return <LoadingSkeleton />;
  if (error || !data) return <ErrorState description="Failed to load system configuration." onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="PLATFORM RUNTIME" title="System Configuration" description="Live infrastructure telemetry and PostgreSQL-backed governance configuration parameters." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <StatsSection
        items={[
          { label: "RUST RECONCILIATION ENGINE", value: data.rustEngineHealthy ? "HEALTHY" : "FALLBACK / UNREACHABLE", note: "Live /health probe from backend" },
          { label: "POSTGRESQL RLS", value: data.rlsEnabled ? "ENFORCED" : "DISABLED", note: "Tenant isolation policy state" },
          { label: "CONFIG PARAMETERS", value: String(data.configs.length), note: "PostgreSQL system_configurations" },
          { label: "AUTH ARCHITECTURE", value: "HTTPONLY + ROTATION", note: "Rotating refresh token families" },
        ]}
      />

      <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
        {data.configs.map((cfg) => {
          const val = drafts[cfg.configKey] ?? cfg.configValue;
          return (
            <div key={cfg.configKey} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="max-w-xl">
                <p className="font-mono text-xs text-[#3DDC97]">
                  {cfg.category} // <span className="text-[#E8EDF2]">{cfg.configKey}</span>
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">{cfg.description}</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  aria-label={`Value for ${cfg.configKey}`}
                  value={val}
                  onChange={(e) => setDrafts((p) => ({ ...p, [cfg.configKey]: e.target.value }))}
                  className="w-40 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 font-mono text-xs text-[#E8EDF2]"
                />
                <PrimaryButton
                  type="button"
                  onClick={async () => {
                    try {
                      await apiClient.admin.updateSystemConfig(cfg.configKey, val);
                      await qc.invalidateQueries({ queryKey: ["admin", "system-config"] });
                      setToast({ variant: "success", title: `Saved ${cfg.configKey}` });
                    } catch (err) {
                      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Save failed" });
                    }
                  }}
                >
                  Save
                </PrimaryButton>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
