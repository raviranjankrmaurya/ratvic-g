// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArchiveRestore, ArrowRightLeft, Plus, RefreshCw, Trash2 } from "lucide-react";
import {
  Modal,
  ORG_ICON_OPTIONS,
  OrgBrandDisplay,
  OrgIconGlyph,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  TextInput,
  UserAvatarDisplay,
} from "../../../../../packages/ui/src";
import type { OrganizationMemberItem, OrganizationSummary, UserProfile } from "../../../../../packages/types/src";
import { apiClient, ApiError } from "../../lib/api";
import { ConfirmationDialog, StatusBadge } from "../ui/DashboardPrimitives";

export type OrganizationSectionId =
  | "org-profile"
  | "org-branding"
  | "workspaces"
  | "members"
  | "roles"
  | "integrations";

export function OrganizationSettingsSections({
  section,
  org,
  account,
  onToast,
}: {
  section: OrganizationSectionId;
  org: OrganizationSummary;
  account: UserProfile | undefined;
  onToast: (t: { variant: "success" | "error"; title: string }) => void;
}) {
  const qc = useQueryClient();
  const roleUpper = (org.memberRole || "MEMBER").toUpperCase();
  const canManageOrg = roleUpper === "OWNER" || roleUpper === "ADMIN";
  const isOwner = roleUpper === "OWNER";

  // Org Profile fields
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [industry, setIndustry] = useState("");
  const [companySize, setCompanySize] = useState("");
  const [country, setCountry] = useState("");
  const [website, setWebsite] = useState("");
  const [primaryContact, setPrimaryContact] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [businessPhone, setBusinessPhone] = useState("");
  const [gstin, setGstin] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [defaultCurrency, setDefaultCurrency] = useState("INR");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  // Branding state
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [removingLogo, setRemovingLogo] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  // Workspaces state
  const [createOpen, setCreateOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [newWsIndustry, setNewWsIndustry] = useState("Manufacturing");
  const [newWsCountry, setNewWsCountry] = useState("India");
  const [renameTarget, setRenameTarget] = useState<OrganizationSummary | null>(null);
  const [renameValue, setRenameValue] = useState("");

  // Members & Invitations & Transfer ownership
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("MEMBER");
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<OrganizationMemberItem | null>(null);
  const [transferTarget, setTransferTarget] = useState<OrganizationMemberItem | null>(null);
  const [demoteToRole, setDemoteToRole] = useState<"ADMIN" | "OPERATOR" | "MEMBER">("ADMIN");

  // BYOK
  const [provider, setProvider] = useState<"" | "OPENAI" | "GEMINI" | "ANTHROPIC">("");
  const [model, setModel] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [savingKey, setSavingKey] = useState(false);
  const [removingKey, setRemovingKey] = useState(false);
  const [verifyingKey, setVerifyingKey] = useState(false);

  const { data: allWorkspaces = [], refetch: refetchWorkspaces } = useQuery({
    queryKey: ["app", "organizations", "all"],
    queryFn: () => apiClient.app.getOrganizations(true),
    enabled: section === "workspaces",
  });

  const { data: members = [] } = useQuery({
    queryKey: ["app", "members"],
    queryFn: apiClient.app.getMembers,
    enabled: section === "members",
  });

  const { data: invitations = [] } = useQuery({
    queryKey: ["app", "invitations"],
    queryFn: apiClient.app.getInvitations,
    enabled: section === "members",
  });

  const { data: aiSettings, refetch: refetchAiSettings } = useQuery({
    queryKey: ["app", "ai-settings"],
    queryFn: apiClient.app.getAiSettings,
    enabled: section === "integrations",
  });

  const { data: aiUsage, refetch: refetchAiUsage } = useQuery({
    queryKey: ["app", "ai-usage"],
    queryFn: apiClient.app.getAiUsage,
    enabled: section === "integrations" && canManageOrg,
  });

  useEffect(() => {
    setName(org.name || "");
    setDescription(org.description || "");
    setIndustry(org.industry || "");
    setCompanySize(org.companySize || "");
    setCountry(org.country || "");
    setWebsite(org.website || "");
    setPrimaryContact(org.primaryContact || "");
    setBusinessEmail(org.businessEmail || "");
    setBusinessPhone(org.businessPhone || "");
    setGstin(org.gstin || "");
    setBillingAddress(org.billingAddress || "");
    setDefaultCurrency(org.defaultCurrency || "INR");
    setTimezone(org.timezone || "Asia/Kolkata");
  }, [org]);

  useEffect(() => {
    if (aiSettings?.configured && aiSettings?.provider) {
      setProvider(aiSettings.provider as "OPENAI" | "GEMINI" | "ANTHROPIC");
      setModel(String(aiSettings.model || ""));
    }
  }, [aiSettings]);

  const performOrgProfileSave = async () => {
    try {
      await apiClient.app.updateOrganization({
        name,
        description,
        industry,
        companySize,
        country,
        website,
        primaryContact,
        businessEmail,
        businessPhone,
        gstin,
        billingAddress,
        defaultCurrency,
        timezone,
      });
      await qc.invalidateQueries({ queryKey: ["app"] });
      onToast({ variant: "success", title: "Organization profile saved." });
    } catch (err) {
      onToast({
        variant: "error",
        title: err instanceof ApiError ? err.message : "Could not save organization settings.",
      });
    }
  };

  if (section === "org-profile") {
    return (
      <>
        <section className="space-y-5 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
            <div>
              <h2 className="text-base font-semibold text-[#E8EDF2]">Organization Profile</h2>
              {org.profileCompletionPct != null && (
                <p className="mt-1 text-[11px] text-[#94A3B8]">
                  Profile completeness:{" "}
                  <span className="font-mono text-[#3DDC97]">{org.profileCompletionPct}%</span>
                  {org.missingProfileFields && org.missingProfileFields.length > 0
                    ? ` · Missing: ${org.missingProfileFields.join(", ")}`
                    : ""}
                </p>
              )}
            </div>
            <span className="font-mono text-[11px] text-[#3DDC97]">Role: {org.memberRole}</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput id="org-name" label="Organization Name *" value={name} onChange={(e) => setName(e.target.value)} disabled={!canManageOrg} />
            <TextInput id="org-ind" label="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} disabled={!canManageOrg} />
            <TextInput id="org-size" label="Company Size" value={companySize} onChange={(e) => setCompanySize(e.target.value)} placeholder="e.g. 51-200" disabled={!canManageOrg} />
            <TextInput id="org-country" label="Country" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="e.g. India" disabled={!canManageOrg} />
            <TextInput id="org-website" label="Company Website" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://company.com" disabled={!canManageOrg} />
            <TextInput id="org-contact" label="Primary Contact" value={primaryContact} onChange={(e) => setPrimaryContact(e.target.value)} disabled={!canManageOrg} />
            <TextInput id="org-business-email" label="Business Email" type="email" value={businessEmail} onChange={(e) => setBusinessEmail(e.target.value)} disabled={!canManageOrg} />
            <TextInput id="org-business-phone" label="Business Phone" value={businessPhone} onChange={(e) => setBusinessPhone(e.target.value)} placeholder="+91 120 000 0000" disabled={!canManageOrg} />
            <TextInput id="org-gstin" label="GSTIN / Tax ID" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="15-character GSTIN" maxLength={15} disabled={!canManageOrg} />
            <SelectField id="org-ccy" label="Default Currency" value={defaultCurrency} onChange={(e) => setDefaultCurrency(e.target.value)} disabled={!canManageOrg}>
              <option value="INR">INR — Indian Rupee</option>
              <option value="USD">USD — US Dollar</option>
              <option value="EUR">EUR — Euro</option>
              <option value="GBP">GBP — British Pound</option>
              <option value="AED">AED — UAE Dirham</option>
            </SelectField>
            <SelectField id="org-tz" label="Workspace Timezone" value={timezone} onChange={(e) => setTimezone(e.target.value)} disabled={!canManageOrg}>
              <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
              <option value="UTC">UTC</option>
              <option value="America/New_York">America/New_York</option>
              <option value="Europe/London">Europe/London</option>
              <option value="Asia/Singapore">Asia/Singapore</option>
            </SelectField>
            <label className="block text-xs text-[#94A3B8] sm:col-span-2">
              Organization Description
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={1000}
                rows={2}
                disabled={!canManageOrg}
                className="mt-1 w-full rounded border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] disabled:opacity-60"
                placeholder="Brief operational overview of this workspace"
              />
            </label>
            <label className="block text-xs text-[#94A3B8] sm:col-span-2">
              Billing &amp; Street Address
              <textarea
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                maxLength={1000}
                rows={3}
                disabled={!canManageOrg}
                className="mt-1 w-full rounded border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] disabled:opacity-60"
                placeholder="Registered legal billing address"
              />
            </label>
          </div>

          {canManageOrg ? (
            <PrimaryButton
              type="button"
              className="py-2 text-xs"
              onClick={() => {
                if (org.businessEmail || org.gstin || org.billingAddress) {
                  setConfirmSaveOpen(true);
                } else {
                  void performOrgProfileSave();
                }
              }}
            >
              Save Organization Profile
            </PrimaryButton>
          ) : (
            <p className="text-xs text-[#94A3B8]">
              Only organization OWNER or ADMIN roles can edit workspace settings.
            </p>
          )}
        </section>

        <ConfirmationDialog
          open={confirmSaveOpen}
          title="Confirm Organization Profile Update"
          description="Saving changes updates your tax, billing, contact, currency, and timezone metadata."
          confirmLabel="Confirm Save"
          onConfirm={() => {
            setConfirmSaveOpen(false);
            void performOrgProfileSave();
          }}
          onCancel={() => setConfirmSaveOpen(false)}
        />
      </>
    );
  }

  if (section === "org-branding") {
    return (
      <section className="space-y-6 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
        <div className="border-b border-[#26313B] pb-4">
          <h2 className="text-base font-semibold text-[#E8EDF2]">Organization Branding</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Upload a custom organization logo (PNG, JPEG, WEBP up to 2 MB) or select a built-in workspace icon.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4">
          <OrgBrandDisplay
            name={org.name}
            logoUrl={org.logoUrl}
            logoIcon={org.logoIcon}
            sizeClass="h-14 w-14 text-sm"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-medium text-[#E8EDF2]">{org.name}</p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label="Upload organization logo"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  if (!["image/png", "image/jpeg", "image/jpg", "image/webp"].includes(file.type)) {
                    onToast({ variant: "error", title: "Only PNG, JPEG, and WEBP logos are allowed." });
                    return;
                  }
                  if (file.size > 2 * 1024 * 1024) {
                    onToast({ variant: "error", title: "Organization logo must be 2 MB or smaller." });
                    return;
                  }
                  setUploadingLogo(true);
                  try {
                    await apiClient.app.uploadOrganizationLogo(file);
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    onToast({ variant: "success", title: "Organization logo uploaded." });
                  } catch (err) {
                    onToast({
                      variant: "error",
                      title: err instanceof ApiError ? err.message : "Could not upload organization logo.",
                    });
                  } finally {
                    setUploadingLogo(false);
                  }
                }}
              />
              {canManageOrg && (
                <>
                  <SecondaryButton
                    type="button"
                    className="py-1.5 px-3 text-xs"
                    disabled={uploadingLogo || removingLogo}
                    onClick={() => logoInputRef.current?.click()}
                  >
                    {uploadingLogo ? "Uploading..." : org.logoUrl ? "Replace Logo" : "Upload Logo"}
                  </SecondaryButton>
                  {org.logoUrl && (
                    <SecondaryButton
                      type="button"
                      className="py-1.5 px-3 text-xs text-[#EF4444]"
                      disabled={uploadingLogo || removingLogo}
                      onClick={async () => {
                        setRemovingLogo(true);
                        try {
                          await apiClient.app.deleteOrganizationLogo();
                          await qc.invalidateQueries({ queryKey: ["app"] });
                          onToast({ variant: "success", title: "Organization logo removed." });
                        } catch (err) {
                          onToast({
                            variant: "error",
                            title: err instanceof ApiError ? err.message : "Could not remove logo.",
                          });
                        } finally {
                          setRemovingLogo(false);
                        }
                      }}
                    >
                      {removingLogo ? "Removing..." : "Remove Logo"}
                    </SecondaryButton>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-wider text-[#94A3B8]">
            Predefined Workspace Icons
          </p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {ORG_ICON_OPTIONS.map((opt) => {
              const selected = !org.logoUrl && org.logoIcon === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  disabled={!canManageOrg}
                  onClick={async () => {
                    try {
                      await apiClient.app.updateOrganization({ logoIcon: opt.id });
                      await qc.invalidateQueries({ queryKey: ["app"] });
                      onToast({ variant: "success", title: `Workspace icon set to ${opt.label}.` });
                    } catch (err) {
                      onToast({
                        variant: "error",
                        title: err instanceof ApiError ? err.message : "Could not update icon.",
                      });
                    }
                  }}
                  className={`flex items-center gap-2.5 rounded-xl border p-3 text-left text-xs transition-colors ${
                    selected
                      ? "border-[#007A74] bg-[#007A74]/15 text-[#E8EDF2]"
                      : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]"
                  } disabled:opacity-50`}
                >
                  <OrgIconGlyph iconId={opt.id} className="h-4 w-4 text-[#007A74]" />
                  <span className="truncate">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (section === "workspaces") {
    return (
      <section className="space-y-5 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26313B] pb-4">
          <div>
            <h2 className="text-base font-semibold text-[#E8EDF2]">Workspaces &amp; Organizations</h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Workspaces are only created when explicitly requested. Manage active and archived workspaces below.
            </p>
          </div>
          <PrimaryButton type="button" className="py-2 text-xs" onClick={() => setCreateOpen(true)}>
            <span className="inline-flex items-center gap-1.5">
              <Plus className="h-3.5 w-3.5" /> New Workspace
            </span>
          </PrimaryButton>
        </div>

        <div className="space-y-2.5">
          {allWorkspaces.map((ws) => {
            const isCurrent = ws.id === org.id;
            const isArchived = (ws.status || "ACTIVE").toUpperCase() === "ARCHIVED";
            const wsCanEdit = ["OWNER", "ADMIN"].includes((ws.memberRole || "").toUpperCase());
            const wsIsOwner = (ws.memberRole || "").toUpperCase() === "OWNER";
            return (
              <div
                key={ws.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <OrgBrandDisplay name={ws.name} logoUrl={ws.logoUrl} logoIcon={ws.logoIcon} sizeClass="h-9 w-9 text-xs" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[#E8EDF2]">{ws.name}</p>
                      <StatusBadge status={ws.status || "ACTIVE"} />
                      {isCurrent && (
                        <span className="rounded-full bg-[#007A74]/15 px-2 py-0.5 font-mono text-[10px] text-[#3DDC97]">
                          CURRENT
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                      Role: {ws.memberRole} · Slug: {ws.slug}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {wsCanEdit && !isArchived && (
                    <SecondaryButton
                      type="button"
                      className="py-1.5 px-3 text-xs"
                      onClick={() => {
                        setRenameTarget(ws);
                        setRenameValue(ws.name);
                      }}
                    >
                      Rename
                    </SecondaryButton>
                  )}
                  {isArchived && wsIsOwner && (
                    <SecondaryButton
                      type="button"
                      className="py-1.5 px-3 text-xs text-[#3DDC97]"
                      onClick={async () => {
                        try {
                          await apiClient.app.restoreOrganizationById(ws.id);
                          await refetchWorkspaces();
                          await qc.invalidateQueries({ queryKey: ["app"] });
                          onToast({ variant: "success", title: `Restored ${ws.name}.` });
                        } catch (err) {
                          onToast({
                            variant: "error",
                            title: err instanceof ApiError ? err.message : "Could not restore workspace.",
                          });
                        }
                      }}
                    >
                      <span className="inline-flex items-center gap-1">
                        <ArchiveRestore className="h-3.5 w-3.5" /> Restore
                      </span>
                    </SecondaryButton>
                  )}
                  {!isArchived && !isCurrent && (
                    <PrimaryButton
                      type="button"
                      className="py-1.5 px-3 text-xs"
                      onClick={() => {
                        apiClient.setOrganizationId(ws.id);
                        if (typeof window !== "undefined") {
                          window.sessionStorage.setItem("ratvic_active_org_id", ws.id);
                        }
                        void qc.invalidateQueries({ queryKey: ["app"] });
                        onToast({ variant: "success", title: `Switched to ${ws.name}.` });
                      }}
                    >
                      Switch
                    </PrimaryButton>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <Modal open={createOpen} title="Create New Workspace" onClose={() => setCreateOpen(false)}>
          <div className="space-y-4">
            <TextInput id="ws-create-name" label="Workspace Name *" value={newWsName} onChange={(e) => setNewWsName(e.target.value)} placeholder="e.g. Bharat Forge AP Ops" />
            <TextInput id="ws-create-ind" label="Industry" value={newWsIndustry} onChange={(e) => setNewWsIndustry(e.target.value)} />
            <TextInput id="ws-create-country" label="Country" value={newWsCountry} onChange={(e) => setNewWsCountry(e.target.value)} />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={!newWsName.trim()}
                onClick={async () => {
                  try {
                    const created = await apiClient.app.createOrganization({
                      name: newWsName.trim(),
                      industry: newWsIndustry.trim() || undefined,
                      country: newWsCountry.trim() || undefined,
                    });
                    setNewWsName("");
                    setCreateOpen(false);
                    await refetchWorkspaces();
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    onToast({ variant: "success", title: `Created workspace ${created.name}.` });
                  } catch (err) {
                    onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Could not create workspace." });
                  }
                }}
              >
                Create Workspace
              </PrimaryButton>
            </div>
          </div>
        </Modal>

        <Modal open={renameTarget !== null} title="Rename Workspace" onClose={() => setRenameTarget(null)}>
          <div className="space-y-4">
            <TextInput id="ws-rename-val" label="New Workspace Name *" value={renameValue} onChange={(e) => setRenameValue(e.target.value)} />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setRenameTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={!renameValue.trim()}
                onClick={async () => {
                  if (!renameTarget) return;
                  try {
                    await apiClient.app.updateOrganizationById(renameTarget.id, { name: renameValue.trim() });
                    setRenameTarget(null);
                    await refetchWorkspaces();
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    onToast({ variant: "success", title: "Workspace renamed." });
                  } catch (err) {
                    onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Rename failed." });
                  }
                }}
              >
                Save Name
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      </section>
    );
  }

  if (section === "members") {
    return (
      <section className="space-y-6 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
        <div className="border-b border-[#26313B] pb-4">
          <h2 className="text-base font-semibold text-[#E8EDF2]">Members &amp; Invitations</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Manage team roles, send or resend invitations, and transfer organization ownership.
          </p>
        </div>

        {canManageOrg && (
          <div className="grid gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 sm:grid-cols-3">
            <TextInput id="settings-inv-email" label="Teammate Email" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="controller@company.in" />
            <SelectField id="settings-inv-role" label="Workspace Role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
              <option value="ADMIN">Admin</option>
              <option value="OPERATOR">Operator</option>
              <option value="MEMBER">Member</option>
              <option value="VIEWER">Viewer</option>
            </SelectField>
            <div className="flex items-end">
              <PrimaryButton
                type="button"
                className="w-full py-2 text-xs"
                onClick={async () => {
                  if (!inviteEmail.trim()) {
                    onToast({ variant: "error", title: "Email address is required." });
                    return;
                  }
                  try {
                    const res = await apiClient.app.createInvitation({ email: inviteEmail.trim(), role: inviteRole });
                    setInviteEmail("");
                    setPendingToken(res.acceptToken);
                    await qc.invalidateQueries({ queryKey: ["app", "invitations"] });
                    onToast({ variant: "success", title: "Invitation issued." });
                  } catch (err) {
                    onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Invitation failed." });
                  }
                }}
              >
                Send Invitation
              </PrimaryButton>
            </div>
          </div>
        )}

        {pendingToken && (
          <div className="rounded-xl border border-[#3DDC97]/40 bg-[#3DDC97]/5 p-3.5 text-xs">
            <p className="font-semibold text-[#E8EDF2]">One-Time Invitation Token</p>
            <div className="mt-1.5 flex items-center justify-between gap-2 rounded border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-[11px] text-[#3DDC97]">
              <span className="truncate">{pendingToken}</span>
              <button type="button" onClick={() => void navigator.clipboard?.writeText(pendingToken)} className="shrink-0 text-[#E8EDF2] hover:underline">
                Copy
              </button>
            </div>
          </div>
        )}

        {invitations.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">Invitations</h3>
            <div className="divide-y divide-[#26313B] overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14]">
              {invitations.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-xs">
                  <div>
                    <span className="font-medium text-[#E8EDF2]">{inv.email}</span>
                    <span className="ml-2 font-mono text-[11px] text-[#94A3B8]">{inv.memberRole}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={inv.status} />
                    {canManageOrg && (inv.status === "PENDING" || inv.status === "EXPIRED") && (
                      <SecondaryButton
                        type="button"
                        className="py-1 text-[11px]"
                        onClick={async () => {
                          try {
                            const res = await apiClient.app.resendInvitation(inv.id);
                            setPendingToken(res.acceptToken);
                            await qc.invalidateQueries({ queryKey: ["app", "invitations"] });
                            onToast({ variant: "success", title: `Invitation resent to ${inv.email}.` });
                          } catch (err) {
                            onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Resend failed." });
                          }
                        }}
                      >
                        <span className="inline-flex items-center gap-1">
                          <RefreshCw className="h-3 w-3" /> Resend
                        </span>
                      </SecondaryButton>
                    )}
                    {canManageOrg && inv.status === "PENDING" && (
                      <SecondaryButton
                        type="button"
                        className="py-1 text-[11px] text-[#EF4444]"
                        onClick={async () => {
                          await apiClient.app.revokeInvitation(inv.id);
                          await qc.invalidateQueries({ queryKey: ["app", "invitations"] });
                          onToast({ variant: "success", title: "Invitation revoked." });
                        }}
                      >
                        Revoke
                      </SecondaryButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="divide-y divide-[#26313B] overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14]">
          {members.map((m) => (
            <div key={m.userId} className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-xs">
              <div className="flex min-w-0 items-center gap-3">
                <UserAvatarDisplay fullName={m.fullName} avatarUrl={m.avatarUrl} sizeClass="h-8 w-8 text-[11px]" />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-medium text-[#E8EDF2]">{m.displayName || m.fullName}</p>
                    {m.memberStatus && <StatusBadge status={m.memberStatus} />}
                  </div>
                  <p className="truncate text-[11px] text-[#94A3B8]">{m.email}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isOwner && m.userId !== account?.id && m.memberStatus !== "DEACTIVATED" && (
                  <SecondaryButton
                    type="button"
                    className="py-1 px-2.5 text-[11px]"
                    onClick={() => setTransferTarget(m)}
                  >
                    <span className="inline-flex items-center gap-1">
                      <ArrowRightLeft className="h-3 w-3" /> Make Owner
                    </span>
                  </SecondaryButton>
                )}
                {canManageOrg ? (
                  <>
                    <select
                      aria-label={`Role for ${m.email}`}
                      value={m.memberRole}
                      onChange={async (e) => {
                        try {
                          await apiClient.app.updateMemberRole(m.userId, e.target.value);
                          await qc.invalidateQueries({ queryKey: ["app", "members"] });
                          onToast({ variant: "success", title: `Updated role for ${m.email}.` });
                        } catch (err) {
                          onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Role update failed." });
                        }
                      }}
                      className="rounded border border-[#26313B] bg-[#141A20] px-2.5 py-1 font-mono text-xs text-[#E8EDF2]"
                    >
                      <option value="OWNER">OWNER</option>
                      <option value="ADMIN">ADMIN</option>
                      <option value="OPERATOR">OPERATOR</option>
                      <option value="MEMBER">MEMBER</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setConfirmRemove(m)}
                      aria-label={`Remove ${m.email}`}
                      className="rounded border border-[#26313B] bg-[#141A20] p-1.5 text-[#94A3B8] hover:text-[#EF4444]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                ) : (
                  <span className="font-mono text-[11px] text-[#94A3B8]">{m.memberRole}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <ConfirmationDialog
          open={confirmRemove !== null}
          title="Remove Team Member"
          description={confirmRemove ? `Remove ${confirmRemove.email} from this workspace?` : ""}
          confirmLabel="Remove Member"
          danger
          onConfirm={async () => {
            if (!confirmRemove) return;
            try {
              await apiClient.app.removeMember(confirmRemove.userId);
              setConfirmRemove(null);
              await qc.invalidateQueries({ queryKey: ["app", "members"] });
              onToast({ variant: "success", title: "Member removed." });
            } catch (err) {
              setConfirmRemove(null);
              onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Removal blocked." });
            }
          }}
          onCancel={() => setConfirmRemove(null)}
        />

        <Modal open={transferTarget !== null} title="Transfer Organization Ownership" onClose={() => setTransferTarget(null)}>
          <div className="space-y-4 text-xs text-[#94A3B8]">
            <p>
              Transferring ownership grants <strong className="text-[#E8EDF2]">{transferTarget?.email}</strong> full OWNER control including archival, deletion, and billing changes.
            </p>
            <SelectField
              id="transfer-demote-role"
              label="Your new role after transfer"
              value={demoteToRole}
              onChange={(e) => setDemoteToRole(e.target.value as "ADMIN" | "OPERATOR" | "MEMBER")}
            >
              <option value="ADMIN">ADMIN (Full operational &amp; team admin)</option>
              <option value="OPERATOR">OPERATOR (Workflow &amp; exception operator)</option>
              <option value="MEMBER">MEMBER (Standard workspace access)</option>
            </SelectField>
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setTransferTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                onClick={async () => {
                  if (!transferTarget) return;
                  try {
                    await apiClient.app.transferOwnership(transferTarget.userId, demoteToRole);
                    setTransferTarget(null);
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    onToast({ variant: "success", title: `Ownership transferred to ${transferTarget.fullName}.` });
                  } catch (err) {
                    onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Transfer failed." });
                  }
                }}
              >
                Confirm Transfer
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      </section>
    );
  }

  if (section === "roles") {
    const matrix = [
      { role: "OWNER", perms: "Full control: workspaces, branding, ownership transfer, archive, delete, BYOK, billing & approvals." },
      { role: "ADMIN", perms: "Organization profile, team invitations, roles, AI BYOK credentials, agents & exception approvals." },
      { role: "OPERATOR", perms: "Document uploads, structured reviews, reconciliation runs, and operational workflow execution." },
      { role: "MEMBER", perms: "Upload documents, inspect ledgers, edit personal profile/avatar/sessions." },
      { role: "VIEWER", perms: "Read-only inspection of dashboards, documents, reconciliations, and audit history." },
    ];
    return (
      <section className="space-y-4 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
        <div className="border-b border-[#26313B] pb-4">
          <h2 className="text-base font-semibold text-[#E8EDF2]">Roles &amp; Permissions</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            Your current role in <strong className="text-[#E8EDF2]">{org.name}</strong> is{" "}
            <span className="font-mono text-[#3DDC97]">{roleUpper}</span>.
          </p>
        </div>
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-xl border border-[#26313B] bg-[#0B0F14]">
          {matrix.map((row) => (
            <div key={row.role} className="flex flex-col gap-1 p-4 sm:flex-row sm:items-center sm:justify-between">
              <span className={`font-mono text-xs font-semibold ${row.role === roleUpper ? "text-[#3DDC97]" : "text-[#E8EDF2]"}`}>
                {row.role} {row.role === roleUpper ? "(You)" : ""}
              </span>
              <p className="text-xs text-[#94A3B8] sm:max-w-lg sm:text-right">{row.perms}</p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5 rounded-2xl border border-[#26313B] bg-[#141A20] p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
        <div>
          <h2 className="text-base font-semibold text-[#E8EDF2]">AI Provider Credentials (BYOK)</h2>
          <p className="mt-1 text-xs text-[#94A3B8]">Workspace Owner/Admin only. Plaintext keys are never returned.</p>
        </div>
        <Link to="/integrations" className="text-xs font-medium text-[#007A74] hover:underline">
          Open ERP Connectors →
        </Link>
      </div>
      {canManageOrg ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs text-[#94A3B8]">
              Provider
              <select
                value={provider}
                onChange={(e) => {
                  const next = e.target.value as typeof provider;
                  setProvider(next);
                  if (!model.trim()) {
                    if (next === "OPENAI") setModel("gpt-4o-mini");
                    else if (next === "GEMINI") setModel("gemini-2.5-flash");
                    else if (next === "ANTHROPIC") setModel("claude-sonnet-4-5");
                  }
                }}
                className="mt-1 min-h-10 w-full rounded border border-[#26313B] bg-[#0B0F14] px-3 text-sm text-[#E8EDF2]"
              >
                <option value="">Select provider...</option>
                <option value="OPENAI">OpenAI</option>
                <option value="GEMINI">Gemini</option>
                <option value="ANTHROPIC">Anthropic</option>
              </select>
            </label>
            <TextInput id="byok-model" label="Model ID" value={model} onChange={(e) => setModel(e.target.value)} placeholder="Select provider or enter model ID" />
          </div>
          <TextInput id="byok-key" label="API Key" type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={aiSettings?.configured ? "Enter a new key to rotate" : "Paste provider API key"} />
          <div className="flex flex-wrap gap-2">
            <PrimaryButton type="button" className="py-2 text-xs" disabled={!provider || !apiKey.trim() || savingKey} onClick={async () => {
              if (!provider) return;
              setSavingKey(true);
              try {
                await apiClient.app.saveByok({ provider, model: model.trim() || undefined, apiKey });
                setApiKey("");
                await refetchAiSettings();
                onToast({ variant: "success", title: "Encrypted provider key saved. Verify before use." });
              } catch (err) {
                onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Could not save key." });
              } finally {
                setSavingKey(false);
              }
            }}>
              {savingKey ? "Saving..." : "Save / Update Key"}
            </PrimaryButton>
            <SecondaryButton type="button" className="py-2 text-xs" disabled={!aiSettings?.configured || verifyingKey || aiSettings?.status === "ACTIVE"} onClick={async () => {
              setVerifyingKey(true);
              try {
                await apiClient.app.verifyAiSettings();
                await refetchAiSettings();
                onToast({ variant: "success", title: "Provider key verified and active." });
              } catch (err) {
                await refetchAiSettings();
                onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Verification failed." });
              } finally {
                setVerifyingKey(false);
              }
            }}>
              {verifyingKey ? "Verifying..." : "Verify Key"}
            </SecondaryButton>
            <SecondaryButton type="button" className="py-2 text-xs" disabled={!aiSettings?.configured || removingKey} onClick={async () => {
              setRemovingKey(true);
              try {
                await apiClient.app.deleteAiSettings();
                setApiKey("");
                setProvider("");
                setModel("");
                await refetchAiSettings();
                onToast({ variant: "success", title: "Provider key disconnected." });
              } catch (err) {
                onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Remove failed." });
              } finally {
                setRemovingKey(false);
              }
            }}>
              {removingKey ? "Removing..." : "Remove Key"}
            </SecondaryButton>
          </div>
          <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[#E8EDF2]">Usage Metering</span>
              <button type="button" className="text-[#3DDC97] underline" onClick={() => void refetchAiUsage()}>Refresh</button>
            </div>
            <p className="text-[#94A3B8]">
              State: <span className="font-mono text-[#E8EDF2]">{String(aiSettings?.connectionState || aiSettings?.status || "NOT_CONFIGURED")}</span> · Total Tokens: <span className="font-mono text-[#E8EDF2]">{aiUsage?.totals?.total_tokens ?? 0}</span>
            </p>
          </div>
        </>
      ) : (
        <p className="text-xs text-[#94A3B8]">Only workspace owners or admins can manage AI provider credentials.</p>
      )}
    </section>
  );
}
