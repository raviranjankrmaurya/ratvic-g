// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useState } from "react";
import { AlertCircle, CheckCircle2, AlertTriangle, Info, ChevronDown, Inbox, X } from "lucide-react";

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div className="w-full max-w-lg rounded-md border border-[#26313B] bg-[#141A20] shadow-lg">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h3 className="text-base font-semibold text-[#E8EDF2]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-50 flex justify-end bg-black/70">
      <div className="flex h-full w-full max-w-md flex-col bg-[#141A20]">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h3 className="text-base font-semibold text-[#E8EDF2]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

export function Tabs({
  items,
  activeId,
  onChange,
}: {
  items: { id: string; label: string }[];
  activeId: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-2">
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(item.id)}
            className={`rounded px-4 py-2 text-xs font-medium transition-colors ${
              active
                ? "bg-[#007A74] text-white"
                : "bg-[#141A20] text-[#94A3B8] hover:text-[#E8EDF2]"
            }`}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function Accordion({ items }: { items: { id: string; title: string; content: string }[] }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id || null);
  return (
    <div className="space-y-2.5">
      {items.map((item) => {
        const open = openId === item.id;
        return (
          <div key={item.id} className="overflow-hidden rounded-md bg-[#0B0F14]">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : item.id)}
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
            >
              <span>{item.title}</span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-200 ${open ? "rotate-180 text-[#007A74]" : ""}`} />
            </button>
            {open && (
              <div className="px-5 pb-4 pt-1 text-sm leading-relaxed text-[#94A3B8]">
                {item.content}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function LoadingSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 w-full border border-[#26313B] bg-[#141A20]" />
      ))}
    </div>
  );
}

export function Toast({
  variant = "info",
  title,
  description,
  onDismiss,
}: {
  variant?: "success" | "warning" | "error" | "info";
  title: string;
  description?: string;
  onDismiss?: () => void;
}) {
  const Icon =
    variant === "success"
      ? CheckCircle2
      : variant === "warning"
        ? AlertTriangle
        : variant === "error"
          ? AlertCircle
          : Info;
  const color =
    variant === "success"
      ? "text-[#22C55E]"
      : variant === "warning"
        ? "text-[#F59E0B]"
        : variant === "error"
          ? "text-[#EF4444]"
          : "text-[#3DDC97]";
  return (
    <div role="status" className="flex items-start gap-3 border border-[#26313B] bg-[#141A20] p-4 shadow-lg">
      <Icon className={`h-4 w-4 shrink-0 ${color}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[#E8EDF2]">{title}</p>
        {description && <p className="mt-1 text-xs text-[#94A3B8]">{description}</p>}
      </div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} aria-label="Dismiss" className="text-[#94A3B8] hover:text-[#E8EDF2]">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="border border-[#26313B] bg-[#141A20] p-8 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center border border-[#26313B] bg-[#1B232B]">
        <Inbox className="h-5 w-5 text-[#94A3B8]" />
      </div>
      <h3 className="text-base font-medium text-[#E8EDF2]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  description,
  onRetry,
}: {
  title?: string;
  description: string;
  onRetry?: () => void;
}) {
  return (
    <div className="border border-[#EF4444]/40 bg-[#141A20] p-8 text-center">
      <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center border border-[#EF4444]/40 bg-[#1B232B]">
        <AlertCircle className="h-5 w-5 text-[#EF4444]" />
      </div>
      <h3 className="text-base font-medium text-[#E8EDF2]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs text-[#E8EDF2] hover:border-[#007A74]"
        >
          Retry
        </button>
      )}
    </div>
  );
}
