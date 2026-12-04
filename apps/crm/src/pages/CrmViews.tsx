import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  EmptyState,
  LoadingSkeleton,
  PrimaryButton,
  SectionHeading,
  StatsSection,
  TextInput,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";

export function LeadsView() {
  const qc = useQueryClient();
  const { data: leads = [], isLoading } = useQuery({ queryKey: ["crm", "leads"], queryFn: apiClient.crm.getLeads });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="INBOUND CAPTURE" title="Leads" description="Enquiries and consultation bookings persisted from ratvic.in." />
      {isLoading ? <LoadingSkeleton /> : leads.length === 0 ? (
        <EmptyState title="No inbound leads yet" description="Leads submitted via Contact or Consultation Booking appear here." />
      ) : (
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {leads.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{l.fullName} — {l.companyName}</p>
                <p className="font-mono text-xs text-[#94A3B8]">{l.email} • {l.leadSource} • {l.qualificationStage}</p>
              </div>
              {l.qualificationStage !== "CONVERTED" && (
                <PrimaryButton
                  type="button"
                  onClick={async () => {
                    await apiClient.crm.convertLead(l.id);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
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

  const { data: contacts = [], isLoading } = useQuery({ queryKey: ["crm", "contacts"], queryFn: apiClient.crm.getContacts });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="CONSENT-TRACKED DIRECTORY" title="Contacts" description="Marketing emails are strictly gated on verified consent and zero suppression." />
      <div className="grid gap-4 border border-[#26313B] bg-[#141A20] p-5 sm:grid-cols-4">
        <TextInput id="ct-name" label="Full Name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        <TextInput id="ct-email" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <TextInput id="ct-comp" label="Company" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-xs text-[#E8EDF2]">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /> Marketing Consent
          </label>
          <PrimaryButton
            type="button"
            onClick={async () => {
              if (!fullName || !email) return;
              await apiClient.crm.createContact({ fullName, email, companyName, marketingConsent: consent });
              setFullName(""); setEmail(""); setCompanyName(""); setConsent(false);
              await qc.invalidateQueries({ queryKey: ["crm", "contacts"] });
            }}
          >
            Add Contact
          </PrimaryButton>
        </div>
      </div>

      {isLoading ? <LoadingSkeleton /> : (
        <div className="overflow-x-auto border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead><tr className="border-b border-[#26313B] font-mono text-[11px] text-[#94A3B8]"><th className="p-3">NAME</th><th className="p-3">EMAIL</th><th className="p-3">COMPANY</th><th className="p-3">CONSENT</th><th className="p-3">SUPPRESSED</th></tr></thead>
            <tbody className="divide-y divide-[#26313B] font-mono">
              {contacts.map((c) => (
                <tr key={c.id}>
                  <td className="p-3 text-[#E8EDF2]">{c.fullName}</td>
                  <td className="p-3 text-[#94A3B8]">{c.email}</td>
                  <td className="p-3 text-[#94A3B8]">{c.companyName || "-"}</td>
                  <td className="p-3">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.crm.updateContactConsent(c.id, !c.marketingConsent);
                        await qc.invalidateQueries({ queryKey: ["crm", "contacts"] });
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
  const { data: companies = [] } = useQuery({ queryKey: ["crm", "companies"], queryFn: apiClient.crm.getCompanies });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="ACCOUNTS" title="Companies" />
      <div className="flex gap-3 border border-[#26313B] bg-[#141A20] p-4">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Company name" className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]" />
        <input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Industry" className="w-48 border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]" />
        <PrimaryButton type="button" onClick={async () => {
          if (!name) return;
          await apiClient.crm.createCompany({ name, industry });
          setName("");
          await qc.invalidateQueries({ queryKey: ["crm", "companies"] });
        }}>Add Company</PrimaryButton>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {companies.map((co) => (
          <div key={co.id} className="border border-[#26313B] bg-[#141A20] p-5">
            <h3 className="text-base font-medium text-[#E8EDF2]">{co.name}</h3>
            <p className="mt-1 font-mono text-xs text-[#94A3B8]">{co.industry || "-"} • {co.country || "-"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function DealsAndPipelineView() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [amountUsd, setAmountUsd] = useState("25000");

  const { data: deals = [] } = useQuery({ queryKey: ["crm", "deals"], queryFn: apiClient.crm.getDeals });

  const totalPipeline = deals.filter((d) => d.stage !== "CLOSED_LOST").reduce((sum, d) => sum + Number(d.amountUsd || 0), 0);

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="REVENUE PIPELINE" title="Deals & Sales Pipeline" />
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
          <PrimaryButton type="button" className="w-full" onClick={async () => {
            if (!title || !companyName) return;
            await apiClient.crm.createDeal({ title, companyName, amountUsd: Number(amountUsd) || 0, stage: "DISCOVERY" });
            setTitle(""); setCompanyName("");
            await qc.invalidateQueries({ queryKey: ["crm", "deals"] });
          }}>Create Deal</PrimaryButton>
        </div>
      </div>

      <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
        {deals.map((d) => (
          <div key={d.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div>
              <p className="text-sm font-medium text-[#E8EDF2]">{d.title}</p>
              <p className="font-mono text-xs text-[#94A3B8]">{d.companyName} • ${Number(d.amountUsd).toLocaleString()}</p>
            </div>
            <select
              value={d.stage}
              onChange={async (e) => {
                await apiClient.crm.updateDealStage(d.id, e.target.value);
                await qc.invalidateQueries({ queryKey: ["crm", "deals"] });
              }}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-[#3DDC97]"
            >
              <option value="DISCOVERY">DISCOVERY</option>
              <option value="ARCHITECTURE_REVIEW">ARCHITECTURE_REVIEW</option>
              <option value="PROPOSAL">PROPOSAL</option>
              <option value="NEGOTIATION">NEGOTIATION</option>
              <option value="CLOSED_WON">CLOSED_WON</option>
              <option value="CLOSED_LOST">CLOSED_LOST</option>
            </select>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TasksView() {
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const { data: tasks = [] } = useQuery({ queryKey: ["crm", "tasks"], queryFn: apiClient.crm.getTasks });

  return (
    <div className="space-y-6">
      <SectionHeading eyebrow="FOLLOW-UPS" title="Tasks & Activities" />
      <div className="flex gap-3 border border-[#26313B] bg-[#141A20] p-4">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New task..." className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]" />
        <PrimaryButton type="button" onClick={async () => {
          if (!title) return;
          await apiClient.crm.createTask({ title, relatedType: "DEAL" });
          setTitle("");
          await qc.invalidateQueries({ queryKey: ["crm", "tasks"] });
        }}>Add Task</PrimaryButton>
      </div>
      <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
        {tasks.map((t) => (
          <div key={t.id} className="flex items-center justify-between p-4">
            <span className={`text-sm ${t.status === "DONE" ? "line-through text-[#94A3B8]" : "text-[#E8EDF2]"}`}>{t.title}</span>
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
    </div>
  );
}
