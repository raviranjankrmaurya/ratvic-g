// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  Pause,
  Play,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

interface WorkflowPhase {
  id: string;
  label: string;
  documentState: string;
  poCompareState: string;
  queueBadge: string;
  queueTone: "ok" | "warn" | "hold";
  sensorStatus: string;
  sensorTone: "ok" | "warn" | "hold";
  cableStatus: string;
  verdictLabel: string;
  progressPct: number;
  note: string;
  chips: [string, string, string];
}

const PHASES: WorkflowPhase[] = [
  {
    id: "ingest",
    label: "1. Invoice & PO Enter",
    documentState: "INV-99813 PDF parsed · 2 SKUs",
    poCompareState: "Waiting for PO-2026-1042 baseline",
    queueBadge: "QUEUED",
    queueTone: "ok",
    sensorStatus: "PARSED",
    sensorTone: "ok",
    cableStatus: "PARSED",
    verdictLabel: "INGESTED",
    progressPct: 25,
    note: "Vendor invoice tables extracted and checked for arithmetic subtotal parity before comparison.",
    chips: ["PO-2026-1042", "INV-99813", "INR 154,403"],
  },
  {
    id: "compare",
    label: "2. Fixed-Point Compare",
    documentState: "INV-99813 ↔ PO-2026-1042 ↔ GRN-8841",
    poCompareState: "Rust engine validating 0.50% tolerance",
    queueBadge: "EVALUATING",
    queueTone: "warn",
    sensorStatus: "+5.14% PRICE",
    sensorTone: "warn",
    cableStatus: "MATCHED",
    verdictLabel: "RULES ACTIVE",
    progressPct: 55,
    note: "CABLE-SHLD matches PO at 33,600.00 INR; SENSOR-TX9 shows 1,945.00 vs 1,850.00 INR.",
    chips: ["CABLE-SHLD OK", "0.50% Cap", "SENSOR +5.14%"],
  },
  {
    id: "discrepancy",
    label: "3. Variance Held",
    documentState: "Net delta +5,605.00 INR isolated",
    poCompareState: "Tax variance +855.00 INR flagged",
    queueBadge: "EXCEPTION",
    queueTone: "hold",
    sensorStatus: "PRICE_VARIANCE",
    sensorTone: "hold",
    cableStatus: "MATCHED",
    verdictLabel: "HOLD_FOR_HUMAN_APPROVAL",
    progressPct: 80,
    note: "Out-of-tolerance variance blocks automatic approval and attaches line evidence to the exception.",
    chips: ["+4,750 Line Var", "+855 Tax Var", "Held Safely"],
  },
  {
    id: "approval",
    label: "4. Human Review Queue",
    documentState: "Exception packet signed with SHA-256",
    poCompareState: "Finance reviewer resolves or rejects",
    queueBadge: "REVIEW READY",
    queueTone: "ok",
    sensorStatus: "AWAITING SIGN-OFF",
    sensorTone: "warn",
    cableStatus: "VERIFIED",
    verdictLabel: "AUDIT DIGEST LOGGED",
    progressPct: 100,
    note: "Authorized operator approves or rejects with recorded rationale and immutable audit log.",
    chips: ["RBAC Review", "SHA-256 Digest", "Audit Logged"],
  },
];

function statusStyle(tone: "ok" | "warn" | "hold"): string {
  if (tone === "ok") return "ratvic-pill-ok";
  if (tone === "warn") return "ratvic-pill-warn";
  return "ratvic-pill-hold";
}

/**
 * BILL-inspired 50/50 animated Document Workflow Stage combining step copy on the left
 * with an illuminated, animated document capture preview card on the right.
 */
export function DocumentWorkflowStage() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);
  const [phaseIdx, setPhaseIdx] = useState(0);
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
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || paused || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setPhaseIdx((prev) => (prev + 1) % PHASES.length);
    }, 3600);
    return () => window.clearInterval(timer);
  }, [inView, paused, reducedMotion]);

  const phase = PHASES[phaseIdx];

  return (
    <div
      ref={containerRef}
      className="grid items-center gap-10 lg:grid-cols-12"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {/* Left Copy + Stepper Controls (BILL AP Split Style) */}
      <div className="min-w-0 lg:col-span-5">
        <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#007A74]">
          Document Intelligence &amp; Capture
        </p>
        <h2 className="mt-2.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
          From supplier PDF intake to verified approval queue
        </h2>
        <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
          {phase.note}
        </p>

        <div className="mt-6 space-y-2">
          {PHASES.map((item, idx) => {
            const active = idx === phaseIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPhaseIdx(idx);
                  setPaused(true);
                }}
                aria-current={active ? "step" : undefined}
                className={`flex w-full items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                  active
                    ? "border-[#007A74] bg-[#1B232B] text-[#E8EDF2]"
                    : "border-[#26313B] bg-[#0B0F14] text-[#94A3B8] hover:text-[#E8EDF2]"
                }`}
              >
                <span>{item.label}</span>
                <span className="font-mono text-[10px] text-[#007A74]">{item.progressPct}%</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Link
            to="/solutions/document-processing"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <span>Explore Document Processing</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={
              paused
                ? "Play Flow — resume document workflow animation"
                : "Pause Flow — pause document workflow animation"
            }
            aria-pressed={paused}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-1 text-xs font-medium text-[#E8EDF2] hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {paused ? (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{paused ? "Play Flow" : "Pause Flow"}</span>
          </button>
        </div>
      </div>

      {/* Right Animated Stage Framed in Soft Tinted Backdrop */}
      <div className="min-w-0 lg:col-span-7">
        <div className="ratvic-stage-warm relative overflow-hidden rounded-2xl border border-[#26313B] p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1 text-xs font-semibold text-[#E8EDF2] shadow-sm">
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
              Capture
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold ${statusStyle(phase.queueTone)}`}>
              {phase.queueBadge}
            </span>
          </div>

          {/* Floating Extracted Document Sheet (BILL Capture Animation Inspiration) */}
          <div className="relative mx-auto mt-6 max-w-md rounded-2xl border border-[#26313B] bg-[#141A20] p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#26313B] pb-3">
              <div>
                <p className="text-[11px] font-semibold text-[#E8EDF2]">Vendor Invoice Sheet</p>
                <p className="font-mono text-[11px] text-[#94A3B8]">{phase.documentState}</p>
              </div>
              {phase.queueTone === "hold" ? (
                <ShieldAlert className="h-6 w-6 shrink-0 text-[#EF4444]" aria-hidden="true" />
              ) : phase.queueTone === "warn" ? (
                <AlertTriangle className="h-6 w-6 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-6 w-6 shrink-0 text-[#22C55E]" aria-hidden="true" />
              )}
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-2">
                <span className="font-mono font-medium text-[#E8EDF2]">CABLE-SHLD</span>
                <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusStyle("ok")}`}>
                  {phase.cableStatus}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-2">
                <span className="font-mono font-medium text-[#E8EDF2]">SENSOR-TX9</span>
                <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusStyle(phase.sensorTone)}`}>
                  {phase.sensorStatus}
                </span>
              </div>
            </div>

            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F14]" aria-hidden="true">
              <div
                className="h-full origin-left rounded-full bg-[#007A74] transition-transform duration-500 ease-out"
                style={{ transform: `scaleX(${phase.progressPct / 100})` }}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="text-[#94A3B8]">{phase.poCompareState}</span>
              <span className="font-mono font-semibold text-[#007A74]">{phase.verdictLabel}</span>
            </div>
          </div>

          {/* Floating Synced Tag Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {phase.chips.map((chip) => (
              <span
                key={chip}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#26313B] bg-[#141A20] px-3 py-1 font-mono text-[11px] font-medium text-[#E8EDF2] shadow-sm"
              >
                <Sparkles className="h-3 w-3 text-[#007A74]" aria-hidden="true" />
                {chip}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
