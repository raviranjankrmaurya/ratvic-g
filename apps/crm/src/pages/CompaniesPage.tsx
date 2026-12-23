// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, GitMerge, Plus } from "lucide-react";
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
  CrmConfirmDialog,
  CrmPageHeader,
  CrmToast,
  ModalShell,
  StatusPill,
  extractErrorMessage,
  formatLabel,
} from "../components/CrmPrimitives";

const RELATIONSHIP_STATUSES = ["PROSPECT", "QUALIFIED_PROSPECT", "CUSTOMER", "PARTNER", "INACTIVE"] as const;

export default function CompaniesPage() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [industryFilter, setIndustryFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [duplicatesOpen, setDuplicatesOpen] = useState(false);
  const [mergePair, setMergePair] = useState<{ primaryId: string; duplicateId: string; label: string } | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);

  const [name, setName] = useState("");
  const [domain, setDomain] = useState("");
  const [industry, setIndustry] = useState("Manufacturing");
  const [country, setCountry] = useState("India");
  const [employeeBand, setEmployeeBand] = useState("500-2000");
  const [relationshipStatus, setRelationshipStatus] = useState("PROSPECT");
  const [website, setWebsite] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [description, setDescription] = useState("");

  const { data: companies = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "companies", q, statusFilter, industryFilter],
    queryFn: () =>
      apiClient.crm.getCompanies({
        q: q.trim() || undefined,
        relationshipStatus: statusFilter || undefined,
        industry: industryFilter.trim() || undefined,
      }),
  });
  const { data: duplicates } = useQuery({
    queryKey: ["crm", "duplicates"],
    queryFn: apiClient.crm.getDuplicates,
  });
  const duplicateCount =
    (duplicates?.duplicateCompanyDomains?.length ?? 0) +
    (duplicates?.duplicateCompanyNames?.length ?? 0) +
    (duplicates?.duplicateLeadEmails?.length ?? 0);
        q: q.trim() || undefined,
        relationshipStatus: statusFilter || undefined,
        industry: industryFilter.trim() || undefined,
      }),
  });

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow="ENTERPRISE ACCOUNTS"
        title="Companies"
        description="Manage prospect and customer organizations with linked contacts, deals, SOW proposals, and relationship lifecycle."
        actions={
          <div className="flex flex-wrap gap-2">
            {duplicateCount > 0 && (
              <SecondaryButton type="button" onClick={() => setDuplicatesOpen(true)}>
                <GitMerge className="mr-1.5 h-3.5 w-3.5 text-[#F59E0B]" /> Review Duplicates ({duplicateCount})
              </SecondaryButton>
            )}
            <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" /> New Company
            </PrimaryButton>
          </div>
        }
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <TextInput id="co-search" label="Search Accounts" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Company name, domain, email..." />
        </div>
        <SelectField
          id="co-rel-flt"
          label="Relationship Status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          options={[{ label: "All Statuses", value: "" }, ...RELATIONSHIP_STATUSES.map((s) => ({ label: formatLabel(s), value: s }))]}
        />
        <TextInput id="co-ind-flt" label="Industry" value={industryFilter} onChange={(e) => setIndustryFilter(e.target.value)} placeholder="e.g. Logistics, FinTech..." />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to load companies." onRetry={() => void refetch()} />
      ) : companies.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-10 text-center">
          <p className="text-sm font-medium text-[#E8EDF2]">No companies match your search</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Create a company account or convert a qualified lead.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {companies.map((c) => (
            <Link
              key={c.id}
              to={`/companies/${c.id}`}
              className="block overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-5 transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <Building2 className="h-4 w-4 text-[#3DDC97]" />
                  <h3 className="text-sm font-semibold text-[#E8EDF2]">{c.name}</h3>
                </div>
                <StatusPill status={c.relationshipStatus || "PROSPECT"} />
              </div>
              <p className="mt-2 font-mono text-xs text-[#94A3B8]">
                {c.domain || "No domain"} • {c.industry || "General"} • {c.country || "Global"}
              </p>
              <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                Band: {c.employeeBand || "Unspecified"} • Owner: {c.ownerEmail || "Unassigned"}
              </p>
            </Link>
          ))}
        </div>
      )}

      <ModalShell open={createOpen} title="Create Company Account" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.crm.createCompany({
                name,
                domain: domain || undefined,
                industry: industry || undefined,
                country: country || undefined,
                employeeBand: employeeBand || undefined,
                relationshipStatus,
                website: website || undefined,
                businessEmail: businessEmail || undefined,
                description: description || undefined,
              });
              setName("");
              setDomain("");
              setWebsite("");
              setBusinessEmail("");
              setDescription("");
              setCreateOpen(false);
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Company created" });
            } catch (err) {
              setToast({ variant: "error", title: "Could not create company", description: extractErrorMessage(err, "Check name or domain uniqueness.") });
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="nco-name" label="Company Name" required value={name} onChange={(e) => setName(e.target.value)} />
            <TextInput id="nco-dom" label="Domain" placeholder="acme.in" value={domain} onChange={(e) => setDomain(e.target.value)} />
            <TextInput id="nco-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
            <TextInput id="nco-ctry" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
            <TextInput id="nco-band" label="Employee Band" value={employeeBand} onChange={(e) => setEmployeeBand(e.target.value)} />
            <SelectField
              id="nco-rel"
              label="Relationship Status"
              value={relationshipStatus}
              onChange={(e) => setRelationshipStatus(e.target.value)}
              options={RELATIONSHIP_STATUSES.map((s) => ({ label: formatLabel(s), value: s }))}
            />
            <TextInput id="nco-web" label="Website" value={website} onChange={(e) => setWebsite(e.target.value)} />
            <TextInput id="nco-eml" label="Business Email" value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} />
          </div>
          <TextAreaField id="nco-desc" label="Account Summary" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Create Company</PrimaryButton>
          </div>
        </form>
      </ModalShell>

      <ModalShell open={duplicatesOpen} title="Non-Destructive Duplicate Detection" onClose={() => setDuplicatesOpen(false)}>
        <div className="space-y-4 text-xs">
          <p className="text-[#94A3B8]">
            Duplicate company domains/names and lead emails are surfaced here for explicit review. Merging reassigns contacts, deals, and proposals to the primary company and marks the duplicate INACTIVE with an audit entry.
          </p>
          {duplicates?.duplicateCompanyDomains?.map((grp) => (
            <div key={grp.domain} className="space-y-2 rounded-2xl border border-[#26313B] bg-[#0B0F14] p-3">
              <p className="font-mono text-[#3DDC97]">Domain match: {grp.domain} ({grp.count})</p>
              {grp.companies.length >= 2 && (
                <SecondaryButton
                  type="button"
                  onClick={() =>
                    setMergePair({
                      primaryId: grp.companies[0].id,
                      duplicateId: grp.companies[1].id,
                      label: `Merge "${grp.companies[1].name}" into "${grp.companies[0].name}"`,
                    })
                  }
                >
                  <GitMerge className="mr-1 h-3.5 w-3.5" /> Merge into {grp.companies[0].name}
                </SecondaryButton>
              )}
            </div>
          ))}
          {duplicates?.duplicateCompanyNames?.map((grp) => (
            <div key={grp.name} className="space-y-2 rounded-2xl border border-[#26313B] bg-[#0B0F14] p-3">
              <p className="font-mono text-[#F59E0B]">Name match: {grp.name} ({grp.count})</p>
              {grp.companies.length >= 2 && (
                <SecondaryButton
                  type="button"
                  onClick={() =>
                    setMergePair({
                      primaryId: grp.companies[0].id,
                      duplicateId: grp.companies[1].id,
                      label: `Merge "${grp.companies[1].name}" into "${grp.companies[0].name}"`,
                    })
                  }
                >
                  <GitMerge className="mr-1 h-3.5 w-3.5" /> Merge into {grp.companies[0].name}
                </SecondaryButton>
              )}
            </div>
          ))}
          {duplicates?.duplicateLeadEmails?.map((grp) => (
            <div key={grp.email} className="rounded-2xl border border-[#26313B] bg-[#0B0F14] p-3">
              <p className="font-mono text-[#E8EDF2]">Duplicate Lead Email: {grp.email} ({grp.count} records)</p>
            </div>
          ))}
        </div>
      </ModalShell>

      <CrmConfirmDialog
        open={mergePair !== null}
        title="Confirm Non-Destructive Company Merge"
        description={
          mergePair
            ? `${mergePair.label}. All contacts, deals, and proposals on the secondary account will be reassigned to the primary account and the secondary record will be marked INACTIVE.`
            : ""
        }
        confirmLabel="Confirm Merge"
        onCancel={() => setMergePair(null)}
        onConfirm={async () => {
          if (!mergePair) return;
          const res = await apiClient.crm.mergeCompanies(mergePair.primaryId, mergePair.duplicateId);
          setMergePair(null);
          await qc.invalidateQueries({ queryKey: ["crm"] });
          setToast({
            variant: "success",
            title: "Companies merged",
            description: `Moved ${res.movedContacts} contact(s), ${res.movedDeals} deal(s), ${res.movedProposals} proposal(s).`,
          });
        }}
      />
    </div>
  );
}
