// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Edit3 } from "lucide-react";
import {
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  TextAreaField,
  TextInput,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import {
  CrmPageHeader,
  CrmToast,
  KpiCard,
  ModalShell,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
  formatLabel,
  formatMoney,
} from "../components/CrmPrimitives";

const TABS = ["Overview", "Contacts", "Leads", "Deals", "Proposals", "Activities & Tasks", "Audit"] as const;
const RELATIONSHIP_STATUSES = ["PROSPECT", "QUALIFIED_PROSPECT", "CUSTOMER", "PARTNER", "INACTIVE"] as const;

export default function CompanyDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [editOpen, setEditOpen] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [relStatus, setRelStatus] = useState("PROSPECT");
  const [ownerEmail, setOwnerEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [taxId, setTaxId] = useState("");
  const [description, setDescription] = useState("");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "company-detail", id],
    queryFn: () => (id ? apiClient.crm.getCompanyDetail(id) : Promise.reject(new Error("Missing company id"))),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (data?.company) {
      setRelStatus(data.company.relationshipStatus || "PROSPECT");
      setOwnerEmail(data.company.ownerEmail || "");
      setWebsite(data.company.website || "");
      setTaxId(data.company.taxId || "");
      setDescription(data.company.description || "");
    }
  }, [data]);

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (error || !data) return <ErrorState description="Unable to load company workspace." onRetry={() => void refetch()} />;

  const { company, contacts, leads, deals, proposals, activities, tasks, auditLogs, stats } = data;

  return (
    <div className="space-y-5">
      <div>
        <Link to="/companies" className="inline-flex items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Companies
        </Link>
      </div>

      <CrmPageHeader
        eyebrow={`ACCOUNT • ${formatLabel(company.relationshipStatus || "PROSPECT").toUpperCase()}`}
        title={company.name}
        description={`${company.domain || "No domain"} • ${company.industry || "General"} • ${company.country || "Global"}`}
        actions={
          <PrimaryButton type="button" onClick={() => setEditOpen(true)}>
            <Edit3 className="mr-1.5 h-3.5 w-3.5" /> Edit Account
          </PrimaryButton>
        }
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Contacts" value={stats.contactsCount} />
        <KpiCard label="Deals" value={stats.dealsCount} />
        <KpiCard label="Open Pipeline" value={formatMoney(stats.openPipelineUsd)} accent="teal" />
        <KpiCard label="Closed Won Contracts" value={formatMoney(stats.closedWonUsd)} accent="green" />
      </div>

      <div className="flex flex-wrap gap-1 border-b border-[#26313B]">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 font-mono text-xs transition-colors ${
              tab === t ? "border-b-2 border-[#3DDC97] text-[#3DDC97]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && (
        <div className="grid gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:grid-cols-2 text-xs">
          <div>
            <p className="font-mono text-[#94A3B8]">RELATIONSHIP STATUS</p>
            <div className="mt-1"><StatusPill status={company.relationshipStatus || "PROSPECT"} /></div>
          </div>
          <div>
            <p className="font-mono text-[#94A3B8]">ACCOUNT OWNER</p>
            <p className="mt-1 text-[#E8EDF2]">{company.ownerEmail || "Unassigned"}</p>
          </div>
          <div>
            <p className="font-mono text-[#94A3B8]">WEBSITE</p>
            <p className="mt-1 text-[#E8EDF2]">{company.website || "—"}</p>
          </div>
          <div>
            <p className="font-mono text-[#94A3B8]">TAX / REGISTRATION ID</p>
            <p className="mt-1 text-[#E8EDF2]">{company.taxId || "—"}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="font-mono text-[#94A3B8]">DESCRIPTION</p>
            <p className="mt-1 text-[#E8EDF2]">{company.description || "No summary notes added yet."}</p>
          </div>
        </div>
      )}

      {tab === "Contacts" && (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {contacts.length === 0 ? (
            <p className="p-6 text-xs text-[#94A3B8]">No contacts linked to this company yet.</p>
          ) : (
            contacts.map((c) => (
              <div key={c.id} className="flex items-center justify-between p-4 text-xs">
                <div>
                  <p className="font-medium text-[#E8EDF2]">{c.fullName}</p>
                  <p className="font-mono text-[#94A3B8]">{c.email} • {c.jobTitle || "Stakeholder"}</p>
                </div>
                <StatusPill status={c.consentStatus || "NOT_CONSENTED"} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "Leads" && (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {leads.length === 0 ? (
            <p className="p-6 text-xs text-[#94A3B8]">No leads associated with {company.name}.</p>
          ) : (
            leads.map((l) => (
              <div key={l.id} className="flex items-center justify-between p-4 text-xs">
                <div>
                  <p className="font-medium text-[#E8EDF2]">{l.fullName}</p>
                  <p className="font-mono text-[#94A3B8]">{l.email} • {l.leadSource}</p>
                </div>
                <StatusPill status={l.qualificationStage} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "Deals" && (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {deals.length === 0 ? (
            <p className="p-6 text-xs text-[#94A3B8]">No deals recorded for this account.</p>
          ) : (
            deals.map((d) => (
              <div key={d.id} className="flex items-center justify-between p-4 text-xs">
                <div>
                  <p className="font-medium text-[#E8EDF2]">{d.title}</p>
                  <p className="font-mono text-[#94A3B8]">{formatMoney(d.amountUsd, d.currency || "USD")} • Owner: {d.ownerEmail}</p>
                </div>
                <StatusPill status={d.stage} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "Proposals" && (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {proposals.length === 0 ? (
            <p className="p-6 text-xs text-[#94A3B8]">No proposals linked to this account.</p>
          ) : (
            proposals.map((p) => (
              <div key={p.id} className="flex items-center justify-between p-4 text-xs">
                <div>
                  <p className="font-medium text-[#E8EDF2]">{p.title}</p>
                  <p className="font-mono text-[#94A3B8]">{p.proposalNumber || "SOW"} v{p.version ?? 1} • {formatMoney(p.totalValueUsd, p.currency || "USD")}</p>
                </div>
                <StatusPill status={p.status} />
              </div>
            ))
          )}
        </div>
      )}

      {tab === "Activities & Tasks" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2 text-xs">
            <p className="font-mono text-[#3DDC97]">ACTIVITIES</p>
            {activities.length === 0 ? <p className="text-[#94A3B8]">No account activities.</p> : activities.map((a) => (
              <div key={a.id} className="border-b border-[#26313B] pb-2">
                <p className="text-[#E8EDF2]">{a.summary}</p>
                <p className="font-mono text-[10px] text-[#94A3B8]">{a.activityType} • {a.actorEmail} • {formatDateShort(a.createdAt)}</p>
              </div>
            ))}
          </div>
          <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2 text-xs">
            <p className="font-mono text-[#3DDC97]">TASKS</p>
            {tasks.length === 0 ? <p className="text-[#94A3B8]">No linked tasks.</p> : tasks.map((t) => (
              <div key={t.id} className="flex justify-between border-b border-[#26313B] pb-2">
                <span className="text-[#E8EDF2]">{t.title}</span>
                <StatusPill status={t.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "Audit" && (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2 text-xs">
          {auditLogs.length === 0 ? (
            <p className="text-[#94A3B8]">No resource audit logs recorded directly for this ID yet.</p>
          ) : (
            auditLogs.map((a) => (
              <div key={a.id} className="flex justify-between border-b border-[#26313B] pb-2">
                <span className="font-mono text-[#E8EDF2]">{a.eventType}</span>
                <span className="font-mono text-[#94A3B8]">{formatDateShort(a.createdAt)}</span>
              </div>
            ))
          )}
        </div>
      )}

      <ModalShell open={editOpen} title="Update Account Profile" onClose={() => setEditOpen(false)}>
        <div className="space-y-3 text-xs">
          <SelectField
            id="eco-rel"
            label="Relationship Status"
            value={relStatus}
            onChange={(e) => setRelStatus(e.target.value)}
            options={RELATIONSHIP_STATUSES.map((s) => ({ label: formatLabel(s), value: s }))}
          />
          <TextInput id="eco-own" label="Owner Email" value={ownerEmail} onChange={(e) => setOwnerEmail(e.target.value)} />
          <TextInput id="eco-web" label="Website" value={website} onChange={(e) => setWebsite(e.target.value)} />
          <TextInput id="eco-tax" label="Tax ID" value={taxId} onChange={(e) => setTaxId(e.target.value)} />
          <TextAreaField id="eco-desc" label="Description" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" disabled={savingEdit} onClick={() => setEditOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={savingEdit}
              onClick={async () => {
                if (savingEdit) return;
                setSavingEdit(true);
                try {
                  await apiClient.crm.updateCompany(company.id, {
                    relationshipStatus: relStatus,
                    ownerEmail: ownerEmail || undefined,
                    website: website || undefined,
                    taxId: taxId || undefined,
                    description: description || undefined,
                  });
                  setEditOpen(false);
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({ variant: "success", title: "Company updated" });
                } catch (err) {
                  setToast({ variant: "error", title: "Update failed", description: extractErrorMessage(err, "Check account values.") });
                } finally {
                  setSavingEdit(false);
                }
              }}
            >
              {savingEdit ? "Saving..." : "Save Changes"}
            </PrimaryButton>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
