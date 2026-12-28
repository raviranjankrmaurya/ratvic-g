// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Plus } from "lucide-react";
import { Drawer, LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, TextAreaField, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { SupportTicketItem } from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatTimestamp,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

export function SupportPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pendingTicketStatus, setPendingTicketStatus] = useState<{ id: string; code: string; status: string } | null>(null);
  const [engineerDraft, setEngineerDraft] = useState("");
  const [replyBody, setReplyBody] = useState("");
  const [internalNote, setInternalNote] = useState(false);
  const [form, setForm] = useState({
    organizationName: "",
    requesterEmail: "",
    subject: "",
    priority: "HIGH",
    assignedEngineer: "oncall@ratvic.in",
    description: "",
  });

  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-tickets"],
    queryFn: apiClient.admin.getTickets,
  });

  const create = useMutation({
    mutationFn: () => apiClient.admin.createTicket(form),
    onSuccess: () => {
      setCreateOpen(false);
      setForm({ organizationName: "", requesterEmail: "", subject: "", priority: "HIGH", assignedEngineer: "oncall@ratvic.in", description: "" });
      void qc.invalidateQueries({ queryKey: ["admin-tickets"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const updateTicket = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => apiClient.admin.updateTicketStatus(id, body),
    onSuccess: () => {
      setPendingTicketStatus(null);
      void qc.invalidateQueries({ queryKey: ["admin-tickets"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const postReply = useMutation({
    mutationFn: ({ ticketId, body, isInternal }: { ticketId: string; body: string; isInternal: boolean }) =>
      apiClient.admin.addTicketMessage(ticketId, { body, internalNote: isInternal }),
    onSuccess: () => {
      setReplyBody("");
      void qc.invalidateQueries({ queryKey: ["admin-tickets"] });
    },
  });

  const activeTicket: SupportTicketItem | null = selectedId ? data.find((t) => t.id === selectedId) || null : null;

  const filtered = data.filter((t) => {
    const matchStatus = statusFilter === "ALL" || t.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      (t.ticketCode || "").toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.organizationName.toLowerCase().includes(q) ||
      t.requesterEmail.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Customer Operations" title="Support Queue" />
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search ticket code, subject, organization, requester..."
        filters={
          <select
            aria-label="Filter support tickets by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
          >
            <option value="ALL">All Queue States</option>
            {["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "ESCALATED", "RESOLVED", "CLOSED"].map((st) => (
              <option key={st} value={st}>{st}</option>
            ))}
          </select>
        }
        rightAction={
          <PrimaryButton onClick={() => setCreateOpen(true)} className="px-3.5 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" /> Create Ticket
          </PrimaryButton>
        }
      />

      {(create.isError || updateTicket.isError || postReply.isError) && (
        <QueryErrorBanner error={create.error || updateTicket.error || postReply.error} />
      )}

      {isLoading ? (
        <LoadingSkeleton rows={5} />
      ) : isError ? (
        <QueryErrorBanner error={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyStateBox title="Support queue is empty" description="Customer technical support tickets and escalations appear here." />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#26313B] bg-[#0B0F14] font-mono text-[11px] uppercase text-[#94A3B8]">
              <tr>
                <th className="px-3 py-3">Ticket ID</th>
                <th className="px-3 py-3">Subject</th>
                <th className="px-3 py-3">Organization</th>
                <th className="px-3 py-3">Requester</th>
                <th className="px-3 py-3">Priority</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Assigned Engineer</th>
                <th className="px-3 py-3">SLA Deadline</th>
                <th className="px-3 py-3">Created</th>
                <th className="px-3 py-3 text-right">Thread</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#26313B]">
              {filtered.map((t) => (
                <tr key={t.id} className="hover:bg-[#1B232B]">
                  <td className="px-3 py-3 font-mono text-[#3DDC97]">{t.ticketCode || t.id.slice(0, 8)}</td>
                  <td className="px-3 py-3 font-medium text-[#E8EDF2]">{t.subject}</td>
                  <td className="px-3 py-3 text-[#94A3B8]">{t.organizationName}</td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#94A3B8]">{t.requesterEmail}</td>
                  <td className="px-3 py-3">
                    <select
                      aria-label={`Priority for ${t.ticketCode || t.id}`}
                      value={t.priority}
                      disabled={updateTicket.isPending}
                      onChange={(e) => updateTicket.mutate({ id: t.id, body: { priority: e.target.value } })}
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-[11px] text-[#E8EDF2]"
                    >
                      {["LOW", "MEDIUM", "HIGH", "CRITICAL"].map((pr) => (
                        <option key={pr} value={pr}>{pr}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <select
                      aria-label={`Ticket status for ${t.ticketCode || t.id}`}
                      value={t.status}
                      onChange={(e) =>
                        setPendingTicketStatus({
                          id: t.id,
                          code: t.ticketCode || t.id.slice(0, 8),
                          status: e.target.value,
                        })
                      }
                      className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-[11px] text-[#E8EDF2]"
                    >
                      {["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "ESCALATED", "RESOLVED", "CLOSED"].map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#94A3B8]">{t.assignedEngineer || "Unassigned"}</td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(t.slaDeadline)}</td>
                  <td className="px-3 py-3 font-mono text-[11px] text-[#94A3B8]">{formatTimestamp(t.createdAt)}</td>
                  <td className="px-3 py-3 text-right">
                    <SecondaryButton
                      onClick={() => {
                        setSelectedId(t.id);
                        setEngineerDraft(t.assignedEngineer || "");
                      }}
                      className="px-2.5 py-1 text-xs"
                    >
                      <MessageSquare className="h-3.5 w-3.5" /> Open
                    </SecondaryButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={createOpen} title="Log Support Ticket" onClose={() => setCreateOpen(false)}>
        <div className="space-y-3">
          {create.isError && <QueryErrorBanner error={create.error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="tck-org" label="Organization *" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
            <TextInput id="tck-req" label="Requester Email *" value={form.requesterEmail} onChange={(e) => setForm({ ...form, requesterEmail: e.target.value })} />
            <TextInput id="tck-eng" label="Assigned Engineer" value={form.assignedEngineer} onChange={(e) => setForm({ ...form, assignedEngineer: e.target.value })} />
            <div>
              <label htmlFor="tck-priority" className="block text-xs font-medium text-[#E8EDF2]">Priority</label>
              <select
                id="tck-priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="LOW">LOW (72h SLA)</option>
                <option value="MEDIUM">MEDIUM (24h SLA)</option>
                <option value="HIGH">HIGH (8h SLA)</option>
                <option value="CRITICAL">CRITICAL (2h SLA)</option>
              </select>
            </div>
          </div>
          <TextInput id="tck-subj" label="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
          <TextAreaField id="tck-desc" label="Initial Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton disabled={!form.subject.trim() || !form.organizationName.trim() || create.isPending} onClick={() => create.mutate()}>
              {create.isPending ? "Creating..." : "Create Ticket"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>

      <Drawer
        open={Boolean(activeTicket)}
        title={activeTicket ? `${activeTicket.ticketCode || "Ticket"} — ${activeTicket.subject}` : ""}
        onClose={() => setSelectedId(null)}
      >
        {activeTicket && (
          <div className="space-y-4 text-xs">
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#E8EDF2]">{activeTicket.organizationName}</span>
                <div className="flex gap-2">
                  <StatusBadge status={activeTicket.priority} />
                  <StatusBadge status={activeTicket.status} />
                </div>
              </div>
              <p className="text-[#94A3B8]">Requester: <span className="font-mono text-[#E8EDF2]">{activeTicket.requesterEmail}</span></p>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="tck-assign-eng" className="text-[#94A3B8]">Assigned Engineer:</label>
                <input
                  id="tck-assign-eng"
                  type="text"
                  value={engineerDraft}
                  onChange={(e) => setEngineerDraft(e.target.value)}
                  placeholder="engineer@ratvic.in"
                  className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-[11px] text-[#E8EDF2]"
                />
                <SecondaryButton
                  disabled={updateTicket.isPending}
                  onClick={() => updateTicket.mutate({ id: activeTicket.id, body: { assignedEngineer: engineerDraft.trim() || null } })}
                  className="px-2.5 py-1 text-[11px]"
                >
                  Assign
                </SecondaryButton>
              </div>
              <p className="text-[#94A3B8]">SLA Deadline: <span className="font-mono text-[#E8EDF2]">{formatTimestamp(activeTicket.slaDeadline)}</span></p>
              {activeTicket.resolutionSummary && (
                <p className="text-[#3DDC97]">Resolution: {activeTicket.resolutionSummary}</p>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="font-mono text-[11px] uppercase text-[#94A3B8]">Conversation Timeline</h4>
              {(activeTicket.messages || []).length === 0 ? (
                <p className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 text-[#94A3B8]">No replies yet.</p>
              ) : (
                (activeTicket.messages || []).map((m) => (
                  <div
                    key={m.id}
                    className={`border p-3 ${m.internalNote ? "border-[#F59E0B]/40 bg-[#F59E0B]/5" : "border-[#26313B] bg-[#141A20]"}`}
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] text-[#94A3B8]">
                      <span>{m.authorEmail} ({m.internalNote ? "INTERNAL NOTE" : m.authorRole})</span>
                      <span>{formatTimestamp(m.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-[#E8EDF2]">{m.body}</p>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-[#26313B] pt-4 space-y-3">
              <TextAreaField
                id="tck-reply"
                label="Add Response"
                rows={3}
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                placeholder="Write a customer-visible reply or internal engineering note..."
              />
              <label className="flex items-center gap-2 text-xs text-[#94A3B8]">
                <input type="checkbox" checked={internalNote} onChange={(e) => setInternalNote(e.target.checked)} />
                Mark as Internal Engineering Note (hidden from customer)
              </label>
              <div className="flex justify-end gap-2">
                <PrimaryButton
                  disabled={!replyBody.trim() || postReply.isPending}
                  onClick={() => postReply.mutate({ ticketId: activeTicket.id, body: replyBody.trim(), isInternal: internalNote })}
                >
                  {postReply.isPending ? "Posting..." : internalNote ? "Save Internal Note" : "Send Reply"}
                </PrimaryButton>
              </div>
            </div>
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={Boolean(pendingTicketStatus)}
        danger={pendingTicketStatus?.status === "ESCALATED" || pendingTicketStatus?.status === "CLOSED"}
        title={`Update Support Ticket ${pendingTicketStatus?.code} → ${pendingTicketStatus?.status}`}
        description="Transitioning ticket workflow state records an operational audit entry and notifies SLA tracking."
        confirmLabel="Update Ticket Status"
        disabled={updateTicket.isPending}
        onCancel={() => { if (!updateTicket.isPending) setPendingTicketStatus(null); }}
        onConfirm={() => {
          if (pendingTicketStatus) {
            updateTicket.mutate({ id: pendingTicketStatus.id, body: { status: pendingTicketStatus.status } });
          }
        }}
      />
    </div>
  );
}
