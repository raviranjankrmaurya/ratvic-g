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
  Sparkles,
  UserCheck,
} from "lucide-react";

interface HeroStageStep {
  id: string;
  step: string;
  label: string;
  statusTag: string;
  pillText: string;
  summary: string;
  rows: Array<{
    code: string;
    detail: string;
    badge: string;
    tone: "ok" | "warn" | "hold";
  }>;
  verdictTitle: string;
  queueState: string;
  digestPreview: string;
}

const HERO_STAGES: HeroStageStep[] = [
  {
    id: "intake",
    step: "01",
    label: "Document Intake",
    statusTag: "PARSED",
    pillText: "PO-2026-1042 & INV-99813 indexed",
    summary: "PO-2026-1042, GRN-8841, and INV-99813 normalized into typed line tables.",
    rows: [
      { code: "PO-2026-1042", detail: "2 authorized line items · INR", badge: "INDEXED", tone: "ok" },
      { code: "GRN-8841", detail: "350 total units received", badge: "CONFIRMED", tone: "ok" },
      { code: "INV-99813", detail: "Vendor invoice · 23,553.00 tax", badge: "EXTRACTED", tone: "ok" },
    ],
    verdictTitle: "SCHEMA_VALIDATED",
    queueState: "Normalized schemas ready for check",
    digestPreview: "sha256:4a91e8c2...90d4b1",
  },
  {
    id: "match",
    step: "02",
    label: "Rust Line Match",
    statusTag: "COMPARING",
    pillText: "Rust fixed-point check · 0.50% cap",
    summary: "Isolated Rust service compares SKU quantities, unit rates, and tax in fixed-point math.",
    rows: [
      { code: "CABLE-SHLD", detail: "300 x 112.00 = 33,600.00 INR", badge: "MATCHED", tone: "ok" },
      { code: "SENSOR-TX9", detail: "50 x 1,945.00 vs 1,850.00 INR", badge: "+5.14% VAR", tone: "warn" },
      { code: "TAX-CHECK", detail: "23,553.00 vs 22,698.00 INR", badge: "+855.00 INR", tone: "warn" },
    ],
    verdictTitle: "VARIANCE_DETECTED",
    queueState: "Deterministic rule comparison active",
    digestPreview: "rust-engine v1.0.0 · decimal exact",
  },
  {
    id: "exception",
    step: "03",
    label: "Exception Flag",
    statusTag: "VARIANCE",
    pillText: "SENSOR-TX9 variance +5,605.00 held",
    summary: "SENSOR-TX9 exceeds the 0.50% unit-price threshold; tax variance exceeds 1.00 INR.",
    rows: [
      { code: "CABLE-SHLD", detail: "Variance 0.00 INR", badge: "MATCHED", tone: "ok" },
      { code: "SENSOR-TX9", detail: "Line variance +4,750.00 INR", badge: "EXCEEDED", tone: "hold" },
      { code: "TAX-DELTA", detail: "Tax variance +855.00 INR", badge: "EXCEEDED", tone: "hold" },
    ],
    verdictTitle: "TOLERANCE_EXCEEDED",
    queueState: "Held automatically before ERP posting",
    digestPreview: "net_variance: +5,605.00 INR",
  },
  {
    id: "approval",
    step: "04",
    label: "Human Approval",
    statusTag: "HUMAN REVIEW",
    pillText: "Routed to Finance Controller queue",
    summary: "Exception routed to finance approver queue with line proof and immutable SHA-256 digest.",
    rows: [
      { code: "VERDICT", detail: "HOLD_FOR_HUMAN_APPROVAL", badge: "QUEUE #1", tone: "hold" },
      { code: "APPROVER", detail: "Finance Controller · RBAC scoped", badge: "AWAITING", tone: "warn" },
      { code: "AUDIT", detail: "Append-only PostgreSQL event log", badge: "SIGNED", tone: "ok" },
    ],
    verdictTitle: "HOLD_FOR_HUMAN_APPROVAL",
    queueState: "Approval queue: 1 item needs sign-off",
    digestPreview: "sha256:7e7be4cc...655050a",
  },
];

function toneClasses(tone: "ok" | "warn" | "hold"): string {
  if (tone === "ok") return "ratvic-pill-ok";
  if (tone === "warn") return "ratvic-pill-warn";
  return "ratvic-pill-hold";
}

/**
 * BILL-inspired 3-column visual hero bento combining:
 * 1) Live 4-stage interactive workflow controls & SKU matrix,
 * 2) Center high-clarity architectural photo with synced floating status pills,
 * 3) Right-side financial verification packet & SHA-256 digest receipt card.
 */
export function HeroWorkflowStage() {
  const [activeIndex, setActiveIndex] = useState(1);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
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
      className="mx-auto w-full max-w-7xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Card 1 (Left): Interactive Workflow Stage Switcher & Line Status */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#26313B] bg-[#141A20] p-5 shadow-sm lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-[#26313B] pb-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#26313B] bg-[#0B0F14] text-[#007A74]">
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#E8EDF2]">Verification Pipeline</p>
                  <p className="truncate font-mono text-[10px] text-[#94A3B8]">
                    PO-2026-1042 ↔ INV-99813 ↔ GRN-8841
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPaused((p) => !p)}
                aria-label={paused ? "Play workflow preview" : "Pause workflow preview"}
                aria-pressed={paused}
                className="inline-flex min-h-[30px] shrink-0 items-center gap-1 rounded-lg border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] transition-colors hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
              >
                {paused ? (
                  <Play className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <Pause className="h-3 w-3" aria-hidden="true" />
                )}
                <span>{paused ? "Play" : "Pause"}</span>
              </button>
            </div>

            {/* Interactive Stage Tabs */}
            <div
              className="mt-3.5 grid grid-cols-2 gap-2"
              role="tablist"
              aria-label="Workflow verification stages"
            >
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
                    className={`flex min-h-[42px] flex-col items-start rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                      active
                        ? "border-[#007A74] bg-[#1B232B] text-[#E8EDF2]"
                        : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E8EDF2]"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-semibold text-[#007A74]">
                        {stage.step}
                      </span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          active ? "bg-[#007A74]" : passed ? "bg-[#22C55E]" : "bg-[#26313B]"
                        }`}
                      />
                    </div>
                    <span className="mt-0.5 truncate text-[11px] font-semibold">{stage.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Stage Title & Line Items */}
            <div className="mt-3.5 rounded-xl border border-[#26313B] bg-[#0B0F14] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#E8EDF2]">
                  Stage {current.step}: {current.label}
                </span>
                <span className="font-mono text-[10px] font-semibold text-[#007A74]">
                  {current.statusTag}
                </span>
              </div>
              <div className="mt-2.5 space-y-1.5">
                {current.rows.map((row) => (
                  <div
                    key={row.code}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="truncate font-mono font-medium text-[#E8EDF2]">{row.code}</span>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${toneClasses(
                        row.tone
                      )}`}
                    >
                      {row.badge}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
            <ArrowRight className="h-3 w-3 shrink-0 text-[#007A74]" aria-hidden="true" />
            <span className="truncate">{current.queueState}</span>
          </p>
        </div>

        {/* Card 2 (Center): High-Clarity Operational Image + Floating Animated AI Extraction Chips */}
        <div className="ratvic-media-surface relative min-h-[290px] overflow-hidden rounded-2xl border border-[#26313B] lg:col-span-4 lg:min-h-[340px]">
          <img
            src="/assets/images/hero-operations-facility-800.webp"
            srcSet="/assets/images/hero-operations-facility-400.webp 400w, /assets/images/hero-operations-facility-800.webp 800w"
            sizes="(max-width: 1023px) 92vw, 32vw"
            alt="RATVIC enterprise operations and automated workflow verification environment"
            width={800}
            height={450}
            loading="eager"
            fetchPriority="high"
            decoding="sync"
            className="h-full w-full object-cover"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0F14]/90 via-[#0B0F14]/35 to-transparent"
          />

          {/* Floating Synced Status Pills (BILL middle-card style) */}
          <div className="absolute inset-x-4 bottom-4 top-4 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#0B0F14]/75 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                <Cpu className="h-3.5 w-3.5 text-[#8AB4F8]" aria-hidden="true" />
                <span>Rust Engine Active</span>
              </span>
              <span className="rounded-full border border-white/20 bg-[#0B0F14]/75 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#8AB4F8] backdrop-blur-md">
                STAGE {current.step}
              </span>
            </div>

            <div className="space-y-2.5">
              <div
                className={`inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#111820] shadow-lg ${
                  paused || reducedMotion ? "" : "ratvic-wave-float"
                }`}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0B57D0] text-white">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                </span>
                <span>{current.pillText}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-[#0B0F14]/80 px-2.5 py-1 font-mono text-[10px] text-white backdrop-blur-md">
                  <FileText className="h-3 w-3 text-[#8AB4F8]" aria-hidden="true" />
                  3 Docs Synced
                </span>
                <span className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-[#0B0F14]/80 px-2.5 py-1 font-mono text-[10px] text-white backdrop-blur-md">
                  <UserCheck className="h-3 w-3 text-[#8AB4F8]" aria-hidden="true" />
                  Human Gate Enforced
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3 (Right): Financial Receipt & Deterministic Audit Packet Card */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-[#26313B] bg-[#141A20] p-5 shadow-sm lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                Deterministic Verdict
              </span>
              <span
                className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                  activeIndex === 0 ? "ratvic-pill-ok" : activeIndex === 1 ? "ratvic-pill-warn" : "ratvic-pill-hold"
                }`}
              >
                {current.statusTag}
              </span>
            </div>

            <div className="mt-4 rounded-xl border border-[#26313B] bg-[#0B0F14] p-4">
              <p className="text-[11px] font-medium text-[#94A3B8]">Vendor Invoice Grand Total</p>
              <p className="mt-1 font-heading text-3xl font-semibold tabular-nums text-[#E8EDF2]">
                INR 154,403.00
              </p>

              <div className="mt-4 space-y-2 border-t border-[#26313B] pt-3 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Authorized PO Baseline</span>
                  <span className="font-mono font-medium text-[#E8EDF2]">INR 148,798.00</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94A3B8]">Net Computed Variance</span>
                  <span className="font-mono font-semibold text-[#007A74]">+5,605.00</span>
                </div>
              </div>
            </div>

            <div className="mt-3.5 flex items-start gap-2.5 rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-3">
              {current.statusTag === "HUMAN REVIEW" || current.statusTag === "VARIANCE" ? (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
              ) : current.statusTag === "COMPARING" ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-semibold text-[#E8EDF2]">
                  {current.verdictTitle}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-[#94A3B8]">{current.summary}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#26313B] pt-3 font-mono text-[11px]">
            <span className="text-[#94A3B8]">Audit Digest</span>
            <span className="truncate font-semibold text-[#E8EDF2]">{current.digestPreview}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
