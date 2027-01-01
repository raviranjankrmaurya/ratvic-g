// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";
import { RotateCw, Scale, ShieldAlert, UserCheck } from "lucide-react";

interface FlipCardSpec {
  id: string;
  title: string;
  frontSummary: string;
  backHowItWorks: string;
  backBusinessValue: string;
  backDetail: string;
  icon: typeof Scale;
}

const SELECTED_FLIP_CARDS: FlipCardSpec[] = [
  {
    id: "matching",
    title: "Three-Way Matching",
    frontSummary:
      "Line-level verification across purchase orders, goods receipts, and vendor invoices.",
    backHowItWorks:
      "Extracts line items into canonical SKUs and checks quantities and unit prices using fixed-point decimal Rust rules.",
    backBusinessValue:
      "Eliminates manual spreadsheet reconciliation and catches rounding drift before payment approval.",
    backDetail: "Supports 2-way (PO + Invoice) and 3-way (with GRN) matching.",
    icon: Scale,
  },
  {
    id: "exceptions",
    title: "Exception & Tolerance Gate",
    frontSummary:
      "Detects unit-price variance, unapproved surcharge lines, and tax discrepancies automatically.",
    backHowItWorks:
      "Compares each invoice line against configured percentage price limits and absolute tax thresholds.",
    backBusinessValue:
      "Prevents silent overbilling and unscheduled freight charges from clearing accounts payable.",
    backDetail: "Flags exact SKU variance reason strings per exception line.",
    icon: ShieldAlert,
  },
  {
    id: "approval",
    title: "Governed Human Sign-Off",
    frontSummary:
      "Routes held discrepancies to authorized reviewers with verifiable audit trails.",
    backHowItWorks:
      "Preserves HOLD_FOR_HUMAN_APPROVAL state until an RBAC-permitted approver resolves the exception.",
    backBusinessValue:
      "Keeps financial accountability with your team while automating compliant matches.",
    backDetail: "Records SHA-256 audit digests and PostgreSQL user timestamps.",
    icon: UserCheck,
  },
];

/**
 * Selected 3D interactive product feature cards:
 * - Subtle auto-flip showcase runs briefly on visible desktop unless user interacts
 *   or prefers-reduced-motion is enabled.
 * - Hover reveals the back on pointer devices; click/keyboard Enter toggles persistently on all devices.
 */
export function CapabilityFlipCards() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const [autoCardIndex, setAutoCardIndex] = useState<number | null>(null);
  const [userInteracted, setUserInteracted] = useState(false);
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
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.2 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!inView || userInteracted || reducedMotion) {
      setAutoCardIndex(null);
      return;
    }
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setAutoCardIndex((prev) => (prev === null ? 0 : (prev + 1) % SELECTED_FLIP_CARDS.length));
    }, 4500);
    return () => window.clearInterval(timer);
  }, [inView, userInteracted, reducedMotion]);

  const toggleCard = (id: string, currentlyFlipped: boolean) => {
    setUserInteracted(true);
    setAutoCardIndex(null);
    setFlippedIds((prev) => ({ ...prev, [id]: !currentlyFlipped }));
  };

  return (
    <div ref={sectionRef} className="mt-10 grid gap-5 md:grid-cols-3">
      {SELECTED_FLIP_CARDS.map((card, idx) => {
        const Icon = card.icon;
        const isFlipped = Boolean(flippedIds[card.id]) || (!userInteracted && autoCardIndex === idx);

        return (
          <div
            key={card.id}
            className="ratvic-flip-scene h-[240px] sm:h-[250px]"
            onMouseEnter={() => {
              setUserInteracted(true);
              setAutoCardIndex(null);
            }}
          >
            <button
              type="button"
              onClick={() => toggleCard(card.id, isFlipped)}
              aria-pressed={isFlipped}
              className="group h-full w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
            >
              <span className="sr-only">
                {card.title}: {isFlipped ? "show overview" : "show workflow details"}
              </span>
              {reducedMotion ? (
                <div className="flex h-full flex-col justify-between rounded-xl border border-[#26313B] bg-[#0B0F14] p-5">
                  {isFlipped ? (
                    <span className="space-y-2">
                      <span className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-[#007A74]">How it works</span>
                        <RotateCw className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                      </span>
                      <span className="block text-xs leading-relaxed text-[#E8EDF2]">{card.backHowItWorks}</span>
                      <span className="block text-xs leading-relaxed text-[#94A3B8]">{card.backBusinessValue}</span>
                      <span className="block font-mono text-[11px] text-[#007A74]">{card.backDetail}</span>
                    </span>
                  ) : (
                    <>
                      <span>
                        <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#26313B] bg-[#141A20] text-[#007A74]">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="mt-4 block font-heading text-base font-semibold text-[#E8EDF2]">{card.title}</span>
                        <span className="mt-2 block text-xs leading-relaxed text-[#94A3B8]">{card.frontSummary}</span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#007A74]">
                        <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Inspect mechanics</span>
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <span className="ratvic-flip-inner block" data-flipped={isFlipped ? "true" : "false"}>
                  {/* Front Face */}
                  <span className="ratvic-flip-face absolute inset-0 flex flex-col justify-between rounded-xl border border-[#26313B] bg-[#0B0F14] p-5">
                    <span>
                      <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#26313B] bg-[#141A20] text-[#007A74]">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="mt-4 block font-heading text-base font-semibold text-[#E8EDF2]">{card.title}</span>
                      <span className="mt-2 block text-xs leading-relaxed text-[#94A3B8]">{card.frontSummary}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#007A74]">
                      <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hover or click for workflow details</span>
                    </span>
                  </span>

                  {/* Back Face */}
                  <span className="ratvic-flip-face ratvic-flip-back absolute inset-0 flex flex-col justify-between rounded-xl border border-[#007A74] bg-[#141A20] p-5">
                    <span className="space-y-2">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#007A74]">
                          {card.title} · Architecture
                        </span>
                        <RotateCw className="h-3.5 w-3.5 text-[#94A3B8]" aria-hidden="true" />
                      </span>
                      <span className="block text-xs leading-relaxed text-[#E8EDF2]">{card.backHowItWorks}</span>
                      <span className="block text-xs leading-relaxed text-[#94A3B8]">{card.backBusinessValue}</span>
                    </span>
                    <span className="block border-t border-[#26313B] pt-2.5 font-mono text-[11px] text-[#007A74]">
                      {card.backDetail}
                    </span>
                  </span>
                </span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
