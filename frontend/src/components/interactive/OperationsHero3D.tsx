// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { CheckCircle2, Workflow } from "lucide-react";
import { Icon3DBadge } from "../../../../packages/ui/src";

const OperationsHero3DCanvas = lazy(() =>
  import("./OperationsHero3DCanvas").then((m) => ({
    default: m.OperationsHero3DCanvas,
  }))
);

/**
 * Interactive 3D operations environment stage.
 * Pairs a lightweight CSS 3D glass workflow stack with a dynamically lazy-loaded
 * Three.js WebGL scene on capable desktop viewports (skipping WebGL on mobile,
 * low-power CPUs, and prefers-reduced-motion).
 */
export function OperationsHero3D() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = useState({ rx: 4, ry: -6 });
  const [scrollProgress, setScrollProgress] = useState(0);
  const [motionEnabled, setMotionEnabled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const wideViewport = window.innerWidth >= 768;
    const lowPower =
      typeof navigator !== "undefined" &&
      "hardwareConcurrency" in navigator &&
      typeof navigator.hardwareConcurrency === "number" &&
      navigator.hardwareConcurrency <= 2;

    if (!reduced && wideViewport && !lowPower) {
      setMotionEnabled(true);
      let rafId = 0;
      const onScroll = () => {
        if (rafId) return;
        rafId = window.requestAnimationFrame(() => {
          setScrollProgress(Math.min(window.scrollY / 600, 1));
          rafId = 0;
        });
      };
      window.addEventListener("scroll", onScroll, { passive: true });
      return () => {
        window.removeEventListener("scroll", onScroll);
        if (rafId) window.cancelAnimationFrame(rafId);
      };
    }
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!motionEnabled || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({
      rx: Math.max(-7, Math.min(7, -ny * 10)),
      ry: Math.max(-9, Math.min(9, nx * 14)),
    });
  };

  const resetTilt = () => {
    if (!motionEnabled) return;
    setTilt({ rx: 4, ry: -6 });
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetTilt}
      aria-label="Interactive RATVIC governed operations workflow stage"
      className="relative mx-auto w-full min-w-0 max-w-xl select-none"
      style={{ perspective: "1400px" }}
    >
      {/* Subtle layered architectural grid backdrop */}
      <div
        className="pointer-events-none absolute -inset-4 rounded-3xl opacity-45"
        style={{
          background:
            "radial-gradient(circle at 60% 35%, rgba(61, 220, 151, 0.16), transparent 55%), radial-gradient(circle at 25% 75%, rgba(0, 122, 116, 0.18), transparent 60%)",
        }}
      />

      {motionEnabled && (
        <Suspense fallback={null}>
          <OperationsHero3DCanvas
            tiltX={tilt.rx}
            tiltY={tilt.ry}
            scrollProgress={scrollProgress}
          />
        </Suspense>
      )}

      {/* Connected SVG signal rails behind floating layers */}
      <svg
        viewBox="0 0 560 360"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="ratvic-hero-rail" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#007A74" stopOpacity="0.25" />
            <stop offset="50%" stopColor="#3DDC97" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#007A74" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        <path
          d="M 88 94 C 180 94, 196 176, 280 176"
          fill="none"
          stroke="url(#ratvic-hero-rail)"
          strokeWidth="1.5"
          strokeDasharray="5 5"
        />
        <path
          d="M 280 176 C 365 176, 375 268, 468 268"
          fill="none"
          stroke="url(#ratvic-hero-rail)"
          strokeWidth="1.5"
        />
        <circle cx="280" cy="176" r="4" fill="#3DDC97" />
      </svg>

      {/* 3D preserved-depth card stack */}
      <div
        className="relative grid min-w-0 gap-3.5 transition-transform duration-300 ease-out"
        style={{
          transformStyle: motionEnabled ? "preserve-3d" : undefined,
          transform: motionEnabled
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : undefined,
        }}
      >
        {/* Layer 1: Document Ingestion */}
        <div
          className="ratvic-glass-card ratvic-card-3d group min-w-0 rounded-xl border border-[#26313B] p-4 shadow-lg sm:mr-10"
          style={{
            transform: motionEnabled ? "translateZ(26px)" : undefined,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Icon3DBadge variant="documents" size="sm" />
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#94A3B8]">
                  01 · Document Extraction
                </p>
                <p className="text-sm font-semibold text-[#E8EDF2]">
                  PO-2026-1041 + INV-99812
                </p>
              </div>
            </div>
            <span className="shrink-0 whitespace-nowrap rounded-md border border-[#3DDC97]/30 bg-[#3DDC97]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#3DDC97]">
              JSON Schema
            </span>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#26313B]/70 pt-2.5 font-mono text-[11px] tabular-nums">
            <div>
              <span className="block text-[#94A3B8]">Lines</span>
              <span className="text-[#E8EDF2]">14 SKU rows</span>
            </div>
            <div>
              <span className="block text-[#94A3B8]">Unit Delta</span>
              <span className="text-[#F59E0B]">+2.40% flag</span>
            </div>
            <div>
              <span className="block text-[#94A3B8]">Tax Rule</span>
              <span className="text-[#3DDC97]">IGST Verified</span>
            </div>
          </div>
        </div>

        {/* Layer 2: Central Operations Intelligence Prism */}
        <div
          className="ratvic-glass-card ratvic-card-3d group relative min-w-0 rounded-xl border border-[#007A74]/50 p-4 shadow-xl sm:mx-4"
          style={{
            transform: motionEnabled ? "translateZ(54px)" : undefined,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Icon3DBadge variant="reconciliation" size="sm" />
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#3DDC97]">
                  02 · Deterministic Matching Kernel
                </p>
                <p className="text-sm font-semibold text-[#E8EDF2]">
                  ratvic-reconcile-core · Fixed-Point Arithmetic
                </p>
              </div>
            </div>
            <Workflow className="h-4 w-4 shrink-0 text-[#94A3B8]" strokeWidth={1.75} />
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
            <span className="inline-flex items-center gap-1 rounded-md border border-[#26313B] bg-[#0B0F14]/50 px-2 py-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#3DDC97]" strokeWidth={1.75} />
              2-Way &amp; 3-Way GRN Parity
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-[#26313B] bg-[#0B0F14]/50 px-2 py-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#3DDC97]" strokeWidth={1.75} />
              Zero Floating-Point Drift
            </span>
          </div>
        </div>

        {/* Layer 3: Governance Approval & Audit Trail */}
        <div
          className="ratvic-glass-card ratvic-card-3d group min-w-0 rounded-xl border border-[#26313B] p-4 shadow-lg sm:ml-10"
          style={{
            transform: motionEnabled ? "translateZ(34px)" : undefined,
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5">
              <Icon3DBadge variant="governance" size="sm" />
              <div className="min-w-0">
                <p className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#94A3B8]">
                  03 · Human Policy Gate
                </p>
                <p className="break-words font-mono text-xs font-semibold text-[#E8EDF2] sm:text-sm sm:font-sans">
                  HOLD_FOR_HUMAN_APPROVAL
                </p>
              </div>
            </div>
            <span className="shrink-0 whitespace-nowrap rounded-md border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#F59E0B]">
              Exception Routed
            </span>
          </div>
          <p className="mt-2 font-mono text-[11px] text-[#94A3B8] truncate">
            SHA-256 Digest · PostgreSQL Immutable Audit Log
          </p>
        </div>
      </div>
    </div>
  );
}
