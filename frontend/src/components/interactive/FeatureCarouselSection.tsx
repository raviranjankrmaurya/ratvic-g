// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Cpu,
  FileSpreadsheet,
  LockKeyhole,
  Scale,
  ShieldAlert,
  UserCheck,
} from "lucide-react";

interface FeatureCardItem {
  id: string;
  title: string;
  summary: string;
  to: string;
  mockupKind: "capture" | "matching" | "approvals" | "rust" | "queue" | "tenant";
}

const PLATFORM_FEATURES: FeatureCardItem[] = [
  {
    id: "intake",
    title: "Automated Document Intake",
    summary: "Extract supplier invoice PDFs into canonical line items verified by checksum parity.",
    to: "/solutions/document-processing",
    mockupKind: "capture",
  },
  {
    id: "matching",
    title: "Three-Way Matching",
    summary: "Reconcile purchase orders, goods receipts, and invoices without manual spreadsheets.",
    to: "/solutions/invoice-po-reconciliation",
    mockupKind: "matching",
  },
  {
    id: "approvals",
    title: "Policy & Tolerance Gates",
    summary: "Hold unit-price variances, unscheduled surcharges, and tax mismatches for review.",
    to: "/solutions/approval-workflows",
    mockupKind: "approvals",
  },
  {
    id: "rust",
    title: "Fixed-Point Rust Engine",
    summary: "Execute every financial comparison in deterministic Rust with SHA-256 audit digests.",
    to: "/services/software-engineering",
    mockupKind: "rust",
  },
  {
    id: "queue",
    title: "Exception Queue Routing",
    summary: "Present SKU variance evidence side-by-side so finance reviewers resolve items fast.",
    to: "/solutions/approval-workflows",
    mockupKind: "queue",
  },
  {
    id: "isolation",
    title: "Tenant & Security Controls",
    summary: "Isolate every organization via PostgreSQL Row-Level Security, RBAC, and TOTP 2FA.",
    to: "/services/ai-governance-operations",
    mockupKind: "tenant",
  },
];

function FeatureMiniMockup({ kind }: { kind: FeatureCardItem["mockupKind"] }) {
  if (kind === "capture") {
    return (
      <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-[11px]">
        <div className="flex items-center justify-between border-b border-[#26313B] pb-2">
          <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#E8EDF2]">
            <FileSpreadsheet className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
            INV-99813.pdf
          </span>
          <span className="ratvic-pill-ok rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            PARSED
          </span>
        </div>
        <div className="mt-2.5 space-y-1.5">
          <div className="flex justify-between">
            <span className="text-[#94A3B8]">Subtotal Parity</span>
            <span className="font-mono font-medium text-[#E8EDF2]">130,850.00</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#94A3B8]">Tax Verified</span>
            <span className="font-mono font-medium text-[#E8EDF2]">23,553.00</span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "matching") {
    return (
      <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#E8EDF2]">
            <Scale className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
            PO ↔ GRN ↔ INV
          </span>
          <span className="font-mono text-[10px] text-[#94A3B8]">350 UNITS</span>
        </div>
        <div className="mt-2.5 space-y-1.5">
          <div className="flex items-center justify-between rounded border border-[#26313B] bg-[#141A20] px-2 py-1.5">
            <span className="font-mono text-[#E8EDF2]">CABLE-SHLD</span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#007A74]">
              <Check className="h-3 w-3" aria-hidden="true" /> MATCH
            </span>
          </div>
          <div className="flex items-center justify-between rounded border border-[#26313B] bg-[#141A20] px-2 py-1.5">
            <span className="font-mono text-[#E8EDF2]">VALVE-PN2</span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#007A74]">
              <Check className="h-3 w-3" aria-hidden="true" /> MATCH
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (kind === "approvals") {
    return (
      <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-[#E8EDF2]">SENSOR-TX9 Variance</span>
          <span className="ratvic-pill-hold rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            +5.14%
          </span>
        </div>
        <p className="mt-1 font-mono text-[10px] text-[#94A3B8]">Rule cap: 0.50% unit variance</p>
        <div className="mt-2.5 grid grid-cols-2 gap-2">
          <span className="flex items-center justify-center rounded-md bg-[#007A74] py-1.5 text-[10px] font-semibold text-white">
            Approve Gate
          </span>
          <span className="flex items-center justify-center rounded-md border border-[#26313B] bg-[#141A20] py-1.5 text-[10px] font-semibold text-[#E8EDF2]">
            Flag Vendor
          </span>
        </div>
      </div>
    );
  }

  if (kind === "rust") {
    return (
      <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8EDF2]">
            <Cpu className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
            Rust Fixed-Point
          </span>
          <span className="ratvic-pill-ok rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            EXACT
          </span>
        </div>
        <div className="mt-2.5 rounded-md border border-[#26313B] bg-[#141A20] p-2 font-mono text-[10px]">
          <p className="text-[#94A3B8]">Floating drift: <span className="text-[#E8EDF2]">0.0000 INR</span></p>
          <p className="mt-1 truncate text-[#007A74]">sha256:7e7be4cc9f5b...50a</p>
        </div>
      </div>
    );
  }

  if (kind === "queue") {
    return (
      <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8EDF2]">
            <ShieldAlert className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
            Review Queue #1
          </span>
          <span className="ratvic-pill-warn rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold">
            AWAITING
          </span>
        </div>
        <div className="mt-2.5 flex items-center justify-between rounded-md border border-[#26313B] bg-[#141A20] px-2.5 py-2">
          <div>
            <p className="font-mono font-semibold text-[#E8EDF2]">Net Delta</p>
            <p className="text-[10px] text-[#94A3B8]">PO 148,798 vs INV 154,403</p>
          </div>
          <span className="font-mono font-semibold text-[#007A74]">+5,605.00</span>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#26313B] bg-[#0B0F14] p-3 text-[11px]">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8EDF2]">
          <LockKeyhole className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
          Organization Security
        </span>
        <UserCheck className="h-3.5 w-3.5 text-[#007A74]" aria-hidden="true" />
      </div>
      <div className="mt-2.5 space-y-1.5">
        <div className="flex items-center justify-between rounded border border-[#26313B] bg-[#141A20] px-2 py-1">
          <span className="text-[#94A3B8]">PostgreSQL RLS</span>
          <span className="font-mono text-[10px] font-semibold text-[#007A74]">ENFORCED</span>
        </div>
        <div className="flex items-center justify-between rounded border border-[#26313B] bg-[#141A20] px-2 py-1">
          <span className="text-[#94A3B8]">Session + TOTP 2FA</span>
          <span className="font-mono text-[10px] font-semibold text-[#007A74]">HttpOnly</span>
        </div>
      </div>
    </div>
  );
}

/**
 * BILL-inspired horizontal card carousel showcasing RATVIC's modular platform
 * features with circular directional controls and interactive card previews.
 */
export function FeatureCarouselSection() {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const stepTo = (nextIndex: number) => {
    const bounded = (nextIndex + PLATFORM_FEATURES.length) % PLATFORM_FEATURES.length;
    setActiveIndex(bounded);
    const el = scrollerRef.current;
    if (!el) return;
    const card = el.children.item(bounded) as HTMLElement | null;
    if (card && typeof el.scrollTo === "function") {
      el.scrollTo({
        left: Math.max(0, card.offsetLeft - 8),
        behavior: "smooth",
      });
    }
  };

  return (
    <section className="bg-[#141A20] py-16 sm:py-20" aria-labelledby="platform-features-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#007A74]">
              Platform Capabilities
            </p>
            <h2
              id="platform-features-heading"
              className="mt-1.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl"
            >
              Features engineered for financial verification
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => stepTo(activeIndex - 1)}
              aria-label="Previous platform feature"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#0B0F14] text-[#007A74] transition-colors hover:bg-[#007A74] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => stepTo(activeIndex + 1)}
              aria-label="Next platform feature"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#007A74] bg-[#007A74] text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div
          ref={scrollerRef}
          role="region"
          aria-roledescription="carousel"
          aria-label="RATVIC platform features"
          className="ratvic-no-scrollbar mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2"
        >
          {PLATFORM_FEATURES.map((feat, idx) => (
            <article
              key={feat.id}
              className={`flex w-[264px] shrink-0 snap-start flex-col justify-between rounded-2xl border bg-[#0B0F14] p-5 transition-all duration-300 sm:w-[318px] ${
                idx === activeIndex
                  ? "border-[#007A74] shadow-sm"
                  : "border-[#26313B] hover:-translate-y-0.5 hover:border-[#007A74]/70 motion-reduce:transform-none"
              }`}
            >
              <div>
                <h3 className="text-lg font-semibold text-[#E8EDF2]">{feat.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{feat.summary}</p>
              </div>

              <div className="mt-5 space-y-3">
                <FeatureMiniMockup kind={feat.mockupKind} />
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
