// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import {
  Cpu,
  Database,
  FileSearch,
  GitBranch,
  KeyRound,
  Pause,
  Play,
  ShieldCheck,
  UserCheck,
} from "lucide-react";

const TRUST_PILLARS = [
  {
    icon: Cpu,
    metricTitle: "Fixed-Point Rust",
    title: "Deterministic Verification",
    summary:
      "Price, quantity, surcharge, and tax checks execute in fixed-point decimal Rust services so numeric tolerances remain exact.",
  },
  {
    icon: UserCheck,
    metricTitle: "Human Review",
    title: "Governed Approval Gates",
    summary:
      "Out-of-tolerance variances pause in a role-scoped review queue before posting, preserving finance sign-off authority.",
  },
  {
    icon: Database,
    metricTitle: "PostgreSQL RLS",
    title: "Tenant Isolation",
    summary:
      "Organization records, uploaded documents, purchase orders, and verification runs are isolated per tenant using PostgreSQL RLS.",
  },
  {
    icon: ShieldCheck,
    metricTitle: "SHA-256 Digests",
    title: "Cryptographic Audit Logs",
    summary:
      "Every deterministic evaluation emits a SHA-256 verification digest and records state changes in append-only audit logs.",
  },
  {
    icon: KeyRound,
    metricTitle: "RBAC & TOTP 2FA",
    title: "Session & Account Security",
    summary:
      "HttpOnly cookie sessions, granular workspace roles, optional TOTP authenticator verification, and single-use recovery codes.",
  },
  {
    icon: FileSearch,
    metricTitle: "Typed Schemas",
    title: "Bounded Extraction & APIs",
    summary:
      "Invoices and purchase orders extract into typed line items alongside REST APIs and scoped enterprise integration workflows.",
  },
];

const CAPABILITY_ITEMS = [
  { icon: Cpu, label: "Rust Fixed-Point Reconciliation" },
  { icon: UserCheck, label: "Human Approval Gates" },
  { icon: Database, label: "PostgreSQL Row-Level Security" },
  { icon: ShieldCheck, label: "SHA-256 Verification Digests" },
  { icon: KeyRound, label: "HttpOnly Cookies & TOTP 2FA" },
  { icon: FileSearch, label: "Schema-Constrained Extraction" },
  { icon: GitBranch, label: "REST APIs & Scoped ERP Adapters" },
];

/**
 * BILL-inspired marquee capability strip and asymmetric accent-ruled guarantee layout.
 * Zero fabricated customer logos, counts, or unverified compliance claims are rendered.
 */
export function TrustArchitectureSection() {
  const [stripPaused, setStripPaused] = useState(false);

  return (
    <section className="bg-[#141A20] py-16 sm:py-20" aria-labelledby="trust-architecture-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Top Capability Marquee with soft edge masks */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#94A3B8]">
            Engineered around verifiable architectural guarantees
          </p>
          <button
            type="button"
            onClick={() => setStripPaused((p) => !p)}
            aria-label={stripPaused ? "Play Strip — resume architecture ticker" : "Pause Strip — pause architecture ticker"}
            aria-pressed={stripPaused}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-1 text-xs font-medium text-[#94A3B8] hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {stripPaused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{stripPaused ? "Play Strip" : "Pause Strip"}</span>
          </button>
        </div>

        <div
          className="ratvic-marquee-viewport ratvic-marquee-fade mt-5 rounded-xl border border-[#26313B] bg-[#0B0F14] py-3"
          aria-label="Verified RATVIC architecture capabilities"
        >
          <div className="ratvic-marquee-track gap-4 px-4" data-paused={stripPaused ? "true" : "false"}>
            {[0, 1].map((pass) => (
              <div
                key={pass}
                aria-hidden={pass === 1 ? "true" : undefined}
                className="flex shrink-0 items-center gap-4"
              >
                {CAPABILITY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={`${pass}-${item.label}`}
                      tabIndex={pass === 0 ? 0 : -1}
                      className="flex shrink-0 items-center gap-2 rounded-lg border border-[#26313B] bg-[#141A20] px-3.5 py-2 text-xs font-medium text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-[#007A74]" aria-hidden="true" />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Asymmetric BILL-Style Statement Left + Accent-Ruled Pillar Grid Right */}
        <div className="mt-14 grid gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between min-w-0 lg:col-span-5">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#007A74]">
                Architecture &amp; Control Guarantees
              </p>
              <h2
                id="trust-architecture-heading"
                className="mt-2.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl lg:text-4xl"
              >
                Built for Trust. Designed for Enterprise Operations.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                RATVIC earns operational confidence through inspectable code boundaries, deterministic calculation rules, and explicit human approval trails.
              </p>
            </div>

            <div className="mt-8 space-y-1.5 text-[11px] leading-relaxed text-[#94A3B8]">
              <p>* All pipeline safeguards shown reflect actual implemented backend, database, and Rust verifier controls.</p>
              <p>† RATVIC publishes zero synthetic customer logos, fabricated volume metrics, or unverified compliance claims.</p>
            </div>
          </div>

          <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:col-span-7">
            {TRUST_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="border-t-2 border-[#007A74] pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-xl font-semibold text-[#E8EDF2]">
                      {pillar.metricTitle}
                    </span>
                    <Icon className="h-4 w-4 shrink-0 text-[#007A74]" aria-hidden="true" />
                  </div>
                  <h3 className="mt-1 text-xs font-semibold text-[#007A74]">{pillar.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{pillar.summary}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
