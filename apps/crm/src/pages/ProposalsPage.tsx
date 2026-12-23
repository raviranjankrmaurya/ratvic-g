// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, Printer, RotateCcw } from "lucide-react";
import {
  Drawer,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  TextAreaField,
  TextInput,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import {
  CrmPageHeader,
  CrmToast,
  ModalShell,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
  formatLabel,
  formatMoney,
} from "../components/CrmPrimitives";

const PROPOSAL_STATUSES = [
  "DRAFT",
  "IN_REVIEW",
  "SENT",
  "VIEWED",
  "ACCEPTED",
  "REJECTED",
  "DECLINED",
  "EXPIRED",
  "CANCELLED",
] as const;

export default function ProposalsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [reviseOpen, setReviseOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(searchParams.get("focus"));
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);

  // Create form
  const [title, setTitle] = useState("");
  const [dealId, setDealId] = useState("");
  const [totalValueUsd, setTotalValueUsd] = useState("48000");
  const [currency, setCurrency] = useState("USD");
  const [validUntil, setValidUntil] = useState("");
  const [scopeSummary, setScopeSummary] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("50% upon kickoff, 50% upon production cutover");

  // Revision form
  const [revValue, setRevValue] = useState("");
  const [revScope, setRevScope] = useState("");
  const [revDeliverables, setRevDeliverables] = useState("");

  const { data: proposals = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "proposals", statusFilter],
    queryFn: () => apiClient.crm.getProposals({ status: statusFilter || undefined }),
  });
  const { data: deals = [] } = useQuery({ queryKey: ["crm", "deals"], queryFn: () => apiClient.crm.getDeals() });
  const { data: detail } = useQuery({
    queryKey: ["crm", "proposal-detail", activeId],
    queryFn: () => (activeId ? apiClient.crm.getProposalDetail(activeId) : Promise.resolve(null)),
    enabled: Boolean(activeId),
  });

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow="COMMERCIAL PROPOSALS & SOW"
        title="Proposals"
        description="Author versioned Statements of Work, track review/acceptance lifecycles, and link pricing directly to pipeline deals."
        actions={
          <PrimaryButton type="button" onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" /> New Proposal
          </PrimaryButton>
        }
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter("")}
          className={`border px-3 py-1.5 font-mono text-xs ${
            statusFilter === "" ? "border-[#007A74] bg-[#007A74]/20 text-[#3DDC97]" : "border-[#26313B] bg-[#141A20] text-[#94A3B8]"
          }`}
        >
          All
        </button>
        {PROPOSAL_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`border px-3 py-1.5 font-mono text-xs ${
              statusFilter === st ? "border-[#007A74] bg-[#007A74]/20 text-[#3DDC97]" : "border-[#26313B] bg-[#141A20] text-[#94A3B8]"
            }`}
          >
            {formatLabel(st)}
          </button>
        ))}
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to load proposals." onRetry={() => void refetch()} />
      ) : (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {proposals.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#94A3B8]">No proposals found.</p>
          ) : (
            proposals.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-[#1B232B]/50">
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveId(p.id)}
                    className="flex items-center gap-2 text-left text-sm font-medium text-[#E8EDF2] hover:text-[#3DDC97]"
                  >
                    <FileText className="h-4 w-4 text-[#3DDC97]" />
                    <span>{p.title}</span>
                  </button>
                  <p className="mt-0.5 font-mono text-xs text-[#94A3B8]">
                    {p.proposalNumber || "SOW"} • v{p.version ?? 1} • {formatMoney(p.totalValueUsd, p.currency || "USD")}
                    {p.validUntil ? ` • Valid until ${p.validUntil}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={p.status} />
                  <select
                    aria-label={`Status for ${p.title}`}
                    value={p.status}
                    onChange={async (e) => {
                      try {
                        await apiClient.crm.updateProposalStatus(p.id, e.target.value);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: `Proposal marked ${formatLabel(e.target.value)}` });
                      } catch (err) {
                        setToast({ variant: "error", title: "Transition blocked", description: extractErrorMessage(err, "Check proposal validity.") });
                      }
                    }}
                    className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-[#3DDC97]"
                  >
                    {PROPOSAL_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {formatLabel(st)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <ModalShell open={createOpen} title="Create SOW / Proposal" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.crm.createProposal({
                title,
                dealId: dealId || undefined,
                totalValueUsd: Number(totalValueUsd) || 0,
                currency,
                validUntil: validUntil || undefined,
                scopeSummary: scopeSummary || undefined,
                deliverables: deliverables || undefined,
                paymentTerms: paymentTerms || undefined,
                status: "DRAFT",
              });
              setTitle("");
              setDealId("");
              setScopeSummary("");
              setDeliverables("");
              setCreateOpen(false);
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Proposal drafted" });
            } catch (err) {
              setToast({ variant: "error", title: "Could not create proposal", description: extractErrorMessage(err, "Check proposal inputs.") });
            }
          }}
        >
          <TextInput id="pr-title" label="Proposal / SOW Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
          <SelectField
            id="pr-deal"
            label="Link to Deal (Optional)"
            value={dealId}
            onChange={(e) => setDealId(e.target.value)}
            options={[{ label: "No linked deal", value: "" }, ...deals.map((d) => ({ label: `${d.title} (${d.companyName})`, value: d.id }))]}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput id="pr-val" label="Contract Value" type="number" min="0" value={totalValueUsd} onChange={(e) => setTotalValueUsd(e.target.value)} />
            <SelectField id="pr-cur" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} options={["USD", "INR", "EUR", "GBP"].map((c) => ({ label: c, value: c }))} />
            <TextInput id="pr-valid" label="Valid Until" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </div>
          <TextAreaField id="pr-scope" label="Executive Scope Summary" rows={2} value={scopeSummary} onChange={(e) => setScopeSummary(e.target.value)} />
          <TextAreaField id="pr-del" label="Deliverables & Milestones" rows={3} value={deliverables} onChange={(e) => setDeliverables(e.target.value)} />
          <TextInput id="pr-pay" label="Payment Terms" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit">Create Proposal</PrimaryButton>
          </div>
        </form>
      </ModalShell>

      <Drawer
        open={activeId !== null}
        title={detail?.proposal ? `${detail.proposal.proposalNumber || "Proposal"}: ${detail.proposal.title}` : "Proposal Details"}
        onClose={() => setActiveId(null)}
      >
        {detail?.proposal && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <div>
                <p className="font-mono text-lg font-semibold text-[#3DDC97]">
                  {formatMoney(detail.proposal.totalValueUsd, detail.proposal.currency || "USD")}
                </p>
                <p className="text-[#94A3B8]">
                  Version {detail.proposal.version ?? 1} • Owner: {detail.proposal.ownerEmail || "—"}
                </p>
              </div>
              <div className="flex gap-2">
                <SecondaryButton type="button" onClick={() => window.print()}>
                  <Printer className="mr-1 h-3.5 w-3.5" /> Print / PDF
                </SecondaryButton>
                <PrimaryButton
                  type="button"
                  onClick={() => {
                    setRevValue(String(detail.proposal.totalValueUsd));
                    setRevScope(detail.proposal.scopeSummary || "");
                    setRevDeliverables(detail.proposal.deliverables || "");
                    setReviseOpen(true);
                  }}
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> New Revision
                </PrimaryButton>
              </div>
            </div>

            <div className="space-y-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <p className="font-mono text-[11px] text-[#3DDC97]">SCOPE &amp; TERMS</p>
              <p className="text-[#E8EDF2] whitespace-pre-wrap">{detail.proposal.scopeSummary || "No scope summary added."}</p>
              <p className="font-mono text-[11px] text-[#94A3B8] pt-2">DELIVERABLES</p>
              <p className="text-[#E8EDF2] whitespace-pre-wrap">{detail.proposal.deliverables || "No deliverables listed."}</p>
              <p className="font-mono text-[11px] text-[#94A3B8] pt-2">PAYMENT TERMS</p>
              <p className="text-[#E8EDF2]">{detail.proposal.paymentTerms || "Standard net 30"}</p>
            </div>

            <div className="space-y-2 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <p className="font-mono text-[11px] text-[#3DDC97]">VERSION HISTORY</p>
              {detail.versions.map((v) => (
                <div key={v.id} className="border-b border-[#26313B] pb-2 last:border-0">
                  <div className="flex justify-between font-mono">
                    <span className="text-[#E8EDF2]">v{v.version} — {formatMoney(v.totalValueUsd)}</span>
                    <span className="text-[#94A3B8]">{formatDateShort(v.createdAt)}</span>
                  </div>
                  <p className="text-[11px] text-[#94A3B8]">By {v.createdByEmail}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>

      <ModalShell open={reviseOpen} title="Create New Proposal Revision" onClose={() => setReviseOpen(false)}>
        {detail?.proposal && (
          <div className="space-y-3 text-xs">
            <TextInput id="rv-val" label="Revised Value" type="number" value={revValue} onChange={(e) => setRevValue(e.target.value)} />
            <TextAreaField id="rv-scp" label="Updated Scope Summary" rows={3} value={revScope} onChange={(e) => setRevScope(e.target.value)} />
            <TextAreaField id="rv-del" label="Updated Deliverables" rows={3} value={revDeliverables} onChange={(e) => setRevDeliverables(e.target.value)} />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" onClick={() => setReviseOpen(false)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                onClick={async () => {
                  await apiClient.crm.createProposalRevision(detail.proposal.id, {
                    totalValueUsd: Number(revValue) || detail.proposal.totalValueUsd,
                    scopeSummary: revScope,
                    deliverables: revDeliverables,
                  });
                  setReviseOpen(false);
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({ variant: "success", title: "Created new proposal revision" });
                }}
              >
                Save Revision
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
