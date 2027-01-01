// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";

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
 * Clean five-stage horizontal progression with automatic active stepping.
 */
export function AnimatedHowItWorks() {
  const [activeStep, setActiveStep] = useState(0);
  const [manualHoldUntil, setManualHoldUntil] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      if (Date.now() < manualHoldUntil) return;
      setActiveStep((prev) => (prev + 1) % HOW_IT_WORKS_STEPS.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [manualHoldUntil]);

  return (
    <div>
      <div className="max-w-2xl">
        <h2 className="text-2xl font-semibold text-[#E8EDF2] sm:text-3xl">How it works</h2>
        <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
          Every verification follows a structured five-stage pipeline separating document parsing from financial calculations and human review.
        </p>
      </div>

      {/* Sequential Progress Track */}
      <div className="mt-8 hidden h-1 w-full overflow-hidden rounded-full bg-[#141A20] lg:block" aria-hidden="true">
        <div
          className="h-full origin-left rounded-full bg-[#007A74] transition-transform duration-500 ease-out"
          style={{ transform: `scaleX(${(activeStep + 1) / HOW_IT_WORKS_STEPS.length})` }}
        />
      </div>

      <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        {HOW_IT_WORKS_STEPS.map((item, idx) => {
          const isCurrent = idx === activeStep;
          return (
            <li key={item.step} className="flex min-w-0">
              <button
                type="button"
                onClick={() => {
                  setActiveStep(idx);
                  setManualHoldUntil(Date.now() + 9000);
                }}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex w-full min-w-0 flex-col rounded-2xl p-5 text-left transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
                  isCurrent
                    ? "bg-[#1B232B] ring-1 ring-[#007A74] -translate-y-0.5 motion-reduce:transform-none"
                    : "bg-[#141A20] ring-1 ring-[#26313B] hover:ring-[#007A74]/60"
                }`}
              >
                <span className="text-xs font-semibold text-[#007A74]">{item.step}</span>
                <span className="mt-2 block font-heading text-base font-semibold text-[#E8EDF2]">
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
