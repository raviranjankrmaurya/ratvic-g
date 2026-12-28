// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, Download, FileText, Link2, Plus, Printer, RotateCcw, Trash2 } from "lucide-react";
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
import type { CrmProposalItem, CrmProposalLineItem } from "../../../../packages/types/src";
import { apiClient } from "../lib/api";
import {
  CrmConfirmDialog,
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
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  // Create form
  const [title, setTitle] = useState("");
  const [dealId, setDealId] = useState("");
  const [totalValueUsd, setTotalValueUsd] = useState("48000");
  const [taxRatePct, setTaxRatePct] = useState("0");
  const [lineItems, setLineItems] = useState<CrmProposalLineItem[]>([
    { description: "Invoice & PO Reconciliation Platform Implementation", quantity: 1, unitPrice: 48000 },
  ]);
  const [currency, setCurrency] = useState("USD");
  const [validUntil, setValidUntil] = useState("");
  const [scopeSummary, setScopeSummary] = useState("");
  const [deliverables, setDeliverables] = useState("");
  const [paymentTerms, setPaymentTerms] = useState("50% upon kickoff, 50% upon production cutover");

  // Revision form
  const [revValue, setRevValue] = useState("");
  const [revTaxPct, setRevTaxPct] = useState("0");
  const [revScope, setRevScope] = useState("");
  const [revDeliverables, setRevDeliverables] = useState("");

  // Governance / Share / Confirm state
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [confirmStatusChange, setConfirmStatusChange] = useState<{ proposal: CrmProposalItem; nextStatus: string } | null>(null);
  const [confirmReason, setConfirmReason] = useState("");

  const computedSubtotal = lineItems.reduce((sum, li) => sum + (Number(li.quantity || 1) * Number(li.unitPrice ?? li.unitPriceUsd ?? 0)), 0);
  const computedTax = Math.round(computedSubtotal * (Number(taxRatePct) || 0)) / 100;
  const computedTotal = computedSubtotal > 0 ? computedSubtotal + computedTax : Number(totalValueUsd) || 0;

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
                      const next = e.target.value;
                      if (next === "REJECTED" || next === "DECLINED" || next === "CANCELLED") {
                        setConfirmReason("");
                        setConfirmStatusChange({ proposal: p, nextStatus: next });
                        return;
                      }
                      try {
                        await apiClient.crm.updateProposalStatus(p.id, next);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: `Proposal marked ${formatLabel(next)}` });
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
            if (submittingAction) return;
            setSubmittingAction("create");
            try {
              const validLines = lineItems
                .filter((l) => l.description.trim().length > 0)
                .map((l) => ({
                  description: l.description.trim(),
                  quantity: l.quantity ?? 1,
                  unitPrice: l.unitPrice ?? l.unitPriceUsd ?? 0,
                }));
              await apiClient.crm.createProposal({
                title,
                dealId: dealId || undefined,
                lineItems: validLines,
                taxRatePct: Number(taxRatePct) || 0,
                totalValueUsd: computedTotal,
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
            } finally {
              setSubmittingAction(null);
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
          <div className="grid gap-3 sm:grid-cols-4">
            <TextInput id="pr-val" label="Fallback Value" type="number" min="0" value={totalValueUsd} onChange={(e) => setTotalValueUsd(e.target.value)} />
            <TextInput id="pr-tax" label="Tax %" type="number" min="0" step="0.1" value={taxRatePct} onChange={(e) => setTaxRatePct(e.target.value)} />
            <SelectField id="pr-cur" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} options={["USD", "INR", "EUR", "GBP"].map((c) => ({ label: c, value: c }))} />
            <TextInput id="pr-valid" label="Valid Until" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
          </div>
          <div className="space-y-2 rounded-2xl border border-[#26313B] bg-[#0B0F14] p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-[#3DDC97]">SOW LINE ITEMS</span>
              <button
                type="button"
                onClick={() => setLineItems((prev) => [...prev, { description: "", quantity: 1, unitPrice: 0 }])}
                className="font-mono text-[11px] text-[#3DDC97] hover:underline"
              >
                + Add Line Item
              </button>
            </div>
            {lineItems.map((li, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center">
                <input
                  aria-label={`Proposal line ${idx + 1} description`}
                  value={li.description}
                  onChange={(e) => setLineItems((prev) => prev.map((x, i) => (i === idx ? { ...x, description: e.target.value } : x)))}
                  placeholder="Line item description..."
                  className="sm:col-span-6 rounded-lg border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
                />
                <input
                  aria-label={`Proposal line ${idx + 1} quantity`}
                  type="number"
                  min="1"
                  value={li.quantity ?? 1}
                  onChange={(e) => setLineItems((prev) => prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) || 1 } : x)))}
                  placeholder="Qty"
                  className="sm:col-span-2 rounded-lg border border-[#26313B] bg-[#141A20] px-2 py-1.5 text-xs text-[#E8EDF2]"
                />
                <input
                  aria-label={`Proposal line ${idx + 1} unit price`}
                  type="number"
                  min="0"
                  value={li.unitPrice ?? li.unitPriceUsd ?? 0}
                  onChange={(e) => setLineItems((prev) => prev.map((x, i) => (i === idx ? { ...x, unitPrice: Number(e.target.value) || 0, unitPriceUsd: Number(e.target.value) || 0 } : x)))}
                  placeholder="Unit Price"
                  className="sm:col-span-3 rounded-lg border border-[#26313B] bg-[#141A20] px-2 py-1.5 text-xs text-[#E8EDF2]"
                />
                <button
                  type="button"
                  aria-label="Remove line item"
                  onClick={() => setLineItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="sm:col-span-1 flex justify-center text-[#94A3B8] hover:text-[#EF4444]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <div className="flex justify-between border-t border-[#26313B] pt-2 font-mono text-[11px] text-[#94A3B8]">
              <span>Subtotal: {formatMoney(computedSubtotal, currency)}</span>
              <span>Tax: {formatMoney(computedTax, currency)}</span>
              <span className="text-[#3DDC97]">Total: {formatMoney(computedTotal, currency)}</span>
            </div>
          </div>
          <TextAreaField id="pr-scope" label="Executive Scope Summary" rows={2} value={scopeSummary} onChange={(e) => setScopeSummary(e.target.value)} />
          <TextAreaField id="pr-del" label="Deliverables & Milestones" rows={3} value={deliverables} onChange={(e) => setDeliverables(e.target.value)} />
          <TextInput id="pr-pay" label="Payment Terms" value={paymentTerms} onChange={(e) => setPaymentTerms(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" disabled={submittingAction === "create"} onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submittingAction === "create"}>
              {submittingAction === "create" ? "Creating..." : "Create Proposal"}
            </PrimaryButton>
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
                  Version {detail.proposal.version ?? 1} • Owner: {detail.proposal.ownerEmail || "—"} • Approval: {detail.proposal.approvalStatus || "DRAFT"}
                </p>
                {(detail.proposal.viewedCount ?? 0) > 0 && (
                  <p className="text-[11px] text-[#3DDC97]">
                    External views: {detail.proposal.viewedCount} (Last viewed {detail.proposal.lastViewedAt ? formatDateShort(detail.proposal.lastViewedAt) : "—"})
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {detail.proposal.approvalStatus !== "APPROVED" && (
                  <SecondaryButton
                    type="button"
                    onClick={async () => {
                      try {
                        await apiClient.crm.approveProposal(detail.proposal.id);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: "Proposal approved for client issue" });
                      } catch (err) {
                        setToast({ variant: "error", title: "Approval failed", description: extractErrorMessage(err, "Check proposal status.") });
                      }
                    }}
                  >
                    <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-[#22C55E]" /> Approve SOW
                  </SecondaryButton>
                )}
                <SecondaryButton
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await apiClient.crm.generateProposalShareLink(detail.proposal.id);
                      setShareUrl(res.shareUrl);
                      setToast({ variant: "info", title: "Secure external review link generated" });
                    } catch (err) {
                      setToast({ variant: "error", title: "Link generation failed", description: extractErrorMessage(err, "Try again.") });
                    }
                  }}
                >
                  <Link2 className="mr-1 h-3.5 w-3.5" /> Share Link
                </SecondaryButton>
                <SecondaryButton
                  type="button"
                  onClick={() => {
                    void apiClient
                      .downloadFile(
                        `/api/v1/crm/proposals/${detail.proposal.id}/pdf`,
                        `${detail.proposal.proposalNumber || "proposal"}.pdf`
                      )
                      .catch((err) =>
                        setToast({ variant: "error", title: "PDF download failed", description: extractErrorMessage(err, "Unable to export PDF.") })
                      );
                  }}
                >
                  <Download className="mr-1 h-3.5 w-3.5 text-[#3DDC97]" /> PDF
                </SecondaryButton>
                <SecondaryButton type="button" onClick={() => window.print()}>
                  <Printer className="mr-1 h-3.5 w-3.5" /> Print
                </SecondaryButton>
                <PrimaryButton
                  type="button"
                  onClick={() => {
                    setRevValue(String(detail.proposal.totalValueUsd));
                    setRevTaxPct(String(detail.proposal.taxRatePct ?? 0));
                    setRevScope(detail.proposal.scopeSummary || "");
                    setRevDeliverables(detail.proposal.deliverables || "");
                    setReviseOpen(true);
                  }}
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" /> New Revision
                </PrimaryButton>
              </div>
            </div>

            {shareUrl && (
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#007A74]/60 bg-[#007A74]/10 p-3 font-mono text-[11px] text-[#3DDC97]">
                <span className="truncate">{shareUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(shareUrl);
                    setToast({ variant: "success", title: "Share link copied" });
                  }}
                  className="inline-flex shrink-0 items-center gap-1 border border-[#007A74] px-2 py-1 text-[#E8EDF2]"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
              </div>
            )}

            {detail.proposal.lineItemsJson && detail.proposal.lineItemsJson.length > 0 && (
              <div className="space-y-2 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
                <p className="font-mono text-[11px] text-[#3DDC97]">COMMERCIAL LINE ITEMS</p>
                {detail.proposal.lineItemsJson.map((li, idx) => (
                  <div key={idx} className="flex justify-between border-b border-[#26313B] pb-1.5 last:border-0">
                    <span className="text-[#E8EDF2]">
                      {li.description} ({li.quantity ?? 1} × {formatMoney(li.unitPrice ?? li.unitPriceUsd ?? 0, detail.proposal.currency || "USD")})
                    </span>
                    <span className="font-mono text-[#E8EDF2]">
                      {formatMoney(li.lineTotal ?? li.amountUsd ?? (Number(li.quantity ?? 1) * Number(li.unitPrice ?? li.unitPriceUsd ?? 0)), detail.proposal.currency || "USD")}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between pt-1 font-mono text-[11px] text-[#94A3B8]">
                  <span>Subtotal: {formatMoney(detail.proposal.subtotalAmount ?? detail.proposal.totalValueUsd, detail.proposal.currency || "USD")}</span>
                  <span>Tax ({detail.proposal.taxRatePct ?? 0}%): {formatMoney(detail.proposal.taxAmount ?? 0, detail.proposal.currency || "USD")}</span>
                </div>
              </div>
            )}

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
            <div className="grid gap-3 sm:grid-cols-2">
              <TextInput id="rv-val" label="Revised Value" type="number" value={revValue} onChange={(e) => setRevValue(e.target.value)} />
              <TextInput id="rv-tax" label="Tax %" type="number" min="0" step="0.1" value={revTaxPct} onChange={(e) => setRevTaxPct(e.target.value)} />
            </div>
            <TextAreaField id="rv-scp" label="Updated Scope Summary" rows={3} value={revScope} onChange={(e) => setRevScope(e.target.value)} />
            <TextAreaField id="rv-del" label="Updated Deliverables" rows={3} value={revDeliverables} onChange={(e) => setRevDeliverables(e.target.value)} />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" disabled={submittingAction === "revise"} onClick={() => setReviseOpen(false)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submittingAction === "revise"}
                onClick={async () => {
                  if (submittingAction) return;
                  setSubmittingAction("revise");
                  try {
                    await apiClient.crm.createProposalRevision(detail.proposal.id, {
                      totalValueUsd: Number(revValue) || detail.proposal.totalValueUsd,
                      taxRatePct: Number(revTaxPct) || 0,
                      scopeSummary: revScope,
                      deliverables: revDeliverables,
                    });
                    setReviseOpen(false);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({ variant: "success", title: "Created new proposal revision" });
                  } catch (err) {
                    setToast({ variant: "error", title: "Revision failed", description: extractErrorMessage(err, "Check revision values.") });
                  } finally {
                    setSubmittingAction(null);
                  }
                }}
              >
                {submittingAction === "revise" ? "Saving..." : "Save Revision"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalShell>

      <CrmConfirmDialog
        open={confirmStatusChange !== null}
        title={confirmStatusChange ? `Confirm Proposal ${formatLabel(confirmStatusChange.nextStatus)}` : "Confirm Status"}
        description={
          confirmStatusChange
            ? `Are you sure you want to mark "${confirmStatusChange.proposal.title}" as ${formatLabel(confirmStatusChange.nextStatus)}?`
            : ""
        }
        confirmLabel="Confirm Status Change"
        destructive
        busy={submittingAction === "status"}
        onCancel={() => { if (submittingAction !== "status") setConfirmStatusChange(null); }}
        onConfirm={async () => {
          if (!confirmStatusChange || submittingAction) return;
          setSubmittingAction("status");
          try {
            await apiClient.crm.updateProposalStatus(
              confirmStatusChange.proposal.id,
              confirmStatusChange.nextStatus,
              confirmReason || undefined,
            );
            setConfirmStatusChange(null);
            await qc.invalidateQueries({ queryKey: ["crm"] });
            setToast({ variant: "info", title: `Proposal ${formatLabel(confirmStatusChange.nextStatus)}` });
          } catch (err) {
            setToast({ variant: "error", title: "Update failed", description: extractErrorMessage(err, "Check proposal state.") });
          } finally {
            setSubmittingAction(null);
          }
        }}
      >
        <TextInput
          id="pr-rej-reason"
          label="Reason (Optional)"
          value={confirmReason}
          onChange={(e) => setConfirmReason(e.target.value)}
          placeholder="Scope adjustment, budget pause, timing..."
        />
      </CrmConfirmDialog>
    </div>
  );
}
