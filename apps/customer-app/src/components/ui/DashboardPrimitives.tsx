// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useId, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownUp,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  Search,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Modal, PrimaryButton, SecondaryButton } from "../../../../../packages/ui/src";

export type StatusTone = "success" | "warning" | "error" | "info" | "neutral";

const STATUS_MAP: Record<string, { label: string; tone: StatusTone }> = {
  AUTO_APPROVE: { label: "Matched", tone: "success" },
  AUTO_CLEARED: { label: "Matched", tone: "success" },
  APPROVED: { label: "Approved", tone: "success" },
  EXACT_MATCH: { label: "Matched", tone: "success" },
  PENDING_EXTRACTION: { label: "Awaiting Review", tone: "warning" },
  EXTRACTED: { label: "Ready for Review", tone: "success" },
  VERIFIED: { label: "Verified", tone: "success" },
  ACTIVE: { label: "Active", tone: "success" },
  CONNECTED: { label: "Connected", tone: "success" },
  SUCCESS: { label: "Completed", tone: "success" },
  ALLOW: { label: "Allowed", tone: "success" },
  FULL_RECEIPT: { label: "Full Receipt", tone: "success" },
  APPROVE_WITHIN_TOLERANCE: { label: "Within Tolerance", tone: "info" },
  PARTIAL_RECEIPT: { label: "Partial Receipt", tone: "warning" },
  OVER_RECEIPT: { label: "Over Receipt", tone: "warning" },
  PENDING_APPROVAL: { label: "Needs Review", tone: "warning" },
  HOLD_FOR_HUMAN_APPROVAL: { label: "Needs Review", tone: "warning" },
  REQUIRE_HUMAN_APPROVAL: { label: "Review Required", tone: "warning" },
  PRICE_VARIANCE_EXCEEDED: { label: "Price Mismatch", tone: "warning" },
  QUANTITY_MISMATCH: { label: "Qty Mismatch", tone: "warning" },
  TAX_MISMATCH: { label: "Tax Variance", tone: "warning" },
  PROCESSING: { label: "Processing", tone: "info" },
  PENDING: { label: "Pending", tone: "warning" },
  PAUSED: { label: "Paused", tone: "neutral" },
  REJECTED: { label: "Mismatched", tone: "error" },
  MISSING_IN_PO: { label: "Missing on PO", tone: "error" },
  DISABLED_EMERGENCY: { label: "Disabled", tone: "error" },
  FAILED: { label: "Failed", tone: "error" },
  ERROR: { label: "Failed", tone: "error" },
  DENY: { label: "Blocked", tone: "error" },
};

const TONE_CLASSES: Record<StatusTone, string> = {
  success: "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]",
  warning: "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]",
  error: "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]",
  info: "border-[#3B82F6]/40 bg-[#3B82F6]/10 text-[#3B82F6]",
  neutral: "border-[#26313B] bg-[#0B0F14] text-[#94A3B8]",
};

export function StatusBadge({
  status,
  label,
  tone,
}: {
  status?: string | null;
  label?: string;
  tone?: StatusTone;
}) {
  const safeStatus = (status || "UNKNOWN").toString();
  const mapped = STATUS_MAP[safeStatus.toUpperCase()] || {
    label: safeStatus.replace(/_/g, " "),
    tone: "neutral" as StatusTone,
  };
  const finalTone = tone || mapped.tone;
  const finalLabel = label || mapped.label;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium whitespace-nowrap ${TONE_CLASSES[finalTone]}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          finalTone === "success"
            ? "bg-[#22C55E]"
            : finalTone === "warning"
              ? "bg-[#F59E0B]"
              : finalTone === "error"
                ? "bg-[#EF4444]"
                : finalTone === "info"
                  ? "bg-[#3B82F6]"
                  : "bg-[#94A3B8]"
        }`}
      />
      {finalLabel}
    </span>
  );
}

export function PageHeader({
  eyebrow,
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
    <div className="flex flex-col gap-3 pb-3 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-2xl">
        {eyebrow && (
          <p className="text-xs font-medium text-[#007A74]">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-0.5 text-2xl font-semibold text-[#E8EDF2] sm:text-[28px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm text-[#94A3B8]">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  to,
  deltaLabel,
  deltaTone = "neutral",
  accentClass = "text-[#3DDC97]",
  progressPct,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  to?: string;
  deltaLabel?: string;
  deltaTone?: StatusTone;
  accentClass?: string;
  progressPct?: number;
}) {
  const inner = (
    <motion.div
      whileHover={{ y: -2 }}
      transition={{ duration: 0.18 }}
      className="ratvic-glass-card group flex h-full flex-col justify-between rounded-2xl p-5 transition-all hover:border-[#007A74]/50 hover:shadow-md"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#94A3B8]">{title}</span>
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#007A74]/10">
            <Icon className={`h-4 w-4 ${accentClass}`} />
          </div>
        </div>
        <div className="mt-3 flex items-baseline justify-between gap-2">
          <p className="font-mono text-2xl font-semibold tracking-tight text-[#E8EDF2]">{value}</p>
          {deltaLabel && (
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${TONE_CLASSES[deltaTone]}`}
            >
              {deltaLabel}
            </span>
          )}
        </div>
      </div>

      <div className="mt-2.5 space-y-2">
        {typeof progressPct === "number" && progressPct > 0 && (
          <div className="h-1 w-full overflow-hidden rounded-full bg-[#0B0F14]">
            <div
              className="h-full rounded-full bg-[#007A74] transition-all duration-300"
              style={{ width: `${Math.min(100, progressPct)}%` }}
            />
          </div>
        )}
        <p className="truncate text-xs text-[#94A3B8]" title={description}>{description}</p>
      </div>
    </motion.div>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full focus:outline-none focus:ring-2 focus:ring-[#3DDC97]/50">
        {inner}
      </Link>
    );
  }
  return inner;
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search...",
  ariaLabel,
  className = "",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#94A3B8]" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="w-full rounded-full border border-[#26313B] bg-[#141A20] py-2 pl-9 pr-8 text-xs text-[#E8EDF2] placeholder-[#94A3B8] transition-colors focus:border-[#007A74] focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#E8EDF2]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

export function FilterBar({
  children,
  rightSlot,
}: {
  children: React.ReactNode;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-[#26313B] bg-[#141A20] p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2 shrink-0">{rightSlot}</div>}
    </div>
  );
}

export type DateRangeValue = "7d" | "30d" | "90d" | "all";

export function DateRangePicker({
  value,
  onChange,
}: {
  value: DateRangeValue;
  onChange: (next: DateRangeValue) => void;
}) {
  const options: { id: DateRangeValue; label: string }[] = [
    { id: "7d", label: "7d" },
    { id: "30d", label: "30d" },
    { id: "90d", label: "90d" },
    { id: "all", label: "All" },
  ];
  return (
    <div
      role="group"
      aria-label="Date range selector"
      className="inline-flex items-center gap-1 rounded-full border border-[#26313B] bg-[#141A20] p-1 font-mono text-xs"
    >
      <Calendar className="ml-2 mr-1 h-3.5 w-3.5 text-[#94A3B8]" />
      {options.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={`rounded-full px-3 py-1 transition-colors ${
            value === opt.id
              ? "bg-[#007A74] text-white"
              : "text-[#94A3B8] hover:text-[#E8EDF2]"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export interface DataColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  rowKey,
  pageSize = 8,
  onRowClick,
}: {
  data: T[];
  columns: DataColumn<T>[];
  rowKey: (row: T) => string;
  pageSize?: number;
  onRowClick?: (row: T) => void;
}) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    if (!sortKey) return data;
    const col = columns.find((c) => c.key === sortKey);
    if (!col?.sortValue) return data;
    const getter = col.sortValue;
    return [...data].sort((a, b) => {
      const av = getter(a);
      const bv = getter(b);
      if (typeof av === "number" && typeof bv === "number") {
        return sortAsc ? av - bv : bv - av;
      }
      return sortAsc
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [data, columns, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortAsc((v) => !v);
    } else {
      setSortKey(key);
      setSortAsc(false);
    }
    setPage(1);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#26313B] bg-[#0B0F14]/60 text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 ${col.align === "right" ? "text-right" : "text-left"}`}
                >
                  {col.sortValue ? (
                    <button
                      type="button"
                      onClick={() => handleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-[#E8EDF2]"
                    >
                      {col.header}
                      <ArrowDownUp className="h-3 w-3 opacity-70" />
                    </button>
                  ) : (
                    col.header
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#26313B]">
            {paged.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors hover:bg-[#1B232B] ${
                  onRowClick ? "cursor-pointer" : ""
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3.5 ${col.align === "right" ? "text-right" : "text-left"}`}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-[#26313B] px-4 py-2.5 text-xs text-[#94A3B8]">
          <span>
            Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, sorted.length)}{" "}
            of {sorted.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 text-[#E8EDF2] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span className="px-2 font-mono text-[11px]">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-full border border-[#26313B] bg-[#0B0F14] px-3 py-1 text-[#E8EDF2] disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export interface UploadQueueItem {
  id: string;
  file: File;
  fileName: string;
  sizeKb: number;
  stage: "uploading" | "validating" | "extracting" | "ready" | "duplicate" | "error";
  errorMessage?: string;
}

export function UploadDropzone({
  onFilesSelected,
  queue,
  onRetryItem,
  onReplaceDuplicate,
  onDismissItem,
}: {
  onFilesSelected: (files: File[]) => void;
  queue: UploadQueueItem[];
  onRetryItem: (id: string) => void;
  onReplaceDuplicate: (id: string) => void;
  onDismissItem: (id: string) => void;
}) {
  const [dragging, setDragging] = useState(false);

  const stageProgress: Record<UploadQueueItem["stage"], number> = {
    uploading: 30,
    validating: 55,
    extracting: 80,
    ready: 100,
    duplicate: 100,
    error: 100,
  };

  const stageLabel: Record<UploadQueueItem["stage"], string> = {
    uploading: "Uploading file...",
    validating: "Validating format...",
    extracting: "Extracting fields...",
    ready: "Ready for Review",
    duplicate: "Duplicate Detected",
    error: "Upload Failed",
  };

  return (
    <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-5 space-y-3">
      <label
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const list = Array.from(e.dataTransfer.files || []);
          if (list.length > 0) onFilesSelected(list);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-4 py-6 text-center transition-colors ${
          dragging
            ? "border-[#3DDC97] bg-[#007A74]/10"
            : "border-[#26313B] bg-[#0B0F14] hover:border-[#007A74]"
        }`}
      >
        <input
          type="file"
          aria-label="Upload invoices, purchase orders, or goods receipts"
          multiple
          accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
          className="sr-only"
          onChange={(e) => {
            const list = Array.from(e.target.files || []);
            if (list.length > 0) onFilesSelected(list);
            e.currentTarget.value = "";
          }}
        />
        <div className="flex items-center gap-3">
          <div className="rounded-md border border-[#26313B] bg-[#141A20] p-2">
            <Upload className="h-4 w-4 text-[#3DDC97]" />
          </div>
          <div className="text-left">
            <p className="text-xs font-medium text-[#E8EDF2]">
              Drop one or more supplier invoices, POs, or goods receipts here, or click to browse
            </p>
            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
              Supported formats: PDF, PNG, JPG, JPEG · Max 10 MB per file · Multiple files supported
            </p>
          </div>
        </div>
      </label>

      {queue.length > 0 && (
        <div className="space-y-2">
          {queue.map((item) => {
            const inProgress =
              item.stage === "uploading" ||
              item.stage === "validating" ||
              item.stage === "extracting";
            return (
              <div
                key={item.id}
                className="rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2.5 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.stage === "ready" ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" />
                    ) : item.stage === "duplicate" ? (
                      <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                    ) : item.stage === "error" ? (
                      <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                    ) : (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-[#3DDC97]" />
                    )}
                    <span className="truncate font-medium text-[#E8EDF2]">{item.fileName}</span>
                    <span className="shrink-0 font-mono text-[10px] text-[#94A3B8]">
                      {item.sizeKb} KB
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-[11px] ${
                        item.stage === "ready"
                          ? "text-[#22C55E]"
                          : item.stage === "duplicate"
                            ? "text-[#F59E0B]"
                            : item.stage === "error"
                              ? "text-[#EF4444]"
                              : "text-[#3DDC97]"
                      }`}
                    >
                      {stageLabel[item.stage]}
                    </span>
                    {item.stage === "error" && (
                      <button
                        type="button"
                        onClick={() => onRetryItem(item.id)}
                        className="rounded border border-[#26313B] bg-[#141A20] px-2 py-0.5 text-[11px] text-[#E8EDF2] hover:border-[#007A74]"
                      >
                        Retry
                      </button>
                    )}
                    {item.stage === "duplicate" && (
                      <button
                        type="button"
                        onClick={() => onReplaceDuplicate(item.id)}
                        className="rounded border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-2 py-0.5 text-[11px] text-[#F59E0B] hover:bg-[#F59E0B]/25"
                      >
                        Replace Existing
                      </button>
                    )}
                    {!inProgress && (
                      <button
                        type="button"
                        onClick={() => onDismissItem(item.id)}
                        aria-label={`Dismiss ${item.fileName}`}
                        className="text-[#94A3B8] hover:text-[#E8EDF2]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {inProgress && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#141A20]">
                    <motion.div
                      initial={{ width: "15%" }}
                      animate={{ width: `${stageProgress[item.stage]}%` }}
                      transition={{ duration: 0.25 }}
                      className="h-full rounded-full bg-[#007A74]"
                    />
                  </div>
                )}

                {item.errorMessage && (
                  <p
                    className={`text-[11px] ${
                      item.stage === "duplicate" ? "text-[#F59E0B]" : "text-[#EF4444]"
                    }`}
                  >
                    {item.errorMessage}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DocumentViewer({
  title,
  documentType,
  documentNumber,
  vendorName,
  currency,
  status,
  fileEntry,
  lineItems,
  zoom,
  onZoomIn,
  onZoomOut,
  onAttachFile,
}: {
  title: string;
  documentType: string;
  documentNumber: string;
  vendorName: string;
  currency: string;
  status: string;
  fileEntry?: { url: string; mime: string; name: string };
  lineItems: { sku: string; description: string; quantity: number; unitPrice: number }[];
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onAttachFile: (file: File) => void;
}) {
  return (
    <div className="flex h-full flex-col space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26313B] pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#3DDC97]" />
          <span className="text-xs font-medium text-[#E8EDF2]">{fileEntry?.name || title}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onZoomOut}
            aria-label="Zoom out"
            className="rounded border border-[#26313B] bg-[#141A20] p-1 text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <span className="w-10 text-center font-mono text-[11px] text-[#E8EDF2]">{zoom}%</span>
          <button
            type="button"
            onClick={onZoomIn}
            aria-label="Zoom in"
            className="rounded border border-[#26313B] bg-[#141A20] p-1 text-[#94A3B8] hover:text-[#E8EDF2]"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          {fileEntry && (
            <a
              href={fileEntry.url}
              download={fileEntry.name}
              className="ml-1 inline-flex items-center gap-1 rounded border border-[#26313B] bg-[#141A20] px-2 py-1 text-[11px] text-[#3DDC97] hover:border-[#007A74]"
            >
              <Download className="h-3 w-3" /> Download
            </a>
          )}
        </div>
      </div>

      {fileEntry?.mime.includes("pdf") ? (
        <iframe
          src={fileEntry.url}
          title={documentNumber}
          className="w-full rounded border border-[#26313B] bg-white"
          style={{ height: `${Math.round((460 * zoom) / 100)}px` }}
        />
      ) : fileEntry ? (
        <div className="max-h-[480px] overflow-auto rounded border border-[#26313B] bg-[#141A20] p-3">
          <img
            src={fileEntry.url}
            alt={documentNumber}
            style={{ width: `${zoom}%` }}
            className="mx-auto max-w-none object-contain"
          />
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between rounded border border-[#26313B] bg-[#141A20] p-5">
          <div>
            <div className="flex items-center justify-between border-b border-[#26313B] pb-3">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">
                  Digital Document Summary
                </p>
                <p className="mt-0.5 text-sm font-semibold text-[#E8EDF2]">{documentNumber}</p>
              </div>
              <StatusBadge status={status} />
            </div>

            <div
              className="mt-4 space-y-3"
              style={{ fontSize: `${Math.max(11, Math.round((12 * zoom) / 100))}px` }}
            >
              <div className="grid gap-2 sm:grid-cols-2 text-xs">
                <div>
                  <span className="text-[#94A3B8]">Document Type: </span>
                  <span className="font-medium text-[#E8EDF2]">
                    {documentType.replace(/_/g, " ")}
                  </span>
                </div>
                <div>
                  <span className="text-[#94A3B8]">Supplier: </span>
                  <span className="font-medium text-[#E8EDF2]">{vendorName}</span>
                </div>
              </div>

              <div className="border-t border-[#26313B] pt-3">
                <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-[#94A3B8]">
                  Extracted Line Items
                </p>
                <div className="divide-y divide-[#26313B] rounded border border-[#26313B] bg-[#0B0F14]">
                  {lineItems.length === 0 ? (
                    <p className="p-3 text-xs text-[#94A3B8]">No itemized lines recorded.</p>
                  ) : (
                    lineItems.map((li, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div>
                          <span className="font-mono font-medium text-[#E8EDF2]">{li.sku}</span>
                          <span className="ml-2 text-[#94A3B8]">
                            {li.quantity} × {li.unitPrice.toFixed(2)}
                          </span>
                        </div>
                        <span className="font-mono text-[#3DDC97]">
                          {currency} {(li.quantity * li.unitPrice).toFixed(2)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>

          <label className="mt-5 flex cursor-pointer items-center justify-center gap-2 rounded border border-dashed border-[#26313B] bg-[#0B0F14] px-3 py-2.5 text-xs text-[#94A3B8] hover:border-[#007A74] hover:text-[#E8EDF2]">
            <Upload className="h-3.5 w-3.5 text-[#3DDC97]" />
            <span>Attach PDF, PNG, or JPG scan to inspect inline</span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onAttachFile(f);
              }}
            />
          </label>
        </div>
      )}
    </div>
  );
}

export function ExtractionField({
  label,
  value,
  editable,
  onChange,
  mono = false,
}: {
  label: string;
  value: string;
  editable?: boolean;
  onChange?: (val: string) => void;
  mono?: boolean;
}) {
  const inputId = useId();
  return (
    <div>
      <label htmlFor={editable && onChange ? inputId : undefined} className="block text-[11px] font-medium text-[#94A3B8]">
        {label}
      </label>
      {editable && onChange ? (
        <input
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`mt-1 w-full rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2] focus:border-[#007A74] focus:outline-none ${
            mono ? "font-mono" : ""
          }`}
        />
      ) : (
        <p className={`mt-1 text-xs font-medium text-[#E8EDF2] ${mono ? "font-mono" : ""}`}>
          {value || "—"}
        </p>
      )}
    </div>
  );
}

export function DiscrepancyCard({
  sku,
  description,
  currency,
  poQty,
  invQty,
  poPrice,
  invPrice,
  poLineTotal,
  invLineTotal,
  varianceAmount,
  status,
  exceptionReason,
}: {
  sku: string;
  description: string;
  currency: string;
  poQty: number;
  invQty: number;
  poPrice: number;
  invPrice: number;
  poLineTotal: number;
  invLineTotal: number;
  varianceAmount: number;
  status: string;
  exceptionReason?: string | null;
}) {
  const qtyMatched = poQty === invQty;
  const priceMatched = Math.abs(poPrice - invPrice) < 0.005;

  return (
    <div className="rounded-2xl border border-[#26313B] bg-[#0B0F14] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-xs font-semibold text-[#E8EDF2]">{sku}</p>
          {description && <p className="text-[11px] text-[#94A3B8]">{description}</p>}
        </div>
        <StatusBadge status={status} />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded border border-[#26313B] bg-[#141A20] p-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
            Purchase Order
          </p>
          <p className="mt-1 font-mono text-xs text-[#E8EDF2]">
            {poQty} units × {currency} {poPrice.toFixed(2)} ={" "}
            <strong className="text-[#3DDC97]">
              {currency} {poLineTotal.toFixed(2)}
            </strong>
          </p>
        </div>
        <div className="rounded border border-[#26313B] bg-[#141A20] p-3">
          <p className="text-[10px] font-medium uppercase tracking-wider text-[#94A3B8]">
            Supplier Invoice
          </p>
          <p className="mt-1 font-mono text-xs text-[#E8EDF2]">
            {invQty} units × {currency} {invPrice.toFixed(2)} ={" "}
            <strong className={varianceAmount === 0 ? "text-[#3DDC97]" : "text-[#F59E0B]"}>
              {currency} {invLineTotal.toFixed(2)}
            </strong>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-xs">
        <span className={qtyMatched ? "text-[#22C55E]" : "text-[#F59E0B]"}>
          Quantity: {qtyMatched ? "Matched" : `Mismatch (${invQty - poQty})`}
        </span>
        <span className="text-[#26313B]">•</span>
        <span className={priceMatched ? "text-[#22C55E]" : "text-[#F59E0B]"}>
          Unit Price: {priceMatched ? "Matched" : "Mismatch"}
        </span>
        <span className="text-[#26313B]">•</span>
        <span className={varianceAmount === 0 ? "text-[#94A3B8]" : "font-medium text-[#F59E0B]"}>
          Difference: {currency} {Math.abs(varianceAmount).toFixed(2)}
        </span>
      </div>

      {exceptionReason && (
        <div className="flex items-start gap-2 rounded border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#F59E0B]">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{exceptionReason}</span>
        </div>
      )}
    </div>
  );
}

export function ReconciliationSummary({
  purchaseOrderNumber,
  invoiceNumber,
  currency,
  poGrandTotal,
  invoiceGrandTotal,
  totalVariance,
  decision,
  exceptions,
}: {
  purchaseOrderNumber: string;
  invoiceNumber: string;
  currency: string;
  poGrandTotal: number;
  invoiceGrandTotal: number;
  totalVariance: number;
  decision: string;
  exceptions: string[];
}) {
  return (
    <div className="rounded-2xl border border-[#007A74]/70 bg-[#0B0F14] p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-mono text-xs font-medium text-[#E8EDF2]">
          {purchaseOrderNumber} &rarr; {invoiceNumber}
        </div>
        <StatusBadge status={decision} />
      </div>
      <div className="grid gap-3 sm:grid-cols-3 text-xs">
        <div className="rounded border border-[#26313B] bg-[#141A20] p-3">
          <p className="text-[#94A3B8]">Purchase Order Total</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[#E8EDF2]">
            {currency} {poGrandTotal.toFixed(2)}
          </p>
        </div>
        <div className="rounded border border-[#26313B] bg-[#141A20] p-3">
          <p className="text-[#94A3B8]">Invoice Total</p>
          <p className="mt-1 font-mono text-sm font-semibold text-[#E8EDF2]">
            {currency} {invoiceGrandTotal.toFixed(2)}
          </p>
        </div>
        <div className="rounded border border-[#26313B] bg-[#141A20] p-3">
          <p className="text-[#94A3B8]">Net Difference</p>
          <p
            className={`mt-1 font-mono text-sm font-semibold ${
              totalVariance === 0 ? "text-[#22C55E]" : "text-[#F59E0B]"
            }`}
          >
            {currency} {Math.abs(totalVariance).toFixed(2)}
          </p>
        </div>
      </div>
      {exceptions.length > 0 && (
        <ul className="space-y-1 text-xs text-[#F59E0B]">
          {exceptions.map((ex, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{ex}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export interface ActivityEventItem {
  id: string;
  description: string;
  actor: string;
  timestamp: string;
  status: string;
  to: string;
}

export function ActivityTimeline({ items }: { items: ActivityEventItem[] }) {
  return (
    <div className="divide-y divide-[#26313B]">
      {items.map((item) => (
        <Link
          key={item.id}
          to={item.to}
          className="flex items-start justify-between gap-3 py-3 text-xs transition-colors hover:bg-[#1B232B]/60 px-3 -mx-3 rounded-xl"
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium text-[#E8EDF2]">{item.description}</p>
              <StatusBadge status={item.status} />
            </div>
            <p className="text-[11px] text-[#94A3B8]">{item.actor}</p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-[#94A3B8]">
            {item.timestamp}
            <ArrowRight className="h-3 w-3 opacity-60" />
          </span>
        </Link>
      ))}
    </div>
  );
}

export function ConfirmationDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <div className="space-y-4">
        <p className="text-sm leading-relaxed text-[#94A3B8]">{description}</p>
        <div className="flex justify-end gap-3 pt-1">
          <SecondaryButton type="button" onClick={onCancel}>
            Cancel
          </SecondaryButton>
          {danger ? (
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-full bg-[#EF4444] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#EF4444]/90"
            >
              {confirmLabel}
            </button>
          ) : (
            <PrimaryButton type="button" onClick={onConfirm}>
              {confirmLabel}
            </PrimaryButton>
          )}
        </div>
      </div>
    </Modal>
  );
}
