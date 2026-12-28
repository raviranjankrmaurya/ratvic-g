// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, UserCheck } from "lucide-react";
import { Drawer, LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, SelectField, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatTimestamp,
  PaginationBar,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

const PAGE_SIZE = 10;

export function UsersPage({ currentUserEmail }: { currentUserEmail: string }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [pendingRoleChange, setPendingRoleChange] = useState<{ id: string; email: string; role: string } | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{ id: string; email: string; accountStatus: string } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: "",
    email: "",
    jobTitle: "",
    role: "MEMBER",
    accountStatus: "ACTIVE",
  });

  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-users"],
    queryFn: apiClient.admin.getUsers,
  });

  const userDetailQuery = useQuery({
    queryKey: ["admin-user-detail", selectedUserId],
    queryFn: () => apiClient.admin.getUserDetail(selectedUserId!),
    enabled: Boolean(selectedUserId),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.admin.createUser(createForm),
    onSuccess: () => {
      setCreateOpen(false);
      setCreateForm({ fullName: "", email: "", jobTitle: "", role: "MEMBER", accountStatus: "ACTIVE" });
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const update = useMutation({
    mutationFn: ({ id, role, accountStatus, reason }: { id: string; role?: string; accountStatus?: string; reason?: string }) =>
      apiClient.admin.updateUserRoleAndStatus(id, { role, accountStatus, ...(reason ? { reason } : {}) }),
    onSuccess: () => {
      setPendingRoleChange(null);
      setPendingStatusChange(null);
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      void qc.invalidateQueries({ queryKey: ["admin-user-detail", selectedUserId] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const filtered = data.filter((u) => {
    const matchRole = roleFilter === "ALL" || u.role === roleFilter;
    const matchStatus = statusFilter === "ALL" || u.accountStatus === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      u.email.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q) ||
      (u.jobTitle || "").toLowerCase().includes(q);
    return matchRole && matchStatus && matchQ;
  });

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Identity & RBAC" title="User Management" />
      <FilterToolbar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(0);
        }}
        searchPlaceholder="Search by name, email, job title..."
        filters={
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter users by role"
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(0);
              }}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
            >
              <option value="ALL">All Roles</option>
              <option value="MEMBER">MEMBER</option>
              <option value="CRM_MANAGER">CRM_MANAGER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
            <select
              aria-label="Filter users by account status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
              <option value="SUSPENDED">SUSPENDED</option>
              <option value="DISABLED">DISABLED</option>
            </select>
          </div>
        }
        rightAction={
          <PrimaryButton onClick={() => setCreateOpen(true)} className="px-3 py-1.5 text-xs">
            <Plus className="h-3.5 w-3.5" /> Provision User
          </PrimaryButton>
        }
      />

      {update.isError && <QueryErrorBanner error={update.error} />}

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <QueryErrorBanner error={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyStateBox title="No matching users found" description="Adjust role or status filters to inspect users." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Identity</th>
                  <th className="px-4 py-3">Verified</th>
                  <th className="px-4 py-3">System Role</th>
                  <th className="px-4 py-3">Account Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  <th className="px-4 py-3 text-right">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26313B]">
                {paged.map((u) => {
                  const isSelf = u.email.toLowerCase() === currentUserEmail.toLowerCase();
                  return (
                    <tr key={u.id} className="hover:bg-[#1B232B]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#E8EDF2]">
                          {u.fullName} {isSelf && <span className="font-mono text-[10px] text-[#3DDC97]">(YOU)</span>}
                          {u.disposableDomainFlagged && (
                            <span className="ml-2 border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-1.5 py-0.5 font-mono text-[10px] text-[#F59E0B]">
                              DISPOSABLE_DOMAIN
                            </span>
                          )}
                        </p>
                        <p className="font-mono text-[11px] text-[#94A3B8]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#94A3B8]">
                        {u.emailVerified ? "VERIFIED" : "UNVERIFIED"}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Role for ${u.email}`}
                          disabled={isSelf || update.isPending}
                          value={u.role}
                          onChange={(e) => setPendingRoleChange({ id: u.id, email: u.email, role: e.target.value })}
                          className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-xs text-[#E8EDF2] disabled:opacity-50"
                        >
                          <option value="MEMBER">MEMBER</option>
                          <option value="CRM_MANAGER">CRM_MANAGER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          aria-label={`Account status for ${u.email}`}
                          disabled={isSelf || update.isPending}
                          value={u.accountStatus}
                          onChange={(e) => setPendingStatusChange({ id: u.id, email: u.email, accountStatus: e.target.value })}
                          className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-xs text-[#E8EDF2] disabled:opacity-50"
                        >
                          <option value="ACTIVE">ACTIVE</option>
                          <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
                          <option value="SUSPENDED">SUSPENDED</option>
                          <option value="DISABLED">DISABLED</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(u.lastLoginAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <SecondaryButton onClick={() => setSelectedUserId(u.id)} className="px-2.5 py-1 text-xs">
                          <UserCheck className="h-3.5 w-3.5" /> Inspect
                        </SecondaryButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar page={page} pageSize={PAGE_SIZE} total={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <Drawer
        open={Boolean(selectedUserId)}
        title={userDetailQuery.data?.user.fullName || "Identity Detail"}
        onClose={() => setSelectedUserId(null)}
      >
        {userDetailQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : userDetailQuery.isError ? (
          <QueryErrorBanner error={userDetailQuery.error} />
        ) : userDetailQuery.data ? (
          <div className="space-y-4 text-xs">
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#E8EDF2]">{userDetailQuery.data.user.email}</span>
                <StatusBadge status={userDetailQuery.data.user.role} />
              </div>
              <p className="text-[#94A3B8]">
                Active Refresh Sessions: <span className="font-mono text-[#3DDC97]">{userDetailQuery.data.activeSessionsCount}</span>
              </p>
              <p className="text-[#94A3B8]">
                Account Status: <StatusBadge status={userDetailQuery.data.user.accountStatus} />
              </p>
            </div>

            <div>
              <h4 className="mb-2 font-mono text-[11px] uppercase text-[#94A3B8]">Organization Memberships</h4>
              {userDetailQuery.data.organizations.length === 0 ? (
                <p className="text-[#94A3B8]">No organization memberships.</p>
              ) : (
                <div className="space-y-2">
                  {userDetailQuery.data.organizations.map((m) => (
                    <div key={m.organizationId} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
                      <span className="text-[#E8EDF2]">{m.organizationName || m.organizationId}</span>
                      <StatusBadge status={m.memberRole} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-mono text-[11px] uppercase text-[#94A3B8]">Recent Auth &amp; Security Events</h4>
              <div className="space-y-2">
                {userDetailQuery.data.auditLogs.slice(0, 12).map((a) => (
                  <div key={a.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[#E8EDF2]">{a.eventType}</span>
                      <StatusBadge status={a.outcome} />
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                      {a.ipAddress || "—"} · {formatTimestamp(a.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={Boolean(pendingRoleChange)}
        danger
        requireReason
        reasonLabel="Role Change Reason"
        title={`Change System Role for ${pendingRoleChange?.email}`}
        description={`Assigning role "${pendingRoleChange?.role}" alters platform RBAC authorization boundaries immediately and revokes active refresh sessions.`}
        confirmLabel="Apply Role Change"
        disabled={update.isPending}
        onCancel={() => { if (!update.isPending) setPendingRoleChange(null); }}
        onConfirm={(reason) => {
          if (pendingRoleChange) {
            update.mutate({ id: pendingRoleChange.id, role: pendingRoleChange.role, reason });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingStatusChange)}
        danger={pendingStatusChange?.accountStatus === "SUSPENDED" || pendingStatusChange?.accountStatus === "DISABLED"}
        title={`Update Account Status for ${pendingStatusChange?.email} → ${pendingStatusChange?.accountStatus}`}
        description={
          pendingStatusChange?.accountStatus === "SUSPENDED" || pendingStatusChange?.accountStatus === "DISABLED"
            ? "Suspending or disabling this account immediately revokes all active sessions and prevents login."
            : "Changing account status alters sign-in access for this user immediately."
        }
        confirmLabel="Confirm Status Change"
        disabled={update.isPending}
        onCancel={() => { if (!update.isPending) setPendingStatusChange(null); }}
        onConfirm={() => {
          if (pendingStatusChange) {
            update.mutate({ id: pendingStatusChange.id, accountStatus: pendingStatusChange.accountStatus });
          }
        }}
      />

      <Modal open={createOpen} title="Provision Platform User" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          {createMutation.isError && <QueryErrorBanner error={createMutation.error} />}
          <TextInput
            id="cu-name"
            label="Full Name *"
            required
            value={createForm.fullName}
            onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
          />
          <TextInput
            id="cu-email"
            label="Permanent Email *"
            type="email"
            required
            value={createForm.email}
            onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
          />
          <TextInput
            id="cu-title"
            label="Job Title"
            value={createForm.jobTitle}
            onChange={(e) => setCreateForm({ ...createForm, jobTitle: e.target.value })}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              id="cu-role"
              label="System Role"
              value={createForm.role}
              onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })}
            >
              <option value="MEMBER">MEMBER</option>
              <option value="CRM_MANAGER">CRM_MANAGER</option>
              <option value="ADMIN">ADMIN</option>
            </SelectField>
            <SelectField
              id="cu-status"
              label="Initial Status"
              value={createForm.accountStatus}
              onChange={(e) => setCreateForm({ ...createForm, accountStatus: e.target.value })}
            >
              <option value="ACTIVE">ACTIVE</option>
              <option value="PENDING_VERIFICATION">PENDING_VERIFICATION</option>
            </SelectField>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 text-xs">
              Cancel
            </SecondaryButton>
            <PrimaryButton type="submit" disabled={createMutation.isPending} className="px-4 py-2 text-xs">
              {createMutation.isPending ? "Creating..." : "Create User"}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
