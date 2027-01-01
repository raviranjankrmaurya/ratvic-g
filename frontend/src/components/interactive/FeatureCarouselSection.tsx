// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, ChevronLeft, ChevronRight, LockKeyhole, Scale, ShieldCheck } from "lucide-react";

interface FeatureCardItem {
  id: string;
  title: string;
  summary: string;
  to: string;
  kind: "capture" | "matching" | "approvals" | "calculation" | "queue" | "security";
}

const PLATFORM_FEATURES: FeatureCardItem[] = [
  {
    id: "intake",
    title: "Automated Document Intake",
    summary: "Extract supplier invoice PDFs into structured line items checked for total parity.",
    to: "/solutions/document-processing",
    kind: "capture",
  },
  {
    id: "matching",
    title: "Three-Way Matching",
    summary: "Match purchase orders, goods receipts, and vendor invoices without spreadsheets.",
    to: "/solutions/invoice-po-reconciliation",
    kind: "matching",
  },
  {
    id: "approvals",
    title: "Policy & Tolerance Gates",
    summary: "Hold price spikes, unapproved surcharges, and tax mismatches for team approval.",
    to: "/solutions/approval-workflows",
    kind: "approvals",
  },
  {
    id: "calculation",
    title: "Exact Decimal Verification",
    summary: "Run every monetary comparison in fixed-point arithmetic with zero rounding drift.",
    to: "/services/software-engineering",
    kind: "calculation",
  },
  {
    id: "queue",
    title: "Clear Exception Queues",
    summary: "Show finance reviewers side-by-side line evidence so discrepancies resolve quickly.",
    to: "/solutions/approval-workflows",
    kind: "queue",
  },
  {
    id: "security",
    title: "Organization Isolation",
    summary: "Protect company workflows with database row-level isolation, roles, and 2FA.",
    to: "/services/ai-governance-operations",
    kind: "security",
  },
];

function FeaturePreviewVisual({ kind }: { kind: FeatureCardItem["kind"] }) {
  if (kind === "capture") {
    return (
      <div className="rounded-xl bg-[#141A20] p-3.5 text-xs">
        <div className="flex items-center justify-between pb-2">
          <span className="font-medium text-[#E8EDF2]">Vendor Invoice</span>
          <span className="ratvic-pill-ok rounded-full border px-2 py-0.5 text-[10px] font-semibold">
            Parsed
          </span>
        </div>
        <div className="space-y-1.5 border-t border-[#26313B] pt-2 text-[11px]">
          <div className="flex justify-between">
            <span className="text-[#94A3B8]">Line Subtotal</span>
            <span className="font-medium tabular-nums text-[#E8EDF2]">130,850.00</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94A3B8]">Tax Verified</span>
            <span className="font-medium tabular-nums text-[#E8EDF2]">23,553.00</span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "matching") {
    return (
      <div className="rounded-xl bg-[#141A20] p-3.5 text-xs">
        <div className="flex items-center justify-between pb-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#E8EDF2]">
            <Scale className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
            PO &amp; GRN Match
          </span>
          <span className="text-[11px] text-[#94A3B8]">350 units</span>
        </div>
        <div className="space-y-1.5 border-t border-[#26313B] pt-2 text-[11px]">
          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">CABLE-SHLD</span>
            <span className="inline-flex items-center gap-1 font-medium text-[#007A74]">
              <Check className="h-3 w-3" aria-hidden="true" /> Matched
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#94A3B8]">VALVE-PN2</span>
            <span className="inline-flex items-center gap-1 font-medium text-[#007A74]">
              <Check className="h-3 w-3" aria-hidden="true" /> Matched
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "approvals") {
    return (
      <div className="rounded-xl bg-[#141A20] p-3.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-[#E8EDF2]">SENSOR-TX9</span>
          <span className="ratvic-pill-hold rounded-full border px-2 py-0.5 text-[10px] font-semibold">
            +5.14%
          </span>
        </div>
        <p className="mt-1 text-[11px] text-[#94A3B8]">Exceeds 0.50% price cap</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <span className="flex items-center justify-center rounded-lg bg-[#007A74] py-1.5 text-[11px] font-semibold text-white">
            Approve
          </span>
          <span className="flex items-center justify-center rounded-lg bg-[#0B0F14] py-1.5 text-[11px] font-medium text-[#E8EDF2]">
            Hold Item
          </span>
        </div>
      </div>
    );
  }

  if (kind === "calculation") {
    return (
      <div className="rounded-xl bg-[#141A20] p-3.5 text-xs">
        <div className="flex items-center justify-between pb-2">
          <span className="inline-flex items-center gap-1.5 font-medium text-[#E8EDF2]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
            Exact Totals
          </span>
          <span className="ratvic-pill-ok rounded-full border px-2 py-0.5 text-[10px] font-semibold">
            Verified
          </span>
        </div>
        <div className="space-y-1 border-t border-[#26313B] pt-2 text-[11px]">
          <div className="flex justify-between">
            <span className="text-[#94A3B8]">Rounding Variance</span>
            <span className="font-medium tabular-nums text-[#E8EDF2]">0.0000 INR</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94A3B8]">Audit Digest</span>
            <span className="font-medium text-[#007A74]">Recorded</span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "queue") {
    return (
      <div className="rounded-xl bg-[#141A20] p-3.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-medium text-[#E8EDF2]">Exception #1042</span>
          <span className="ratvic-pill-warn rounded-full border px-2 py-0.5 text-[10px] font-semibold">
            In Review
          </span>
        </div>
        <div className="mt-2.5 flex items-center justify-between border-t border-[#26313B] pt-2 text-[11px]">
          <span className="text-[#94A3B8]">Net Difference</span>
          <span className="font-semibold tabular-nums text-[#007A74]">+5,605.00 INR</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-[#141A20] p-3.5 text-xs">
      <div className="flex items-center justify-between pb-2">
        <span className="inline-flex items-center gap-1.5 font-medium text-[#E8EDF2]">
          <LockKeyhole className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
          Workspace Access
        </span>
      </div>
      <div className="space-y-1.5 border-t border-[#26313B] pt-2 text-[11px]">
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Tenant Isolation</span>
          <span className="font-medium text-[#007A74]">Enforced</span>
        </div>
        <div className="flex justify-between">
          <span className="text-[#94A3B8]">Two-Factor Auth</span>
          <span className="font-medium text-[#007A74]">Supported</span>
        </div>
      </div>
    </div>
  );
}

/**
 * BILL-inspired auto-sliding horizontal feature carousel with clean GPU track
 * transitions and previous/next controls.
 */
export function FeatureCarouselSection() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hoverPaused, setHoverPaused] = useState(false);

  useEffect(() => {
    if (hoverPaused) return;
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setActiveIndex((i) => (i + 1) % PLATFORM_FEATURES.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [hoverPaused]);

  const orderedFeatures = [
    ...PLATFORM_FEATURES.slice(activeIndex),
    ...PLATFORM_FEATURES.slice(0, activeIndex),
  ];

  const stepPrev = () =>
    setActiveIndex((i) => (i - 1 + PLATFORM_FEATURES.length) % PLATFORM_FEATURES.length);
  const stepNext = () => setActiveIndex((i) => (i + 1) % PLATFORM_FEATURES.length);

  return (
    <section className="bg-[#141A20] py-16 sm:py-20" aria-labelledby="platform-features-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h2
              id="platform-features-heading"
              className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl"
            >
              Features engineered for financial verification
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={stepPrev}
              aria-label="Previous platform feature"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#0B0F14] text-[#007A74] transition-colors hover:bg-[#007A74] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={stepNext}
              aria-label="Next platform feature"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#007A74] text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Overflow-hidden track ensures clean animation and zero document horizontal overflow */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label="RATVIC platform features"
          onMouseEnter={() => setHoverPaused(true)}
          onMouseLeave={() => setHoverPaused(false)}
          className="mt-8 grid grid-cols-1 gap-5 overflow-hidden sm:grid-cols-2 lg:grid-cols-4"
        >
          {orderedFeatures.slice(0, 4).map((feat, pos) => (
            <article
              key={feat.id}
              className={`flex flex-col justify-between rounded-2xl bg-[#0B0F14] p-6 transition-all duration-500 ${
                pos === 0 ? "ring-1 ring-[#007A74]" : "ring-1 ring-[#26313B]"
              }`}
            >
              <div>
                <h3 className="text-lg font-semibold text-[#E8EDF2]">{feat.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{feat.summary}</p>
              </div>

              <div className="mt-6 space-y-3">
                <FeaturePreviewVisual kind={feat.kind} />
                <Link
                  to={feat.to}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#007A74] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                >
                  <span>Explore capability</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
