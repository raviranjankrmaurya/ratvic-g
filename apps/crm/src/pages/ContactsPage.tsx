// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Plus, ShieldCheck, ShieldOff, Upload } from "lucide-react";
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
import type { CrmContactItem } from "../../../../packages/types/src";
import { apiClient } from "../lib/api";
import {
  CrmPageHeader,
  CrmToast,
  ModalShell,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
} from "../components/CrmPrimitives";

export default function ContactsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [consentFilter, setConsentFilter] = useState("");
  const [suppressedFilter, setSuppressedFilter] = useState<string>("");
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [activeContactId, setActiveContactId] = useState<string | null>(searchParams.get("focus"));
  const [editingContact, setEditingContact] = useState<CrmContactItem | null>(null);
  const [editFullName, setEditFullName] = useState("");
  const [editCompanyName, setEditCompanyName] = useState("");
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editCountry, setEditCountry] = useState("");
  const [consentTarget, setConsentTarget] = useState<CrmContactItem | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  // Create form (marketingConsent defaults FALSE per governance rules)
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [country, setCountry] = useState("");
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [consentSource, setConsentSource] = useState("CRM_EXPLICIT_OPT_IN");
  const [csvText, setCsvText] = useState("Full Name,Email,Company Name,Job Title,Phone\n");

  // Consent Modal state
  const [consentGrantValue, setConsentGrantValue] = useState(true);
  const [modalConsentSource, setModalConsentSource] = useState("WRITTEN_CUSTOMER_OPT_IN");
  const [modalPolicyVer, setModalPolicyVer] = useState("v2026.1");
  const [modalNotes, setModalNotes] = useState("");

  const { data: contacts = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "contacts", q, consentFilter, suppressedFilter],
    queryFn: () =>
      apiClient.crm.getContacts({
        q: q.trim() || undefined,
        consentStatus: consentFilter || undefined,
        suppressed: suppressedFilter === "" ? undefined : suppressedFilter === "true",
      }),
  });

  const { data: contactDetail } = useQuery({
    queryKey: ["crm", "contact-detail", activeContactId],
    queryFn: () => (activeContactId ? apiClient.crm.getContactDetail(activeContactId) : Promise.resolve(null)),
    enabled: Boolean(activeContactId),
  });

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow="CONSENT-GOVERNED DIRECTORY"
        title="Contacts & Consent Governance"
        description="Every contact tracks explicit marketing opt-in/withdrawal audit logs independently from hard suppression."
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
                if (consentFilter) sp.set("consentStatus", consentFilter);
                if (suppressedFilter !== "") sp.set("suppressed", suppressedFilter);
                const qs = sp.toString();
                void apiClient
                  .downloadFile(`/api/v1/crm/contacts/export${qs ? `?${qs}` : ""}`, "crm-contacts.csv")
                  .catch((err) =>
                    setToast({
                      variant: "error",
                      title: "Export failed",
                      description: extractErrorMessage(err, "Could not download contacts CSV."),
                    })
                  );
              }}
            >
              <Download className="mr-1.5 h-3.5 w-3.5 text-[#3DDC97]" /> Export CSV
            </SecondaryButton>
            <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" /> Add Contact
            </PrimaryButton>
          </>
        }
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <TextInput id="ct-search" label="Search Contacts" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, company, title..." />
        </div>
        <SelectField
          id="ct-consent-flt"
          label="Consent Status"
          value={consentFilter}
          onChange={(e) => setConsentFilter(e.target.value)}
          options={[
            { label: "All Consent States", value: "" },
            { label: "Consented", value: "CONSENTED" },
            { label: "Not Consented", value: "NOT_CONSENTED" },
            { label: "Withdrawn", value: "WITHDRAWN" },
          ]}
        />
        <SelectField
          id="ct-sup-flt"
          label="Suppression"
          value={suppressedFilter}
          onChange={(e) => setSuppressedFilter(e.target.value)}
          options={[
            { label: "All Contacts", value: "" },
            { label: "Deliverable (Not Suppressed)", value: "false" },
            { label: "Suppressed Only", value: "true" },
          ]}
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : error ? (
        <ErrorState description="Failed to load CRM contacts." onRetry={() => void refetch()} />
      ) : contacts.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-10 text-center">
          <p className="text-sm font-medium text-[#E8EDF2]">No contacts match your filters</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Add a contact manually, import via CSV, or clear active filters.</p>
          {(q || consentFilter || suppressedFilter) && (
            <SecondaryButton
              type="button"
              className="mt-4"
              onClick={() => {
                setQ("");
                setConsentFilter("");
                setSuppressedFilter("");
              }}
            >
              Clear Filters
            </SecondaryButton>
          )}
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[#26313B] bg-[#141A20]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Account &amp; Role</th>
                <th className="px-4 py-3">Consent Status</th>
                <th className="px-4 py-3">Suppression</th>
                <th className="px-4 py-3 text-right">Governance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {contacts.map((c) => (
                <tr key={c.id} className="hover:bg-[#1B232B]/70">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => setActiveContactId(c.id)}
                      className="text-left font-medium text-[#E8EDF2] hover:text-[#3DDC97]"
                    >
                      {c.fullName}
                    </button>
                    <p className="font-mono text-[11px] text-[#94A3B8]">{c.email}</p>
                  </td>
                  <td className="px-4 py-3 text-[#E8EDF2]">
                    {c.companyName || "Unlinked"}
                    {c.jobTitle && <p className="text-[11px] text-[#94A3B8]">{c.jobTitle}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <StatusPill status={c.consentStatus || (c.marketingConsent ? "CONSENTED" : "NOT_CONSENTED")} />
                    {c.consentCapturedAt && (
                      <p className="mt-1 font-mono text-[10px] text-[#94A3B8]">{formatDateShort(c.consentCapturedAt)}</p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {c.suppressed ? <StatusPill status="SUPPRESSED" /> : <span className="font-mono text-[11px] text-[#94A3B8]">Deliverable</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingContact(c);
                          setEditFullName(c.fullName);
                          setEditCompanyName(c.companyName || "");
                          setEditJobTitle(c.jobTitle || "");
                          setEditPhone(c.phone || "");
                          setEditCountry(c.country || "");
                        }}
                        className="border border-[#26313B] px-2 py-1 font-mono text-[10px] text-[#94A3B8] hover:text-[#E8EDF2]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveContactId(c.id)}
                        className="border border-[#26313B] px-2 py-1 font-mono text-[10px] text-[#94A3B8] hover:text-[#E8EDF2]"
                      >
                        Timeline
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConsentTarget(c);
                          setConsentGrantValue(!c.marketingConsent);
                          setModalNotes("");
                        }}
                        className="inline-flex items-center gap-1 border border-[#26313B] px-2.5 py-1 font-mono text-[11px] text-[#3DDC97] hover:border-[#007A74]"
                      >
                        {c.marketingConsent ? <ShieldOff className="h-3 w-3 text-[#F59E0B]" /> : <ShieldCheck className="h-3 w-3" />}
                        {c.marketingConsent ? "Withdraw" : "Record Opt-In"}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Contact Modal */}
      <ModalShell open={createOpen} title="Add CRM Contact" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (submittingAction) return;
            setSubmittingAction("create");
            try {
              await apiClient.crm.createContact({
                fullName,
                email,
                companyName: companyName || undefined,
                phone: phone || undefined,
                jobTitle: jobTitle || undefined,
                country: country || undefined,
                marketingConsent,
                consentSource: marketingConsent ? consentSource : undefined,
              });
              setFullName("");
              setEmail("");
              setCompanyName("");
              setPhone("");
              setJobTitle("");
              setCountry("");
              setMarketingConsent(false);
              setCreateOpen(false);
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Contact saved" });
            } catch (err) {
              setToast({ variant: "error", title: "Failed to save contact", description: extractErrorMessage(err, "Check contact fields.") });
            } finally {
              setSubmittingAction(null);
            }
          }}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="ct-fn" label="Full Name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            <TextInput id="ct-em" label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <TextInput id="ct-comp" label="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
            <TextInput id="ct-jt" label="Job Title" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
            <TextInput id="ct-ph" label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <TextInput id="ct-cy" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} />
          </div>
          <label className="flex items-center gap-2 border border-[#26313B] bg-[#0B0F14] p-3 text-xs text-[#E8EDF2]">
            <input type="checkbox" checked={marketingConsent} onChange={(e) => setMarketingConsent(e.target.checked)} />
            Explicit marketing email consent obtained (unchecked by default)
          </label>
          {marketingConsent && (
            <TextInput id="ct-csrc" label="Consent Source" value={consentSource} onChange={(e) => setConsentSource(e.target.value)} />
          )}
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" disabled={submittingAction === "create"} onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submittingAction === "create"}>
              {submittingAction === "create" ? "Saving..." : "Save Contact"}
            </PrimaryButton>
          </div>
        </form>
      </ModalShell>

      {/* CSV Import Modal */}
      <ModalShell open={importOpen} title="Import Contacts CSV" onClose={() => setImportOpen(false)}>
        <div className="space-y-3 text-xs">
          <p className="border border-[#007A74]/50 bg-[#007A74]/10 p-3 text-[#3DDC97]">
            Compliance Policy: Imported CSV contacts are ALWAYS initialized with marketing consent = NOT CONSENTED. Explicit opt-in must be recorded separately.
          </p>
          <TextAreaField id="csv-ct" label="CSV (Full Name,Email,Company Name,Job Title,Phone)" rows={6} value={csvText} onChange={(e) => setCsvText(e.target.value)} />
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setImportOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={submittingAction === "import"}
              onClick={async () => {
                if (submittingAction) return;
                setSubmittingAction("import");
                try {
                  const res = await apiClient.crm.importContactsCsv(csvText);
                  setImportOpen(false);
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({
                    variant: "success",
                    title: "Contacts imported safely",
                    description: `Created ${res.created} contact(s), skipped ${res.skippedDuplicates} duplicate(s).`,
                  });
                } catch (err) {
                  setToast({ variant: "error", title: "Import failed", description: extractErrorMessage(err, "Check CSV columns.") });
                } finally {
                  setSubmittingAction(null);
                }
              }}
            >
              {submittingAction === "import" ? "Importing..." : "Import Contacts"}
            </PrimaryButton>
          </div>
        </div>
      </ModalShell>

      {/* Explicit Consent Action Modal */}
      <ModalShell open={consentTarget !== null} title={consentTarget ? `Consent Governance: ${consentTarget.fullName}` : "Update Consent"} onClose={() => setConsentTarget(null)}>
        {consentTarget && (
          <div className="space-y-3 text-xs">
            <p className="text-[#94A3B8]">
              Action: <strong className="text-[#E8EDF2]">{consentGrantValue ? "Grant Explicit Opt-In Consent" : "Withdraw Marketing Consent"}</strong> for <span className="font-mono text-[#3DDC97]">{consentTarget.email}</span>
            </p>
            {!consentGrantValue && (
              <p className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-2.5 text-[#F59E0B]">
                Withdrawing consent removes this contact from all active email segments and records an immutable audit event.
              </p>
            )}
            <TextInput id="cg-src" label="Consent Source" value={modalConsentSource} onChange={(e) => setModalConsentSource(e.target.value)} />
            <TextInput id="cg-ver" label="Policy Version" value={modalPolicyVer} onChange={(e) => setModalPolicyVer(e.target.value)} />
            <TextAreaField id="cg-notes" label="Audit Notes" rows={2} value={modalNotes} onChange={(e) => setModalNotes(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" disabled={submittingAction === "consent"} onClick={() => setConsentTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submittingAction === "consent"}
                onClick={async () => {
                  if (submittingAction) return;
                  setSubmittingAction("consent");
                  try {
                    await apiClient.crm.updateContactConsent(consentTarget.id, consentGrantValue, {
                      consentSource: modalConsentSource,
                      policyVersion: modalPolicyVer,
                      notes: modalNotes || undefined,
                    });
                    setConsentTarget(null);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({ variant: "success", title: "Consent ledger updated" });
                  } catch (err) {
                    setToast({ variant: "error", title: "Blocked", description: extractErrorMessage(err, "Unable to update consent.") });
                  } finally {
                    setSubmittingAction(null);
                  }
                }}
              >
                {submittingAction === "consent" ? "Updating..." : consentGrantValue ? "Grant Consent" : "Withdraw Consent"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Edit Contact Modal */}
      <ModalShell open={editingContact !== null} title={editingContact ? `Edit Contact: ${editingContact.email}` : "Edit Contact"} onClose={() => setEditingContact(null)}>
        {editingContact && (
          <form
            className="space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (submittingAction) return;
              setSubmittingAction("edit");
              try {
                await apiClient.crm.updateContact(editingContact.id, {
                  fullName: editFullName.trim(),
                  companyName: editCompanyName.trim() || undefined,
                  jobTitle: editJobTitle.trim() || undefined,
                  phone: editPhone.trim() || undefined,
                  country: editCountry.trim() || undefined,
                });
                setEditingContact(null);
                await qc.invalidateQueries({ queryKey: ["crm"] });
                setToast({ variant: "success", title: "Contact updated" });
              } catch (err) {
                setToast({ variant: "error", title: "Update failed", description: extractErrorMessage(err, "Check contact fields.") });
              } finally {
                setSubmittingAction(null);
              }
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput id="ect-fn" label="Full Name" required value={editFullName} onChange={(e) => setEditFullName(e.target.value)} />
              <TextInput id="ect-comp" label="Company Name" value={editCompanyName} onChange={(e) => setEditCompanyName(e.target.value)} />
              <TextInput id="ect-jt" label="Job Title" value={editJobTitle} onChange={(e) => setEditJobTitle(e.target.value)} />
              <TextInput id="ect-ph" label="Phone" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
              <TextInput id="ect-cy" label="Country" value={editCountry} onChange={(e) => setEditCountry(e.target.value)} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" disabled={submittingAction === "edit"} onClick={() => setEditingContact(null)}>Cancel</SecondaryButton>
              <PrimaryButton type="submit" disabled={submittingAction === "edit"}>
                {submittingAction === "edit" ? "Saving..." : "Save Changes"}
              </PrimaryButton>
            </div>
          </form>
        )}
      </ModalShell>

      {/* Contact Detail Drawer */}
      <Drawer
        open={activeContactId !== null}
        title={contactDetail?.contact ? `Contact: ${contactDetail.contact.fullName}` : "Contact Details"}
        onClose={() => setActiveContactId(null)}
      >
        {contactDetail?.contact && (
          <div className="space-y-5 text-xs">
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-1">
              <p className="font-medium text-[#E8EDF2]">{contactDetail.contact.fullName}</p>
              <p className="font-mono text-[#94A3B8]">{contactDetail.contact.email}</p>
              <p className="text-[#94A3B8]">{contactDetail.contact.companyName || "No company"} • {contactDetail.contact.jobTitle || "No title"}</p>
              <div className="pt-2 flex gap-2">
                <StatusPill status={contactDetail.contact.consentStatus || "NOT_CONSENTED"} />
                {contactDetail.contact.suppressed && <StatusPill status="SUPPRESSED" />}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <p className="font-mono text-[11px] text-[#3DDC97]">IMMUTABLE CONSENT AUDIT LOG</p>
              {contactDetail.consentHistory.length === 0 ? (
                <p className="text-[#94A3B8]">No consent events recorded.</p>
              ) : (
                contactDetail.consentHistory.map((r) => (
                  <div key={r.id} className="border-b border-[#26313B] pb-2 last:border-0">
                    <div className="flex justify-between font-mono">
                      <span className="text-[#E8EDF2]">{r.action}</span>
                      <span className="text-[#94A3B8]">{formatDateShort(r.createdAt)}</span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Source: {r.consentSource || "—"} • Policy: {r.policyVersion || "v1"} • By: {r.actorEmail || "system"}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <p className="font-mono text-[11px] text-[#3DDC97]">ASSOCIATED DEALS &amp; ACTIVITIES</p>
              {contactDetail.deals.map((d) => (
                <div key={d.id} className="flex justify-between border border-[#26313B] bg-[#0B0F14] p-2">
                  <span className="text-[#E8EDF2]">{d.title}</span>
                  <StatusPill status={d.stage} />
                </div>
              ))}
              {contactDetail.activities.slice(0, 6).map((a) => (
                <div key={a.id} className="border-b border-[#26313B] pb-1.5 last:border-0">
                  <p className="text-[#E8EDF2]">{a.summary}</p>
                  <p className="font-mono text-[10px] text-[#94A3B8]">{a.activityType} • {formatDateShort(a.createdAt)}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
