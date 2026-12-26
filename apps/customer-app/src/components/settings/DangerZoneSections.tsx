// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, ShieldAlert } from "lucide-react";
import { Modal, PrimaryButton, SecondaryButton, TextInput } from "../../../../../packages/ui/src";
import type { OrganizationSummary, UserProfile } from "../../../../../packages/types/src";
import { apiClient, ApiError } from "../../lib/api";

export type DangerSectionId = "archive-workspace" | "delete-organization" | "delete-account";

export function DangerZoneSections({
  section,
  org,
  account,
  onToast,
}: {
  section: DangerSectionId;
  org: OrganizationSummary;
  account: UserProfile | undefined;
  onToast: (t: { variant: "success" | "error"; title: string }) => void;
}) {
  const qc = useQueryClient();
  const isOwner = (org.memberRole || "").toUpperCase() === "OWNER";

  // Archive modal
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [archiveConfirmInput, setArchiveConfirmInput] = useState("");

  // Org deletion modal
  const [deleteOrgOpen, setDeleteOrgOpen] = useState(false);
  const [orgConfirmName, setOrgConfirmName] = useState("");
  const [orgPassword, setOrgPassword] = useState("");
  const [orgSecondConfirm, setOrgSecondConfirm] = useState(false);
  const [deletingOrg, setDeletingOrg] = useState(false);

  // Account deletion modal
  const [deleteAcctOpen, setDeleteAcctOpen] = useState(false);
  const [acctEmailConfirm, setAcctEmailConfirm] = useState("");
  const [acctPassword, setAcctPassword] = useState("");
  const [acctAckRetention, setAcctAckRetention] = useState(false);
  const [deletingAcct, setDeletingAcct] = useState(false);

  const { data: orgPreview } = useQuery({
    queryKey: ["app", "organization-deletion-preview", org.id],
    queryFn: () => apiClient.app.getOrganizationDeletionPreview(org.id),
    enabled: section === "delete-organization" && isOwner,
  });

  const { data: acctPreview } = useQuery({
    queryKey: ["auth", "account-deletion-preview"],
    queryFn: apiClient.getAccountDeletionPreview,
    enabled: section === "delete-account",
  });

  if (section === "archive-workspace") {
    return (
      <section className="space-y-4 rounded-2xl border border-[#EF4444]/40 bg-[#141A20] p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#EF4444]">Archive Workspace</h2>
        <p className="text-xs leading-relaxed text-[#94A3B8]">
          Archiving hides <strong className="text-[#E8EDF2]">{org.name}</strong> from active workspace switchers and pauses automation access while preserving all documents, reconciliations, and audit history. Owners can restore an archived workspace anytime from Workspaces settings.
        </p>
        {isOwner ? (
          <SecondaryButton
            type="button"
            className="border-[#EF4444]/50 py-2 text-xs text-[#EF4444]"
            onClick={() => {
              setArchiveConfirmInput("");
              setArchiveModalOpen(true);
            }}
          >
            Archive Workspace
          </SecondaryButton>
        ) : (
          <p className="text-xs text-[#94A3B8]">Only an organization OWNER can archive this workspace.</p>
        )}

        <Modal open={archiveModalOpen} title="Confirm Workspace Archival" onClose={() => setArchiveModalOpen(false)}>
          <div className="space-y-4 text-xs text-[#94A3B8]">
            <p>
              Type the exact workspace name <strong className="text-[#E8EDF2]">{org.name}</strong> to archive this organization.
            </p>
            <TextInput
              id="archive-confirm-name"
              label="Workspace Name Confirmation"
              value={archiveConfirmInput}
              onChange={(e) => setArchiveConfirmInput(e.target.value)}
              placeholder={org.name}
            />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setArchiveModalOpen(false)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={archiveConfirmInput.trim() !== org.name.trim()}
                onClick={async () => {
                  try {
                    await apiClient.app.archiveOrganization(archiveConfirmInput.trim());
                    setArchiveModalOpen(false);
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    onToast({ variant: "success", title: "Workspace archived." });
                  } catch (err) {
                    onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Archive failed." });
                  }
                }}
              >
                Confirm Archive
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      </section>
    );
  }

  if (section === "delete-organization") {
    return (
      <section className="space-y-5 rounded-2xl border border-[#EF4444]/50 bg-[#141A20] p-5 sm:p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
          <div>
            <h2 className="text-base font-semibold text-[#EF4444]">Delete Organization</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              Permanently closes <strong className="text-[#E8EDF2]">{org.name}</strong>, disconnects ERP/AI integrations, revokes pending invitations, and removes member access. Legal &amp; financial audit records remain preserved safely per compliance retention policy.
            </p>
          </div>
        </div>

        {!isOwner ? (
          <p className="text-xs text-[#94A3B8]">Only the organization OWNER can delete this organization.</p>
        ) : orgPreview ? (
          <>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 text-xs sm:grid-cols-3">
              <div><p className="text-[#94A3B8]">Members</p><p className="font-mono text-sm text-[#E8EDF2]">{orgPreview.memberCount}</p></div>
              <div><p className="text-[#94A3B8]">Documents</p><p className="font-mono text-sm text-[#E8EDF2]">{orgPreview.documentCount}</p></div>
              <div><p className="text-[#94A3B8]">Reconciliations</p><p className="font-mono text-sm text-[#E8EDF2]">{orgPreview.reconciliationCount}</p></div>
              <div><p className="text-[#94A3B8]">Invoices</p><p className="font-mono text-sm text-[#E8EDF2]">{orgPreview.invoiceCount}</p></div>
              <div><p className="text-[#94A3B8]">Integrations</p><p className="font-mono text-sm text-[#E8EDF2]">{orgPreview.integrationCount}</p></div>
              <div><p className="text-[#94A3B8]">Audit Logs</p><p className="font-mono text-sm text-[#E8EDF2]">{orgPreview.auditLogCount}</p></div>
            </div>
            <ul className="list-disc space-y-1.5 pl-5 text-xs text-[#94A3B8]">
              {(orgPreview.consequences || []).map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <SecondaryButton
              type="button"
              className="border-[#EF4444]/60 py-2 text-xs text-[#EF4444]"
              onClick={() => {
                setOrgConfirmName("");
                setOrgPassword("");
                setOrgSecondConfirm(false);
                setDeleteOrgOpen(true);
              }}
            >
              Close &amp; Delete {org.name}
            </SecondaryButton>
          </>
        ) : (
          <p className="text-xs text-[#94A3B8]">Loading organization dependency summary...</p>
        )}

        <Modal open={deleteOrgOpen} title={`Delete Organization: ${org.name}`} onClose={() => setDeleteOrgOpen(false)}>
          <div className="space-y-4 text-xs text-[#94A3B8]">
            <p className="text-[#EF4444]">
              This closes <strong>{org.name}</strong> permanently across all {orgPreview?.memberCount ?? 1} member(s).
            </p>
            <TextInput
              id="delete-org-confirm-name"
              label={`Type "${org.name}" to confirm *`}
              value={orgConfirmName}
              onChange={(e) => setOrgConfirmName(e.target.value)}
              placeholder={org.name}
            />
            {orgPreview?.hasPassword && (
              <TextInput
                id="delete-org-password"
                label="Verify Current Password *"
                type="password"
                value={orgPassword}
                onChange={(e) => setOrgPassword(e.target.value)}
              />
            )}
            <label className="flex items-start gap-2.5 text-xs text-[#E8EDF2]">
              <input
                type="checkbox"
                checked={orgSecondConfirm}
                onChange={(e) => setOrgSecondConfirm(e.target.checked)}
                className="mt-0.5 rounded border-[#26313B]"
              />
              <span>
                I understand active integrations will be scrubbed and all members will lose access while statutory financial audit logs remain retained.
              </span>
            </label>
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setDeleteOrgOpen(false)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={deletingOrg || orgConfirmName.trim() !== org.name.trim() || !orgSecondConfirm}
                onClick={async () => {
                  setDeletingOrg(true);
                  try {
                    await apiClient.app.deleteOrganization(
                      {
                        confirmationName: orgConfirmName.trim(),
                        secondConfirmation: orgSecondConfirm,
                        currentPassword: orgPassword || undefined,
                      },
                      org.id
                    );
                    setDeleteOrgOpen(false);
                    if (typeof window !== "undefined") {
                      window.sessionStorage.removeItem("ratvic_active_org_id");
                    }
                    apiClient.setOrganizationId(null);
                    await qc.invalidateQueries({ queryKey: ["app"] });
                    onToast({ variant: "success", title: `${org.name} closed.` });
                  } catch (err) {
                    onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Deletion failed." });
                  } finally {
                    setDeletingOrg(false);
                  }
                }}
              >
                {deletingOrg ? "Closing..." : "Confirm Organization Deletion"}
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      </section>
    );
  }

  return (
    <section className="space-y-5 rounded-2xl border border-[#EF4444]/50 bg-[#141A20] p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
        <div>
          <h2 className="text-base font-semibold text-[#EF4444]">Delete Personal Account</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
            Schedules your RATVIC personal identity for deletion with a 30-day recovery window. Shared organization documents, invoices, and reconciliation records remain intact.
          </p>
        </div>
      </div>

      {acctPreview && (
        <div className="space-y-4">
          {(acctPreview.blockingOwnedOrganizations || []).length > 0 && (
            <div className="rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4 text-xs space-y-1.5">
              <p className="font-semibold text-[#F59E0B]">Action Required Before Account Deletion</p>
              <p className="text-[#E8EDF2]">
                You are the sole OWNER of:{" "}
                {(acctPreview.blockingOwnedOrganizations || []).map((o) => `${o.name} (${o.status})`).join(", ")}.
                Transfer ownership to another active member or close those organizations first.
              </p>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 text-xs">
            <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 space-y-1.5">
              <p className="font-semibold text-[#E8EDF2]">What will be deleted / revoked</p>
              <ul className="list-disc space-y-1 pl-4 text-[#94A3B8]">
                {(acctPreview.willBeRemoved || []).map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
            <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-4 space-y-1.5">
              <p className="font-semibold text-[#E8EDF2]">What remains retained for legal &amp; team integrity</p>
              <ul className="list-disc space-y-1 pl-4 text-[#94A3B8]">
                {(acctPreview.retainedForCompliance || []).map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>

          <SecondaryButton
            type="button"
            disabled={!acctPreview.canProceedNow}
            className="border-[#EF4444]/60 py-2 text-xs text-[#EF4444] disabled:opacity-50"
            onClick={() => {
              setAcctEmailConfirm("");
              setAcctPassword("");
              setAcctAckRetention(false);
              setDeleteAcctOpen(true);
            }}
          >
            Request Personal Account Deletion
          </SecondaryButton>
        </div>
      )}

      <Modal open={deleteAcctOpen} title="Request Personal Account Deletion" onClose={() => setDeleteAcctOpen(false)}>
        <div className="space-y-4 text-xs text-[#94A3B8]">
          <p>
            Type your exact sign-in email <strong className="text-[#E8EDF2]">{account?.email}</strong> to schedule deletion (30-day grace period).
          </p>
          <TextInput
            id="delete-acct-email"
            label="Confirm Login Email *"
            value={acctEmailConfirm}
            onChange={(e) => setAcctEmailConfirm(e.target.value)}
            placeholder={account?.email || ""}
          />
          {acctPreview?.hasPassword && (
            <TextInput
              id="delete-acct-password"
              label="Current Password *"
              type="password"
              value={acctPassword}
              onChange={(e) => setAcctPassword(e.target.value)}
            />
          )}
          <label className="flex items-start gap-2.5 text-xs text-[#E8EDF2]">
            <input
              type="checkbox"
              checked={acctAckRetention}
              onChange={(e) => setAcctAckRetention(e.target.checked)}
              className="mt-0.5 rounded border-[#26313B]"
            />
            <span>
              I understand all personal sessions and OAuth links will be revoked immediately, while shared organization records remain preserved.
            </span>
          </label>
          <div className="flex justify-end gap-2">
            <SecondaryButton type="button" onClick={() => setDeleteAcctOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton
              type="button"
              disabled={
                deletingAcct ||
                !acctAckRetention ||
                acctEmailConfirm.trim().toLowerCase() !== (account?.email || "").toLowerCase()
              }
              onClick={async () => {
                setDeletingAcct(true);
                try {
                  await apiClient.deleteAccount({
                    confirmationEmail: acctEmailConfirm.trim(),
                    acknowledgeRetention: acctAckRetention,
                    currentPassword: acctPassword || undefined,
                  });
                  setDeleteAcctOpen(false);
                  apiClient.setOrganizationId(null);
                  await qc.invalidateQueries({ queryKey: ["auth", "me"] });
                } catch (err) {
                  onToast({ variant: "error", title: err instanceof ApiError ? err.message : "Deletion request failed." });
                } finally {
                  setDeletingAcct(false);
                }
              }}
            >
              {deletingAcct ? "Scheduling..." : "Confirm Account Deletion"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>
    </section>
  );
}
