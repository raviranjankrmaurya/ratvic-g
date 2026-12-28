// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, CheckCircle2, Clock, Plus } from "lucide-react";
import {
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SelectField,
  TextAreaField,
  TextInput,
} from "../../../../packages/ui/src";
import { apiClient } from "../lib/api";
import {
  CrmPageHeader,
  CrmToast,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
  formatLabel,
} from "../components/CrmPrimitives";

const TASK_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"] as const;
const ACTIVITY_TYPES = ["CALL", "MEETING", "ARCHITECTURE_DEMO", "EMAIL", "NOTE", "PROPOSAL_REVIEW"] as const;

export function TasksPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [relatedType, setRelatedType] = useState("DEAL");
  const [creatingTask, setCreatingTask] = useState(false);
  const [busyTaskKey, setBusyTaskKey] = useState<string | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);

  const { data: tasks = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "tasks", statusFilter, overdueOnly, assigneeFilter],
    queryFn: () =>
      apiClient.crm.getTasks({
        status: statusFilter || undefined,
        overdueOnly,
        assignee: assigneeFilter.trim() || undefined,
      }),
  });

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow="EXECUTION & FOLLOW-UPS"
        title="Tasks"
        description="Assign prioritized follow-ups across deals, leads, and proposals. Completing a task automatically logs to Activity Timeline."
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <form
        className="grid gap-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-6"
        onSubmit={async (e) => {
          e.preventDefault();
          if (creatingTask) return;
          setCreatingTask(true);
          try {
            await apiClient.crm.createTask({
              title: title.trim(),
              priority,
              dueDate: dueDate || undefined,
              relatedType,
            });
            setTitle("");
            setDueDate("");
            await qc.invalidateQueries({ queryKey: ["crm"] });
            setToast({ variant: "success", title: "Task created" });
          } catch (err) {
            setToast({ variant: "error", title: "Could not add task", description: extractErrorMessage(err, "Task title is required.") });
          } finally {
            setCreatingTask(false);
          }
        }}
      >
        <div className="sm:col-span-2">
          <TextInput id="tk-title" label="Task Title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Send security questionnaire response..." />
        </div>
        <SelectField id="tk-pri" label="Priority" value={priority} onChange={(e) => setPriority(e.target.value)} options={TASK_PRIORITIES.map((p) => ({ label: p, value: p }))} />
        <SelectField
          id="tk-rel"
          label="Related To"
          value={relatedType}
          onChange={(e) => setRelatedType(e.target.value)}
          options={["DEAL", "LEAD", "CONTACT", "COMPANY", "PROPOSAL"].map((r) => ({ label: r, value: r }))}
        />
        <TextInput id="tk-due" label="Due Date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        <div className="flex items-end">
          <PrimaryButton type="submit" disabled={creatingTask} className="w-full">
            <Plus className="mr-1 h-3.5 w-3.5" /> {creatingTask ? "Adding..." : "Add Task"}
          </PrimaryButton>
        </div>
      </form>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { label: "All Tasks", st: "", od: false },
          { label: "Open", st: "OPEN", od: false },
          { label: "In Progress", st: "IN_PROGRESS", od: false },
          { label: "Overdue", st: "", od: true },
          { label: "Completed", st: "DONE", od: false },
        ].map((f) => {
          const active = statusFilter === f.st && overdueOnly === f.od;
          return (
            <button
              key={f.label}
              type="button"
              onClick={() => {
                setStatusFilter(f.st);
                setOverdueOnly(f.od);
              }}
              className={`border px-3 py-1.5 font-mono text-xs ${
                active ? "border-[#007A74] bg-[#007A74]/20 text-[#3DDC97]" : "border-[#26313B] bg-[#141A20] text-[#94A3B8]"
              }`}
            >
              {f.label}
            </button>
          );
        })}
        <input
          aria-label="Filter tasks by assignee email"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          placeholder="Filter assignee email..."
          className="ml-auto rounded-xl border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#E8EDF2]"
        />
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to load tasks." onRetry={() => void refetch()} />
      ) : (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {tasks.length === 0 ? (
            <p className="p-8 text-center text-xs text-[#94A3B8]">No tasks match the current filter.</p>
          ) : (
            tasks.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className={`text-sm font-medium ${t.status === "DONE" ? "line-through text-[#94A3B8]" : "text-[#E8EDF2]"}`}>{t.title}</p>
                    {t.overdue && (
                      <span className="rounded-full border border-[#EF4444]/50 bg-[#EF4444]/10 px-2 py-0.5 font-mono text-[10px] text-[#EF4444]">
                        OVERDUE {t.daysOverdue ? `(${t.daysOverdue}d)` : ""}
                      </span>
                    )}
                    {(t.reminderCount ?? 0) > 0 && (
                      <span className="rounded-full border border-[#007A74]/50 bg-[#007A74]/10 px-2 py-0.5 font-mono text-[10px] text-[#3DDC97]">
                        Reminded ×{t.reminderCount}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#94A3B8]">
                    {t.relatedType || "GENERAL"} • Assignee: {t.assigneeEmail} • Due: {t.dueDate || "No date"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusPill status={t.priority || "MEDIUM"} />
                  {t.status !== "DONE" && t.status !== "CANCELLED" && (
                    <button
                      type="button"
                      disabled={busyTaskKey === `remind-${t.id}`}
                      onClick={async () => {
                        setBusyTaskKey(`remind-${t.id}`);
                        try {
                          await apiClient.crm.triggerTaskReminder(t.id);
                          await qc.invalidateQueries({ queryKey: ["crm"] });
                          setToast({ variant: "info", title: `Reminder logged for ${t.title}` });
                        } catch (err) {
                          setToast({ variant: "error", title: "Reminder failed", description: extractErrorMessage(err, "Unable to trigger reminder.") });
                        } finally {
                          setBusyTaskKey(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 border border-[#26313B] px-2 py-1 font-mono text-xs text-[#94A3B8] hover:border-[#007A74] hover:text-[#3DDC97] disabled:opacity-50"
                    >
                      <Bell className="h-3 w-3" /> Remind
                    </button>
                  )}
                  <select
                    aria-label={`Status for ${t.title}`}
                    value={t.status}
                    disabled={busyTaskKey === `status-${t.id}`}
                    onChange={async (e) => {
                      setBusyTaskKey(`status-${t.id}`);
                      try {
                        await apiClient.crm.updateTask(t.id, { status: e.target.value });
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: "Task status updated" });
                      } catch (err) {
                        setToast({ variant: "error", title: "Status update failed", description: extractErrorMessage(err, "Unable to update task status.") });
                      } finally {
                        setBusyTaskKey(null);
                      }
                    }}
                    className="border border-[#26313B] bg-[#0B0F14] px-2 py-1 font-mono text-xs text-[#E8EDF2]"
                  >
                    <option value="OPEN">Open</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="DONE">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                  <button
                    type="button"
                    disabled={busyTaskKey === `toggle-${t.id}`}
                    onClick={async () => {
                      setBusyTaskKey(`toggle-${t.id}`);
                      try {
                        await apiClient.crm.toggleTask(t.id);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                      } catch (err) {
                        setToast({ variant: "error", title: "Toggle failed", description: extractErrorMessage(err, "Unable to toggle task.") });
                      } finally {
                        setBusyTaskKey(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 border border-[#26313B] px-2.5 py-1 font-mono text-xs text-[#3DDC97] hover:border-[#007A74] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> {t.status === "DONE" ? "Reopen" : "Complete"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export function ActivitiesPage() {
  const qc = useQueryClient();
  const [typeFilter, setTypeFilter] = useState("");
  const [activityType, setActivityType] = useState("CALL");
  const [summary, setSummary] = useState("");
  const [outcome, setOutcome] = useState("");
  const [notes, setNotes] = useState("");
  const [submittingActivity, setSubmittingActivity] = useState(false);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);

  const { data: activities = [], isLoading, error, refetch } = useQuery({
    queryKey: ["crm", "activities", typeFilter],
    queryFn: () => apiClient.crm.getActivities({ activityType: typeFilter || undefined }),
  });

  return (
    <div className="space-y-5">
      <CrmPageHeader
        eyebrow="ENGAGEMENT STREAM"
        title="Activities Timeline"
        description="Unified chronicle of calls, architecture demos, proposals, emails, task completions, and stage transitions."
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      <form
        className="space-y-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (submittingActivity) return;
          setSubmittingActivity(true);
          try {
            await apiClient.crm.createActivity({
              activityType,
              summary: summary.trim(),
              outcome: outcome.trim() || undefined,
              notes: notes.trim() || undefined,
            });
            setSummary("");
            setOutcome("");
            setNotes("");
            await qc.invalidateQueries({ queryKey: ["crm"] });
            setToast({ variant: "success", title: "Activity logged" });
          } catch (err) {
            setToast({ variant: "error", title: "Could not log activity", description: extractErrorMessage(err, "Summary is required.") });
          } finally {
            setSubmittingActivity(false);
          }
        }}
      >
        <div className="grid gap-3 sm:grid-cols-4">
          <SelectField
            id="act-t"
            label="Activity Type"
            value={activityType}
            onChange={(e) => setActivityType(e.target.value)}
            options={ACTIVITY_TYPES.map((t) => ({ label: formatLabel(t), value: t }))}
          />
          <div className="sm:col-span-2">
            <TextInput id="act-sum" label="Summary" required value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Completed technical architecture discovery with CFO team..." />
          </div>
          <TextInput id="act-out" label="Outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Positive / Next step scheduled" />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <TextAreaField id="act-notes" label="Detailed Notes (Optional)" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <PrimaryButton type="submit" disabled={submittingActivity}>
            {submittingActivity ? "Logging..." : "Log Activity"}
          </PrimaryButton>
        </div>
      </form>

      <div className="flex items-center justify-between">
        <p className="font-mono text-xs text-[#94A3B8]">Filter by type:</p>
        <select
          aria-label="Filter activity type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-xl border border-[#26313B] bg-[#141A20] px-3 py-1.5 font-mono text-xs text-[#E8EDF2]"
        >
          <option value="">All Activity Types</option>
          {ACTIVITY_TYPES.map((t) => (
            <option key={t} value={t}>
              {formatLabel(t)}
            </option>
          ))}
          <option value="LEAD_CONVERTED">Lead Converted</option>
          <option value="DEAL_STAGE_CHANGED">Deal Stage Changed</option>
          <option value="TASK_COMPLETED">Task Completed</option>
        </select>
      </div>

      {isLoading ? (
        <LoadingSkeleton rows={4} />
      ) : error ? (
        <ErrorState description="Failed to load activities." onRetry={() => void refetch()} />
      ) : activities.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-10 text-center">
          <p className="text-sm font-medium text-[#E8EDF2]">No CRM activities recorded</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Log calls, architecture demos, or proposals above to start the timeline.</p>
        </div>
      ) : (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {activities.map((a) => (
            <div key={a.id} className="space-y-1 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 text-[#3DDC97]" />
                  <StatusPill status={a.activityType} />
                  {a.relatedLabel && <span className="font-mono text-[11px] text-[#94A3B8]">• {a.relatedLabel}</span>}
                </div>
                <span className="font-mono text-[11px] text-[#94A3B8]">
                  {a.actorEmail} • {formatDateShort(a.createdAt)}
                </span>
              </div>
              <p className="pt-1 text-sm text-[#E8EDF2]">{a.summary}</p>
              {a.notes && <p className="text-[#94A3B8]">{a.notes}</p>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
