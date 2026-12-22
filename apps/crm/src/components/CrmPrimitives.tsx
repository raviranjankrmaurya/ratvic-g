// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type { ReactNode } from "react";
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
    <span className={`inline-flex items-center border px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide ${cls}`}>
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
    <div className="flex flex-col gap-3 border-b border-[#26313B] pb-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#3DDC97]">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#E8EDF2]">{title}</h1>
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
      <p className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#94A3B8]">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums ${accentText}`}>{value}</p>
      {hint && <p className="mt-1.5 text-[11px] text-[#94A3B8]">{hint}</p>}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="w-full border border-[#26313B] bg-[#141A20] p-4 text-left transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
      >
        {inner}
      </button>
    );
  }
  return <div className="border border-[#26313B] bg-[#141A20] p-4">{inner}</div>;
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
      : "border-[#007A74] text-[#3DDC97]";
  return (
    <div className={`flex items-start justify-between gap-3 border bg-[#141A20] px-4 py-3 ${border}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="text-xs font-medium text-[#E8EDF2]">{title}</p>
          {description && <p className="mt-0.5 text-xs text-[#94A3B8]">{description}</p>}
        </div>
      </div>
      <button type="button" onClick={onDismiss} className="text-[#94A3B8] hover:text-[#E8EDF2]">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export function ModalShell({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[#26313B] bg-[#141A20] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#26313B] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#E8EDF2]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close modal" className="text-[#94A3B8] hover:text-[#E8EDF2]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
