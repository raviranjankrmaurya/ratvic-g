// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

export const CRM_ROLES = new Set(["ADMIN", "CRM_MANAGER", "SALES_REP", "MARKETING_MANAGER", "VIEWER"]);

export const PIPELINE_STAGES = [
  "DISCOVERY",
  "ARCHITECTURE_REVIEW",
  "PROPOSAL",
  "NEGOTIATION",
  "CLOSED_WON",
  "CLOSED_LOST",
] as const;

export const STAGE_LABELS: Record<string, string> = {
  DISCOVERY: "Discovery",
  ARCHITECTURE_REVIEW: "Architecture Review",
  PROPOSAL: "Proposal Sent",
  NEGOTIATION: "Negotiation",
  CLOSED_WON: "Closed Won",
  CLOSED_LOST: "Closed Lost",
  INBOUND_NEW: "Inbound New",
  NEW: "New",
  CONTACTED: "Contacted",
  QUALIFIED: "Qualified",
  UNQUALIFIED: "Unqualified",
  CONVERTED: "Converted",
  SPAM: "Spam",
  NOT_CONSENTED: "Not Consented",
  CONSENTED: "Consented",
  WITHDRAWN: "Withdrawn",
  PROSPECT: "Prospect",
  QUALIFIED_PROSPECT: "Qualified Prospect",
  CUSTOMER: "Customer",
  PARTNER: "Partner",
  INACTIVE: "Inactive",
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  DONE: "Completed",
  CANCELLED: "Cancelled",
  DRAFT: "Draft",
  IN_REVIEW: "In Review",
  SENT: "Sent",
  VIEWED: "Viewed",
  ACCEPTED: "Accepted",
  REJECTED: "Rejected",
  DECLINED: "Declined",
  EXPIRED: "Expired",
  SCHEDULED: "Scheduled",
  PAUSED: "Paused",
  DELIVERED: "Delivered",
  BOUNCED: "Bounced",
  COMPLAINED: "Complained",
  FAILED: "Failed",
  SUPPRESSED: "Suppressed",
};

export function formatLabel(raw?: string | null): string {
  if (!raw) return "—";
  return STAGE_LABELS[raw] ?? raw.replace(/_/g, " ");
}

export function formatMoney(value: number | string | null | undefined, currency = "USD"): string {
  const num = Number(value ?? 0);
  const symbol = currency === "INR" ? "₹" : currency === "EUR" ? "€" : currency === "GBP" ? "£" : "$";
  return `${symbol}${num.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

export function formatDateShort(iso?: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  } catch {
    return iso;
  }
}

export function extractErrorMessage(err: unknown, fallback: string): string {
  if (err && typeof err === "object" && "message" in err && typeof (err as { message: unknown }).message === "string") {
    return (err as { message: string }).message;
  }
  return fallback;
}

const TONE_CLASSES: Record<string, string> = {
  CLOSED_WON: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  CONVERTED: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  ACCEPTED: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  DELIVERED: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  DELAYED: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  CONSENTED: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  CUSTOMER: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  DONE: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  QUALIFIED: "border-[#3DDC97]/40 bg-[#3DDC97]/10 text-[#3DDC97]",
  NEGOTIATION: "border-[#3DDC97]/40 bg-[#3DDC97]/10 text-[#3DDC97]",
  QUALIFIED_PROSPECT: "border-[#3DDC97]/40 bg-[#3DDC97]/10 text-[#3DDC97]",
  SENT: "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]",
  VIEWED: "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]",
  SCHEDULED: "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]",
  IN_PROGRESS: "border-[#38BDF8]/40 bg-[#38BDF8]/10 text-[#38BDF8]",
  HIGH: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  IN_REVIEW: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  CLOSED_LOST: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  REJECTED: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  DECLINED: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  BOUNCED: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  COMPLAINED: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  FAILED: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  URGENT: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  SPAM: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  WITHDRAWN: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  SUPPRESSED: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
};

export function StatusPill({ status }: { status?: string | null }) {
  const key = (status ?? "").toUpperCase();
  const cls = TONE_CLASSES[key] ?? "border-[#26313B] bg-[#1B232B] text-[#94A3B8]";
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap ${cls}`}>
      {formatLabel(status)}
    </span>
  );
}

export function CrmPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 pb-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-xs font-medium text-[#007A74]">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  onClick,
  accent,
}: {
  label: string;
  value: string | number;
  hint?: string;
  onClick?: () => void;
  accent?: "teal" | "green" | "amber" | "red";
}) {
  const accentText =
    accent === "green"
      ? "text-[#22C55E]"
      : accent === "amber"
      ? "text-[#F59E0B]"
      : accent === "red"
      ? "text-[#EF4444]"
      : accent === "teal"
      ? "text-[#3DDC97]"
      : "text-[#E8EDF2]";
  const inner = (
    <>
      <p className="text-xs font-medium text-[#94A3B8]">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${accentText}`}>{value}</p>
      {hint && <p className="mt-1.5 text-[11px] text-[#94A3B8]">{hint}</p>}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="ratvic-glass-card w-full rounded-2xl p-5 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-[#007A74]/70 hover:bg-[#1B232B] hover:shadow-md"
      >
        {inner}
      </button>
    );
  }
  return <div className="ratvic-glass-card rounded-2xl p-5">{inner}</div>;
}

export function CrmToast({
  variant,
  title,
  description,
  onDismiss,
}: {
  variant: "success" | "error" | "info";
  title: string;
  description?: string;
  onDismiss: () => void;
}) {
  const Icon = variant === "error" ? AlertTriangle : variant === "success" ? CheckCircle2 : Info;
  const border =
    variant === "error"
      ? "border-[#EF4444]/60 text-[#EF4444]"
      : variant === "success"
      ? "border-[#22C55E]/60 text-[#22C55E]"
      : "border-[#007A74] text-[#007A74]";
  return (
    <div className={`flex items-start justify-between gap-3 rounded-2xl border bg-[#141A20] px-4 py-3 shadow-lg ${border}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="text-xs font-medium text-[#E8EDF2]">{title}</p>
          {description && <p className="mt-0.5 text-xs text-[#94A3B8]">{description}</p>}
        </div>
      </div>
      <button type="button" onClick={onDismiss} aria-label="Dismiss toast" className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ModalShell({
  open,
  title,
  onClose,
  closeDisabled = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  closeDisabled?: boolean;
  children: ReactNode;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <motion.div
            initial={{ opacity: 0.4, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#26313B] bg-[#141A20] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#26313B] px-6 py-4">
              <h2 className="text-base font-semibold text-[#E8EDF2]">{title}</h2>
              <button
                type="button"
                disabled={closeDisabled}
                onClick={() => { if (!closeDisabled) onClose(); }}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function CrmConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  destructive = false,
  busy = false,
  onConfirm,
  onCancel,
  children,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  children?: ReactNode;
}) {
  return (
    <ModalShell open={open} title={title} onClose={() => { if (!busy) onCancel(); }} closeDisabled={busy}>
      <div className="space-y-4 text-xs">
        <p className="leading-relaxed text-[#94A3B8]">{description}</p>
        {children}
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-xl border border-[#26313B] bg-[#1B232B] px-4 py-2 font-medium text-[#E8EDF2] hover:bg-[#26313B] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onConfirm()}
            className={`rounded-xl px-4 py-2 font-medium text-[#E8EDF2] transition-colors disabled:opacity-50 ${
              destructive ? "bg-[#EF4444] hover:bg-[#DC2626]" : "bg-[#007A74] hover:bg-[#00625D]"
            }`}
          >
            {busy ? "Working..." : confirmLabel}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}
