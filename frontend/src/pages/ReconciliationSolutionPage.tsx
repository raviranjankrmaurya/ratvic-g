// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import {
  Breadcrumb,
  CTASection,
  ImageReveal,
  WorkflowVisualization,
} from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { ArchitectureDiagram } from "../components/diagrams/ArchitectureDiagram";
import { SOLUTION_DETAILS } from "../data/detailCatalogExtensions";
import { api } from "../lib/api";
import { FALLBACK_SOLUTIONS } from "../data/catalogFallback";
import { buildBreadcrumbList, PUBLISHER_ORGANIZATION, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const PIPELINE_STEPS = [
  {
    id: "po",
    label: "Purchase Order",
    detail: "Baseline SKU quantities, contracted unit prices, and tax rules synced via upload or API.",
  },
  {
    id: "invoice",
    label: "Invoice",
    detail: "Multi-page vendor PDFs and payloads ingested with SHA-256 hash verification.",
  },
  {
    id: "extraction",
    label: "AI Extraction",
    detail: "Structured line-item normalization verified against JSON schema and field bounds.",
  },
  {
    id: "matching",
    label: "Matching Engine",
    detail: "Rust decimal engine checks line math, GRN counts, and tax totals deterministically.",
  },
  {
    id: "exceptions",
    label: "Exception Detection",
    detail: "Flags price drift, unapproved surcharges, or short deliveries with reason codes.",
  },
  {
    id: "approval",
    label: "Human Approval",
    detail: "Controller reviews flagged variances and signs release with immutable audit trail.",
  },
];

export default function ReconciliationSolutionPage() {
  useSeo({
    title: "Invoice & PO Reconciliation",
    description:
      "Deterministic 2-way and 3-way matching across purchase orders, goods receipts, and vendor invoices powered by a Rust decimal verification engine.",
    path: "/solutions/invoice-po-reconciliation",
    image: "/assets/images/solution-reconciliation-photo.webp",
    imageAlt: "RATVIC deterministic invoice and purchase order reconciliation engine",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/solutions/invoice-po-reconciliation#webpage`,
        name: "Invoice & PO Reconciliation | RATVIC",
        description:
          "Deterministic 2-way and 3-way matching across purchase orders, goods receipts, and vendor invoices powered by fixed-point Rust arithmetic and human exception approval.",
        url: `${SITE_URL}/solutions/invoice-po-reconciliation`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
      },
      {
        "@type": "SoftwareApplication",
        name: "RATVIC Invoice & PO Reconciliation Engine",
        applicationCategory: "BusinessApplication",
        operatingSystem: "Web",
        url: `${SITE_URL}/solutions/invoice-po-reconciliation`,
        image: `${SITE_URL}/assets/images/solution-reconciliation-photo.webp`,
        provider: PUBLISHER_ORGANIZATION,
        description:
          "Deterministic 2-way and 3-way matching across purchase orders, goods receipts, and vendor invoices powered by fixed-point Rust arithmetic and human exception approval.",
      },
      buildBreadcrumbList(
        [
          { name: "Home", path: "/" },
          { name: "Solutions", path: "/solutions" },
          { name: "Invoice & PO Reconciliation" },
        ],
        "/solutions/invoice-po-reconciliation"
      ),
    ],
  });

  const { data: solution = FALLBACK_SOLUTIONS[0] } = useQuery({
    queryKey: ["public", "solutions", "invoice-po-reconciliation"],
    queryFn: () => api.getSolution("invoice-po-reconciliation"),
    placeholderData: FALLBACK_SOLUTIONS[0],
  });

  const spec = SOLUTION_DETAILS[0];

  return (
    <PublicLayout>
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <Breadcrumb
            items={[
              { label: "Home", href: "/" },
              { label: "Solutions", href: "/solutions" },
              { label: "Invoice & PO Reconciliation" },
            ]}
            renderLink={(href, label) => (
              <Link to={href} className="hover:text-[#E8EDF2]">
                {label}
              </Link>
            )}
          />

          <p className="mt-6 text-xs font-medium text-[#94A3B8]">
            {solution.domain} · {spec.implementationStatus}
          </p>
          <h1 className="mt-2 max-w-3xl text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
            {solution.title}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#94A3B8]">
            {solution.architectureOverview}
          </p>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Business Problem
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{spec.businessProblem}</p>
            </div>
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-sm font-semibold text-[#E8EDF2]">
                Implemented System vs Reference Integrations
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{spec.architectureApproach}</p>
            </div>
          </div>

          <div className="mt-10">
            <p className="mb-3 text-xs font-semibold text-[#94A3B8]">
              6-STAGE DETERMINISTIC EXECUTION PIPELINE
            </p>
            <WorkflowVisualization steps={PIPELINE_STEPS} />
          </div>

          <div className="mt-8">
            <ArchitectureDiagram spec={spec.diagram} />
          </div>

          {/* Two-way & Three-way Matching Semantics */}
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="rounded-md bg-[#141A20] p-6">
              <p className="text-xs font-semibold text-[#007A74]">
                Two-Way Matching (PO &harr; Invoice)
              </p>
              <h2 className="mt-2 text-lg font-semibold text-[#E8EDF2]">
                Commercial Price, Line Math &amp; Tax Verification
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Evaluates every supplier invoice SKU against approved purchase order unit prices,
                quantities, and contracted tax rates. Ideal for services and SaaS procurement
                without physical warehouse receiving receipts.
              </p>
            </div>
            <div className="rounded-md bg-[#141A20] p-6">
              <p className="text-xs font-semibold text-[#007A74]">
                Three-Way Matching (PO &harr; GRN &harr; Invoice)
              </p>
              <h2 className="mt-2 text-lg font-semibold text-[#E8EDF2]">
                Physical Goods Receipt Parity Against Billed Quantity
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Incorporates warehouse Goods Receipt Notes (GRNs) before releasing payables,
                catching short shipments, damaged deliveries, or unreceived line items prior to
                finance sign-off.
              </p>
            </div>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {solution.workflowSteps.map((ws) => (
              <div key={ws.step} className="min-w-0 rounded-md bg-[#141A20] p-5">
                <h2 className="text-base font-semibold text-[#E8EDF2]">
                  {ws.title}
                </h2>
                <p className="mt-2 break-words text-sm leading-relaxed text-[#94A3B8]">{ws.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <ReconciliationPreview />
            </div>
            <div className="lg:col-span-5">
              <div className="h-full rounded-md bg-[#141A20] p-6">
                <ImageReveal
                  src="/assets/images/solution-reconciliation-photo.webp"
                  alt="RATVIC Invoice and PO Reconciliation operations desk"
                  className="aspect-video"
                />
                <div className="mt-5 space-y-2">
                  <h3 className="text-base font-semibold text-[#E8EDF2]">Zero Floating-Point Drift Guarantee</h3>
                  <p className="text-sm leading-relaxed text-[#94A3B8]">
                    Every monetary comparison runs inside the isolated Rust verification service
                    using exact fixed-point decimal arithmetic before human approval commit.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-base font-semibold text-[#E8EDF2]">
                Deterministic Controls
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {solution.controls.map((ctrl) => (
                  <li key={ctrl} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                    <span>{ctrl}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="rounded-md bg-[#141A20] p-6">
              <h2 className="text-base font-semibold text-[#E8EDF2]">
                Integration Requirements &amp; Deliverables
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.integrationRequirements.map((req) => (
                  <li key={req} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                    <span>{req}</span>
                  </li>
                ))}
                {spec.deliverables.slice(0, 2).map((deliv) => (
                  <li key={deliv} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#007A74]" />
                    <span>{deliv}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-5 flex flex-wrap gap-2 pt-2">
                {solution.integrations.map((erp) => (
                  <span
                    key={erp}
                    className="rounded bg-[#0B0F14] px-3 py-1 text-xs font-medium text-[#E8EDF2]"
                  >
                    {erp}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-12 pt-4">
            <h2 className="text-sm font-semibold text-[#E8EDF2]">
              Related Engineering Services
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {spec.relatedServices.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/services/${rel.slug}`}
                  className="flex flex-col justify-between rounded-md bg-[#141A20] p-5 transition-colors hover:bg-[#1B232B]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#E8EDF2]">{rel.title}</p>
                    <p className="mt-1.5 text-xs text-[#94A3B8]">{rel.summary}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#007A74]">
                    Inspect Service <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="mt-10 pt-4">
            <h2 className="text-sm font-semibold text-[#E8EDF2]">
              Technical Answers &amp; Architecture Guides
            </h2>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {[
                {
                  to: "/insights/invoice-and-purchase-order-reconciliation-guide",
                  title: "Invoice & PO Reconciliation Guide",
                  summary: "How deterministic Rust rules separate PDF extraction from unit-price and tax checks.",
                },
                {
                  to: "/insights/three-way-matching-in-manufacturing-erp",
                  title: "Three-Way Matching in Manufacturing",
                  summary: "Handling partial GRN deliveries, tolerances, and unapproved freight surcharges.",
                },
                {
                  to: "/insights/human-approval-workflows-and-ai-audit-trails",
                  title: "Human Approval & SHA-256 Audit Trails",
                  summary: "Designing segregation-of-duties approval queues for finance controllers.",
                },
              ].map((g) => (
                <Link
                  key={g.to}
                  to={g.to}
                  className="flex flex-col justify-between rounded-md bg-[#141A20] p-5 transition-colors hover:bg-[#1B232B]"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#E8EDF2]">{g.title}</p>
                    <p className="mt-1.5 text-xs text-[#94A3B8]">{g.summary}</p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#007A74]">
                    Read Technical Guide <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CTASection
        headline="Deploy governed 3-way reconciliation for your ERP"
        description="Validate your sample purchase orders and vendor invoices against RATVIC's deterministic matching rules."
        primaryAction={
          <Link
            to="/book-consultation"
            className="rounded bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#006863]"
          >
            Deploy for Your ERP
          </Link>
        }
        secondaryAction={
          <Link
            to="/case-studies/deterministic-three-way-invoice-reconciliation"
            className="rounded bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#1B232B]"
          >
            Inspect Reference Architecture
          </Link>
        }
      />
    </PublicLayout>
  );
}
