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
    title: "Deterministic Rust Verification",
    summary:
      "Price, quantity, surcharge, and tax checks execute in fixed-point decimal Rust services so numeric tolerances remain exact.",
  },
  {
    icon: UserCheck,
    title: "Human-Controlled Approval Gates",
    summary:
      "Out-of-tolerance variances pause in a role-scoped review queue before posting, preserving finance sign-off authority.",
  },
  {
    icon: Database,
    title: "PostgreSQL Tenant Isolation",
    summary:
      "Organization records, uploaded documents, purchase orders, and verification runs are isolated per tenant using PostgreSQL RLS.",
  },
  {
    icon: ShieldCheck,
    title: "Cryptographic Audit Digests",
    summary:
      "Every deterministic evaluation emits a SHA-256 verification digest and records state changes in append-only audit logs.",
  },
  {
    icon: KeyRound,
    title: "Role-Based Access & 2FA",
    summary:
      "HttpOnly cookie sessions, granular workspace roles, optional TOTP authenticator verification, and single-use recovery codes.",
  },
  {
    icon: FileSearch,
    title: "Schema-Bounded Extraction & ERP Adapters",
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
 * Authentic trust section built strictly around verified RATVIC technical capabilities.
 * Zero fabricated customer logos, counts, or unverified compliance claims are rendered.
 */
export function TrustArchitectureSection() {
  const [stripPaused, setStripPaused] = useState(false);

  return (
    <section className="bg-[#141A20] py-16 sm:py-20" aria-labelledby="trust-architecture-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#007A74]">Architecture &amp; Control Guarantees</p>
            <h2
              id="trust-architecture-heading"
              className="mt-2 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl"
            >
              Built for Trust. Designed for Enterprise Operations.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
              RATVIC earns operational confidence through inspectable code boundaries, deterministic calculation rules, and explicit human approval trails.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStripPaused((p) => !p)}
            aria-label={stripPaused ? "Play Strip — resume architecture ticker" : "Pause Strip — pause architecture ticker"}
            aria-pressed={stripPaused}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#E8EDF2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
          >
            {stripPaused ? <Play className="h-3.5 w-3.5" aria-hidden="true" /> : <Pause className="h-3.5 w-3.5" aria-hidden="true" />}
            <span>{stripPaused ? "Play Strip" : "Pause Strip"}</span>
          </button>
        </div>

        {/* Continuous horizontal architecture ticker (pauses on hover, focus-within, or Toggle) */}
        <div
          className="ratvic-marquee-viewport mt-8 rounded-xl border border-[#26313B] bg-[#0B0F14] py-3"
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

        {/* Six factual trust cards */}
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TRUST_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="flex flex-col rounded-xl border border-[#26313B] bg-[#0B0F14] p-5 transition-transform duration-300 hover:-translate-y-0.5 motion-reduce:transform-none"
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#26313B] bg-[#141A20] text-[#007A74]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold text-[#E8EDF2]">{pillar.title}</h3>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-[#94A3B8]">{pillar.summary}</p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
