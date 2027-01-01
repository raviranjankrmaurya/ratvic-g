// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileCheck2,
  FileText,
  Pause,
  Play,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

interface HeroStageStep {
  id: string;
  step: string;
  label: string;
  statusTag: string;
  summary: string;
  rows: Array<{
    code: string;
    detail: string;
    badge: string;
    tone: "ok" | "warn" | "hold";
  }>;
  queueState: string;
  digestPreview: string;
}

const HERO_STAGES: HeroStageStep[] = [
  {
    id: "intake",
    step: "01",
    label: "Document Intake",
    statusTag: "PARSED",
    summary: "PO-2026-1042, GRN-8841, and INV-99813 normalized into typed line tables.",
    rows: [
      { code: "PO-2026-1042", detail: "2 authorized line items · INR", badge: "INDEXED", tone: "ok" },
      { code: "GRN-8841", detail: "350 total units received", badge: "CONFIRMED", tone: "ok" },
      { code: "INV-99813", detail: "Vendor invoice · 23,553.00 tax", badge: "EXTRACTED", tone: "ok" },
    ],
    queueState: "Normalized schemas ready for deterministic check",
    digestPreview: "sha256:4a91e8c2...90d4b1 (staging)",
  },
  {
    id: "match",
    step: "02",
    label: "Rust Line Match",
    statusTag: "COMPARING",
    summary: "Isolated Rust service compares SKU quantities, unit rates, and tax in fixed-point math.",
    rows: [
      { code: "CABLE-SHLD", detail: "300 x 112.00 = 33,600.00 INR", badge: "MATCHED", tone: "ok" },
      { code: "SENSOR-TX9", detail: "50 x 1,945.00 vs 1,850.00 INR", badge: "+5.14% VAR", tone: "warn" },
      { code: "TAX-CHECK", detail: "23,553.00 vs 22,698.00 INR", badge: "+855.00 INR", tone: "warn" },
    ],
    queueState: "Deterministic rule comparison active (0.50% price cap)",
    digestPreview: "rust-engine v1.0.0 · fixed-point decimal",
  },
  {
    id: "exception",
    step: "03",
    label: "Exception Flag",
    statusTag: "VARIANCE",
    summary: "SENSOR-TX9 exceeds the 0.50% unit-price threshold; tax variance exceeds 1.00 INR.",
    rows: [
      { code: "CABLE-SHLD", detail: "Variance 0.00 INR", badge: "MATCHED", tone: "ok" },
      { code: "SENSOR-TX9", detail: "Line variance +4,750.00 INR", badge: "EXCEEDED", tone: "hold" },
      { code: "TAX-DELTA", detail: "Tax variance +855.00 INR", badge: "EXCEEDED", tone: "hold" },
    ],
    queueState: "Held automatically before ERP payable posting",
    digestPreview: "net_variance: +5,605.00 INR",
  },
  {
    id: "approval",
    step: "04",
    label: "Human Approval",
    statusTag: "HUMAN REVIEW",
    summary: "Exception routed to finance approver queue with line proof and immutable SHA-256 digest.",
    rows: [
      { code: "VERDICT", detail: "HOLD_FOR_HUMAN_APPROVAL", badge: "QUEUE #1", tone: "hold" },
      { code: "APPROVER", detail: "Finance Controller · RBAC scoped", badge: "AWAITING", tone: "warn" },
      { code: "AUDIT", detail: "Append-only PostgreSQL event log", badge: "SIGNED", tone: "ok" },
    ],
    queueState: "Approval queue updated: 1 exception item requires sign-off",
    digestPreview: "audit_digest: 7e7be4cc9f5b...655050a",
  },
];

function toneClasses(tone: "ok" | "warn" | "hold"): string {
  if (tone === "ok") {
    return "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]";
  }
  if (tone === "warn") {
    return "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]";
  }
  return "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]";
}

/**
 * Interactive hero product composition demonstrating RATVIC's four-stage
 * PO-to-Invoice verification workflow without decorative particle noise.
 */
export function HeroWorkflowStage() {
  const [activeIndex, setActiveIndex] = useState(1);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  useEffect(() => {
    if (paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setActiveIndex((prev) => (prev + 1) % HERO_STAGES.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [paused, reducedMotion]);

  const current = HERO_STAGES[activeIndex];

  return (
    <div
      className="relative mx-auto w-full min-w-0 max-w-2xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="rounded-xl border border-[#26313B] bg-[#141A20] p-4 shadow-sm sm:p-6">
        {/* Product Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#26313B] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#26313B] bg-[#0B0F14] text-[#007A74]">
              <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold text-[#E8EDF2]">
                Verification Pipeline · Live Architecture Preview
              </p>
              <p className="font-mono text-[11px] text-[#94A3B8]">
                PO-2026-1042 ↔ INV-99813 ↔ GRN-8841
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Resume workflow preview" : "Pause workflow preview"}
            aria-pressed={paused}
            className="inline-flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] transition-colors hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {paused ? <Play className="h-3 w-3" aria-hidden="true" /> : <Pause className="h-3 w-3" aria-hidden="true" />}
            <span>{paused ? "Play" : "Pause"}</span>
          </button>
        </div>

        {/* Connected Source Documents Strip with gentle floating motion */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {[
            { icon: FileText, title: "Purchase Order", id: "PO-2026-1042", delayClass: "ratvic-wave-float" },
            { icon: Cpu, title: "Vendor Invoice", id: "INV-99813", delayClass: "" },
            { icon: UserCheck, title: "Goods Receipt", id: "GRN-8841", delayClass: "ratvic-wave-float" },
          ].map((doc, idx) => {
            const Icon = doc.icon;
            const highlighted = activeIndex === 0 || (activeIndex === 1 && idx < 2);
            return (
              <div
                key={doc.id}
                className={`rounded-lg border p-2.5 transition-colors duration-300 ${
                  paused || reducedMotion ? "" : doc.delayClass
                } ${
                  highlighted
                    ? "border-[#007A74] bg-[#0B0F14]"
                    : "border-[#26313B] bg-[#0B0F14]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#007A74]" aria-hidden="true" />
                  <span className="font-mono text-[10px] text-[#94A3B8]">DOC 0{idx + 1}</span>
                </div>
                <p className="mt-1.5 truncate text-[11px] font-semibold text-[#E8EDF2]">{doc.title}</p>
                <p className="truncate font-mono text-[10px] text-[#94A3B8]">{doc.id}</p>
              </div>
            );
          })}
        </div>

        {/* SVG Signal Connectors */}
        <div className="my-2 hidden sm:block" aria-hidden="true">
          <svg viewBox="0 0 540 24" className="h-5 w-full">
            <line x1="90" y1="2" x2="270" y2="20" stroke="#26313B" strokeWidth="1.25" />
            <line x1="270" y1="2" x2="270" y2="20" stroke="#007A74" strokeWidth="1.5" />
            <line x1="450" y1="2" x2="270" y2="20" stroke="#26313B" strokeWidth="1.25" />
            <circle cx="270" cy="20" r="3.5" fill="#007A74" />
          </svg>
        </div>

        {/* Interactive 4-Stage Step Selector */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Workflow verification stages">
          {HERO_STAGES.map((stage, index) => {
            const active = index === activeIndex;
            const passed = index < activeIndex;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setActiveIndex(index);
                  setPaused(true);
                }}
                className={`flex min-h-[44px] flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                  active
                    ? "border-[#007A74] bg-[#1B232B] text-[#E8EDF2]"
                    : passed
                      ? "border-[#26313B] bg-[#0B0F14] text-[#E8EDF2]"
                      : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E8EDF2]"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-1">
                  <span className="font-mono text-[10px] font-semibold text-[#007A74]">{stage.step}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      active ? "bg-[#007A74]" : passed ? "bg-[#22C55E]" : "bg-[#26313B]"
                    }`}
                  />
                </div>
                <span className="mt-1 truncate text-[11px] font-semibold">{stage.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Stage Inspection Panel */}
        <div className="mt-4 rounded-lg border border-[#26313B] bg-[#0B0F14] p-4 transition-all duration-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {current.statusTag === "HUMAN REVIEW" || current.statusTag === "VARIANCE" ? (
                <ShieldAlert className="h-4 w-4 text-[#EF4444]" aria-hidden="true" />
              ) : current.statusTag === "COMPARING" ? (
                <AlertTriangle className="h-4 w-4 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-[#22C55E]" aria-hidden="true" />
              )}
              <span className="text-xs font-semibold text-[#E8EDF2]">
                Stage {current.step}: {current.label}
              </span>
            </div>
            <span className="font-mono text-[11px] font-semibold text-[#007A74]">
              {current.statusTag}
            </span>
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{current.summary}</p>

          <div className="mt-3 space-y-2">
            {current.rows.map((row) => (
              <div
                key={row.code}
                className="flex items-center justify-between gap-2 rounded-md border border-[#26313B] bg-[#141A20] px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-mono font-semibold text-[#E8EDF2]">{row.code}</span>
                  <span className="ml-2 hidden text-[#94A3B8] sm:inline">{row.detail}</span>
                  <p className="mt-0.5 truncate text-[11px] text-[#94A3B8] sm:hidden">{row.detail}</p>
                </div>
                <span
                  className={`shrink-0 rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${toneClasses(
                    row.tone
                  )}`}
                >
                  {row.badge}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#26313B] pt-3 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
              <ArrowRight className="h-3 w-3 text-[#007A74]" aria-hidden="true" />
              {current.queueState}
            </span>
            <span className="font-mono text-[#E8EDF2]">{current.digestPreview}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
