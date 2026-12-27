// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, Plus } from "lucide-react";
import { Drawer, LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { PlatformProductItem } from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatMoney,
  formatTimestamp,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

export function ProductsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<PlatformProductItem | null>(null);
  const [pendingArchive, setPendingArchive] = useState<{ id: string; name: string } | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editVersion, setEditVersion] = useState("");
  const [editReason, setEditReason] = useState("");
  const [form, setForm] = useState({
    code: "",
    name: "",
    category: "Financial Automation",
    version: "1.0.0",
    releaseStatus: "GA",
    defaultMonthlyUsd: "1500",
    currency: "USD",
    description: "",
  });

  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-products"],
    queryFn: apiClient.admin.getProducts,
  });

  const create = useMutation({
    mutationFn: () =>
      apiClient.admin.createProduct({
        ...form,
        defaultMonthlyUsd: Number(form.defaultMonthlyUsd || "1500"),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setForm({
        code: "",
        name: "",
        category: "Financial Automation",
        version: "1.0.0",
        releaseStatus: "GA",
        defaultMonthlyUsd: "1500",
        currency: "USD",
        description: "",
      });
      void qc.invalidateQueries({ queryKey: ["admin-products"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const updateProduct = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => apiClient.admin.updateProduct(id, body),
    onSuccess: () => {
      setSelected(null);
      setPendingArchive(null);
      setEditReason("");
      void qc.invalidateQueries({ queryKey: ["admin-products"] });
    },
  });

  const filtered = data.filter((p) => {
    const matchStatus = statusFilter === "ALL" || p.releaseStatus === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      p.code.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Platform Catalog" title="Products & SKUs" />
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search product code, module name, category..."
        filters={
          <select
            aria-label="Filter products by lifecycle stage"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
          >
            <option value="ALL">All Lifecycle Stages</option>
            <option value="GA">GA</option>
            <option value="BETA">BETA</option>
            <option value="DEVELOPMENT">DEVELOPMENT</option>
            <option value="DEPRECATED">DEPRECATED (Archived)</option>
          </select>
        }
        rightAction={
          <PrimaryButton onClick={() => setCreateOpen(true)} className="px-3.5 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" /> Add Product SKU
          </PrimaryButton>
        }
      />

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : isError ? (
        <QueryErrorBanner error={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyStateBox title="No platform products match filter" description="Register a new product SKU or adjust lifecycle filter." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => (
            <div key={p.id} className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="font-mono text-xs text-[#3DDC97]">{p.code}</span>
                  <StatusBadge status={p.releaseStatus} />
                </div>
                <p className="mt-2 font-medium text-[#E8EDF2]">{p.name}</p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  {p.category} · v{p.version}
                </p>
                {p.description && <p className="mt-2 text-xs text-[#94A3B8]">{p.description}</p>}
              </div>

              <div className="mt-4 space-y-3 border-t border-[#26313B] pt-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-[#E8EDF2]">
                    {formatMoney(p.defaultMonthlyUsd, p.currency || "USD")}/mo
                  </span>
                  <span className="font-mono text-[11px] text-[#94A3B8]">
                    {p.linkedSubscriptionsCount ?? 0} subscriptions
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <SecondaryButton
                    onClick={() => {
                      setSelected(p);
                      setEditPrice(String(p.defaultMonthlyUsd));
                      setEditVersion(p.version);
                      setEditReason("");
                    }}
                    className="w-full py-1.5 text-xs"
                  >
                    <Package className="h-3.5 w-3.5" /> Configure &amp; History
                  </SecondaryButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} title="Register Platform Product SKU" onClose={() => setCreateOpen(false)}>
        <div className="space-y-3">
          {create.isError && <QueryErrorBanner error={create.error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="prod-code" label="SKU Code *" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ratvic-compliance-v2" />
            <TextInput id="prod-name" label="Product Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextInput id="prod-cat" label="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            <TextInput id="prod-ver" label="Version" value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} />
            <TextInput id="prod-usd" label="Monthly Price" type="number" value={form.defaultMonthlyUsd} onChange={(e) => setForm({ ...form, defaultMonthlyUsd: e.target.value })} />
            <div>
              <label htmlFor="prod-curr" className="block text-xs font-medium text-[#E8EDF2]">Currency</label>
              <select
                id="prod-curr"
                value={form.currency}
                onChange={(e) => setForm({ ...form, currency: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="USD">USD</option>
                <option value="INR">INR</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
            <div>
              <label htmlFor="prod-rel" className="block text-xs font-medium text-[#E8EDF2]">Release Lifecycle</label>
              <select
                id="prod-rel"
                value={form.releaseStatus}
                onChange={(e) => setForm({ ...form, releaseStatus: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="DEVELOPMENT">DEVELOPMENT</option>
                <option value="BETA">BETA</option>
                <option value="GA">GA</option>
              </select>
            </div>
          </div>
          <TextInput
            id="prod-desc"
            label="Product Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Deterministic reconciliation & governed agent module..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton disabled={!form.code.trim() || !form.name.trim() || create.isPending} onClick={() => create.mutate()}>
              {create.isPending ? "Saving..." : "Create Product"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>

      <Drawer open={Boolean(selected)} title={selected ? `${selected.name} (${selected.code})` : ""} onClose={() => setSelected(null)}>
        {selected && (
          <div className="space-y-5 text-xs">
            {updateProduct.isError && <QueryErrorBanner error={updateProduct.error} />}
            <div className="space-y-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#3DDC97]">Pricing &amp; Release Control</span>
                <StatusBadge status={selected.releaseStatus} />
              </div>
              <TextInput id="edit-ver" label="Version" value={editVersion} onChange={(e) => setEditVersion(e.target.value)} />
              <TextInput id="edit-price" label="Monthly List Price" type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} />
              <TextInput id="edit-reason" label="Change Note" value={editReason} onChange={(e) => setEditReason(e.target.value)} placeholder="Annual SKU revision..." />
              <div className="flex flex-wrap gap-2 pt-1">
                <PrimaryButton
                  disabled={updateProduct.isPending}
                  onClick={() =>
                    updateProduct.mutate({
                      id: selected.id,
                      body: {
                        version: editVersion,
                        defaultMonthlyUsd: Number(editPrice),
                        reason: editReason || "Updated via Products Console",
                      },
                    })
                  }
                  className="px-3 py-1.5 text-xs"
                >
                  Save Revision
                </PrimaryButton>
                {selected.releaseStatus !== "DEPRECATED" ? (
                  <SecondaryButton
                    onClick={() => setPendingArchive({ id: selected.id, name: selected.name })}
                    className="px-3 py-1.5 text-xs text-[#F59E0B]"
                  >
                    Archive (Deprecate)
                  </SecondaryButton>
                ) : (
                  <SecondaryButton
                    onClick={() => updateProduct.mutate({ id: selected.id, body: { releaseStatus: "GA" } })}
                    className="px-3 py-1.5 text-xs"
                  >
                    Restore to GA
                  </SecondaryButton>
                )}
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-mono text-[11px] uppercase text-[#94A3B8]">Versioned Price History</h4>
              <div className="space-y-2">
                {(selected.priceHistory || []).map((h) => (
                  <div key={h.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[#E8EDF2]">v{h.version} · {formatMoney(h.monthlyAmount, h.currency)}</span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(h.changedAt)}</span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">{h.reason || "Price recorded"} · {h.changedByEmail || "system"}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(pendingArchive)}
        danger
        requireReason
        reasonLabel="Deprecation Reason"
        title={`Archive Product SKU: ${pendingArchive?.name}`}
        description="Deprecating marks this SKU inactive for new tenant subscriptions while preserving existing billing history."
        confirmLabel="Archive SKU"
        disabled={updateProduct.isPending}
        onCancel={() => { if (!updateProduct.isPending) setPendingArchive(null); }}
        onConfirm={(reason) => {
          if (pendingArchive) {
            updateProduct.mutate({
              id: pendingArchive.id,
              body: { releaseStatus: "DEPRECATED", reason: reason || "Archived via Products Console" },
            });
          }
        }}
      />
    </div>
  );
}
