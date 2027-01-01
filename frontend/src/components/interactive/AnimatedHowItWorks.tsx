// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef, useState } from "react";

const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Upload business documents",
    detail:
      "Submit supplier invoices, purchase orders, and receiving records through the RATVIC workspace or REST API.",
  },
  {
    step: "02",
    title: "Extract structured information",
    detail:
      "Parse unstructured PDFs and line tables into canonical JSON fields checked for arithmetic parity.",
  },
  {
    step: "03",
    title: "Match and validate records",
    detail:
      "Run deterministic two-way (PO and invoice) and three-way (with goods receipt) matching in isolated Rust fixed-point code.",
  },
  {
    step: "04",
    title: "Identify discrepancies",
    detail:
      "Flag unit-price variances, quantity mismatches, unapproved surcharge lines, and tax differences against configured tolerances.",
  },
  {
    step: "05",
    title: "Route exceptions for human review",
    detail:
      "Hold flagged exceptions in an approval queue so authorized finance reviewers approve or reject changes with an audit digest.",
  },
];

/**
 * Five-stage workflow progression strip with IntersectionObserver activation
 * and sequential focus highlight that pauses under prefers-reduced-motion or hover.
 */
export function AnimatedHowItWorks() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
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
      setActiveStep((prev) => (prev + 1) % HOW_IT_WORKS_STEPS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [inView, paused, reducedMotion]);

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="max-w-2xl">
        <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">How it works</h2>
        <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
          Every verification follows a structured five-stage pipeline separating document parsing from financial calculations and human review.
        </p>
      </div>

      {/* Sequential Progress Track (Desktop) */}
      <div className="mt-8 hidden h-1 w-full overflow-hidden rounded-full bg-[#141A20] lg:block" aria-hidden="true">
        <div
          className="h-full origin-left rounded-full bg-[#007A74] transition-transform duration-500 ease-out"
          style={{ transform: `scaleX(${(activeStep + 1) / HOW_IT_WORKS_STEPS.length})` }}
        />
      </div>

      <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:mt-6 lg:grid-cols-5">
        {HOW_IT_WORKS_STEPS.map((item, idx) => {
          const isCurrent = idx === activeStep && !reducedMotion;
          return (
            <li key={item.step} className="flex min-w-0">
              <button
                type="button"
                onClick={() => {
                  setActiveStep(idx);
                  setPaused(true);
                }}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex w-full min-w-0 flex-col rounded-xl border p-5 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                  isCurrent
                    ? "border-[#007A74] bg-[#1B232B] -translate-y-0.5 motion-reduce:transform-none"
                    : "border-[#26313B] bg-[#141A20] hover:border-[#007A74]/60"
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#007A74]">{item.step}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      isCurrent ? "bg-[#007A74]" : "bg-[#26313B]"
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <span className="mt-2.5 block font-heading text-base font-semibold text-[#E8EDF2]">
                  {item.title}
                </span>
                <span className="mt-2 block text-xs leading-relaxed text-[#94A3B8]">
                  {item.detail}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
