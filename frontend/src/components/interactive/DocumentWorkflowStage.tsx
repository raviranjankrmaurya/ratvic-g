// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, FileSpreadsheet } from "lucide-react";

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
  image: string;
  image400: string;
  imageAlt: string;
}

const PHASES: WorkflowPhase[] = [
  {
    id: "ingest",
    label: "1. Invoice & PO Enter",
    documentState: "INV-99813 · 2 line items parsed",
    poCompareState: "Matched against PO-2026-1042",
    queueBadge: "Captured",
    queueTone: "ok",
    sensorStatus: "Extracted",
    sensorTone: "ok",
    cableStatus: "Extracted",
    verdictLabel: "Subtotal Parity Verified",
    progressPct: 25,
    note: "Vendor invoice PDFs extract into structured tables checked for header and tax parity before line comparison.",
    image: "/assets/images/doc-ap-scanning.jpg",
    image400: "/assets/images/doc-ap-scanning-400.jpg",
    imageAlt: "Accounts payable coordinator digitizing vendor paper invoices with a sheet-fed scanner",
  },
  {
    id: "compare",
    label: "2. Fixed-Point Compare",
    documentState: "INV-99813 · PO-2026-1042 · GRN-8841",
    poCompareState: "Checking 0.50% unit price tolerance",
    queueBadge: "Comparing",
    queueTone: "warn",
    sensorStatus: "+5.14% Variance",
    sensorTone: "warn",
    cableStatus: "Matched",
    verdictLabel: "Tolerance Evaluation Active",
    progressPct: 55,
    note: "CABLE-SHLD matches PO pricing at 33,600.00 INR while SENSOR-TX9 detects a unit-price increase.",
    image: "/assets/images/doc-line-check.jpg",
    image400: "/assets/images/doc-line-check-400.jpg",
    imageAlt: "Financial analyst comparing multi-column line-item totals across dual monitors",
  },
  {
    id: "discrepancy",
    label: "3. Variance Held",
    documentState: "Net difference +5,605.00 INR flagged",
    poCompareState: "Tax delta +855.00 INR isolated",
    queueBadge: "Exception",
    queueTone: "hold",
    sensorStatus: "Exceeds Cap",
    sensorTone: "hold",
    cableStatus: "Matched",
    verdictLabel: "Hold For Human Approval",
    progressPct: 80,
    note: "Out-of-tolerance variances pause automatically before ledger posting with side-by-side line evidence.",
    image: "/assets/images/doc-exception-review.jpg",
    image400: "/assets/images/doc-exception-review-400.jpg",
    imageAlt: "Senior compliance officer inspecting a flagged invoice line-item variance",
  },
  {
    id: "approval",
    label: "4. Human Review Queue",
    documentState: "Exception packet ready for review",
    poCompareState: "Finance reviewer records final action",
    queueBadge: "Review Ready",
    queueTone: "ok",
    sensorStatus: "Awaiting Sign-Off",
    sensorTone: "warn",
    cableStatus: "Verified",
    verdictLabel: "Decision Logged",
    progressPct: 100,
    note: "Authorized finance approvers approve, reject, or request vendor corrections with complete history.",
    image: "/assets/images/human-audit-meeting.jpg",
    image400: "/assets/images/human-audit-meeting-400.jpg",
    imageAlt: "Finance and audit managers reviewing purchase order exceptions together for final sign-off",
  },
];

function statusStyle(tone: "ok" | "warn" | "hold"): string {
  if (tone === "ok") return "ratvic-pill-ok";
  if (tone === "warn") return "ratvic-pill-warn";
  return "ratvic-pill-hold";
}

/**
 * BILL-inspired 50/50 Capture split pairing clean clickable workflow steps with
 * an auto-advancing editorial human photo and verified invoice card overlay.
 */
export function DocumentWorkflowStage() {
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [manualHoldUntil, setManualHoldUntil] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (Date.now() < manualHoldUntil) return;
      setPhaseIdx((prev) => (prev + 1) % PHASES.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [manualHoldUntil]);

  const phase = PHASES[phaseIdx];

  return (
    <div className="grid items-center gap-10 lg:grid-cols-12">
      {/* Left Narrative & Clickable Steps */}
      <div className="min-w-0 lg:col-span-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#007A74]">
          Document Intelligence
        </p>
        <h2 className="mt-2.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">
          From supplier PDF intake to verified approval queue
        </h2>
        <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">{phase.note}</p>

        <div className="mt-6 space-y-2">
          {PHASES.map((item, idx) => {
            const active = idx === phaseIdx;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setPhaseIdx(idx);
                  setManualHoldUntil(Date.now() + 9000);
                }}
                aria-current={active ? "step" : undefined}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-4 py-3 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                  active
                    ? "bg-[#1B232B] text-[#E8EDF2] ring-1 ring-[#007A74]"
                    : "bg-[#141A20] text-[#94A3B8] hover:text-[#E8EDF2]"
                }`}
              >
                <span>{item.label}</span>
                <span className="text-[11px] font-semibold text-[#007A74]">{item.progressPct}%</span>
              </button>
            );
          })}
        </div>

        <div className="mt-6">
          <Link
            to="/solutions/document-processing"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <span>Explore Document Processing</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Right Photography + Animated Capture Card Framed in Soft Gradient */}
      <div className="min-w-0 lg:col-span-7">
        <div className="ratvic-stage-warm relative overflow-hidden rounded-2xl p-5 sm:p-8 ring-1 ring-[#26313B]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141A20] px-3.5 py-1 text-xs font-semibold text-[#E8EDF2] shadow-sm">
              <FileSpreadsheet className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
              Capture
            </span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusStyle(phase.queueTone)}`}>
              {phase.queueBadge}
            </span>
          </div>

          <div className="relative mt-5 aspect-[16/10] w-full overflow-hidden rounded-2xl bg-[#141A20] shadow-md">
            {PHASES.map((item, idx) => (
              <img
                key={item.id}
                src={item.image}
                srcSet={`${item.image400} 400w, ${item.image} 800w`}
                sizes="(max-width: 1023px) 92vw, 48vw"
                alt={item.imageAlt}
                width={800}
                height={500}
                loading="lazy"
                decoding="async"
                className={`absolute inset-0 h-full w-full object-cover transition-all duration-700 ${
                  idx === phaseIdx ? "opacity-100 scale-100" : "pointer-events-none opacity-0 scale-[1.03]"
                }`}
              />
            ))}
          </div>

          {/* Crisp Anchored Verification Strip beneath photo */}
          <div className="mt-4 rounded-xl bg-[#141A20] p-4 shadow-sm ring-1 ring-[#26313B]">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#E8EDF2]">{phase.documentState}</span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#007A74]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {phase.verdictLabel}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="flex items-center justify-between rounded-lg bg-[#0B0F14] px-3 py-2 text-xs">
                <span className="font-medium text-[#E8EDF2]">CABLE-SHLD</span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusStyle("ok")}`}>
                  {phase.cableStatus}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-[#0B0F14] px-3 py-2 text-xs">
                <span className="font-medium text-[#E8EDF2]">SENSOR-TX9</span>
                <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusStyle(phase.sensorTone)}`}>
                  {phase.sensorStatus}
                </span>
              </div>
            </div>

            <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#0B0F14]" aria-hidden="true">
              <div
                className="h-full origin-left rounded-full bg-[#007A74] transition-transform duration-500 ease-out"
                style={{ transform: `scaleX(${phase.progressPct / 100})` }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
