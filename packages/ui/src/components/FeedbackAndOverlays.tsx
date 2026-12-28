// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, CheckCircle2, AlertTriangle, Info, ChevronDown, Inbox, X } from "lucide-react";

const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

export function Modal({
  open,
  title,
  onClose,
  preventClose = false,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  preventClose?: boolean;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open || preventClose) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, preventClose, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => {
            if (!preventClose && e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0.4, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
            className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#26313B] bg-[#141A20] shadow-2xl"
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#26313B] px-6 py-4">
              <h3 className="text-base font-semibold text-[#E8EDF2]">{title}</h3>
              <button
                type="button"
                disabled={preventClose}
                onClick={() => { if (!preventClose) onClose(); }}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2] disabled:opacity-40"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
        >
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: EASE_OUT_EXPO }}
            className="flex h-full w-full max-w-md flex-col overflow-hidden rounded-l-3xl border-l border-[#26313B] bg-[#141A20] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#26313B] px-6 py-4">
              <h3 className="text-base font-semibold text-[#E8EDF2]">{title}</h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close drawer"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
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
    <div
      role="tablist"
      className="inline-flex flex-wrap gap-1 rounded-full border border-[#26313B] bg-[#0B0F14] p-1"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            role="tab"
            aria-selected={active}
            type="button"
            onClick={() => onChange(item.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-medium transition-all duration-150 ${
              active
                ? "bg-[#007A74] text-white shadow-sm"
                : "text-[#94A3B8] hover:bg-[#141A20] hover:text-[#E8EDF2]"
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
          <div
            key={item.id}
            className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] transition-colors"
          >
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpenId(open ? null : item.id)}
              className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-semibold text-[#E8EDF2] transition-colors hover:bg-[#1B232B]"
            >
              <span>{item.title}</span>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform duration-200 ${
                  open ? "rotate-180 text-[#007A74]" : ""
                }`}
              />
            </button>
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  initial={{ opacity: 0.2, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-4 pt-1 text-sm leading-relaxed text-[#94A3B8]">
                    {item.content}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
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
        <div key={i} className="h-14 w-full rounded-2xl border border-[#26313B] bg-[#141A20]" />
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
          : "text-[#007A74]";
  return (
    <motion.div
      initial={{ opacity: 0.4, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
      role="status"
      className="flex items-start gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] p-4 shadow-lg"
    >
      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${color}`} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[#E8EDF2]">{title}</p>
        {description && <p className="mt-1 text-xs text-[#94A3B8]">{description}</p>}
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          className="flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] hover:bg-[#1B232B] hover:text-[#E8EDF2]"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </motion.div>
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
    <div className="rounded-3xl border border-[#26313B] bg-[#141A20] p-10 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#26313B] bg-[#1B232B]">
        <Inbox className="h-5 w-5 text-[#94A3B8]" />
      </div>
      <h3 className="text-base font-semibold text-[#E8EDF2]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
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
    <div className="rounded-3xl border border-[#EF4444]/40 bg-[#141A20] p-10 text-center">
      <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10">
        <AlertCircle className="h-5 w-5 text-[#EF4444]" />
      </div>
      <h3 className="text-base font-semibold text-[#E8EDF2]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-[#94A3B8]">{description}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 rounded-full border border-[#26313B] bg-[#0B0F14] px-5 py-2 text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
        >
          Retry
        </button>
      )}
    </div>
  );
}
