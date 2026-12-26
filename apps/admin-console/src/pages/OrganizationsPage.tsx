// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Plus } from "lucide-react";
import { Drawer, LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, Tabs, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { AdminOrganizationSummary } from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatMoney,
  formatTimestamp,
  PaginationBar,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

const PAGE_SIZE = 10;

export function OrganizationsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [page, setPage] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState("overview");
  const [confirmSuspend, setConfirmSuspend] = useState<AdminOrganizationSummary | null>(null);
  const [duplicatesOpen, setDuplicatesOpen] = useState(false);
  const [cleanupPhrase, setCleanupPhrase] = useState("");
  const [cleanupPreviewResult, setCleanupPreviewResult] = useState<{
    dryRun: boolean;
    processedCount: number;
    archivedCount: number;
  } | null>(null);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    industry: "Enterprise Operations",
    companySize: "201-500",
    country: "India",
    website: "",
    primaryContact: "",
    businessEmail: "",
  });

  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-organizations"],
    queryFn: apiClient.admin.getOrganizations,
  });

  const detailQuery = useQuery({
    queryKey: ["admin-organization-detail", selectedId],
    queryFn: () => apiClient.admin.getOrganizationDetail(selectedId!),
    enabled: Boolean(selectedId),
  });

  const duplicatesQuery = useQuery({
    queryKey: ["admin-organization-duplicates"],
    queryFn: apiClient.admin.getDuplicateOrganizations,
    enabled: duplicatesOpen,
  });

  const createOrg = useMutation({
    mutationFn: () => apiClient.admin.createOrganization(form),
    onSuccess: () => {
      setCreateOpen(false);
      setForm({
        name: "",
        slug: "",
        industry: "Enterprise Operations",
        companySize: "201-500",
        country: "India",
        website: "",
        primaryContact: "",
        businessEmail: "",
      });
      void qc.invalidateQueries({ queryKey: ["admin-organizations"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, nextStatus }: { id: string; nextStatus: string }) =>
      apiClient.admin.updateOrganization(id, { status: nextStatus }),
    onSuccess: () => {
      setConfirmSuspend(null);
      void qc.invalidateQueries({ queryKey: ["admin-organizations"] });
      void qc.invalidateQueries({ queryKey: ["admin-organization-detail", selectedId] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const filtered = data.filter((org) => {
    const matchesStatus = statusFilter === "ALL" || (org.status || "ACTIVE") === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      org.name.toLowerCase().includes(q) ||
      org.slug.toLowerCase().includes(q) ||
      (org.industry || "").toLowerCase().includes(q) ||
      (org.country || "").toLowerCase().includes(q);
    return matchesStatus && matchesQ;
  });

  const paged = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Tenant Registry" title="Organizations" />
      <FilterToolbar
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(0);
        }}
        searchPlaceholder="Search organization, slug, industry, country..."
        filters={
          <select
            aria-label="Filter organizations by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
        }
        rightAction={
          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={() => setDuplicatesOpen(true)} className="px-3 py-2 text-xs">
              Review Duplicates
            </SecondaryButton>
            <PrimaryButton onClick={() => setCreateOpen(true)} className="px-3.5 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" /> Provision Organization
            </PrimaryButton>
          </div>
        }
      />

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <QueryErrorBanner error={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyStateBox
          title="No organizations match your filter"
          description="Provision a new customer organization or clear your active search filters."
          action={<SecondaryButton onClick={() => { setSearch(""); setStatusFilter("ALL"); }}>Reset Filters</SecondaryButton>}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
                <tr>
                  <th className="px-4 py-3">Organization</th>
                  <th className="px-4 py-3">Industry / Country</th>
                  <th className="px-4 py-3">Members</th>
                  <th className="px-4 py-3">Agents / ERP</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#26313B]">
                {paged.map((o) => {
                  const orgStatus = o.status || "ACTIVE";
                  return (
                    <tr key={o.id} className="hover:bg-[#1B232B]">
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#E8EDF2]">{o.name}</p>
                        <p className="font-mono text-[11px] text-[#94A3B8]">{o.slug}</p>
                      </td>
                      <td className="px-4 py-3 text-[#94A3B8]">
                        {o.industry || "—"} · {o.country || "—"} ({o.companySize || "—"})
                      </td>
                      <td className="px-4 py-3 font-mono text-[#E8EDF2]">{o.memberCount}</td>
                      <td className="px-4 py-3 font-mono text-[#94A3B8]">
                        {o.agentCount ?? 0} agents · {o.integrationCount ?? 0} ERP
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={orgStatus} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-2">
                          <SecondaryButton
                            onClick={() => {
                              setSelectedId(o.id);
                              setDetailTab("overview");
                            }}
                            className="px-2.5 py-1 text-xs"
                          >
                            <Building2 className="h-3.5 w-3.5" /> Inspect
                          </SecondaryButton>
                          <SecondaryButton
                            onClick={() => setConfirmSuspend(o)}
                            className="px-2.5 py-1 text-xs"
                          >
                            {orgStatus === "ACTIVE" ? "Suspend" : "Reactivate"}
                          </SecondaryButton>
                        </div>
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

      {/* Create Organization Modal */}
      <Modal open={createOpen} title="Provision Customer Organization" onClose={() => setCreateOpen(false)}>
        <div className="space-y-3">
          {createOrg.isError && <QueryErrorBanner error={createOrg.error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              id="org-name"
              label="Organization Name *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Acme Heavy Industries"
            />
            <TextInput
              id="org-slug"
              label="Custom Slug (optional)"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="acme-heavy"
            />
            <TextInput
              id="org-ind"
              label="Industry"
              value={form.industry}
              onChange={(e) => setForm({ ...form, industry: e.target.value })}
            />
            <TextInput
              id="org-country"
              label="Country"
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
            />
            <TextInput
              id="org-contact"
              label="Primary Contact"
              value={form.primaryContact}
              onChange={(e) => setForm({ ...form, primaryContact: e.target.value })}
            />
            <TextInput
              id="org-email"
              label="Business Email"
              value={form.businessEmail}
              onChange={(e) => setForm({ ...form, businessEmail: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton disabled={!form.name.trim() || createOrg.isPending} onClick={() => createOrg.mutate()}>
              {createOrg.isPending ? "Provisioning..." : "Create Tenant Workspace"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>

      {/* Organization 10-Tab Workspace Drawer */}
      <Drawer
        open={Boolean(selectedId)}
        title={detailQuery.data?.organization.name || "Organization Workspace"}
        onClose={() => setSelectedId(null)}
      >
        {detailQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : detailQuery.isError ? (
          <QueryErrorBanner error={detailQuery.error} onRetry={() => void detailQuery.refetch()} />
        ) : detailQuery.data ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
              <div>
                <p className="font-mono text-xs text-[#E8EDF2]">{detailQuery.data.organization.slug}</p>
                <p className="text-[11px] text-[#94A3B8]">
                  {detailQuery.data.organization.industry || "—"} · {detailQuery.data.organization.country || "—"}
                </p>
              </div>
              <StatusBadge status={detailQuery.data.organization.status || "ACTIVE"} />
            </div>

            <Tabs
              activeId={detailTab}
              onChange={setDetailTab}
              items={[
                { id: "overview", label: "Overview" },
                { id: "members", label: `Members (${detailQuery.data.members.length})` },
                { id: "agents", label: `Agents (${detailQuery.data.agents.length})` },
                { id: "integrations", label: `ERP (${detailQuery.data.integrations.length})` },
                { id: "billing", label: `Billing (${detailQuery.data.billing.length})` },
                { id: "projects", label: `Projects (${detailQuery.data.projects.length})` },
                { id: "tickets", label: `Tickets (${detailQuery.data.tickets.length})` },
                { id: "docs", label: `Docs (${detailQuery.data.documentsCount})` },
                { id: "audit", label: `Audit (${detailQuery.data.auditLogs.length})` },
              ]}
            />

            {detailTab === "overview" && (
              <div className="space-y-2 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs">
                <p className="text-[#94A3B8]">
                  Primary Contact: <span className="text-[#E8EDF2]">{detailQuery.data.organization.primaryContact || "—"}</span>
                </p>
                <p className="text-[#94A3B8]">
                  Business Email: <span className="font-mono text-[#E8EDF2]">{detailQuery.data.organization.businessEmail || "—"}</span>
                </p>
                <p className="text-[#94A3B8]">
                  Products Linked: <span className="font-mono text-[#E8EDF2]">{detailQuery.data.products.length}</span>
                </p>
                <p className="text-[#94A3B8]">
                  Created: <span className="font-mono text-[#E8EDF2]">{formatTimestamp(detailQuery.data.organization.createdAt)}</span>
                </p>
              </div>
            )}

            {detailTab === "members" && (
              <div className="space-y-2">
                {detailQuery.data.members.map((m) => (
                  <div key={m.userId} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{m.fullName || m.email || m.userId}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">{m.email}</p>
                    </div>
                    <div className="flex gap-2">
                      <StatusBadge status={m.memberRole} />
                      <StatusBadge status={m.accountStatus} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {detailTab === "agents" && (
              <div className="space-y-2">
                {detailQuery.data.agents.map((a) => (
                  <div key={a.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-[#E8EDF2]">{a.name}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">{a.purpose}</p>
                  </div>
                ))}
              </div>
            )}

            {detailTab === "integrations" && (
              <div className="space-y-2">
                {detailQuery.data.integrations.map((i) => (
                  <div key={i.id} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{i.provider}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">{i.endpointUrl || i.category}</p>
                    </div>
                    <StatusBadge status={i.status} />
                  </div>
                ))}
              </div>
            )}

            {detailTab === "billing" && (
              <div className="space-y-2">
                {detailQuery.data.billing.map((b) => (
                  <div key={b.id} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{b.planTier}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">{formatMoney(b.monthlyUsd, b.currency || "USD")}/mo · {b.seatLimit} seats</p>
                    </div>
                    <StatusBadge status={b.billingStatus} />
                  </div>
                ))}
              </div>
            )}

            {detailTab === "projects" && (
              <div className="space-y-2">
                {detailQuery.data.projects.map((p) => (
                  <div key={p.id} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{p.name}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">{p.phase} · {p.ownerEmail}</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                ))}
              </div>
            )}

            {detailTab === "tickets" && (
              <div className="space-y-2">
                {detailQuery.data.tickets.map((t) => (
                  <div key={t.id} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{t.subject}</p>
                      <p className="font-mono text-[11px] text-[#94A3B8]">{t.ticketCode || t.id.slice(0, 8)} · {t.requesterEmail}</p>
                    </div>
                    <StatusBadge status={t.status} />
                  </div>
                ))}
              </div>
            )}

            {detailTab === "docs" && (
              <div className="space-y-2">
                {detailQuery.data.documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div>
                      <p className="font-medium text-[#E8EDF2]">{d.documentType} #{d.documentNumber}</p>
                      <p className="text-[11px] text-[#94A3B8]">{d.vendorName}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[#E8EDF2]">{formatMoney(d.totalAmount, d.currency)}</p>
                      <StatusBadge status={d.extractionStatus} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {detailTab === "audit" && (
              <div className="space-y-2">
                {detailQuery.data.auditLogs.slice(0, 20).map((a) => (
                  <div key={a.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[#E8EDF2]">{a.eventType}</span>
                      <StatusBadge status={a.outcome} />
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(a.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : null}
      </Drawer>

      <ConfirmDialog
        open={Boolean(confirmSuspend)}
        danger={(confirmSuspend?.status || "ACTIVE") === "ACTIVE"}
        title={
          (confirmSuspend?.status || "ACTIVE") === "ACTIVE"
            ? `Suspend Organization: ${confirmSuspend?.name}`
            : `Reactivate Organization: ${confirmSuspend?.name}`
        }
        description={
          (confirmSuspend?.status || "ACTIVE") === "ACTIVE"
            ? "Suspending this organization immediately blocks its AI agents from executing automated tool calls until reactivated."
            : "Reactivating restores workspace AI agent execution permissions."
        }
        confirmLabel={(confirmSuspend?.status || "ACTIVE") === "ACTIVE" ? "Suspend Tenant" : "Reactivate Tenant"}
        onCancel={() => setConfirmSuspend(null)}
        onConfirm={() => {
          if (confirmSuspend) {
            toggleStatus.mutate({
              id: confirmSuspend.id,
              nextStatus: (confirmSuspend.status || "ACTIVE") === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
            });
          }
        }}
      />
      <Modal open={duplicatesOpen} title="Duplicate Organization Review & Safe Cleanup" onClose={() => { setDuplicatesOpen(false); setCleanupPreviewResult(null); setCleanupPhrase(""); }}>
        {duplicatesQuery.isLoading ? (
          <LoadingSkeleton rows={4} />
        ) : duplicatesQuery.isError ? (
          <QueryErrorBanner error={duplicatesQuery.error} />
        ) : duplicatesQuery.data ? (
          <div className="space-y-3 text-xs">
            <p className="text-[#94A3B8]">
              Scanned {duplicatesQuery.data.totalOrganizationsScanned} organizations. Detected{" "}
              <span className="font-mono text-[#E8EDF2]">{duplicatesQuery.data.duplicateClusterCount}</span> duplicate cluster(s).{" "}
              {duplicatesQuery.data.policyNote}
            </p>
            {cleanupPreviewResult && (
              <div className="rounded-xl border border-[#3DDC97]/40 bg-[#3DDC97]/10 p-3 text-[#E8EDF2]">
                {cleanupPreviewResult.dryRun
                  ? `Dry-run validated ${cleanupPreviewResult.processedCount} empty duplicate organization(s) safe to archive.`
                  : `Archived ${cleanupPreviewResult.archivedCount} verified empty duplicate organization(s). Non-empty organizations remain untouched.`}
              </div>
            )}
            {duplicatesQuery.data.clusters.length === 0 ? (
              <EmptyStateBox title="No duplicate organization clusters found" description="Normalized names and GSTIN values are unique." />
            ) : (
              duplicatesQuery.data.clusters.map((cluster) => {
                const emptyDuplicateIds = cluster.organizations
                  .filter((o) => !o.canonical && o.safeToArchiveEmptyDuplicate && o.status !== "ARCHIVED")
                  .map((o) => o.id);
                return (
                  <div key={`${cluster.matchType}-${cluster.matchKey}`} className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 space-y-2">
                    <p className="font-mono text-[11px] text-[#F59E0B]">
                      {cluster.matchType} · {cluster.matchKey} ({cluster.count} orgs)
                    </p>
                    {cluster.organizations.map((org) => (
                      <div key={org.id} className="flex flex-wrap items-center justify-between gap-2 text-[#E8EDF2]">
                        <span>
                          {org.name} ({org.slug}){org.canonical ? " · CANONICAL" : ""}
                        </span>
                        <span className="font-mono text-[11px] text-[#94A3B8]">
                          Members: {org.memberCount} · Docs: {org.documentCount ?? 0} · Recon: {org.reconciliationCount ?? 0} · {org.status}
                        </span>
                      </div>
                    ))}
                    {emptyDuplicateIds.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-[#26313B] pt-2">
                        <SecondaryButton
                          type="button"
                          className="py-1 text-[11px]"
                          onClick={async () => {
                            const res = await apiClient.admin.cleanupDuplicateOrganizations({
                              organizationIds: emptyDuplicateIds,
                              dryRun: true,
                            });
                            setCleanupPreviewResult(res);
                          }}
                        >
                          Dry-Run Empty Cleanup ({emptyDuplicateIds.length})
                        </SecondaryButton>
                        <TextInput
                          id={`cleanup-phrase-${cluster.matchKey}`}
                          label=""
                          placeholder="Type ARCHIVE_EMPTY_DUPLICATES"
                          value={cleanupPhrase}
                          onChange={(e) => setCleanupPhrase(e.target.value)}
                          className="max-w-[210px] text-[11px]"
                        />
                        <PrimaryButton
                          type="button"
                          className="py-1 text-[11px]"
                          disabled={cleanupPhrase.trim() !== "ARCHIVE_EMPTY_DUPLICATES"}
                          onClick={async () => {
                            const res = await apiClient.admin.cleanupDuplicateOrganizations({
                              organizationIds: emptyDuplicateIds,
                              dryRun: false,
                              confirmationPhrase: cleanupPhrase.trim(),
                            });
                            setCleanupPreviewResult(res);
                            setCleanupPhrase("");
                            await qc.invalidateQueries({ queryKey: ["admin-organization-duplicates"] });
                            await qc.invalidateQueries({ queryKey: ["admin-organizations"] });
                          }}
                        >
                          Archive Empty Duplicates
                        </PrimaryButton>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
