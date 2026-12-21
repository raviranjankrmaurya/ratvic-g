import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import {
  Breadcrumb,
  CTASection,
  DashboardPreview,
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
      <section className="border-b border-[#26313B] py-16 sm:py-20">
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

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
              {solution.domain}
            </p>
            <span className="border border-[#007A74] bg-[#141A20] px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#3DDC97]">
              {spec.implementationStatus}
            </span>
          </div>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            {solution.title}
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#94A3B8]">
            {solution.architectureOverview}
          </p>

          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#F59E0B]">
                BUSINESS PROBLEM
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#E8EDF2]">{spec.businessProblem}</p>
            </div>
            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                IMPLEMENTED SYSTEM VS REFERENCE INTEGRATIONS
              </p>
              <p className="mt-2 text-sm leading-relaxed text-[#E8EDF2]">{spec.architectureApproach}</p>
            </div>
          </div>

          <div className="mt-10">
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.14em] text-[#94A3B8]">
              6-STAGE DETERMINISTIC EXECUTION PIPELINE
            </p>
            <WorkflowVisualization steps={PIPELINE_STEPS} />
          </div>

          <div className="mt-8">
            <ArchitectureDiagram spec={spec.diagram} />
          </div>

          {/* Two-way & Three-way Matching Semantics */}
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                TWO-WAY MATCHING (PO &harr; INVOICE)
              </p>
              <h2 className="mt-2 text-lg font-medium text-[#E8EDF2]">
                Commercial Price, Line Math &amp; Tax Verification
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">
                Evaluates every supplier invoice SKU against approved purchase order unit prices,
                quantities, and contracted tax rates. Ideal for services and SaaS procurement
                without physical warehouse receiving receipts.
              </p>
            </div>
            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                THREE-WAY MATCHING (PO &harr; GRN &harr; INVOICE)
              </p>
              <h2 className="mt-2 text-lg font-medium text-[#E8EDF2]">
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
              <div key={ws.step} className="min-w-0 border border-[#26313B] bg-[#141A20] p-5">
                <p className="font-mono text-xs text-[#3DDC97]">STEP {ws.step}</p>
                <h2 className="mt-2 text-base font-medium text-[#E8EDF2]">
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
              <DashboardPreview
                title="RECONCILIATION QUEUE CONSOLE"
                subtitle="Production approval queue and variance inspection interface"
              >
                <ImageReveal
                  src="/assets/images/solution-reconciliation-photo.webp"
                  alt="RATVIC Invoice and PO Reconciliation editorial operations workspace"
                  className="aspect-video"
                />
                <div className="mt-4 space-y-2 border-t border-[#26313B] pt-3 font-mono text-xs text-[#94A3B8]">
                  <p className="text-[#E8EDF2]">Zero Floating-Point Drift Guarantee</p>
                  <p>
                    Every monetary comparison runs inside the isolated Rust verification service
                    using exact fixed-point decimal arithmetic before human approval commit.
                  </p>
                </div>
              </DashboardPreview>
            </div>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2">
            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                Deterministic Controls
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {solution.controls.map((ctrl) => (
                  <li key={ctrl} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{ctrl}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border border-[#26313B] bg-[#141A20] p-6">
              <h2 className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
                Integration Requirements &amp; Deliverables
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#E8EDF2]">
                {spec.integrationRequirements.map((req) => (
                  <li key={req} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{req}</span>
                  </li>
                ))}
                {spec.deliverables.slice(0, 2).map((deliv) => (
                  <li key={deliv} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3DDC97]" />
                    <span>{deliv}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2 border-t border-[#26313B] pt-4">
                {solution.integrations.map((erp) => (
                  <span
                    key={erp}
                    className="border border-[#26313B] bg-[#0B0F14] px-3 py-1 font-mono text-xs text-[#E8EDF2]"
                  >
                    {erp}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-12 border-t border-[#26313B] pt-8">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#3DDC97]">
              RELATED ENGINEERING SERVICES
            </p>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {spec.relatedServices.map((rel) => (
                <Link
                  key={rel.slug}
                  to={`/services/${rel.slug}`}
                  className="flex flex-col justify-between border border-[#26313B] bg-[#141A20] p-4 hover:border-[#007A74]"
                >
                  <div>
                    <p className="text-sm font-medium text-[#E8EDF2]">{rel.title}</p>
                    <p className="mt-1 text-xs text-[#94A3B8]">{rel.summary}</p>
                  </div>
                  <span className="mt-3 inline-flex items-center gap-1 font-mono text-[11px] text-[#3DDC97]">
                    Inspect Service <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <CTASection
        eyebrow="PRODUCTION ROLLOUT"
        headline="Deploy governed 3-way reconciliation for your ERP."
        description="Validate your sample purchase orders and vendor invoices against RATVIC's deterministic matching rules."
        primaryAction={
          <Link
            to="/book-consultation"
            className="border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#00645f]"
          >
            Deploy for Your ERP
          </Link>
        }
        secondaryAction={
          <Link
            to="/case-studies/deterministic-three-way-invoice-reconciliation"
            className="border border-[#26313B] bg-[#0B0F14] px-5 py-2.5 text-sm font-medium text-[#E8EDF2] hover:border-[#3DDC97]"
          >
            Inspect Reference Architecture
          </Link>
        }
      />
    </PublicLayout>
  );
}
