// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Archive, Plus } from "lucide-react";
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
import type { CrmDealItem } from "../../../../packages/types/src";
import { apiClient } from "../lib/api";
import {
  CrmConfirmDialog,
  CrmPageHeader,
  CrmToast,
  ModalShell,
  PIPELINE_STAGES,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
  formatLabel,
  formatMoney,
} from "../components/CrmPrimitives";

const CURRENCIES = ["USD", "INR", "EUR", "GBP"] as const;

export function DealsPage() {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [stageFilter, setStageFilter] = useState(searchParams.get("stage") || "");
  const [includeArchived, setIncludeArchived] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [activeDealId, setActiveDealId] = useState<string | null>(searchParams.get("focus"));
  const [lostModalDeal, setLostModalDeal] = useState<CrmDealItem | null>(null);
  const [lostReason, setLostReason] = useState("");
  const [confirmArchiveDeal, setConfirmArchiveDeal] = useState<CrmDealItem | null>(null);
  const [editDealTarget, setEditDealTarget] = useState<CrmDealItem | null>(null);
  const [editAmount, setEditAmount] = useState("");
  const [editProbability, setEditProbability] = useState("");
  const [editCloseDate, setEditCloseDate] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [amountUsd, setAmountUsd] = useState("45000");
  const [currency, setCurrency] = useState("USD");
  const [expectedCloseDate, setExpectedCloseDate] = useState("");
  const [notes, setNotes] = useState("");

  const { data: deals = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "deals", q, stageFilter, includeArchived],
    queryFn: () =>
      apiClient.crm.getDeals({
        q: q.trim() || undefined,
        stage: stageFilter || undefined,
        includeArchived,
      }),
  });

  const { data: dealDetail } = useQuery({
    queryKey: ["crm", "deal-detail", activeDealId],
    queryFn: () => (activeDealId ? apiClient.crm.getDealDetail(activeDealId) : Promise.resolve(null)),
    enabled: Boolean(activeDealId),
  });

  const moveStage = async (deal: CrmDealItem, nextStage: string) => {
    if (nextStage === "CLOSED_LOST") {
      setLostModalDeal(deal);
      setLostReason("");
      return;
    }
    try {
      await apiClient.crm.updateDealStage(deal.id, nextStage);
      await qc.invalidateQueries({ queryKey: ["crm"] });
      setToast({ variant: "success", title: `Moved ${deal.title} to ${formatLabel(nextStage)}` });
    } catch (err) {
      setToast({ variant: "error", title: "Stage update blocked", description: extractErrorMessage(err, "Check deal transition rules.") });
    }
  };

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow="COMMERCIAL OPPORTUNITIES"
        title="Deals"
        description="Track multi-currency deal values, stage probabilities, expected closing dates, and full commercial audit history."
        actions={
          <PrimaryButton type="button" onClick={() => setCreateOpen(true)} className="whitespace-nowrap">
            <Plus className="mr-1.5 h-3.5 w-3.5 shrink-0" /> New Deal
          </PrimaryButton>
        }
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
        <div className="sm:col-span-2">
          <TextInput id="dl-search" label="Search Deals" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Deal title or account name..." />
        </div>
        <SelectField
          id="dl-stg"
          label="Stage"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          options={[{ label: "All Stages", value: "" }, ...PIPELINE_STAGES.map((s) => ({ label: formatLabel(s), value: s }))]}
        />
        <label className="flex items-end pb-2 text-xs text-[#94A3B8]">
          <input
            type="checkbox"
            aria-label="Show archived deals"
            className="mr-2"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
          />
          Show Archived Deals
        </label>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to load deals." onRetry={() => void refetch()} />
      ) : (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {deals.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#94A3B8]">No deals match your filters.</p>
          ) : (
            deals.map((d) => (
              <div key={d.id} className="flex flex-wrap items-center justify-between gap-4 p-4 hover:bg-[#1B232B]/50">
                <div>
                  <button
                    type="button"
                    onClick={() => setActiveDealId(d.id)}
                    className="text-left text-sm font-medium text-[#E8EDF2] hover:text-[#3DDC97]"
                  >
                    {d.title}
                  </button>
                  <p className="mt-0.5 font-mono text-xs text-[#94A3B8]">
                    {d.companyName} • {formatMoney(d.amountUsd, d.currency || "USD")} • Prob: {d.probability ?? 20}% • Owner: {d.ownerEmail}
                    {d.expectedCloseDate ? ` • Close: ${d.expectedCloseDate}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={`Stage for ${d.title}`}
                    value={d.stage}
                    onChange={(e) => void moveStage(d, e.target.value)}
                    className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-[#3DDC97]"
                  >
                    {PIPELINE_STAGES.map((st) => (
                      <option key={st} value={st}>
                        {formatLabel(st)}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      setEditDealTarget(d);
                      setEditAmount(String(d.amountUsd));
                      setEditProbability(String(d.probability ?? 20));
                      setEditCloseDate(d.expectedCloseDate || "");
                      setEditNotes(d.notes || "");
                    }}
                    className="border border-[#26313B] px-2.5 py-1.5 font-mono text-[11px] text-[#E8EDF2] hover:border-[#007A74]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    title={d.archived ? "Restore deal" : "Archive deal"}
                    onClick={() => setConfirmArchiveDeal(d)}
                    className="border border-[#26313B] p-1.5 text-[#94A3B8] hover:text-[#E8EDF2]"
                  >
                    <Archive className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <ModalShell open={createOpen} title="Create Commercial Deal" onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if (submittingAction) return;
            setSubmittingAction("create");
            try {
              await apiClient.crm.createDeal({
                title,
                companyName,
                amountUsd: Number(amountUsd) || 0,
                currency,
                expectedCloseDate: expectedCloseDate || undefined,
                notes: notes || undefined,
                stage: "DISCOVERY",
              });
              setTitle("");
              setCompanyName("");
              setAmountUsd("45000");
              setExpectedCloseDate("");
              setNotes("");
              setCreateOpen(false);
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Deal created in Discovery" });
            } catch (err) {
              setToast({ variant: "error", title: "Could not create deal", description: extractErrorMessage(err, "Check deal fields.") });
            } finally {
              setSubmittingAction(null);
            }
          }}
        >
          <TextInput id="ndl-title" label="Deal Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Enterprise AP Automation Suite" />
          <TextInput id="ndl-co" label="Company Name" required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Acme Logistics" />
          <div className="grid gap-3 sm:grid-cols-3">
            <TextInput id="ndl-amt" label="Amount" type="number" min="0" value={amountUsd} onChange={(e) => setAmountUsd(e.target.value)} />
            <SelectField id="ndl-cur" label="Currency" value={currency} onChange={(e) => setCurrency(e.target.value)} options={CURRENCIES.map((c) => ({ label: c, value: c }))} />
            <TextInput id="ndl-dt" label="Expected Close" type="date" value={expectedCloseDate} onChange={(e) => setExpectedCloseDate(e.target.value)} />
          </div>
          <TextAreaField id="ndl-notes" label="Scope & Context" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton type="button" disabled={submittingAction === "create"} onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={submittingAction === "create"}>
              {submittingAction === "create" ? "Creating..." : "Create Deal"}
            </PrimaryButton>
          </div>
        </form>
      </ModalShell>

      <ModalShell open={lostModalDeal !== null} title="Mark Deal Closed Lost" onClose={() => setLostModalDeal(null)}>
        {lostModalDeal && (
          <div className="space-y-3 text-xs">
            <p className="text-[#94A3B8]">
              Provide a required lost reason before closing <strong className="text-[#E8EDF2]">{lostModalDeal.title}</strong>.
            </p>
            <TextInput id="dl-lost-r" label="Lost Reason" required value={lostReason} onChange={(e) => setLostReason(e.target.value)} placeholder="Budget freeze, Competitor selection, Timing..." />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" disabled={submittingAction === "lost"} onClick={() => setLostModalDeal(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submittingAction === "lost"}
                onClick={async () => {
                  if (submittingAction) return;
                  setSubmittingAction("lost");
                  try {
                    await apiClient.crm.updateDealStage(lostModalDeal.id, "CLOSED_LOST", lostReason);
                    setLostModalDeal(null);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({ variant: "info", title: "Deal closed as Lost" });
                  } catch (err) {
                    setToast({ variant: "error", title: "Reason required", description: extractErrorMessage(err, "Enter a lost reason.") });
                  } finally {
                    setSubmittingAction(null);
                  }
                }}
              >
                {submittingAction === "lost" ? "Saving..." : "Confirm Closed Lost"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalShell>

      <Drawer open={activeDealId !== null} title={dealDetail?.deal ? `Deal: ${dealDetail.deal.title}` : "Deal Details"} onClose={() => setActiveDealId(null)}>
        {dealDetail?.deal && (
          <div className="space-y-5 text-xs">
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-lg font-semibold text-[#3DDC97]">
                  {formatMoney(dealDetail.deal.amountUsd, dealDetail.deal.currency || "USD")}
                </span>
                <StatusPill status={dealDetail.deal.stage} />
              </div>
              <p className="text-[#94A3B8]">{dealDetail.deal.companyName} • Probability {dealDetail.deal.probability ?? 20}%</p>
              {dealDetail.deal.lostReason && <p className="text-[#EF4444]">Lost Reason: {dealDetail.deal.lostReason}</p>}
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <p className="font-mono text-[11px] text-[#3DDC97]">STAGE AUDIT HISTORY</p>
              {dealDetail.stageHistory.map((h) => (
                <div key={h.id} className="border-b border-[#26313B] pb-2 last:border-0">
                  <p className="font-mono text-[#E8EDF2]">
                    {h.fromStage ? `${formatLabel(h.fromStage)} → ` : ""}
                    {formatLabel(h.toStage)}
                  </p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {h.changedByEmail} • {formatDateShort(h.createdAt)}
                  </p>
                </div>
              ))}
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <p className="font-mono text-[11px] text-[#3DDC97]">LINKED PROPOSALS ({dealDetail.proposals.length})</p>
              {dealDetail.proposals.length === 0 ? (
                <p className="text-[#94A3B8]">No proposals linked yet.</p>
              ) : (
                dealDetail.proposals.map((p) => (
                  <div key={p.id} className="flex justify-between border border-[#26313B] bg-[#0B0F14] p-2">
                    <span className="text-[#E8EDF2]">{p.title}</span>
                    <StatusPill status={p.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </Drawer>

      <ModalShell open={editDealTarget !== null} title={editDealTarget ? `Edit Deal: ${editDealTarget.title}` : "Edit Deal"} onClose={() => setEditDealTarget(null)}>
        {editDealTarget && (
          <div className="space-y-3 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <TextInput id="ed-amt" label="Amount" type="number" min="0" value={editAmount} onChange={(e) => setEditAmount(e.target.value)} />
              <TextInput id="ed-prob" label="Probability %" type="number" min="0" max="100" value={editProbability} onChange={(e) => setEditProbability(e.target.value)} />
              <TextInput id="ed-dt" label="Expected Close" type="date" value={editCloseDate} onChange={(e) => setEditCloseDate(e.target.value)} />
            </div>
            <TextAreaField id="ed-notes" label="Notes" rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <SecondaryButton type="button" disabled={submittingAction === "edit"} onClick={() => setEditDealTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submittingAction === "edit"}
                onClick={async () => {
                  if (submittingAction) return;
                  setSubmittingAction("edit");
                  try {
                    await apiClient.crm.updateDeal(editDealTarget.id, {
                      amountUsd: Number(editAmount) || 0,
                      probability: Number(editProbability) || 0,
                      expectedCloseDate: editCloseDate || null,
                      notes: editNotes,
                    });
                    setEditDealTarget(null);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({ variant: "success", title: "Deal updated" });
                  } catch (err) {
                    setToast({ variant: "error", title: "Update failed", description: extractErrorMessage(err, "Check deal values.") });
                  } finally {
                    setSubmittingAction(null);
                  }
                }}
              >
                {submittingAction === "edit" ? "Saving..." : "Save Changes"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalShell>

      <CrmConfirmDialog
        open={confirmArchiveDeal !== null}
        title={confirmArchiveDeal?.archived ? "Restore Archived Deal" : "Confirm Deal Archive"}
        description={
          confirmArchiveDeal
            ? confirmArchiveDeal.archived
              ? `Restore "${confirmArchiveDeal.title}" back into the active sales pipeline?`
              : `Archive "${confirmArchiveDeal.title}"? Archived deals are excluded from active pipeline forecasts.`
            : ""
        }
        confirmLabel={confirmArchiveDeal?.archived ? "Restore Deal" : "Archive Deal"}
        destructive={!confirmArchiveDeal?.archived}
        busy={submittingAction === "archive"}
        onCancel={() => { if (submittingAction !== "archive") setConfirmArchiveDeal(null); }}
        onConfirm={async () => {
          if (!confirmArchiveDeal || submittingAction) return;
          const target = confirmArchiveDeal;
          setSubmittingAction("archive");
          try {
            await apiClient.crm.updateDeal(target.id, { archived: !target.archived });
            setConfirmArchiveDeal(null);
            await qc.invalidateQueries({ queryKey: ["crm"] });
            setToast({ variant: "info", title: target.archived ? "Deal restored" : "Deal archived" });
          } catch (err) {
            setConfirmArchiveDeal(null);
            setToast({
              variant: "error",
              title: "Deal update failed",
              description: extractErrorMessage(err, "Check permissions and try again."),
            });
          } finally {
            setSubmittingAction(null);
          }
        }}
      />
    </div>
  );
}

export function PipelinePage() {
  const qc = useQueryClient();
  const [ownerFilter, setOwnerFilter] = useState("");
  const [dragDealId, setDragDealId] = useState<string | null>(null);
  const [lostTarget, setLostTarget] = useState<CrmDealItem | null>(null);
  const [lostReason, setLostReason] = useState("");
  const [submittingLost, setSubmittingLost] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);
  const [submittingAction, setSubmittingAction] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "pipeline", ownerFilter],
    queryFn: () => apiClient.crm.getPipelineBoard(ownerFilter.trim() || undefined),
  });

  if (isLoading) return <LoadingSkeleton rows={4} />;
  if (error || !data) return <ErrorState description="Failed to load sales pipeline board." onRetry={() => void refetch()} />;

  const handleStageChange = async (deal: CrmDealItem, nextStage: string) => {
    if (deal.stage === nextStage) return;
    if (nextStage === "CLOSED_LOST") {
      setLostTarget(deal);
      setLostReason("");
      return;
    }
    try {
      await apiClient.crm.updateDealStage(deal.id, nextStage);
      await qc.invalidateQueries({ queryKey: ["crm"] });
      setToast({ variant: "success", title: `Moved ${deal.title} to ${formatLabel(nextStage)}` });
    } catch (err) {
      setToast({ variant: "error", title: "Move failed", description: extractErrorMessage(err, "Check stage transition.") });
    }
  };

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow={`KANBAN BOARD • WIN RATE ${data.winRatePct}%`}
        title="Sales Pipeline"
        description="Drag cards or select target stages to move active opportunities from Discovery to Close."
        actions={
          <input
            aria-label="Filter pipeline by owner email"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            placeholder="Filter owner email..."
            className="rounded-xl border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#E8EDF2]"
          />
        }
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {data.columns.map((col) => (
          <div
            key={col.stage}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!dragDealId) return;
              const dragged = data.columns.flatMap((x) => x.deals).find((d) => d.id === dragDealId);
              setDragDealId(null);
              if (dragged) void handleStageChange(dragged, col.stage);
            }}
            className="flex min-h-[360px] flex-col overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3"
          >
            <div className="border-b border-[#26313B] pb-2.5 font-mono">
              <p className="text-[11px] font-semibold uppercase text-[#3DDC97]">{formatLabel(col.stage)}</p>
              <p className="mt-0.5 text-[10px] text-[#94A3B8]">
                {col.count} deals • {formatMoney(col.totalUsd)}
              </p>
              <p className="text-[10px] text-[#94A3B8]">Weighted: {formatMoney(col.weightedUsd)}</p>
            </div>
            <div className="mt-3 flex-1 space-y-2.5">
              {col.deals.length === 0 ? (
                <p className="py-6 text-center text-[11px] text-[#94A3B8]">Drop deal here</p>
              ) : (
                col.deals.map((c) => (
                  <div
                    key={c.id}
                    draggable
                    onDragStart={() => setDragDealId(c.id)}
                    className="cursor-grab space-y-2 border border-[#26313B] bg-[#0B0F14] p-2.5 text-xs hover:border-[#007A74]"
                  >
                    <p className="font-medium text-[#E8EDF2]">{c.title}</p>
                    <p className="font-mono text-[10px] text-[#94A3B8]">
                      {c.companyName} • {formatMoney(c.amountUsd, c.currency || "USD")}
                    </p>
                    <select
                      aria-label={`Move ${c.title}`}
                      value={c.stage}
                      onChange={(e) => void handleStageChange(c, e.target.value)}
                      className="w-full rounded-xl border border-[#26313B] bg-[#141A20] px-1.5 py-1 font-mono text-[10px] text-[#3DDC97]"
                    >
                      {PIPELINE_STAGES.map((st) => (
                        <option key={st} value={st}>
                          {formatLabel(st)}
                        </option>
                      ))}
                    </select>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>

      <ModalShell open={lostTarget !== null} title="Close Deal as Lost" onClose={() => setLostTarget(null)}>
        {lostTarget && (
          <div className="space-y-3 text-xs">
            <p className="text-[#94A3B8]">
              Enter the primary reason for losing <strong className="text-[#E8EDF2]">{lostTarget.title}</strong>.
            </p>
            <TextInput id="kb-lost" label="Lost Reason" required value={lostReason} onChange={(e) => setLostReason(e.target.value)} placeholder="Pricing, Timeline, No decision..." />
            <div className="flex justify-end gap-2">
              <SecondaryButton type="button" disabled={submittingLost} onClick={() => setLostTarget(null)}>Cancel</SecondaryButton>
              <PrimaryButton
                type="button"
                disabled={submittingLost}
                onClick={async () => {
                  if (submittingLost) return;
                  setSubmittingLost(true);
                  try {
                    await apiClient.crm.updateDealStage(lostTarget.id, "CLOSED_LOST", lostReason);
                    setLostTarget(null);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({ variant: "info", title: "Moved deal to Closed Lost" });
                  } catch (err) {
                    setToast({ variant: "error", title: "Reason required", description: extractErrorMessage(err, "Enter a reason.") });
                  } finally {
                    setSubmittingLost(false);
                  }
                }}
              >
                {submittingLost ? "Saving..." : "Mark Closed Lost"}
              </PrimaryButton>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
