// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus, Upload, UserCheck } from "lucide-react";
import {
  Drawer,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  TextAreaField,
  TextInput,
} from "../../../../packages/ui/src";
import type { CrmLeadItem } from "../../../../packages/types/src";
import { apiClient } from "../lib/api";
import {
  CrmPageHeader,
  CrmToast,
  ModalShell,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
  formatLabel,
  formatMoney,
} from "../components/CrmPrimitives";

const LEAD_STAGES = ["INBOUND_NEW", "NEW", "CONTACTED", "QUALIFIED", "UNQUALIFIED", "SPAM"] as const;
const PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;

export default function LeadsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [stageFilter, setStageFilter] = useState(searchParams.get("stage") || "");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStage, setBulkStage] = useState("QUALIFIED");
  const [bulkOwner, setBulkOwner] = useState("");
  const [activeLeadId, setActiveLeadId] = useState<string | null>(searchParams.get("focus"));
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState<CrmLeadItem | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  // Create Lead form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [industry, setIndustry] = useState("");
  const [country, setCountry] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [estimatedValueUsd, setEstimatedValueUsd] = useState("");
  const [notes, setNotes] = useState("");
  const [csvText, setCsvText] = useState("Full Name,Email,Company Name,Source\n");

  // Convert form
  const [createDeal, setCreateDeal] = useState(true);
  const [dealTitle, setDealTitle] = useState("");
  const [dealAmountUsd, setDealAmountUsd] = useState("35000");
  const [explicitConsent, setExplicitConsent] = useState(false);

  // Lead Detail edit state
  const [editStage, setEditStage] = useState("NEW");
  const [editPriority, setEditPriority] = useState("MEDIUM");
  const [editOwner, setEditOwner] = useState("");
  const [editNotes, setEditNotes] = useState("");

  const { data: leads = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "leads", q, stageFilter, priorityFilter],
    queryFn: () =>
      apiClient.crm.getLeads({
        q: q.trim() || undefined,
        stage: stageFilter || undefined,
        priority: priorityFilter || undefined,
      }),
  });

  const { data: leadDetail } = useQuery({
    queryKey: ["crm", "lead-detail", activeLeadId],
    queryFn: () => (activeLeadId ? apiClient.crm.getLeadDetail(activeLeadId) : Promise.resolve(null)),
    enabled: Boolean(activeLeadId),
  });

  useEffect(() => {
    if (leadDetail?.lead) {
      setEditStage(leadDetail.lead.qualificationStage);
      setEditPriority(leadDetail.lead.priority || "MEDIUM");
      setEditOwner(leadDetail.lead.ownerEmail || "");
      setEditNotes(leadDetail.lead.notes || "");
    }
  }, [leadDetail]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow="INBOUND & OUTBOUND CAPTURE"
        title="Leads Management"
        description="Qualify website enquiries, consultation requests, and sales leads with duplicate-safe Contact, Company, and Deal conversion."
        actions={
          <>
            <SecondaryButton type="button" onClick={() => setImportOpen(true)}>
              <Upload className="mr-1.5 h-3.5 w-3.5" /> Import CSV
            </SecondaryButton>
            <SecondaryButton
              type="button"
              onClick={() => {
                const sp = new URLSearchParams();
                if (q.trim()) sp.set("q", q.trim());
                if (stageFilter) sp.set("stage", stageFilter);
                if (priorityFilter) sp.set("priority", priorityFilter);
                const qs = sp.toString();
                void apiClient
                  .downloadFile(`/api/v1/crm/leads/export${qs ? `?${qs}` : ""}`, "crm-leads.csv")
                  .catch((err) =>
                    setToast({
                      variant: "error",
                      title: "Export failed",
                      description: extractErrorMessage(err, "Could not download leads CSV."),
                    })
                  );
              }}
            >
              <Download className="mr-1.5 h-3.5 w-3.5 text-[#3DDC97]" /> Export CSV
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" /> New Lead
            </PrimaryButton>
          </>
        }
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      {/* Filter Bar */}
      <div className="grid gap-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <TextInput
            id="lead-search"
            label="Search Leads"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Name, email, company, phone..."
          />
        </div>
        <SelectField
          id="lead-stage-flt"
          label="Stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          options={[
            { label: "All Stages", value: "" },
            ...LEAD_STAGES.map((s) => ({ label: formatLabel(s), value: s })),
            { label: "Converted", value: "CONVERTED" },
          ]}
        />
        <SelectField
          id="lead-pri-flt"
          label="Priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          options={[{ label: "All Priorities", value: "" }, ...PRIORITIES.map((p) => ({ label: p, value: p }))]}
        />
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border border-[#007A74] bg-[#141A20] px-4 py-2.5 text-xs">
          <span className="font-mono text-[#3DDC97]">{selectedIds.length} lead(s) selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Bulk update lead stage"
              value={bulkStage}
              onChange={(e) => setBulkStage(e.target.value)}
              className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-xs text-[#E8EDF2]"
            >
              {LEAD_STAGES.map((s) => (
                <option key={s} value={s}>
                  {formatLabel(s)}
                </option>
              ))}
            </select>
            <SecondaryButton
              type="button"
              onClick={async () => {
                try {
                  await apiClient.crm.bulkUpdateLeads(selectedIds, "STAGE", bulkStage);
                  setSelectedIds([]);
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({ variant: "success", title: "Updated stage for selected leads" });
                } catch (err) {
                  setToast({ variant: "error", title: "Bulk update failed", description: extractErrorMessage(err, "Check lead permissions.") });
                }
              }}
            >
              Apply Stage
            </SecondaryButton>
            <input
              aria-label="Bulk assign lead owner email"
              value={bulkOwner}
              onChange={(e) => setBulkOwner(e.target.value)}
              placeholder="Owner email..."
              className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-xs text-[#E8EDF2]"
            />
            <SecondaryButton
              type="button"
              onClick={async () => {
                if (!bulkOwner.trim()) return;
                try {
                  await apiClient.crm.bulkUpdateLeads(selectedIds, "OWNER", bulkOwner.trim());
                  setSelectedIds([]);
                  setBulkOwner("");
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({ variant: "success", title: "Assigned owner for selected leads" });
                } catch (err) {
                  setToast({ variant: "error", title: "Owner assignment failed", description: extractErrorMessage(err, "Check owner email.") });
                }
              }}
            >
              Assign Owner
            </SecondaryButton>
          </div>
        </div>
      )}

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState description="Failed to load CRM leads." onRetry={() => void refetch()} />
      ) : leads.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-10 text-center">
          <p className="text-sm font-medium text-[#E8EDF2]">No leads match your filters</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Create a lead manually, import via CSV, or clear filters.</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-3 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all leads"
                    checked={selectedIds.length === leads.length && leads.length > 0}
                    onChange={(e) => setSelectedIds(e.target.checked ? leads.map((l) => l.id) : [])}
                  />
                </th>
                <th className="px-4 py-3">Lead</th>
                <th className="px-4 py-3">Company</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Priority</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3">Est. Value</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {leads.map((l) => (
                <tr key={l.id} className="hover:bg-[#1B232B]/70">
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      aria-label={`Select ${l.fullName}`}
                      checked={selectedIds.includes(l.id)}
                      onChange={() => toggleSelect(l.id)}
                    />
                  </td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setActiveLeadId(l.id)}
                      className="text-left font-medium text-[#E8EDF2] hover:text-[#3DDC97]"
                    >
                      {l.fullName}
                    </button>
                    <p className="font-mono text-[11px] text-[#94A3B8]">{l.email}</p>
                  </td>
                  <td className="px-4 py-3 text-[#E8EDF2]">
                    {l.companyName}
                    {l.country && <p className="font-mono text-[10px] text-[#94A3B8]">{l.country}</p>}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#94A3B8]">{l.leadSource}</td>
                  <td className="px-4 py-3">
                    <StatusPill status={l.priority || "MEDIUM"} />
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={l.qualificationStage} />
                  </td>
                  <td className="px-4 py-3 font-mono text-[#E8EDF2]">
                    {l.estimatedValueUsd ? formatMoney(l.estimatedValueUsd, l.currency || "USD") : "—"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveLeadId(l.id)}
                        className="border border-[#26313B] px-2 py-1 font-mono text-[10px] text-[#94A3B8] hover:text-[#E8EDF2]"
                      >
                        Inspect
                      </button>
                      {l.qualificationStage !== "CONVERTED" && l.qualificationStage !== "SPAM" && l.qualificationStage !== "UNQUALIFIED" && (
                        <SecondaryButton
                          type="button"
                          onClick={() => {
                            setConvertTarget(l);
                            setDealTitle(`${l.companyName} — Automation Engagement`);
                            setDealAmountUsd(l.estimatedValueUsd ? String(l.estimatedValueUsd) : "35000");
                            setExplicitConsent(false);
                          }}
                        >
                          <UserCheck className="mr-1 h-3 w-3" /> Convert
                        </SecondaryButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* New Lead Modal */}
      <ModalShell open={createOpen} title="Create New Lead" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (submittingAction) return;
            setSubmittingAction("create");
            try {
              await apiClient.crm.createLead({
                fullName,
                email,
                companyName,
                phone: phone || undefined,
                jobTitle: jobTitle || undefined,
                industry: industry || undefined,
                country: country || undefined,
                priority,
                estimatedValueUsd: estimatedValueUsd ? Number(estimatedValueUsd) : undefined,
                notes: notes || undefined,
              });
              setFullName("");
              setEmail("");
              setCompanyName("");
              setPhone("");
              setJobTitle("");
              setIndustry("");
              setCountry("");
              setEstimatedValueUsd("");
              setNotes("");
              setCreateOpen(false);
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Lead created", description: "Logged to CRM pipeline and audit history." });
            } catch (err) {
              setToast({ variant: "error", title: "Could not create lead", description: extractErrorMessage(err, "Check required fields.") });
            } finally {
              setSubmittingAction(null);
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="nl-name" label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <TextInput id="nl-email" label="Work Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextInput id="nl-co" label="Company Name" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            <TextInput id="nl-phone" label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <TextInput id="nl-title" label="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            <TextInput id="nl-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
            <TextInput id="nl-country" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
            <SelectField
              id="nl-pri"
              label="Priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              options={PRIORITIES.map((p) => ({ label: p, value: p }))}
            />
          </div>
          <TextInput id="nl-val" label="Estimated Value (USD)" type="number" value={estimatedValueUsd} onChange={(e) => setEstimatedValueUsd(e.target.value)} />
          <TextAreaField id="nl-notes" label="Notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" disabled={submittingAction === "create"} onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submittingAction === "create"}>
              {submittingAction === "create" ? "Creating..." : "Create Lead"}
            </PrimaryButton>
          </div>
        </form>
      </ModalShell>

      {/* CSV Import Modal */}
      <ModalShell open={importOpen} title="Import Leads CSV" onClose={() => setImportOpen(false)}>
        <div className="space-y-3 text-xs">
          <p className="text-[#94A3B8]">
            Columns: <code className="font-mono text-[#3DDC97]">Full Name,Email,Company Name,Source</code>. Duplicate emails are safely skipped.
          </p>
          <TextAreaField id="csv-leads" label="CSV Payload" rows={6} value={csvText} onChange={(e) => setCsvText(e.target.value)} />
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" disabled={submittingAction === "import"} onClick={() => setImportOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={submittingAction === "import"}
              onClick={async () => {
                if (submittingAction) return;
                setSubmittingAction("import");
                try {
                  const res = await apiClient.crm.importLeadsCsv(csvText);
                  setImportOpen(false);
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({
                    variant: "success",
                    title: "CSV Import complete",
                    description: `Created ${res.created} lead(s), skipped ${res.skippedDuplicates} duplicate(s).`,
                  });
                } catch (err) {
                  setToast({ variant: "error", title: "Import failed", description: extractErrorMessage(err, "Check CSV formatting.") });
                } finally {
                  setSubmittingAction(null);
                }
              }}
            >
              {submittingAction === "import" ? "Importing..." : "Import Leads"}
            </PrimaryButton>
          </div>
        </div>
      </ModalShell>

      {/* Convert Lead Modal */}
      <ModalShell open={convertTarget !== null} title={convertTarget ? `Convert Lead: ${convertTarget.fullName}` : "Convert Lead"} onClose={() => setConvertTarget(null)}>
        {convertTarget && (
          <div className="space-y-4 text-xs">
            <p className="text-[#94A3B8]">
              Converts this lead cleanly into a Contact and links or creates Company <strong className="text-[#E8EDF2]">{convertTarget.companyName}</strong>. Duplicate conversion is prevented automatically.
            </p>
            <label className="flex items-center gap-2 text-[#E8EDF2]">
              <input type="checkbox" checked={createDeal} onChange={(e) => setCreateDeal(e.target.checked)} />
              Also create an initial Discovery Deal in Sales Pipeline
            </label>
            {createDeal && (
              <div className="grid gap-3 border border-[#26313B] bg-[#0B0F14] p-3">
                <TextInput id="cv-deal-title" label="Deal Title" value={dealTitle} onChange={(e) => setDealTitle(e.target.value)} />
                <TextInput id="cv-deal-amt" label="Deal Amount (USD)" type="number" value={dealAmountUsd} onChange={(e) => setDealAmountUsd(e.target.value)} />
              </div>
            )}
            <label className="flex items-center gap-2 border border-[#26313B] bg-[#0B0F14] p-3 text-[#94A3B8]">
              <input type="checkbox" checked={explicitConsent} onChange={(e) => setExplicitConsent(e.target.checked)} />
              <span>Record explicit marketing email opt-in consent (only check if lead explicitly opted in)</span>
            </label>
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" disabled={submittingAction === "convert"} onClick={() => setConvertTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submittingAction === "convert"}
                onClick={async () => {
                  if (submittingAction) return;
                  setSubmittingAction("convert");
                  try {
                    await apiClient.crm.convertLead(convertTarget.id, {
                      createOrLinkCompany: true,
                      createDeal,
                      dealTitle,
                      dealAmountUsd: Number(dealAmountUsd) || 0,
                      marketingConsent: explicitConsent,
                      consentSource: explicitConsent ? "LEAD_CONVERSION_OPT_IN" : undefined,
                    });
                    setConvertTarget(null);
                    setActiveLeadId(null);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({ variant: "success", title: "Lead converted", description: `${convertTarget.fullName} added to Contacts${createDeal ? " & Pipeline" : ""}.` });
                  } catch (err) {
                    setToast({ variant: "error", title: "Conversion failed", description: extractErrorMessage(err, "Unable to convert lead.") });
                  } finally {
                    setSubmittingAction(null);
                  }
                }}
              >
                {submittingAction === "convert" ? "Converting..." : "Confirm Conversion"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Lead Detail Drawer */}
      <Drawer
        open={activeLeadId !== null}
        title={leadDetail?.lead ? `Lead: ${leadDetail.lead.fullName}` : "Lead Details"}
        onClose={() => setActiveLeadId(null)}
      >
        {leadDetail?.lead && (
          <div className="space-y-5 text-xs">
            <div className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
              <div>
                <p className="font-medium text-[#E8EDF2]">{leadDetail.lead.companyName}</p>
                <p className="font-mono text-[11px] text-[#94A3B8]">{leadDetail.lead.email}</p>
              </div>
              <StatusPill status={leadDetail.lead.qualificationStage} />
            </div>

            {leadDetail.duplicateContact && leadDetail.lead.qualificationStage !== "CONVERTED" && (
              <div className="border border-[#F59E0B]/50 bg-[#F59E0B]/10 p-3 text-[#F59E0B]">
                Existing Contact found for {leadDetail.lead.email}. Converting will link safely without creating duplicates.
              </div>
            )}

            <div className="space-y-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <p className="font-mono text-[11px] text-[#3DDC97]">QUALIFICATION &amp; ASSIGNMENT</p>
              <SelectField
                id="ld-stage"
                label="Stage"
                value={editStage}
                disabled={leadDetail.lead.qualificationStage === "CONVERTED"}
                onChange={(e) => setEditStage(e.target.value)}
                options={[
                  ...LEAD_STAGES.map((s) => ({ label: formatLabel(s), value: s })),
                  ...(leadDetail.lead.qualificationStage === "CONVERTED" ? [{ label: "Converted", value: "CONVERTED" }] : []),
                ]}
              />
              <SelectField
                id="ld-pri"
                label="Priority"
                value={editPriority}
                onChange={(e) => setEditPriority(e.target.value)}
                options={PRIORITIES.map((p) => ({ label: p, value: p }))}
              />
              <TextInput id="ld-owner" label="Owner Email" value={editOwner} onChange={(e) => setEditOwner(e.target.value)} />
              <TextAreaField id="ld-notes" label="Qualification Notes" rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
              <PrimaryButton
                type="button"
                className="w-full"
                disabled={submittingAction === "update"}
                onClick={async () => {
                  if (submittingAction) return;
                  setSubmittingAction("update");
                  try {
                    await apiClient.crm.updateLead(leadDetail.lead.id, {
                      qualificationStage: leadDetail.lead.qualificationStage === "CONVERTED" ? undefined : editStage,
                      priority: editPriority,
                      ownerEmail: editOwner || undefined,
                      notes: editNotes,
                    });
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({ variant: "success", title: "Lead updated" });
                  } catch (err) {
                    setToast({ variant: "error", title: "Update failed", description: extractErrorMessage(err, "Check lead state.") });
                  } finally {
                    setSubmittingAction(null);
                  }
                }}
              >
                {submittingAction === "update" ? "Saving..." : "Save Lead Changes"}
              </PrimaryButton>
            </div>

            <div className="space-y-2 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <p className="font-mono text-[11px] text-[#3DDC97]">QUALIFICATION HISTORY</p>
              {leadDetail.history.length === 0 ? (
                <p className="text-[#94A3B8]">No transitions yet.</p>
              ) : (
                leadDetail.history.map((h) => (
                  <div key={h.id} className="border-b border-[#26313B] pb-2 last:border-0">
                    <p className="font-mono text-[#E8EDF2]">
                      {h.fromStage ? `${formatLabel(h.fromStage)} → ` : ""}
                      {formatLabel(h.toStage)}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {h.changedByEmail} • {formatDateShort(h.createdAt)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
