// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useEffect, useState } from "react";
import { AlertCircle, ChevronLeft, ChevronRight, RefreshCw, Search, ShieldAlert } from "lucide-react";
import { Modal, PrimaryButton, SecondaryButton } from "../../../../packages/ui/src";

export function StatusBadge({ status }: { status?: string | null }) {
  const s = (status || "UNKNOWN").toUpperCase();
  let cls = "border-[#26313B] bg-[#1B232B] text-[#94A3B8]";
  if (
    [
      "ACTIVE",
      "CONNECTED",
      "HEALTHY",
      "PUBLISHED",
      "GA",
      "GENERAL_AVAILABILITY",
      "ON_TRACK",
      "COMPLETED",
      "PAID",
      "RESOLVED",
      "SUCCESS",
      "ALLOW",
      "READY",
      "VERIFIED",
    ].includes(s)
  ) {
    cls = "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]";
  } else if (
    [
      "BETA",
      "DEVELOPMENT",
      "IN_REVIEW",
      "SCHEDULED",
      "PAUSED",
      "DEGRADED",
      "AT_RISK",
      "PENDING_INVOICE",
      "PENDING_VERIFICATION",
      "AWAITING_HUMAN_APPROVAL",
      "RUNNING",
      "QUEUED",
      "RESUME_PENDING",
      "UNPAID",
      "PARTIALLY_REFUNDED",
      "IN_PROGRESS",
      "WAITING_FOR_CUSTOMER",
      "ACKNOWLEDGED",
      "INVESTIGATING",
      "STORED_UNVERIFIED",
      "CONFIGURED",
      "MEDIUM",
      "TRIAL",
    ].includes(s)
  ) {
    cls = "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]";
  } else if (["DISABLED", "UNKNOWN", "DRAFT", "ARCHIVED", "CLOSED", "NOT_CONFIGURED", "DEPRECATED"].includes(s)) {
    cls = "border-[#475569]/60 bg-[#1B232B] text-[#CBD5E1]";
  } else if (
    [
      "SUSPENDED",
      "DISABLED_EMERGENCY",
      "ERROR",
      "MISCONFIGURED",
      "UNAVAILABLE",
      "UNREACHABLE",
      "VERIFICATION_FAILED",
      "INVALID",
      "EXPIRED",
      "RESUME_FAILED",
      "BLOCKED",
      "PAST_DUE",
      "OVERDUE",
      "CRITICAL",
      "HIGH",
      "ESCALATED",
      "DENY",
      "FAILED",
      "FAILURE",
      "OPEN",
      "NOT_CONNECTED",
      "DEAD_LETTER",
      "CANCELLED",
      "REFUNDED",
    ].includes(s)
  ) {
    cls = "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]";
  }

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap ${cls}`}>
      {s}
    </span>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  accent,
  onClick,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: "teal" | "mint" | "amber" | "red";
  onClick?: () => void;
}) {
  const color =
    accent === "mint"
      ? "text-[#3DDC97]"
      : accent === "amber"
        ? "text-[#F59E0B]"
        : accent === "red"
          ? "text-[#EF4444]"
          : "text-[#E8EDF2]";
  const baseCls =
    "ratvic-glass-card rounded-2xl p-5 text-left transition-all duration-150 " +
    (onClick ? "cursor-pointer hover:-translate-y-0.5 hover:border-[#007A74]/70 hover:bg-[#1B232B] hover:shadow-md" : "");
  return onClick ? (
    <button type="button" onClick={onClick} className={baseCls}>
      <p className="text-xs font-medium text-[#94A3B8]">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-[#94A3B8]">{hint}</p>}
    </button>
  ) : (
    <div className={baseCls}>
      <p className="text-xs font-medium text-[#94A3B8]">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tabular-nums ${color}`}>{value}</p>
      {hint && <p className="mt-1 text-xs text-[#94A3B8]">{hint}</p>}
    </div>
  );
}

export function QueryErrorBanner({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const message =
    error instanceof Error ? error.message : typeof error === "string" ? error : "Backend API request failed.";
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-4 text-xs text-[#E8EDF2]">
      <div className="flex items-center gap-2.5">
        <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <SecondaryButton onClick={onRetry} className="px-3 py-1.5 text-xs">
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </SecondaryButton>
      )}
    </div>
  );
}

export function EmptyStateBox({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="rounded-3xl border border-[#26313B] bg-[#141A20] p-10 text-center">
      <p className="text-sm font-medium text-[#E8EDF2]">{title}</p>
      <p className="mx-auto mt-1 max-w-md text-xs text-[#94A3B8]">{description}</p>
      {action && <div className="mt-4 flex justify-center">{action}</div>}
    </div>
  );
}

export function AdminPageHeader({
  eyebrow = "Control Plane",
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-xs font-medium text-[#007A74]">{eyebrow}</p>
        <h1 className="mt-1 text-xl font-semibold text-[#E8EDF2]">{title}</h1>
        {description && <p className="mt-0.5 text-xs text-[#94A3B8]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function FilterToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search...",
  filters,
  rightAction,
}: {
  search: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  rightAction?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] p-3.5">
      <div className="flex flex-1 flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
          <input
            type="text"
            aria-label={searchPlaceholder}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full rounded-full border border-[#26313B] bg-[#0B0F14] py-2 pl-9 pr-4 text-xs text-[#E8EDF2] placeholder:text-[#94A3B8]/60 transition-colors focus:border-[#007A74] focus:outline-none"
          />
        </div>
        {filters}
      </div>
      {rightAction && <div className="shrink-0">{rightAction}</div>}
    </div>
  );
}

export function PaginationBar({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (nextPage: number) => void;
}) {
  if (total <= 0 || total <= pageSize) {
    return null;
  }
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = page * pageSize + 1;
  const end = Math.min(total, (page + 1) * pageSize);

  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] px-4 py-3 text-xs text-[#94A3B8]">
      <span className="font-mono">
        Showing {start}–{end} of {total}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onPageChange(Math.max(0, page - 1))}
          className="inline-flex items-center gap-1 rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 text-xs text-[#E8EDF2] disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" /> Prev
        </button>
        <span className="font-mono text-[11px]">
          {page + 1} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page + 1 >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages - 1, page + 1))}
          className="inline-flex items-center gap-1 rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 text-xs text-[#E8EDF2] disabled:opacity-40"
        >
          Next <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm Action",
  danger = false,
  requireReason = false,
  disabled = false,
  reasonLabel = "Operational Reason",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  requireReason?: boolean;
  disabled?: boolean;
  reasonLabel?: string;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (!open) {
      setReason("");
    }
  }, [open]);

  const handleClose = () => {
    if (disabled) return;
    setReason("");
    onCancel();
  };

  return (
    <Modal open={open} title={title} onClose={handleClose} preventClose={disabled}>
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-2xl border border-[#26313B] bg-[#0B0F14] p-3.5 text-xs text-[#94A3B8]">
          <ShieldAlert className={`mt-0.5 h-4 w-4 shrink-0 ${danger ? "text-[#EF4444]" : "text-[#F59E0B]"}`} />
          <p className="leading-relaxed">{description}</p>
        </div>
        {requireReason && (
          <div>
            <label htmlFor="confirm-dialog-reason" className="block text-xs font-medium text-[#E8EDF2]">{reasonLabel}</label>
            <input
              id="confirm-dialog-reason"
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Enter reason for audit trail..."
              className="mt-1.5 w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2.5 text-xs text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
          </div>
        )}
        <div className="flex justify-end gap-2">
          <SecondaryButton disabled={disabled} onClick={handleClose}>Cancel</SecondaryButton>
          <PrimaryButton
            onClick={() => {
              const r = reason.trim();
              setReason("");
              onConfirm(r);
            }}
            disabled={disabled || (requireReason && !reason.trim())}
            className={danger ? "border-[#EF4444] bg-[#EF4444] hover:bg-[#EF4444]/85" : ""}
          >
            {confirmLabel}
          </PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

export function formatMoney(amount?: number | null, currency = "USD") {
  const num = Number(amount ?? 0);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 2 }).format(num);
  } catch {
    return `${currency} ${num.toLocaleString()}`;
  }
}

export function formatTimestamp(ts?: string | null) {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleString();
}
