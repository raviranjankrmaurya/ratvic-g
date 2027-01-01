// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert } from "lucide-react";

interface HeroStageStep {
  id: string;
  step: string;
  label: string;
  statusTag: string;
  pillText: string;
  summary: string;
  photo: string;
  photo400: string;
  photoAlt: string;
  rows: Array<{
    code: string;
    detail: string;
    badge: string;
    tone: "ok" | "warn" | "hold";
  }>;
  verdictTitle: string;
  queueState: string;
}

const HERO_STAGES: HeroStageStep[] = [
  {
    id: "intake",
    step: "01",
    label: "Document Intake",
    statusTag: "Parsed",
    pillText: "Invoice & PO captured automatically",
    summary: "Purchase order PO-2026-1042 and vendor invoice INV-99813 aligned into verified line items.",
    photo: "/assets/images/hero-human-finance.jpg",
    photo400: "/assets/images/hero-human-finance-400.jpg",
    photoAlt: "Finance operations lead reviewing supplier invoices and mobile records at her desk",
    rows: [
      { code: "PO-2026-1042", detail: "2 authorized line items · INR", badge: "Indexed", tone: "ok" },
      { code: "GRN-8841", detail: "350 total units received", badge: "Confirmed", tone: "ok" },
      { code: "INV-99813", detail: "Vendor invoice normalized", badge: "Ready", tone: "ok" },
    ],
    verdictTitle: "Ready for Matching",
    queueState: "Normalized schemas ready for check",
  },
  {
    id: "match",
    step: "02",
    label: "Rust Line Match",
    statusTag: "Comparing",
    pillText: "Line pricing & tax tolerance checked",
    summary: "Exact decimal math verifies every SKU quantity, unit price, and tax rate before approval.",
    photo: "/assets/images/hero-procurement-desk.jpg",
    photo400: "/assets/images/hero-procurement-desk-400.jpg",
    photoAlt: "Procurement specialist verifying purchase order paperwork beside a laptop",
    rows: [
      { code: "CABLE-SHLD", detail: "300 x 112.00 = 33,600.00 INR", badge: "Matched", tone: "ok" },
      { code: "SENSOR-TX9", detail: "50 x 1,945.00 vs 1,850.00 INR", badge: "+5.14%", tone: "warn" },
      { code: "Tax Check", detail: "23,553.00 vs 22,698.00 INR", badge: "+855.00", tone: "warn" },
    ],
    verdictTitle: "Variance Identified",
    queueState: "Deterministic rule comparison active",
  },
  {
    id: "exception",
    step: "03",
    label: "Exception Flag",
    statusTag: "Variance Held",
    pillText: "Out-of-tolerance variance paused safely",
    summary: "SENSOR-TX9 exceeds the 0.50% unit-price threshold and pauses automatically before posting.",
    photo: "/assets/images/hero-factory-engineer.jpg",
    photo400: "/assets/images/hero-factory-engineer-400.jpg",
    photoAlt: "Industrial operations engineer checking quality schedules on a tablet across the production floor",
    rows: [
      { code: "CABLE-SHLD", detail: "Variance 0.00 INR", badge: "Matched", tone: "ok" },
      { code: "SENSOR-TX9", detail: "Line variance +4,750.00 INR", badge: "Exceeded", tone: "hold" },
      { code: "Tax Delta", detail: "Tax variance +855.00 INR", badge: "Exceeded", tone: "hold" },
    ],
    verdictTitle: "Tolerance Exceeded",
    queueState: "Held automatically before ERP posting",
  },
  {
    id: "approval",
    step: "04",
    label: "Human Approval",
    statusTag: "Human Review",
    pillText: "Routed to finance controller for sign-off",
    summary: "Exception lands directly in your approver queue with full line proof and audit history.",
    photo: "/assets/images/hero-executive-signoff.jpg",
    photo400: "/assets/images/hero-executive-signoff-400.jpg",
    photoAlt: "Finance controller signing off budget and invoice approval records in her sunlit office",
    rows: [
      { code: "Verdict", detail: "Hold for finance approval", badge: "In Review", tone: "hold" },
      { code: "Reviewer", detail: "Finance Controller queue", badge: "Assigned", tone: "warn" },
      { code: "Audit Record", detail: "Timestamped decision trail", badge: "Verified", tone: "ok" },
    ],
    verdictTitle: "Hold For Human Approval",
    queueState: "1 exception waiting for team sign-off",
  },
];

function toneClasses(tone: "ok" | "warn" | "hold"): string {
  if (tone === "ok") return "ratvic-pill-ok";
  if (tone === "warn") return "ratvic-pill-warn";
  return "ratvic-pill-hold";
}

/**
 * BILL-inspired 3-column hero visual bento:
 * - Left: clean interactive 4-step workflow card with automatic stage cycling
 * - Center: auto-sliding human photography showcase with 1 crisp status pill
 * - Right: airy invoice reconciliation summary receipt card
 */
export function HeroWorkflowStage() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualHoldUntil, setManualHoldUntil] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (Date.now() < manualHoldUntil) return;
      setActiveIndex((prev) => (prev + 1) % HERO_STAGES.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [manualHoldUntil]);

  const current = HERO_STAGES[activeIndex];

  return (
    <div className="mx-auto w-full max-w-7xl">
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Card 1 (Left): Interactive Stage Progress & Line Comparison */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl bg-[#141A20] p-6 shadow-sm ring-1 ring-[#26313B] lg:col-span-4">
          <div>
            <div className="flex items-center justify-between gap-2 pb-3">
              <p className="text-sm font-semibold text-[#E8EDF2]">Verification Workflow</p>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${toneClasses(activeIndex === 0 ? "ok" : activeIndex === 1 ? "warn" : "hold")}`}>
                {current.statusTag}
              </span>
            </div>
            <p className="text-xs text-[#94A3B8]">PO-2026-1042 ↔ INV-99813 ↔ GRN-8841</p>

            {/* Clean 2x2 interactive stage buttons */}
            <div
              className="mt-4 grid grid-cols-2 gap-2"
              role="tablist"
              aria-label="Workflow verification stages"
            >
              {HERO_STAGES.map((stage, index) => {
                const active = index === activeIndex;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setActiveIndex(index);
                      setManualHoldUntil(Date.now() + 9000);
                    }}
                    className={`flex min-h-[42px] items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                      active
                        ? "bg-[#1B232B] text-[#E8EDF2] ring-1 ring-[#007A74]"
                        : "bg-[#0B0F14] text-[#94A3B8] hover:text-[#E8EDF2]"
                    }`}
                  >
                    <span className="truncate">{stage.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 space-y-2">
              <p className="text-xs font-semibold text-[#E8EDF2]">
                Stage {current.step}: {current.label}
              </p>
              {current.rows.map((row) => (
                <div
                  key={row.code}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0F14] px-3.5 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#E8EDF2]">{row.code}</p>
                    <p className="truncate text-[11px] text-[#94A3B8]">{row.detail}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${toneClasses(
                      row.tone
                    )}`}
                  >
                    {row.badge}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="mt-4 text-xs text-[#94A3B8]">{current.queueState}</p>
        </div>

        {/* Card 2 (Center): Auto-Sliding Editorial Human Photography Showcase */}
        <div className="relative min-h-[300px] overflow-hidden rounded-2xl bg-[#141A20] shadow-sm ring-1 ring-[#26313B] lg:col-span-4 lg:min-h-[360px]">
          {HERO_STAGES.map((stage, idx) => (
            <img
              key={stage.id}
              src={stage.photo}
              srcSet={`${stage.photo400} 400w, ${stage.photo} 800w`}
              sizes="(max-width: 1023px) 92vw, 32vw"
              alt={stage.photoAlt}
              width={800}
              height={533}
              loading={idx === 0 ? "eager" : "lazy"}
              fetchPriority={idx === 0 ? "high" : "auto"}
              decoding={idx === 0 ? "sync" : "async"}
              className={`absolute inset-0 h-full w-full object-cover object-center transition-all duration-700 ease-out ${
                idx === activeIndex ? "opacity-100 scale-100" : "pointer-events-none opacity-0 scale-[1.03]"
              }`}
            />
          ))}

          {/* Floating crisp status pill (BILL middle-card visual signature) */}
          <div className="pointer-events-none absolute inset-x-4 bottom-4 flex flex-col items-start gap-2.5">
            <div className="ratvic-wave-float inline-flex items-center gap-2 rounded-full bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#111820] shadow-lg backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[#00A676]" aria-hidden="true" />
              <span>{current.pillText}</span>
            </div>

            {/* Subtle slide dots */}
            <div className="flex items-center gap-1.5 rounded-full bg-[#0B0F14]/65 px-2.5 py-1 backdrop-blur-sm">
              {HERO_STAGES.map((s, idx) => (
                <span
                  key={s.id}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === activeIndex ? "w-5 bg-white" : "w-1.5 bg-white/45"
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Card 3 (Right): Clean Invoice Reconciliation Summary Receipt */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl bg-[#141A20] p-6 shadow-sm ring-1 ring-[#26313B] lg:col-span-4">
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">Reconciliation Summary</p>
            <p className="mt-2 font-heading text-3xl font-semibold tabular-nums text-[#E8EDF2]">
              INR 154,403.00
            </p>
            <p className="mt-1 text-xs text-[#94A3B8]">Vendor Invoice INV-99813</p>

            <div className="mt-6 space-y-3 border-t border-[#26313B] pt-4 text-xs tabular-nums">
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Purchase Order Total</span>
                <span className="font-medium text-[#E8EDF2]">INR 148,798.00</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Computed Variance</span>
                <span className="font-semibold text-[#007A74]">+5,605.00 INR</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#94A3B8]">Approval Policy</span>
                <span className="font-medium text-[#E8EDF2]">0.50% unit tolerance</span>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2.5 rounded-xl bg-[#0B0F14] p-4">
              {current.statusTag === "Human Review" || current.statusTag === "Variance Held" ? (
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" aria-hidden="true" />
              ) : current.statusTag === "Comparing" ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" aria-hidden="true" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#E8EDF2]">{current.verdictTitle}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{current.summary}</p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#26313B] pt-3 text-xs text-[#94A3B8]">
            <span>Decision History</span>
            <span className="font-medium text-[#E8EDF2]">Finance Controller Queue</span>
          </div>
        </div>
      </div>
    </div>
  );
}
