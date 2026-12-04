import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SectionHeading,
  StatsSection,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import { apiClient, ApiError } from "../lib/api";

const PIPELINE_STAGES = [
  "DISCOVERY",
  "ARCHITECTURE_REVIEW",
  "PROPOSAL",
  "NEGOTIATION",
  "CLOSED_WON",
  "CLOSED_LOST",
] as const;

export function LeadsView() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);
  const { data: leads = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "leads"],
    queryFn: apiClient.crm.getLeads,
  });

  const filtered = leads.filter((l) => {
    const q = search.trim().toLowerCase();
    return !q || l.fullName.toLowerCase().includes(q) || l.companyName.toLowerCase().includes(q) || l.email.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="INBOUND CAPTURE" title="Leads" description="Enquiries and consultation bookings persisted from ratvic.in." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}
      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search leads by name, company, or email..."
        className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
      />
      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load CRM leads." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No matching inbound leads" description="Leads submitted via Contact or Consultation Booking appear here." />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {filtered.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">
                  {l.fullName} — {l.companyName}
                </p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  {l.email} • {l.leadSource} • <span className="text-[#3DDC97]">{l.qualificationStage}</span>
                </p>
              </div>
              {l.qualificationStage !== "CONVERTED" && (
                <PrimaryButton
                  type="button"
                  onClick={async () => {
                    try {
                      await apiClient.crm.convertLead(l.id);
                      await qc.invalidateQueries({ queryKey: ["crm"] });
                      setToast({ variant: "success", title: `Converted ${l.fullName} to CRM Contact` });
                    } catch (err) {
                      setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Conversion failed" });
                    }
                  }}
                >
                  Convert to Contact
                </PrimaryButton>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ContactsView() {
  const qc = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [consent, setConsent] = useState(false);
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: contacts = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "contacts"],
    queryFn: apiClient.crm.getContacts,
  });

  const filtered = contacts.filter((c) => {
    const q = search.trim().toLowerCase();
    return !q || c.fullName.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (c.companyName || "").toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="CONSENT-TRACKED DIRECTORY" title="Contacts" description="Marketing emails are strictly gated on verified consent and zero suppression." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-4 border border-[#26313B] bg-[#141A20] p-5 sm:grid-cols-4">
        <TextInput id="ct-name" label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        <TextInput id="ct-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextInput id="ct-comp" label="Company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-xs text-[#E8EDF2]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="accent-[#007A74]" /> Marketing Consent
          </label>
          <PrimaryButton
            type="button"
            onClick={async () => {
              if (!fullName.trim() || !email.trim()) {
                setToast({ variant: "error", title: "Full name and email are required." });
                return;
              }
              try {
                await apiClient.crm.createContact({ fullName: fullName.trim(), email: email.trim(), companyName: companyName.trim(), marketingConsent: consent });
                setFullName("");
                setEmail("");
                setCompanyName("");
                setConsent(false);
                await qc.invalidateQueries({ queryKey: ["crm"] });
                setToast({ variant: "success", title: "Contact saved" });
              } catch (err) {
                setToast({ variant: "error", title: err instanceof ApiError ? err.message : "Failed" });
              }
            }}
          >
            Add Contact
          </PrimaryButton>
        </div>
      </div>

      <input
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search contacts by name, email, or company..."
        className="w-full max-w-sm border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs text-[#E8EDF2]"
      />

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load contacts." onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No contacts found" description="Create a contact above or convert an inbound lead." />
      ) : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]">
                <th className="p-3">NAME</th>
                <th className="p-3">EMAIL</th>
                <th className="p-3">COMPANY</th>
                <th className="p-3">CONSENT</th>
                <th className="p-3">SUPPRESSED</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {filtered.map((c) => (
                <tr key={c.id}>
                  <td className="p-3 text-[#E8EDF2]">{c.fullName}</td>
                  <td className="p-3 text-[#94A3B8]">{c.email}</td>
                  <td className="p-3 text-[#94A3B8]">{c.companyName || "-"}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.crm.updateContactConsent(c.id, !c.marketingConsent);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: `Updated marketing consent for ${c.email}` });
                      }}
                      className={`border px-2 py-0.5 text-[11px] ${c.marketingConsent ? "border-[#22C55E]/50 text-[#22C55E]" : "border-[#26313B] text-[#94A3B8]"}`}
                    >
                      {c.marketingConsent ? "CONSENTED" : "NO CONSENT"}
                    </button>
                  </td>
                  <td className="p-3 text-[#EF4444]">{c.suppressed ? "YES" : "NO"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function CompaniesView() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [industry, setIndustry] = useState("Manufacturing");
  const [country, setCountry] = useState("India");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);
  const { data: companies = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "companies"],
    queryFn: apiClient.crm.getCompanies,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="ACCOUNTS" title="Companies" description="Enterprise prospect and customer organizations." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}
      <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <TextInput id="co-name" label="Company Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Precision Components Ltd" />
        <TextInput id="co-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
        <TextInput id="co-ctry" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!name.trim()) {
                setToast({ variant: "error", title: "Company name is required." });
                return;
              }
              await apiClient.crm.createCompany({ name: name.trim(), industry, country });
              setName("");
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Company added" });
            }}
          >
            Add Company
          </PrimaryButton>
        </div>
      </div>
      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load companies." onRetry={() => void refetch()} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {companies.map((co) => (
            <div key={co.id} className="border border-[#26313B] bg-[#141A20] p-5">
              <h3 className="text-base font-medium text-[#E8EDF2]">{co.name}</h3>
              <p className="mt-1 font-mono text-xs text-[#94A3B8]">
                {co.industry || "-"} • {co.country || "-"}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function DealsView() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [amountUsd, setAmountUsd] = useState("25000");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);

  const { data: deals = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "deals"],
    queryFn: apiClient.crm.getDeals,
  });

  const totalPipeline = deals.filter((d) => d.stage !== "CLOSED_LOST").reduce((sum, d) => sum + Number(d.amountUsd || 0), 0);

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="COMMERCIAL RECORDS" title="Deals" description="Manage enterprise opportunities and contract values." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}
      <StatsSection
        items={[
          { label: "ACTIVE DEALS", value: String(deals.length), note: "PostgreSQL persisted" },
          { label: "PIPELINE VALUE", value: `$${totalPipeline.toLocaleString()}`, note: "Excludes Closed Lost" },
          { label: "CLOSED WON", value: String(deals.filter((d) => d.stage === "CLOSED_WON").length), note: "Signed engagements" },
          { label: "PROPOSALS", value: String(deals.filter((d) => d.stage === "PROPOSAL").length), note: "Active commercial review" },
        ]}
      />
      <div className="grid gap-4 border border-[#26313B] bg-[#141A20] p-5 sm:grid-cols-4">
        <TextInput id="dl-title" label="Deal Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <TextInput id="dl-comp" label="Company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        <TextInput id="dl-amt" label="Amount (USD)" type="number" value={amountUsd} onChange={(e) => setAmountUsd(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton
            type="button"
            className="w-full"
            onClick={async () => {
              if (!title.trim() || !companyName.trim()) {
                setToast({ variant: "error", title: "Deal title and company are required." });
                return;
              }
              await apiClient.crm.createDeal({ title: title.trim(), companyName: companyName.trim(), amountUsd: Number(amountUsd) || 0, stage: "DISCOVERY" });
              setTitle("");
              setCompanyName("");
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Deal created" });
            }}
          >
            Create Deal
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load deals." onRetry={() => void refetch()} />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {deals.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{d.title}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  {d.companyName} • ${Number(d.amountUsd).toLocaleString()} • Owner: {d.ownerEmail}
                </p>
              </div>
              <select
                value={d.stage}
                onChange={async (e) => {
                  await apiClient.crm.updateDealStage(d.id, e.target.value);
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({ variant: "success", title: `Moved ${d.title} to ${e.target.value}` });
                }}
                className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-[#3DDC97]"
              >
                {PIPELINE_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function PipelineView() {
  const qc = useQueryClient();
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);
  const { data: deals = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "deals"],
    queryFn: apiClient.crm.getDeals,
  });

  if (isLoading) return <LoadingSkeleton rows={3} />;
  if (error) return <ErrorState description="Failed to load sales pipeline." onRetry={() => void refetch()} />;

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="STAGE BOARD" title="Sales Pipeline" description="Track deal progression from initial Discovery through Architecture Review and Close." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}

      <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
        {PIPELINE_STAGES.map((stage) => {
          const cards = deals.filter((d) => d.stage === stage);
          const stageSum = cards.reduce((s, d) => s + Number(d.amountUsd || 0), 0);
          return (
            <div key={stage} className="border border-[#26313B] bg-[#141A20] p-3 space-y-3">
              <div className="border-b border-[#26313B] pb-2 font-mono">
                <p className="text-[11px] font-semibold text-[#3DDC97]">{stage}</p>
                <p className="text-[10px] text-[#94A3B8]">
                  {cards.length} deal(s) • ${stageSum.toLocaleString()}
                </p>
              </div>
              <div className="space-y-2">
                {cards.length === 0 ? (
                  <p className="text-[11px] text-[#94A3B8]">No deals</p>
                ) : (
                  cards.map((c) => (
                    <div key={c.id} className="border border-[#26313B] bg-[#0B0F14] p-2.5 space-y-2 text-xs">
                      <p className="font-medium text-[#E8EDF2]">{c.title}</p>
                      <p className="font-mono text-[10px] text-[#94A3B8]">
                        {c.companyName} • ${Number(c.amountUsd).toLocaleString()}
                      </p>
                      <select
                        aria-label={`Move ${c.title}`}
                        value={c.stage}
                        onChange={async (e) => {
                          await apiClient.crm.updateDealStage(c.id, e.target.value);
                          await qc.invalidateQueries({ queryKey: ["crm"] });
                          setToast({ variant: "success", title: `Updated stage for ${c.title}` });
                        }}
                        className="w-full border border-[#26313B] bg-[#141A20] px-1.5 py-1 font-mono text-[10px] text-[#3DDC97]"
                      >
                        {PIPELINE_STAGES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TasksView() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string } | null>(null);
  const { data: tasks = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "tasks"],
    queryFn: apiClient.crm.getTasks,
  });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="FOLLOW-UPS" title="Tasks" description="Action items tracked against deals and outreach sequences." />
      {toast && <Toast variant={toast.variant} title={toast.title} onDismiss={() => setToast(null)} />}
      <div className="flex gap-3 border border-[#26313B] bg-[#141A20] p-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New follow-up task..."
          className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
        />
        <PrimaryButton
          type="button"
          onClick={async () => {
            if (!title.trim()) {
              setToast({ variant: "error", title: "Task description is required." });
              return;
            }
            await apiClient.crm.createTask({ title: title.trim(), relatedType: "DEAL" });
            setTitle("");
            await qc.invalidateQueries({ queryKey: ["crm", "tasks"] });
            setToast({ variant: "success", title: "Task created" });
          }}
        >
          Add Task
        </PrimaryButton>
      </div>
      {isLoading ? (
        <LoadingSkeleton />
      ) : error ? (
        <ErrorState description="Failed to load tasks." onRetry={() => void refetch()} />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {tasks.map((t) => (
            <div key={t.id} className="flex items-center justify-between p-4">
              <div>
                <p className={`text-sm ${t.status === "DONE" ? "line-through text-[#94A3B8]" : "text-[#E8EDF2]"}`}>{t.title}</p>
                <p className="font-mono text-[11px] text-[#94A3B8]">
                  {t.relatedType || "GENERAL"} • {t.assigneeEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiClient.crm.toggleTask(t.id);
                  await qc.invalidateQueries({ queryKey: ["crm", "tasks"] });
                }}
                className="border border-[#26313B] px-3 py-1 font-mono text-xs text-[#3DDC97]"
              >
                {t.status}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
