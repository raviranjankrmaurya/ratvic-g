// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Modal, PrimaryButton, SecondaryButton, Toast } from "../../../../packages/ui/src";
import {
  BellIcon,
  CheckCircleIcon,
  CreditCardIcon,
  FileTextIcon,
  ReceiptIcon,
  ShieldCheckIcon,
  UsersThreeIcon,
} from "../../../../packages/ui/src/design-system/icons";
import type {
  WorkspaceNotificationItem,
  WorkspaceNotificationPreferences,
} from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";
import { PageHeader, StatCard, StatusBadge } from "../components/ui/DashboardPrimitives";

function formatDate(iso?: string | null) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export function BillingPage() {
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; desc?: string } | null>(null);
  const [selectedTier, setSelectedTier] = useState<{
    code: string;
    name: string;
    monthlyUsd: number;
  } | null>(null);
  const [interval, setInterval] = useState<"MONTHLY" | "ANNUAL">("MONTHLY");

  const { data: org } = useQuery({
    queryKey: ["app", "organization"],
    queryFn: apiClient.app.getOrganization,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["customer-billing"],
    queryFn: () => apiClient.app.getBilling(),
  });

  const memberRole = (org?.memberRole || "").toUpperCase();
  const canManageBilling = memberRole === "OWNER" || memberRole === "ADMIN";
  const isViewer = memberRole === "VIEWER";

  const upgradeMutation = useMutation({
    mutationFn: (payload: { planTier: string; billingInterval: "MONTHLY" | "ANNUAL" }) =>
      apiClient.app.requestBillingUpgrade(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(["customer-billing"], updated);
      setSelectedTier(null);
      setToast({
        variant: "success",
        title: "Plan request recorded",
        desc: "Subscription plan updated to pending invoicing. Operations will confirm checkout details.",
      });
    },
    onError: (err) => {
      setToast({
        variant: "error",
        title: "Plan request failed",
        desc: err instanceof ApiError ? err.message : "Could not record plan change.",
      });
    },
  });

  const sub = data?.subscription;
  const metering = data?.metering;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="COMMERCIAL & METERING"
        title="Billing & Subscription"
        description="Organization plan entitlement, usage metering across documents, seats, and AI tokens, and invoice ledger."
      />
      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          description={toast.desc}
          onDismiss={() => setToast(null)}
        />
      )}

      {isViewer ? (
        <div className="rounded-2xl border border-[#EF4444]/40 bg-[#141A20] p-6 text-xs text-[#94A3B8]">
          <p className="font-mono text-[#EF4444]">403 · PERMISSION DENIED</p>
          <p className="mt-1 text-sm font-semibold text-[#E8EDF2]">Billing access restricted</p>
          <p className="mt-1">Viewer workspace roles cannot inspect commercial invoices or request plan changes.</p>
        </div>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-[#26313B] bg-[#141A20]"
            />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-5 text-sm text-[#FCA5A5]">
          <p className="font-semibold">Failed to load billing summary</p>
          <p className="mt-1 text-xs">
            {error instanceof ApiError ? error.message : "Unexpected backend error."}
          </p>
          <div className="mt-3">
            <SecondaryButton onClick={() => refetch()}>Retry</SecondaryButton>
          </div>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Current Plan"
              value={sub?.planTier || "UNASSIGNED"}
              description={
                sub
                  ? `${sub.billingStatus} · ${sub.billingInterval || "MONTHLY"}`
                  : "No active enterprise subscription row"
              }
              icon={CreditCardIcon}
            />
            <StatCard
              title="Documents (30d)"
              value={String(metering?.documentsLast30Days ?? 0)}
              description={`${metering?.activeDocumentsTotal ?? 0} total active documents`}
              icon={FileTextIcon}
            />
            <StatCard
              title="Active Team Seats"
              value={`${metering?.activeSeats ?? 0}${sub?.seatLimit ? ` / ${sub.seatLimit}` : ""}`}
              description="Provisioned active organization members"
              icon={UsersThreeIcon}
            />
            <StatCard
              title="AI Token Metering"
              value={(metering?.aiTokensTotal ?? 0).toLocaleString()}
              description={`${metering?.aiRequestsTotal ?? 0} AI Gateway / extraction calls`}
              icon={ShieldCheckIcon}
            />
          </div>

          <div className="ratvic-glass-card rounded-2xl border border-[#26313B] p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#E8EDF2]">
                  {data?.organizationName || "Organization"} Subscription Details
                </h2>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  {sub
                    ? `Product: ${sub.productCode || "RATVIC_CORE"} · Seat limit: ${sub.seatLimit} · Renewal: ${
                        sub.nextRenewalDate || "Scheduled per billing cycle"
                      }`
                    : "Your organization does not yet have an active enterprise subscription record in the billing ledger."}
                </p>
              </div>
              {sub && <StatusBadge status={sub.billingStatus} />}
            </div>

            {metering && !metering.paymentGatewayConfigured && (
              <div className="mt-4 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#FCD34D]">
                {metering.paymentGatewayNote}
              </div>
            )}

            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {(data?.planCatalog || []).map((plan) => {
                const isCurrent =
                  sub?.planTier?.toUpperCase() === plan.code.toUpperCase();
                return (
                  <div
                    key={plan.code}
                    className={`flex flex-col justify-between rounded-xl border p-5 ${
                      isCurrent
                        ? "border-[#007A74] bg-[#007A74]/10"
                        : "border-[#26313B] bg-[#0B0F14]/60"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-[#E8EDF2]">
                          {plan.name}
                        </h3>
                        {isCurrent && (
                          <span className="rounded-full border border-[#3DDC97]/40 bg-[#3DDC97]/10 px-2 py-0.5 font-mono text-[10px] text-[#3DDC97]">
                            CURRENT
                          </span>
                        )}
                      </div>
                      <p className="mt-2 font-mono text-2xl font-semibold text-[#E8EDF2]">
                        ${plan.monthlyUsd}
                        <span className="text-xs font-normal text-[#94A3B8]">
                          /month
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-[#94A3B8]">
                        Up to {plan.seatLimit} seats ·{" "}
                        {plan.docQuotaMonthly.toLocaleString()} docs/month
                      </p>
                      <ul className="mt-4 space-y-2 text-xs text-[#CBD5E1]">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <CheckCircleIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#3DDC97]" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-5">
                      {isCurrent ? (
                        <SecondaryButton className="w-full" disabled>
                          Active Plan Tier
                        </SecondaryButton>
                      ) : canManageBilling ? (
                        <PrimaryButton
                          className="w-full"
                          onClick={() => setSelectedTier(plan)}
                        >
                          Request {plan.name}
                        </PrimaryButton>
                      ) : (
                        <SecondaryButton className="w-full" disabled>
                          Owner / Admin Only
                        </SecondaryButton>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="ratvic-glass-card rounded-2xl border border-[#26313B] p-6">
            <div className="mb-4 flex items-center gap-2">
              <ReceiptIcon className="h-4 w-4 text-[#007A74]" />
              <h2 className="text-base font-semibold text-[#E8EDF2]">
                Billing Invoices
              </h2>
            </div>

            {!data?.invoices?.length ? (
              <div className="rounded-xl border border-dashed border-[#26313B] px-4 py-8 text-center text-xs text-[#94A3B8]">
                No billing invoices issued for this workspace yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#26313B] text-[#94A3B8]">
                    <tr>
                      <th className="py-2.5 pr-4 font-medium">Invoice #</th>
                      <th className="py-2.5 pr-4 font-medium">Issued</th>
                      <th className="py-2.5 pr-4 font-medium">Due Date</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Total</th>
                      <th className="py-2.5 pr-4 font-medium text-right">Collected</th>
                      <th className="py-2.5 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#26313B]/60 text-[#E8EDF2]">
                    {data.invoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-3 pr-4 font-mono">{inv.invoiceNumber}</td>
                        <td className="py-3 pr-4 text-[#94A3B8]">{inv.issuedAt}</td>
                        <td className="py-3 pr-4 text-[#94A3B8]">{inv.dueDate}</td>
                        <td className="py-3 pr-4 text-right font-mono">
                          {inv.currency} {Number(inv.totalAmount).toFixed(2)}
                        </td>
                        <td className="py-3 pr-4 text-right font-mono">
                          {inv.currency} {Number(inv.collectedAmount).toFixed(2)}
                        </td>
                        <td className="py-3">
                          <StatusBadge status={inv.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {selectedTier && (
        <Modal
          open={Boolean(selectedTier)}
          onClose={() => setSelectedTier(null)}
          title={`Confirm ${selectedTier.name} Plan Request`}
        >
          <div className="space-y-4 text-xs text-[#CBD5E1]">
            <p>
              You are requesting to transition this workspace to the{" "}
              <strong className="text-[#E8EDF2]">{selectedTier.name}</strong> tier
              (${selectedTier.monthlyUsd}/mo base rate).
            </p>
            <div>
              <label
                htmlFor="billing-interval-select"
                className="block text-[11px] font-medium text-[#94A3B8]"
              >
                Billing Interval
              </label>
              <select
                id="billing-interval-select"
                value={interval}
                onChange={(e) => setInterval(e.target.value as "MONTHLY" | "ANNUAL")}
                className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="MONTHLY">Monthly billing cycle</option>
                <option value="ANNUAL">Annual enterprise contract</option>
              </select>
            </div>
            <p className="rounded-lg border border-[#26313B] bg-[#0B0F14] p-3 text-[11px] text-[#94A3B8]">
              Because self-serve card checkout is not enabled in this workspace, submitting
              records a <span className="font-mono text-[#F59E0B]">PENDING_INVOICE</span>{" "}
              subscription request for verified invoicing.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton onClick={() => setSelectedTier(null)}>
                Cancel
              </SecondaryButton>
              <PrimaryButton
                disabled={upgradeMutation.isPending}
                onClick={() =>
                  upgradeMutation.mutate({
                    planTier: selectedTier.code,
                    billingInterval: interval,
                  })
                }
              >
                {upgradeMutation.isPending ? "Recording..." : "Submit Plan Request"}
              </PrimaryButton>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function NotificationsPage() {
  const queryClient = useQueryClient();
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; desc?: string } | null>(null);
  const [filter, setFilter] = useState<"ALL" | "UNREAD">("ALL");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["workspace-notifications"],
    queryFn: () => apiClient.app.getNotifications(),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => apiClient.app.markNotificationRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-notifications"] });
    },
    onError: (err) => {
      setToast({
        variant: "error",
        title: "Failed to update notification",
        desc: err instanceof ApiError ? err.message : "Could not mark notification as read.",
      });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiClient.app.markAllNotificationsRead(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-notifications"] });
      setToast({ variant: "success", title: "All notifications marked as read" });
    },
    onError: (err) => {
      setToast({
        variant: "error",
        title: "Failed to mark all read",
        desc: err instanceof ApiError ? err.message : "Could not update notifications.",
      });
    },
  });

  const prefsMutation = useMutation({
    mutationFn: (patch: Partial<WorkspaceNotificationPreferences>) =>
      apiClient.app.updateNotificationPreferences(patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workspace-notifications"] });
      setToast({ variant: "success", title: "Notification preferences saved" });
    },
    onError: (err) => {
      setToast({
        variant: "error",
        title: "Failed to save notification preferences",
        desc: err instanceof ApiError ? err.message : "Could not save preferences.",
      });
    },
  });

  const items: WorkspaceNotificationItem[] = (data?.items || []).filter((item) =>
    filter === "UNREAD" ? !item.readAt : true
  );
  const prefs = data?.preferences;

  const prefRows: Array<{
    key: keyof Omit<WorkspaceNotificationPreferences, "id">;
    label: string;
    desc: string;
  }> = [
    {
      key: "notifyDocEvents",
      label: "Document Ingestion & Verification",
      desc: "Notify when files complete extraction, verification, or quarantine checks.",
    },
    {
      key: "notifyReconciliation",
      label: "Reconciliation Variances",
      desc: "Alert when PO, GRN, and invoice line comparisons surface mismatches.",
    },
    {
      key: "notifyApprovals",
      label: "Human Approval & Changes Requested",
      desc: "Notify reviewers when reconciliations require approval or revision.",
    },
    {
      key: "notifyIntegrations",
      label: "ERP & Webhook Connector Errors",
      desc: "Alert when connectivity verification or sync retries fail.",
    },
    {
      key: "notifySecurity",
      label: "Team Invitations & Security Events",
      desc: "Track workspace invitations, role updates, and account status changes.",
    },
    {
      key: "emailDigestEnabled",
      label: "Operational Digest",
      desc: "Include operational notification summaries in workspace digest dispatch.",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="PERSISTED WORKSPACE ALERTS"
        title="Notifications"
        description="Real-time operational notifications and notification channel preferences persisted per organization."
        actions={
          <div className="flex items-center gap-2">
            <SecondaryButton
              onClick={() => setFilter(filter === "ALL" ? "UNREAD" : "ALL")}
            >
              {filter === "ALL"
                ? `Unread Only (${data?.unreadCount ?? 0})`
                : "Show All"}
            </SecondaryButton>
            <PrimaryButton
              disabled={!data?.unreadCount || markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              Mark All Read
            </PrimaryButton>
          </div>
        }
      />
      {toast && (
        <Toast
          variant={toast.variant}
          title={toast.title}
          description={toast.desc}
          onDismiss={() => setToast(null)}
        />
      )}

      {isLoading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-[#26313B] bg-[#141A20]" />
      ) : isError ? (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-5 text-sm text-[#FCA5A5]">
          <p className="font-semibold">Failed to load notifications</p>
          <p className="mt-1 text-xs">
            {error instanceof ApiError ? error.message : "Unexpected backend error."}
          </p>
          <div className="mt-3">
            <SecondaryButton onClick={() => refetch()}>Retry</SecondaryButton>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
          <div className="ratvic-glass-card rounded-2xl border border-[#26313B] p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <BellIcon className="h-4 w-4 text-[#007A74]" />
                <h2 className="text-base font-semibold text-[#E8EDF2]">
                  Notification Feed
                </h2>
              </div>
              <span className="font-mono text-xs text-[#94A3B8]">
                {data?.unreadCount ?? 0} unread
              </span>
            </div>

            {items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#26313B] px-4 py-10 text-center text-xs text-[#94A3B8]">
                {filter === "UNREAD"
                  ? "No unread notifications."
                  : "No operational notifications recorded for this workspace yet."}
              </div>
            ) : (
              <div className="space-y-3">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className={`rounded-xl border p-4 transition-colors ${
                      item.readAt
                        ? "border-[#26313B] bg-[#0B0F14]/40"
                        : "border-[#007A74]/60 bg-[#007A74]/5"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <StatusBadge
                            status={item.severity}
                            tone={
                              item.severity === "ERROR"
                                ? "error"
                                : item.severity === "WARNING"
                                  ? "warning"
                                  : "info"
                            }
                          />
                          <span className="font-mono text-[10px] text-[#94A3B8]">
                            {item.category}
                          </span>
                          {!item.readAt && (
                            <span className="h-2 w-2 rounded-full bg-[#3DDC97]" />
                          )}
                        </div>
                        <p className="text-sm font-medium text-[#E8EDF2]">
                          {item.title}
                        </p>
                        <p className="text-xs text-[#94A3B8]">{item.message}</p>
                        <p className="font-mono text-[10px] text-[#64748B]">
                          {formatDate(item.createdAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {item.actionRoute && (
                          <Link
                            to={item.actionRoute}
                            className="rounded-lg border border-[#26313B] px-2.5 py-1 text-[11px] font-medium text-[#3DDC97] hover:border-[#007A74]"
                          >
                            Open
                          </Link>
                        )}
                        {!item.readAt && (
                          <SecondaryButton
                            onClick={() => markReadMutation.mutate(item.id)}
                          >
                            Mark Read
                          </SecondaryButton>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="ratvic-glass-card rounded-2xl border border-[#26313B] p-6">
            <h2 className="text-base font-semibold text-[#E8EDF2]">
              Notification Preferences
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Control which workspace operational alerts are persisted to your feed.
            </p>
            <div className="mt-4 space-y-3">
              {prefs &&
                prefRows.map((row) => (
                  <label
                    key={row.key}
                    className="flex cursor-pointer items-start justify-between gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14]/50 p-3"
                  >
                    <div>
                      <p className="text-xs font-medium text-[#E8EDF2]">
                        {row.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                        {row.desc}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(prefs[row.key])}
                      onChange={(e) =>
                        prefsMutation.mutate({
                          ...prefs,
                          [row.key]: e.target.checked,
                        })
                      }
                      className="mt-1 h-4 w-4 rounded border-[#26313B] accent-[#007A74]"
                    />
                  </label>
                ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
