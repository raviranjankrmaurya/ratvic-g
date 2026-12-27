// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FolderKanban, Plus } from "lucide-react";
import { Drawer, LoadingSkeleton, Modal, PrimaryButton, SecondaryButton, TextAreaField, TextInput } from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import type { AdminProjectItem } from "../../../../packages/types/src";
import {
  AdminPageHeader,
  ConfirmDialog,
  EmptyStateBox,
  FilterToolbar,
  formatTimestamp,
  QueryErrorBanner,
  StatusBadge,
} from "../components/AdminPrimitives";

export function ProjectsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [createOpen, setCreateOpen] = useState(false);
  const [selected, setSelected] = useState<AdminProjectItem | null>(null);
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [pendingProjectUpdate, setPendingProjectUpdate] = useState<{
    id: string;
    name: string;
    body: Record<string, unknown>;
    label: string;
  } | null>(null);
  const [form, setForm] = useState({
    organizationName: "",
    name: "",
    phase: "ARCHITECTURE",
    status: "ON_TRACK",
    ownerEmail: "architect@ratvic.in",
    targetDate: "",
    summary: "",
  });

  const { data = [], isLoading, isError, error, refetch } = useQuery({
    queryKey: ["admin-projects"],
    queryFn: apiClient.admin.getProjects,
  });

  const create = useMutation({
    mutationFn: () => apiClient.admin.createProject(form),
    onSuccess: () => {
      setCreateOpen(false);
      setForm({ organizationName: "", name: "", phase: "ARCHITECTURE", status: "ON_TRACK", ownerEmail: "architect@ratvic.in", targetDate: "", summary: "" });
      void qc.invalidateQueries({ queryKey: ["admin-projects"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const updateProject = useMutation({
    mutationFn: ({ id, body }: { id: string; body: Record<string, unknown> }) => apiClient.admin.updateProject(id, body),
    onSuccess: () => {
      setPendingProjectUpdate(null);
      void qc.invalidateQueries({ queryKey: ["admin-projects"] });
      void qc.invalidateQueries({ queryKey: ["admin-overview"] });
    },
  });

  const addMilestone = useMutation({
    mutationFn: ({ projectId, title }: { projectId: string; title: string }) =>
      apiClient.admin.addProjectMilestone(projectId, { title }),
    onSuccess: () => {
      setMilestoneTitle("");
      void qc.invalidateQueries({ queryKey: ["admin-projects"] });
    },
  });

  const toggleMilestone = useMutation({
    mutationFn: (milestoneId: string) => apiClient.admin.updateMilestoneStatus(milestoneId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin-projects"] }),
  });

  const activeSelected = selected ? data.find((p) => p.id === selected.id) || selected : null;

  const filtered = data.filter((p) => {
    const matchStatus = statusFilter === "ALL" || p.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.organizationName.toLowerCase().includes(q) ||
      p.phase.toLowerCase().includes(q) ||
      p.ownerEmail.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

  return (
    <div className="space-y-4">
      <AdminPageHeader eyebrow="Execution Operations" title="Delivery Projects" />
      <FilterToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search delivery project, organization, phase, owner..."
        filters={
          <select
            aria-label="Filter delivery projects by health state"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 text-xs text-[#E8EDF2]"
          >
            <option value="ALL">All Health States</option>
            <option value="ON_TRACK">ON_TRACK</option>
            <option value="AT_RISK">AT_RISK</option>
            <option value="BLOCKED">BLOCKED</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        }
        rightAction={
          <PrimaryButton onClick={() => setCreateOpen(true)} className="px-3.5 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" /> New Delivery Project
          </PrimaryButton>
        }
      />

      {(updateProject.isError || addMilestone.isError || toggleMilestone.isError) && (
        <QueryErrorBanner error={updateProject.error || addMilestone.error || toggleMilestone.error} />
      )}

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : isError ? (
        <QueryErrorBanner error={error} onRetry={() => void refetch()} />
      ) : filtered.length === 0 ? (
        <EmptyStateBox title="No delivery projects found" description="Create an enterprise implementation project to track milestones and phase transitions." />
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={p.status} />
                  {p.computedHealth && p.computedHealth !== p.status && (
                    <span className="font-mono text-[10px] text-[#F59E0B]">Computed: {p.computedHealth}</span>
                  )}
                  <p className="font-medium text-[#E8EDF2]">{p.name}</p>
                  <span className="font-mono text-[11px] text-[#3DDC97]">{p.organizationName}</span>
                </div>
                <p className="mt-1 font-mono text-[11px] text-[#94A3B8]">
                  Phase: {p.phase} · Lead: {p.ownerEmail} · Milestones: {p.completedMilestones ?? 0}/{p.milestones?.length ?? 0} ({p.completionPct ?? 0}%)
                  {(p.overdueMilestones ?? 0) > 0 && (
                    <span className="ml-2 text-[#F59E0B]">· {p.overdueMilestones} overdue</span>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Phase for ${p.name}`}
                  value={p.phase}
                  onChange={(e) =>
                    setPendingProjectUpdate({
                      id: p.id,
                      name: p.name,
                      body: { phase: e.target.value },
                      label: `Phase → ${e.target.value}`,
                    })
                  }
                  className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2]"
                >
                  {["DISCOVERY", "ARCHITECTURE", "IMPLEMENTATION", "INTEGRATION", "TESTING", "DEPLOYMENT", "HANDOVER", "COMPLETED"].map((ph) => (
                    <option key={ph} value={ph}>{ph}</option>
                  ))}
                </select>
                <select
                  aria-label={`Health status for ${p.name}`}
                  value={p.status}
                  onChange={(e) =>
                    setPendingProjectUpdate({
                      id: p.id,
                      name: p.name,
                      body: { status: e.target.value },
                      label: `Health → ${e.target.value}`,
                    })
                  }
                  className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2]"
                >
                  <option value="ON_TRACK">ON_TRACK</option>
                  <option value="AT_RISK">AT_RISK</option>
                  <option value="BLOCKED">BLOCKED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
                <SecondaryButton onClick={() => setSelected(p)} className="px-3 py-1.5 text-xs">
                  <FolderKanban className="h-3.5 w-3.5" /> Milestones
                </SecondaryButton>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={createOpen} title="Initiate Delivery Project" onClose={() => setCreateOpen(false)}>
        <div className="space-y-3">
          {create.isError && <QueryErrorBanner error={create.error} />}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="proj-org" label="Organization Name *" value={form.organizationName} onChange={(e) => setForm({ ...form, organizationName: e.target.value })} />
            <TextInput id="proj-name" label="Project Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <TextInput id="proj-owner" label="Owner Email" value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} />
            <TextInput id="proj-date" label="Target Completion Date" type="date" value={form.targetDate} onChange={(e) => setForm({ ...form, targetDate: e.target.value })} />
            <div>
              <label htmlFor="proj-phase" className="block text-xs font-medium text-[#E8EDF2]">Initial Phase</label>
              <select
                id="proj-phase"
                value={form.phase}
                onChange={(e) => setForm({ ...form, phase: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                {["DISCOVERY", "ARCHITECTURE", "IMPLEMENTATION", "INTEGRATION", "TESTING", "DEPLOYMENT", "HANDOVER", "COMPLETED"].map((ph) => (
                  <option key={ph} value={ph}>{ph}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="proj-status" className="block text-xs font-medium text-[#E8EDF2]">Health Status</label>
              <select
                id="proj-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs text-[#E8EDF2]"
              >
                <option value="ON_TRACK">ON_TRACK</option>
                <option value="AT_RISK">AT_RISK</option>
                <option value="BLOCKED">BLOCKED</option>
                <option value="COMPLETED">COMPLETED</option>
              </select>
            </div>
          </div>
          <TextAreaField
            id="proj-summary"
            label="Delivery Scope Summary"
            rows={3}
            value={form.summary}
            onChange={(e) => setForm({ ...form, summary: e.target.value })}
            placeholder="Key deliverables, integration boundaries, and rollout targets..."
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setCreateOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton disabled={!form.name.trim() || !form.organizationName.trim() || create.isPending} onClick={() => create.mutate()}>
              {create.isPending ? "Creating..." : "Create Project"}
            </PrimaryButton>
          </div>
        </div>
      </Modal>

      <Drawer open={Boolean(activeSelected)} title={activeSelected ? activeSelected.name : ""} onClose={() => setSelected(null)}>
        {activeSelected && (
          <div className="space-y-5 text-xs">
            <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[#3DDC97]">{activeSelected.organizationName}</span>
                <StatusBadge status={activeSelected.status} />
              </div>
              <p className="text-[#94A3B8]">Current Phase: <span className="font-mono text-[#E8EDF2]">{activeSelected.phase}</span></p>
              <p className="text-[#94A3B8]">Lead: <span className="text-[#E8EDF2]">{activeSelected.ownerEmail}</span></p>
              {activeSelected.targetDate && (
                <p className="text-[#94A3B8]">Target Date: <span className="font-mono text-[#E8EDF2]">{activeSelected.targetDate}</span></p>
              )}
              {activeSelected.summary && (
                <p className="text-[#94A3B8]">Scope: <span className="text-[#E8EDF2]">{activeSelected.summary}</span></p>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="font-mono text-[11px] uppercase text-[#94A3B8]">Milestones Checklist</h4>
              <div className="flex gap-2">
                <input
                  type="text"
                  aria-label="Add delivery milestone"
                  value={milestoneTitle}
                  onChange={(e) => setMilestoneTitle(e.target.value)}
                  placeholder="Add delivery milestone..."
                  className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
                />
                <PrimaryButton
                  disabled={!milestoneTitle.trim() || addMilestone.isPending}
                  onClick={() => addMilestone.mutate({ projectId: activeSelected.id, title: milestoneTitle.trim() })}
                  className="px-3 py-1.5 text-xs"
                >
                  Add
                </PrimaryButton>
              </div>
              {(activeSelected.milestones || []).map((m) => (
                <div key={m.id} className="flex items-center justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
                  <div>
                    <p className="font-medium text-[#E8EDF2]">{m.title}</p>
                    <p className="font-mono text-[11px] text-[#94A3B8]">{m.ownerEmail}</p>
                  </div>
                  <button
                    type="button"
                    disabled={toggleMilestone.isPending}
                    onClick={() => toggleMilestone.mutate(m.id)}
                    className="cursor-pointer disabled:opacity-50"
                  >
                    <StatusBadge status={m.status} />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <h4 className="font-mono text-[11px] uppercase text-[#94A3B8]">Immutable Phase History</h4>
              {(activeSelected.history || []).map((h) => (
                <div key={h.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-2.5">
                  <p className="font-mono text-[#E8EDF2]">
                    {h.previousPhase ? `${h.previousPhase} → ` : ""}{h.newPhase} ({h.newStatus})
                  </p>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">
                    {h.changedByEmail || "system"} · {formatTimestamp(h.changedAt)}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>
      <ConfirmDialog
        open={Boolean(pendingProjectUpdate)}
        requireReason
        reasonLabel="Transition Note"
        title={`Update Project ${pendingProjectUpdate?.name}: ${pendingProjectUpdate?.label}`}
        description="Confirming writes an immutable phase/status transition entry into project history and audit logs."
        confirmLabel={updateProject.isPending ? "Saving..." : "Confirm Transition"}
        disabled={updateProject.isPending}
        onCancel={() => {
          if (!updateProject.isPending) setPendingProjectUpdate(null);
        }}
        onConfirm={(note) => {
          if (pendingProjectUpdate) {
            updateProject.mutate({
              id: pendingProjectUpdate.id,
              body: { ...pendingProjectUpdate.body, ...(note ? { note } : {}) },
            });
          }
        }}
      />
    </div>
  );
}
