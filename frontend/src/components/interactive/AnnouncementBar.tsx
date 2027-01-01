// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

const ANNOUNCEMENTS = [
  {
    id: "reconciliation",
    text: "Automate two-way and three-way invoice matching with exact decimal checks and human approval.",
    actionLabel: "Explore Reconciliation",
    to: "/solutions/invoice-po-reconciliation",
  },
  {
    id: "governance",
    text: "Keep finance sign-off authority in place with role-scoped exception queues and tenant isolation.",
    actionLabel: "View Approval Workflows",
    to: "/solutions/approval-workflows",
  },
  {
    id: "integration",
    text: "Connect existing ERP ledgers, REST APIs, and accounting workflows scoped to your team.",
    actionLabel: "Book a Consultation",
    to: "/book-consultation",
  },
];

/**
 * Compact announcement bar below navigation with gentle auto-rotation and manual controls.
 */
export function AnnouncementBar() {
  const [index, setIndex] = useState(0);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      setIndex((i) => (i + 1) % ANNOUNCEMENTS.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, []);

  if (dismissed) return null;

  const item = ANNOUNCEMENTS[index];
  const prev = () => setIndex((i) => (i - 1 + ANNOUNCEMENTS.length) % ANNOUNCEMENTS.length);
  const next = () => setIndex((i) => (i + 1) % ANNOUNCEMENTS.length);

  return (
    <div className="border-b border-[#26313B] bg-[#141A20]">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 text-xs sm:px-6">
        <button
          type="button"
          onClick={prev}
          aria-label="Previous announcement"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="flex min-w-0 flex-1 flex-wrap items-center justify-center gap-x-2 gap-y-0.5 text-center">
          <span className="truncate font-medium text-[#E8EDF2]">{item.text}</span>
          <Link
            to={item.to}
            className="shrink-0 font-semibold text-[#007A74] underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {item.actionLabel}
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={next}
            aria-label="Next announcement"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Dismiss announcement"
            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[#94A3B8] transition-colors hover:bg-[#1B232B] hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
