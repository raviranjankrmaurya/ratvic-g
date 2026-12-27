// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, Tabs, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import {
  AdminPageHeader,
  ConfirmDialog,
  FilterToolbar,
  formatMoney,
  formatTimestamp,
  KpiCard,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

export function BillingPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState("subscriptions");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [pendingSubChange, setPendingSubChange] = useState<{ id: string; organizationName: string; billingStatus: string } | null>(null);
  const [pendingInvoiceAction, setPendingInvoiceAction] = useState<{ id: string; invoiceNumber: string; action: "MARK_PAID" | "CREDIT" } | null>(null);
  const [creditAmount, setCreditAmount] = useState("100");
  const [form, setForm] = useState({
    organizationName: "",
    planTier: "ENTERPRISE_VPC",
    productCode: "ratvic-reconcile-core",
    monthlyUsd: "3200",
    discountPct: "0",
    seatLimit: "40",
    billingStatus: "ACTIVE",
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-billing-workspace"],
    queryFn: apiClient.admin.getBillingWorkspace,
  });

  const create = useMutation({
    mutationFn: () =>
      apiClient.admin.createBillingSubscription({
        ...form,
        monthlyUsd: Number(form.monthlyUsd || "2500"),
        discountPct: Number(form.discountPct || "0"),
        seatLimit: Number(form.seatLimit || "25"),
      }),
    onSuccess: () => {
      setCreateOpen(false);
      void qc.invalidateQueries({ queryKey: ["admin-billing-workspace"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const updateSub = useMutation({
    mutationFn: ({ id, billingStatus }: { id: string; billingStatus: string }) =>
      apiClient.admin.updateBillingSubscription(id, { billingStatus }),
    onSuccess: () => {
      setPendingSubChange(null);
      void qc.invalidateQueries({ queryKey: ["admin-billing-workspace"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const invoiceAction = useMutation({
    mutationFn: ({ invoiceId, action, amount, reason }: { invoiceId: string; action: "MARK_PAID" | "CREDIT"; amount?: number; reason?: string }) =>
      apiClient.admin.invoiceAction(invoiceId, { action, amount: action === "CREDIT" ? amount : undefined, ...(reason ? { reason } : {}) }),
    onSuccess: () => {
      setPendingInvoiceAction(null);
      setCreditAmount("100");
      void qc.invalidateQueries({ queryKey: ["admin-billing-workspace"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  if (isLoading) return <LoadingSkeleton rows={6} />;
  if (isError) return <QueryErrorBanner error={error} onRetry={() => void refetch()} />;
  if (!data) return null;

  const q = search.trim().toLowerCase();
  const subs = data.subscriptions.filter(
    (s) => !q || s.organizationName.toLowerCase().includes(q) || s.planTier.toLowerCase().includes(q),
  );
  const invoices = data.invoices.filter(
    (i) => !q || i.organizationName.toLowerCase().includes(q) || i.invoiceNumber.toLowerCase().includes(q),
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader eyebrow="Commercial Control Plane" title="Billing & Revenue" />
      {/* Strictly separated financial metrics */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Active MRR" value={formatMoney(data.activeMrrUsd)} hint="ACTIVE subscriptions monthly recurring" accent="mint" />
        <KpiCard label="Annualized Contract Value" value={formatMoney(data.totalContractValueUsd)} hint="Committed 12-month subscription value" />
        <KpiCard label="Total Invoiced" value={formatMoney(data.totalInvoicedUsd)} hint="Issued billing invoices" />
        <KpiCard
          label="Collected vs Receivable"
          value={formatMoney(data.totalCollectedUsd)}
          hint={`Outstanding receivable: ${formatMoney(data.outstandingReceivableUsd)}`}
          accent={data.outstandingReceivableUsd > 0 ? "amber" : "mint"}
        />
      </div>

      {(create.isError || updateSub.isError || invoiceAction.isError) && (
        <QueryErrorBanner error={create.error || updateSub.error || invoiceAction.error} />
      )}

      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Filter organization, plan tier, invoice number..."
        rightAction={
          <PrimaryButton onClick={() => setCreateOpen(true)} className="px-3.5 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" /> Assign Subscription
          </PrimaryButton>
        }
      />

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: "subscriptions", label: `Subscriptions (${subs.length})` },
          { id: "invoices", label: `Invoices (${invoices.length})` },
          { id: "adjustments", label: `Adjustments (${data.adjustments.length})` },
        ]}
      />

      {tab === "subscriptions" && (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Plan &amp; Seats</th>
                <th className="px-4 py-3">Monthly Fee</th>
                <th className="px-4 py-3">Contract Value</th>
                <th className="px-4 py-3">Billing Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {subs.map((b) => (
                <tr key={b.id} className="hover:bg-[#1B232B]">
                  <td className="px-4 py-3 font-medium text-[#E8EDF2]">{b.organizationName}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[#94A3B8]">
                    {b.planTier} · {b.seatLimit} seats
                  </td>
                  <td className="px-4 py-3 font-mono text-[#E8EDF2]">{formatMoney(b.monthlyUsd, b.currency || "USD")}</td>
                  <td className="px-4 py-3 font-mono text-[#94A3B8]">{formatMoney(b.contractValue ?? b.monthlyUsd * 12, b.currency || "USD")}</td>
                  <td className="px-4 py-3">
                    <select
                      aria-label={`Billing status for ${b.organizationName}`}
                      value={b.billingStatus}
                      onChange={(e) =>
                        setPendingSubChange({ id: b.id, organizationName: b.organizationName, billingStatus: e.target.value })
                      }
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-xs text-[#E8EDF2]"
                    >
                      {["TRIAL", "ACTIVE", "PENDING_INVOICE", "PAST_DUE", "SUSPENDED", "CANCELLED", "EXPIRED"].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "invoices" && (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Total Invoiced</th>
                <th className="px-4 py-3">Collected</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-[#1B232B]">
                  <td className="px-4 py-3 font-mono text-[#3DDC97]">{inv.invoiceNumber}</td>
                  <td className="px-4 py-3 text-[#E8EDF2]">{inv.organizationName}</td>
                  <td className="px-4 py-3 font-mono text-[#E8EDF2]">{formatMoney(inv.totalAmount, inv.currency)}</td>
                  <td className="px-4 py-3 font-mono text-[#94A3B8]">{formatMoney(inv.collectedAmount, inv.currency)}</td>
                  <td className="px-4 py-3"><StatusBadge status={inv.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-2">
                      {inv.status !== "PAID" && (
                        <PrimaryButton
                          disabled={invoiceAction.isPending}
                          onClick={() => setPendingInvoiceAction({ id: inv.id, invoiceNumber: inv.invoiceNumber, action: "MARK_PAID" })}
                          className="px-2.5 py-1 text-xs"
                        >
                          Mark Paid
                        </PrimaryButton>
                      )}
                      <SecondaryButton
                        disabled={invoiceAction.isPending}
                        onClick={() => {
                          setCreditAmount("100");
                          setPendingInvoiceAction({ id: inv.id, invoiceNumber: inv.invoiceNumber, action: "CREDIT" });
                        }}
                        className="px-2.5 py-1 text-xs"
                      >
                        Issue Credit
                      </SecondaryButton>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "adjustments" && (
        <div className="space-y-2">
          {data.adjustments.length === 0 ? (
            <p className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-6 text-center text-xs text-[#94A3B8]">
              No billing adjustments recorded.
            </p>
          ) : (
            data.adjustments.map((a) => (
              <div key={a.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[#E8EDF2]">{a.adjustmentType} · {formatMoney(a.amount, a.currency)}</span>
                  <span className="font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(a.createdAt)}</span>
                </div>
                <p className="mt-1 text-[#94A3B8]">{a.reason} · {a.createdByEmail || "admin"}</p>
              </div>
            ))
          )}
        </div>
      )}

      <Modal open={createOpen} title="Assign Tenant Subscription" onClose={() => setCreateOpen(false)}>
        <div className="space-y-3">
          {create.isError && <QueryErrorBanner error={create.error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="bill-org" label="Organization Name *" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
            <TextInput id="bill-tier" label="Plan Tier" value={form.planTier} onChange={(e) => setForm({ ...form, planTier: e.target.value })} />
            <TextInput id="bill-code" label="Product Code" value={form.productCode} onChange={(e) => setForm({ ...form, productCode: e.target.value })} />
            <TextInput id="bill-usd" label="Monthly Amount (USD)" type="number" value={form.monthlyUsd} onChange={(e) => setForm({ ...form, monthlyUsd: e.target.value })} />
            <TextInput id="bill-disc" label="Discount (%)" type="number" value={form.discountPct} onChange={(e) => setForm({ ...form, discountPct: e.target.value })} />
            <TextInput id="bill-seats" label="Seat Limit" type="number" value={form.seatLimit} onChange={(e) => setForm({ ...form, seatLimit: e.target.value })} />
            <div>
              <label htmlFor="bill-init-status" className="block text-xs font-medium text-[#E8EDF2]">Billing Status</label>
              <select
                id="bill-init-status"
                value={form.billingStatus}
                onChange={(e) => setForm({ ...form, billingStatus: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                {["TRIAL", "ACTIVE", "PENDING_INVOICE"].map((st) => (
                  <option key={st} value={st}>{st}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton disabled={!form.organizationName.trim() || create.isPending} onClick={() => create.mutate()}>
              {create.isPending ? "Saving..." : "Save Subscription"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>
      <ConfirmDialog
        open={Boolean(pendingSubChange)}
        danger={pendingSubChange?.billingStatus === "SUSPENDED" || pendingSubChange?.billingStatus === "CANCELLED"}
        title={`Update Subscription Status: ${pendingSubChange?.organizationName} → ${pendingSubChange?.billingStatus}`}
        description="Changing subscription status alters active MRR calculations and customer billing standing."
        confirmLabel="Update Subscription"
        disabled={updateSub.isPending}
        onCancel={() => { if (!updateSub.isPending) setPendingSubChange(null); }}
        onConfirm={() => {
          if (pendingSubChange) {
            updateSub.mutate({ id: pendingSubChange.id, billingStatus: pendingSubChange.billingStatus });
          }
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingInvoiceAction)}
        requireReason
        reasonLabel="Ledger Justification"
        title={
          pendingInvoiceAction?.action === "CREDIT"
            ? `Issue Credit Adjustment (${creditAmount || "0"} USD): ${pendingInvoiceAction?.invoiceNumber}`
            : `Record Invoice Payment: ${pendingInvoiceAction?.invoiceNumber}`
        }
        description={
          pendingInvoiceAction?.action === "CREDIT"
            ? `Issues a ${creditAmount || "100"} USD credit memo adjustment on this invoice and writes an immutable billing ledger entry.`
            : "Marking this invoice PAID updates collected revenue balances in the billing ledger and records an audit event."
        }
        confirmLabel={pendingInvoiceAction?.action === "CREDIT" ? "Apply Credit Adjustment" : "Confirm Invoice Paid"}
        disabled={invoiceAction.isPending}
        onCancel={() => { if (!pendingInvoiceAction || !invoiceAction.isPending) setPendingInvoiceAction(null); }}
        onConfirm={(reason) => {
          if (pendingInvoiceAction) {
            invoiceAction.mutate({
              invoiceId: pendingInvoiceAction.id,
              action: pendingInvoiceAction.action,
              amount: pendingInvoiceAction.action === "CREDIT" ? Number(creditAmount || "100") : undefined,
              reason,
            });
          }
        }}
      />
    </div>
  );
}
