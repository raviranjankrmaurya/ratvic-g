// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import {
  Cpu,
  Database,
  FileSearch,
  GitBranch,
  KeyRound,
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
    metricTitle: "Audit Digests",
    title: "Tamper-Evident History",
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
  { icon: Cpu, label: "Fixed-Point Matching" },
  { icon: UserCheck, label: "Human Approval Gates" },
  { icon: Database, label: "Tenant Row Isolation" },
  { icon: ShieldCheck, label: "Verifiable Audit Trail" },
  { icon: KeyRound, label: "Two-Factor Security" },
  { icon: FileSearch, label: "Invoice & PO Extraction" },
  { icon: GitBranch, label: "ERP & REST Adapters" },
];

/**
 * Clean continuously scrolling architectural strip + asymmetric guarantee layout.
 * Zero pause controls or fabricated third-party logos/stats.
 */
export function TrustArchitectureSection() {
  return (
    <section className="bg-[#141A20] py-16 sm:py-20" aria-labelledby="trust-architecture-heading">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p className="text-center text-xs font-semibold uppercase tracking-wider text-[#94A3B8]">
          Verifiable architectural controls across every workflow
        </p>

        {/* Continuous smooth ticker with edge fades and zero box clutter */}
        <div
          className="ratvic-marquee-viewport ratvic-marquee-fade mt-5 py-2"
          aria-label="Verified RATVIC architecture capabilities"
        >
          <div className="ratvic-marquee-track gap-10 px-4">
            {[0, 1].map((pass) => (
              <div
                key={pass}
                aria-hidden={pass === 1 ? "true" : undefined}
                className="flex shrink-0 items-center gap-10"
              >
                {CAPABILITY_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={`${pass}-${item.label}`}
                      className="flex shrink-0 items-center gap-2 text-sm font-medium text-[#94A3B8]"
                    >
                      <Icon className="h-4 w-4 shrink-0 text-[#007A74]" aria-hidden="true" />
                      <span className="whitespace-nowrap">{item.label}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Asymmetric BILL-Style Editorial Statement + Accent-Ruled Pillars */}
        <div className="mt-14 grid gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between min-w-0 lg:col-span-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#007A74]">
                Architecture &amp; Controls
              </p>
              <h2
                id="trust-architecture-heading"
                className="mt-2.5 text-2xl font-semibold text-[#E8EDF2] sm:text-3xl lg:text-4xl"
              >
                Built for Trust. Designed for Enterprise Operations.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                RATVIC earns operational confidence through inspectable boundaries, deterministic calculation rules, and explicit human approval trails.
              </p>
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
