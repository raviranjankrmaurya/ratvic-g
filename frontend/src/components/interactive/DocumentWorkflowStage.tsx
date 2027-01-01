// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileSpreadsheet,
  LockKeyhole,
  Pause,
  Play,
  ShieldAlert,
  UserCheck,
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
  },
];

function statusStyle(tone: "ok" | "warn" | "hold"): string {
  if (tone === "ok") return "border-[#22C55E]/40 bg-[#22C55E]/10 text-[#22C55E]";
  if (tone === "warn") return "border-[#F59E0B]/40 bg-[#F59E0B]/10 text-[#F59E0B]";
  return "border-[#EF4444]/40 bg-[#EF4444]/10 text-[#EF4444]";
}

/**
 * Animated product workflow visualization showing how RATVIC moves invoices,
 * POs, and goods receipts through matching, discrepancy detection, and approval.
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
      className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-5 sm:p-8"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#26313B] pb-5">
        <div>
          <p className="text-xs font-medium text-[#007A74]">Product Workflow · Synthetic Sample Flow</p>
          <h2 className="mt-1 text-xl font-semibold text-[#E8EDF2]">
            From supplier PDF intake to verified approval queue
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            aria-label={paused ? "Play Flow — resume document workflow animation" : "Pause Flow — pause document workflow animation"}
            aria-pressed={paused}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs font-medium text-[#E8EDF2] hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {paused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{paused ? "Play Flow" : "Pause Flow"}</span>
          </button>
        </div>
      </div>

      {/* Step tabs + horizontal progress bar */}
      <div className="mt-5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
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
                className={`min-h-[42px] rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                  active
                    ? "border-[#007A74] bg-[#141A20] text-[#E8EDF2]"
                    : "border-[#26313B] bg-[#141A20] text-[#94A3B8] hover:text-[#E8EDF2]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#141A20]" aria-hidden="true">
          <div
            className="h-full origin-left rounded-full bg-[#007A74] transition-transform duration-500 ease-out"
            style={{ transform: `scaleX(${phase.progressPct / 100})` }}
          />
        </div>
      </div>

      {/* Three Connected Pipeline Columns */}
      <div className="mt-6 grid gap-4 lg:grid-cols-12">
        {/* Column A: Document Intake */}
        <div className="rounded-xl border border-[#26313B] bg-[#141A20] p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8EDF2]">
              <FileSpreadsheet className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Document Intake
            </span>
            <span className="font-mono text-[10px] text-[#94A3B8]">SCHEMA LOCKED</span>
          </div>
          <p className="mt-2 font-mono text-xs text-[#E8EDF2]">{phase.documentState}</p>
          <div className="mt-3 space-y-2 border-t border-[#26313B] pt-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[#94A3B8]">PO Total</span>
              <span className="font-mono tabular-nums text-[#E8EDF2]">INR 148,798.00</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-[#94A3B8]">Invoice Total</span>
              <span className="font-mono tabular-nums text-[#E8EDF2]">INR 154,403.00</span>
            </div>
          </div>
        </div>

        {/* Column B: Line Comparison Matrix */}
        <div className="rounded-xl border border-[#26313B] bg-[#141A20] p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8EDF2]">
              <LockKeyhole className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Deterministic Line Check
            </span>
            <span className="font-mono text-[10px] text-[#94A3B8]">RUST</span>
          </div>
          <p className="mt-2 text-xs text-[#94A3B8]">{phase.poCompareState}</p>
          <div className="mt-3 space-y-2">
            <div className="flex items-center justify-between rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-2 text-xs">
              <span className="font-mono font-medium text-[#E8EDF2]">CABLE-SHLD</span>
              <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusStyle("ok")}`}>
                {phase.cableStatus}
              </span>
            </div>
            <div className="flex items-center justify-between rounded border border-[#26313B] bg-[#0B0F14] px-2.5 py-2 text-xs">
              <span className="font-mono font-medium text-[#E8EDF2]">SENSOR-TX9</span>
              <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusStyle(phase.sensorTone)}`}>
                {phase.sensorStatus}
              </span>
            </div>
          </div>
        </div>

        {/* Column C: Review Queue Transition */}
        <div className="rounded-xl border border-[#26313B] bg-[#141A20] p-4 lg:col-span-4">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E8EDF2]">
              <UserCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
              Approval Queue State
            </span>
            <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${statusStyle(phase.queueTone)}`}>
              {phase.queueBadge}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2">
            {phase.queueTone === "hold" ? (
              <ShieldAlert className="h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
            ) : phase.queueTone === "warn" ? (
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
            )}
            <span className="font-mono text-xs font-semibold text-[#E8EDF2]">{phase.verdictLabel}</span>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#94A3B8]">{phase.note}</p>
        </div>
      </div>
    </div>
  );
}
