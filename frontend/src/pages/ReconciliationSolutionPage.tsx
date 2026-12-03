import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { ReconciliationPreview } from "../components/interactive/ReconciliationPreview";
import { api } from "../lib/api";
import { FALLBACK_SOLUTIONS } from "../data/catalogFallback";
import { useSeo } from "../lib/seo";

export default function ReconciliationSolutionPage() {
  useSeo({
    title: "Invoice & PO Reconciliation",
    description:
      "Deterministic 3-way matching across purchase orders, goods receipts, and vendor invoices powered by a Rust decimal verification engine.",
    path: "/solutions/invoice-po-reconciliation",
  });

  const { data: solution = FALLBACK_SOLUTIONS[0] } = useQuery({
    queryKey: ["public", "solutions", "invoice-po-reconciliation"],
    queryFn: () => api.getSolution("invoice-po-reconciliation"),
    placeholderData: FALLBACK_SOLUTIONS[0],
  });

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            {solution.domain}
          </p>
          <h1 className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            {solution.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#94A3B8]">
            {solution.architectureOverview}
          </p>

          <div className="mt-10 grid gap-6 md:grid-cols-4">
            {solution.workflowSteps.map((ws) => (
              <div key={ws.step} className="border border-[#26313B] bg-[#141A20] p-5">
                <p className="font-mono text-xs text-[#3DDC97]">STEP {ws.step}</p>
                <h2 className="mt-2 line-clamp-1 text-base font-medium text-[#E8EDF2]">
                  {ws.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{ws.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-12">
            <ReconciliationPreview />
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
                Supported ERP &amp; Ledger Adapters
              </h2>
              <div className="mt-4 flex flex-wrap gap-2">
                {solution.integrations.map((erp) => (
                  <span
                    key={erp}
                    className="border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 font-mono text-xs text-[#E8EDF2]"
                  >
                    {erp}
                  </span>
                ))}
              </div>
              <div className="mt-8">
                <Link
                  to="/book-consultation"
                  className="inline-block border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-[#E8EDF2]"
                >
                  Deploy for Your ERP
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
