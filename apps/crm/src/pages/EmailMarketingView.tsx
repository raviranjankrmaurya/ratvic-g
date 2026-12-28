// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, CheckCircle2, Eye, Pause, RefreshCw, Send, ShieldAlert, Users } from "lucide-react";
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
import type { AudienceSegmentItem, EmailCampaignItem, EmailDeliveryRecord } from "../../../../packages/types/src";
import { apiClient } from "../lib/api";
import {
  CrmConfirmDialog,
  CrmPageHeader,
  CrmToast,
  StatusPill,
  extractErrorMessage,
  formatDateShort,
} from "../components/CrmPrimitives";

export default function EmailMarketingView() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [htmlBody, setHtmlBody] = useState(
    '<div style="font-family:&quot;Open Sans&quot;,system-ui,sans-serif;background:#0B0F14;color:#E8EDF2;padding:24px;"><h2>RATVIC Engineering Update</h2><p>Read our deterministic verification guide.</p></div>',
  );
  const [plainTextBody, setPlainTextBody] = useState("RATVIC Engineering Update — Deterministic verification guide.");
  const [fromName, setFromName] = useState("RATVIC Engineering");
  const [replyTo, setReplyTo] = useState("operations@ratvic.in");
  const [templateId, setTemplateId] = useState("");
  const [segmentId, setSegmentId] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [testEmail, setTestEmail] = useState("");

  // Dynamic Segment Rules
  const [tplName, setTplName] = useState("");
  const [segName, setSegName] = useState("");
  const [segFilter, setSegFilter] = useState("Consented contacts filtered dynamically");
  const [segCountry, setSegCountry] = useState("");
  const [segIndustry, setSegIndustry] = useState("");
  const [segLifecycle, setSegLifecycle] = useState("");

  const [suppressEmail, setSuppressEmail] = useState("");
  const [inspectCampaign, setInspectCampaign] = useState<EmailCampaignItem | null>(null);
  const [inspectDelivery, setInspectDelivery] = useState<EmailDeliveryRecord | null>(null);
  const [previewSegment, setPreviewSegment] = useState<AudienceSegmentItem | null>(null);
  const [confirmSendCampaign, setConfirmSendCampaign] = useState<EmailCampaignItem | null>(null);
  const [confirmSuppressEmail, setConfirmSuppressEmail] = useState<string | null>(null);
  const [confirmBounceTarget, setConfirmBounceTarget] = useState<{ delivery: EmailDeliveryRecord; complaint: boolean } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error" | "info"; title: string; description?: string } | null>(null);

  const { data: templates = [] } = useQuery({ queryKey: ["crm", "templates"], queryFn: apiClient.crm.getTemplates });
  const { data: segments = [], isLoading: loadingSegments, isError: segmentsError, refetch: refetchSegments } = useQuery({
    queryKey: ["crm", "segments"],
    queryFn: apiClient.crm.getSegments,
  });
  const { data: campaigns = [], isLoading: loadingCampaigns, isError: campaignsError, refetch: refetchCampaigns } = useQuery({
    queryKey: ["crm", "campaigns"],
    queryFn: apiClient.crm.getCampaigns,
  });
  const { data: suppressions = [] } = useQuery({ queryKey: ["crm", "suppressions"], queryFn: apiClient.crm.getSuppressions });
  const { data: diagnostics } = useQuery({ queryKey: ["crm", "email-diagnostics"], queryFn: apiClient.crm.getEmailDiagnostics });
  const { data: deliveries = [] } = useQuery({
    queryKey: ["crm", "deliveries", inspectCampaign?.id],
    queryFn: () => (inspectCampaign ? apiClient.crm.getCampaignDeliveries(inspectCampaign.id) : Promise.resolve([])),
    enabled: Boolean(inspectCampaign),
  });
  const { data: deliveryTimeline } = useQuery({
    queryKey: ["crm", "delivery-timeline", inspectDelivery?.id],
    queryFn: () => (inspectDelivery ? apiClient.crm.getDeliveryTimeline(inspectDelivery.id) : Promise.resolve(null)),
    enabled: Boolean(inspectDelivery),
  });
  const { data: segmentRecipients = [] } = useQuery({
    queryKey: ["crm", "segment-recipients", previewSegment?.id],
    queryFn: () => (previewSegment ? apiClient.crm.getSegmentRecipients(previewSegment.id) : Promise.resolve([])),
    enabled: Boolean(previewSegment),
  });

  return (
    <div className="space-y-8">
      <CrmPageHeader
        eyebrow="CONSENTED OUTREACH // RESEND DELIVERY ENGINE"
        title="Email Campaigns & Consent Governance"
        description="Dynamic segment rules strictly intersect marketing_consent=true and non-suppressed contacts; delivery status transitions from Accepted to Delivered only upon verified Resend webhook events."
      />

      {toast && <CrmToast {...toast} onDismiss={() => setToast(null)} />}

      {/* Resend Deliverability & Webhook Diagnostics */}
      {diagnostics && (
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono text-[#E8EDF2]">
                {diagnostics.resendConfigured ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" />
                )}
                Resend API: {diagnostics.resendConfigured ? "Configured" : "Not Configured / Placeholder"}
              </span>
              <span className="inline-flex items-center gap-1.5 font-mono text-[#E8EDF2]">
                {diagnostics.webhookSecretConfigured ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#22C55E]" />
                ) : (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#F59E0B]" />
                )}
                Webhook Svix Secret: {diagnostics.webhookSecretConfigured ? "Verified" : "Unconfigured (Fail-Closed: webhooks rejected until RESEND_WEBHOOK_SECRET is set)"}
              </span>
              <span className="font-mono text-[#94A3B8]">
                From: {diagnostics.fromEmail} • Reply-To: {diagnostics.defaultReplyTo}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[11px]">
              {Object.entries(diagnostics.deliveryStatusCounts || {}).map(([st, cnt]) => (
                <span key={st} className="rounded-lg border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 text-[#94A3B8]">
                  {st}: <strong className="text-[#E8EDF2]">{cnt}</strong>
                </span>
              ))}
            </div>
          </div>
          {diagnostics.recentWebhookEvents && diagnostics.recentWebhookEvents.length > 0 && (
            <div className="mt-3 border-t border-[#26313B] pt-2.5 text-[11px] font-mono text-[#94A3B8]">
              Latest webhook event: <span className="text-[#3DDC97]">{diagnostics.recentWebhookEvents[0].eventType}</span> at{" "}
              {formatDateShort(diagnostics.recentWebhookEvents[0].processedAt)}
            </div>
          )}
        </div>
      )}

      {/* Dynamic Audience Segments */}
      <div className="space-y-4">
        <div className="grid gap-3 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-6">
          <div className="sm:col-span-2">
            <TextInput id="seg-name" label="Segment Name" value={segName} onChange={(e) => setSegName(e.target.value)} placeholder="Enterprise India Controllers" />
          </div>
          <TextInput id="seg-country" label="Country Rule" value={segCountry} onChange={(e) => setSegCountry(e.target.value)} placeholder="e.g. India" />
          <TextInput id="seg-ind" label="Industry Rule" value={segIndustry} onChange={(e) => setSegIndustry(e.target.value)} placeholder="e.g. Logistics" />
          <SelectField
            id="seg-lc"
            label="Lifecycle Rule"
            value={segLifecycle}
            onChange={(e) => setSegLifecycle(e.target.value)}
            options={[
              { label: "Any Stage", value: "" },
              { label: "Lead", value: "LEAD" },
              { label: "Opportunity", value: "OPPORTUNITY" },
              { label: "Customer", value: "CUSTOMER" },
            ]}
          />
          <div className="flex items-end">
            <PrimaryButton
              type="button"
              className="w-full"
              onClick={async () => {
                if (!segName.trim()) {
                  setToast({ variant: "error", title: "Segment name is required" });
                  return;
                }
                const criteriaJson: Record<string, unknown> = {};
                if (segCountry.trim()) criteriaJson.country = segCountry.trim();
                if (segIndustry.trim()) criteriaJson.industry = segIndustry.trim();
                if (segLifecycle) criteriaJson.lifecycleStage = segLifecycle;
                if (busyAction) return;
                setBusyAction("segment");
                try {
                  await apiClient.crm.createSegment({
                    name: segName.trim(),
                    filterDescription: segFilter,
                    criteriaJson,
                  });
                  setSegName("");
                  setSegCountry("");
                  setSegIndustry("");
                  setSegLifecycle("");
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({ variant: "success", title: "Audience segment saved", description: "Evaluates consented & non-suppressed contacts." });
                } catch (err) {
                  setToast({ variant: "error", title: "Segment failed", description: extractErrorMessage(err, "Check segment fields.") });
                } finally {
                  setBusyAction(null);
                }
              }}
              disabled={busyAction === "segment"}
            >
              {busyAction === "segment" ? "Saving..." : "Add Segment"}
            </PrimaryButton>
          </div>
          <div className="sm:col-span-6">
            <TextInput id="seg-flt" label="Segment Description" value={segFilter} onChange={(e) => setSegFilter(e.target.value)} />
          </div>
        </div>

        {loadingSegments ? (
          <LoadingSkeleton rows={2} />
        ) : segmentsError ? (
          <ErrorState description="Failed to load audience segments." onRetry={() => void refetchSegments()} />
        ) : segments.length === 0 ? (
          <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-6 text-center text-xs text-[#94A3B8]">
            No custom audience segments configured yet. Campaigns will default to all consented, non-suppressed contacts.
          </div>
        ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {segments.map((s) => (
            <div key={s.id} className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-5">
              <div className="flex items-center justify-between">
                <p className="font-mono text-xs text-[#3DDC97]">AUDIENCE SEGMENT</p>
                <button
                  type="button"
                  onClick={() => setPreviewSegment(s)}
                  className="inline-flex items-center gap-1 border border-[#26313B] px-2 py-0.5 font-mono text-[10px] text-[#E8EDF2] hover:border-[#007A74]"
                >
                  <Users className="h-3 w-3 text-[#3DDC97]" /> Preview Recipients
                </button>
              </div>
              <h3 className="mt-1 text-base font-medium text-[#E8EDF2]">{s.name}</h3>
              <p className="mt-1 text-xs text-[#94A3B8]">{s.filterDescription}</p>
              <p className="mt-3 font-mono text-sm text-[#3DDC97]">Eligible Consented Contacts: {s.consentedCount}</p>
            </div>
          ))}
        </div>
        )}
      </div>

      {/* Campaign & Template Composer + Live Sanitized Preview */}
      <div className="grid gap-6 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-xs uppercase text-[#3DDC97]">Campaign &amp; Template Composer</p>
            <div className="flex items-center gap-2">
              <input
                aria-label="Email template name"
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Template name..."
                className="border border-[#26313B] bg-[#0B0F14] px-2.5 py-1 text-xs text-[#E8EDF2]"
              />
              <SecondaryButton
                type="button"
                disabled={busyAction === "template"}
                onClick={async () => {
                  if (!tplName.trim() || !subject.trim() || busyAction) return;
                  setBusyAction("template");
                  try {
                    await apiClient.crm.createTemplate({
                      name: tplName.trim(),
                      subject,
                      htmlBody,
                      plainTextBody,
                      category: "PRODUCT_UPDATE",
                    });
                    setTplName("");
                    await qc.invalidateQueries({ queryKey: ["crm", "templates"] });
                    setToast({ variant: "success", title: "Template saved", description: "Sanitized HTML and plain text stored." });
                  } catch (err) {
                    setToast({ variant: "error", title: "Template save failed", description: extractErrorMessage(err, "Check template fields.") });
                  } finally {
                    setBusyAction(null);
                  }
                }}
              >
                {busyAction === "template" ? "Saving..." : "Save Template"}
              </SecondaryButton>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              id="tpl-select"
              label="Load Template"
              value={templateId}
              onChange={(e) => {
                setTemplateId(e.target.value);
                const found = templates.find((t) => t.id === e.target.value);
                if (found) {
                  setSubject(found.subject);
                  setHtmlBody(found.htmlBody);
                  if (found.plainTextBody) setPlainTextBody(found.plainTextBody);
                }
              }}
              options={[{ label: "Custom Email", value: "" }, ...templates.map((t) => ({ label: t.name, value: t.id }))]}
            />
            <SelectField
              id="seg-select"
              label="Target Consented Segment"
              value={segmentId}
              onChange={(e) => setSegmentId(e.target.value)}
              options={[
                { label: "All Consented Non-Suppressed", value: "" },
                ...segments.map((s) => ({ label: `${s.name} (${s.consentedCount})`, value: s.id })),
              ]}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput id="camp-name" label="Campaign Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Q4 Product Release" />
            <TextInput id="camp-subj" label="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Deterministic Audit v2.4" />
            <TextInput id="camp-from" label="Sender Name" value={fromName} onChange={(e) => setFromName(e.target.value)} />
            <TextInput id="camp-reply" label="Reply-To Email" value={replyTo} onChange={(e) => setReplyTo(e.target.value)} />
          </div>

          <TextAreaField id="camp-html" label="HTML Body (Server-Sanitized)" rows={5} value={htmlBody} onChange={(e) => setHtmlBody(e.target.value)} />
          <TextAreaField id="camp-txt" label="Plain-Text Fallback" rows={2} value={plainTextBody} onChange={(e) => setPlainTextBody(e.target.value)} />

          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-60">
              <TextInput id="camp-sched" label="Schedule Delivery (UTC/Local)" type="datetime-local" value={scheduledFor} onChange={(e) => setScheduledFor(e.target.value)} />
            </div>
            <PrimaryButton
              type="button"
              disabled={busyAction === "campaign"}
              onClick={async () => {
                if (!name.trim() || !subject.trim()) {
                  setToast({ variant: "error", title: "Missing fields", description: "Campaign name and subject are required." });
                  return;
                }
                if (busyAction) return;
                setBusyAction("campaign");
                try {
                  await apiClient.crm.createCampaign({
                    name: name.trim(),
                    subject: subject.trim(),
                    htmlBody,
                    plainTextBody,
                    fromName,
                    replyTo,
                    templateId: templateId || null,
                    segmentId: segmentId || null,
                    scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : null,
                  });
                  setName("");
                  setScheduledFor("");
                  await qc.invalidateQueries({ queryKey: ["crm"] });
                  setToast({ variant: "success", title: "Campaign saved", description: "Ready for test send, scheduling, or dispatch." });
                } catch (err) {
                  setToast({ variant: "error", title: "Create failed", description: extractErrorMessage(err, "Could not create campaign.") });
                } finally {
                  setBusyAction(null);
                }
              }}
            >
              {busyAction === "campaign" ? "Saving..." : "Create Campaign"}
            </PrimaryButton>
          </div>
        </div>

        <div className="flex flex-col space-y-2">
          <p className="font-mono text-xs uppercase text-[#3DDC97]">Live Rendered Preview (With Unsubscribe Footer)</p>
          <div
            className="flex-1 overflow-auto border border-[#26313B] bg-[#0B0F14] p-4"
            dangerouslySetInnerHTML={{
              __html:
                htmlBody +
                "<p style='font-size:11px;color:#94A3B8;margin-top:24px;border-top:1px solid #26313B;padding-top:12px;'>Sent by RATVIC AI Operations • <span style='color:#3DDC97;text-decoration:underline;'>Unsubscribe from marketing updates</span></p>",
            }}
          />
        </div>
      </div>

      {/* Campaigns List */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-medium text-[#E8EDF2]">Campaigns &amp; Delivery Queue</h3>
          <input
            aria-label="Test email recipient address"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="Test email recipient for [TEST] send..."
            className="w-72 rounded-xl border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#E8EDF2]"
          />
        </div>
        {loadingCampaigns ? (
          <LoadingSkeleton rows={3} />
        ) : campaignsError ? (
          <ErrorState description="Failed to load email campaigns." onRetry={() => void refetchCampaigns()} />
        ) : campaigns.length === 0 ? (
          <div className="rounded-2xl border border-[#26313B] bg-[#141A20] p-8 text-center text-xs text-[#94A3B8]">
            No email campaigns authored yet. Compose a campaign above to stage test sends and consented broadcasts.
          </div>
        ) : (
        <div className="divide-y divide-[#26313B] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20]">
          {campaigns.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-[#E8EDF2]">{c.name}</p>
                  <StatusPill status={c.status} />
                </div>
                <p className="mt-1 font-mono text-xs text-[#94A3B8]">
                  Accepted: {c.sentCount} • Delivered: {c.deliveredCount} • Bounced: {c.bouncedCount} • Suppressed Skipped: {c.suppressedSkippedCount ?? 0}
                  {c.scheduledFor && ` • Scheduled: ${new Date(c.scheduledFor).toLocaleString()}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SecondaryButton type="button" onClick={() => setInspectCampaign(c)}>
                  <Eye className="mr-1 h-3.5 w-3.5" /> Deliveries
                </SecondaryButton>
                {testEmail.trim() && (
                  <SecondaryButton
                    type="button"
                    disabled={busyAction === `test-${c.id}`}
                    onClick={async () => {
                      if (busyAction) return;
                      setBusyAction(`test-${c.id}`);
                      try {
                        await apiClient.crm.sendTestCampaign(c.id, testEmail.trim());
                        setToast({ variant: "success", title: "Test email dispatched", description: `Sent [TEST] to ${testEmail.trim()}.` });
                      } catch (err) {
                        setToast({ variant: "error", title: "Test failed", description: extractErrorMessage(err, "Check email address.") });
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                  >
                    {busyAction === `test-${c.id}` ? "Sending..." : "Send Test"}
                  </SecondaryButton>
                )}
                {(c.failedCount ?? c.bouncedCount) > 0 && (
                  <SecondaryButton
                    type="button"
                    disabled={busyAction === `retry-${c.id}`}
                    onClick={async () => {
                      if (busyAction) return;
                      setBusyAction(`retry-${c.id}`);
                      try {
                        await apiClient.crm.retryFailedDeliveries(c.id);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: "Retry dispatched" });
                      } catch (err) {
                        setToast({ variant: "error", title: "Retry failed", description: extractErrorMessage(err, "Try again.") });
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                  >
                    <RefreshCw className="mr-1 h-3.5 w-3.5" /> Retry Failed
                  </SecondaryButton>
                )}
                {c.status === "DRAFT" && (
                  <SecondaryButton
                    type="button"
                    disabled={busyAction === `sched-${c.id}`}
                    onClick={async () => {
                      if (busyAction) return;
                      setBusyAction(`sched-${c.id}`);
                      try {
                        const inOneHour = new Date(Date.now() + 3600_000).toISOString();
                        await apiClient.crm.scheduleCampaign(c.id, inOneHour);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "info", title: "Campaign scheduled (+1h)" });
                      } catch (err) {
                        setToast({ variant: "error", title: "Schedule failed", description: extractErrorMessage(err, "Try again.") });
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                  >
                    <CalendarClock className="mr-1 h-3.5 w-3.5" /> Schedule +1h
                  </SecondaryButton>
                )}
                {c.status === "SCHEDULED" && (
                  <SecondaryButton
                    type="button"
                    disabled={busyAction === `pause-${c.id}`}
                    onClick={async () => {
                      if (busyAction) return;
                      setBusyAction(`pause-${c.id}`);
                      try {
                        await apiClient.crm.pauseCampaign(c.id);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "info", title: "Campaign paused" });
                      } catch (err) {
                        setToast({ variant: "error", title: "Pause failed", description: extractErrorMessage(err, "Try again.") });
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                  >
                    <Pause className="mr-1 h-3.5 w-3.5" /> Pause
                  </SecondaryButton>
                )}
                <PrimaryButton
                  type="button"
                  onClick={() => setConfirmSendCampaign(c)}
                >
                  <Send className="mr-1.5 h-3.5 w-3.5" /> Send Now
                </PrimaryButton>
              </div>
            </div>
          ))}
        </div>
        )}
      </div>

      {/* Suppression Registry */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-base font-medium text-[#E8EDF2]">Suppression &amp; Unsubscribe Registry</h3>
            <p className="text-xs text-[#94A3B8]">Automatically populated from public unsubscribe links and Resend bounce/complaint webhooks.</p>
          </div>
          <div className="flex gap-2">
            <input
              aria-label="Email address to suppress"
              value={suppressEmail}
              onChange={(e) => setSuppressEmail(e.target.value)}
              placeholder="suppress@company.com"
              className="rounded-xl border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-xs text-[#E8EDF2]"
            />
            <SecondaryButton
              type="button"
              onClick={() => {
                if (!suppressEmail.trim()) return;
                setConfirmSuppressEmail(suppressEmail.trim());
              }}
            >
              Suppress Address
            </SecondaryButton>
          </div>
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] divide-y divide-[#26313B]">
          {suppressions.length === 0 ? (
            <p className="p-4 text-xs text-[#94A3B8]">No suppressed emails recorded.</p>
          ) : (
            suppressions.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
                <span className="font-mono text-[#E8EDF2]">{s.email}</span>
                <span className="font-mono text-[#F59E0B]">{s.reason}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Delivery Logs Drawer */}
      <Drawer
        open={inspectCampaign !== null}
        title={inspectCampaign ? `Delivery Logs: ${inspectCampaign.name}` : "Delivery Logs"}
        onClose={() => setInspectCampaign(null)}
      >
        <div className="space-y-3 font-mono text-xs">
          {deliveries.length === 0 ? (
            <p className="text-[#94A3B8]">No delivery attempts logged for this campaign yet.</p>
          ) : (
            deliveries.map((d) => (
              <div key={d.id} className="space-y-2 overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[#E8EDF2]">{d.recipientEmail}</span>
                  <StatusPill status={d.status} />
                </div>
                {d.providerMessageId && <p className="text-[10px] text-[#94A3B8]">Provider ID: {d.providerMessageId}</p>}
                {d.errorMessage && <p className="text-[10px] text-[#EF4444]">Diagnostic: {d.errorMessage}</p>}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setInspectDelivery(inspectDelivery?.id === d.id ? null : d)}
                    className="border border-[#007A74]/60 px-2 py-0.5 text-[10px] text-[#3DDC97]"
                  >
                    {inspectDelivery?.id === d.id ? "Hide Timeline" : "Event Timeline"}
                  </button>
                  {(d.status === "ACCEPTED" || d.status === "SENT" || d.status === "DELIVERED" || d.status === "DELAYED") && (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmBounceTarget({ delivery: d, complaint: false })}
                        className="border border-[#F59E0B]/60 px-2 py-0.5 text-[10px] text-[#F59E0B]"
                      >
                        Mark Bounce
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmBounceTarget({ delivery: d, complaint: true })}
                        className="border border-[#EF4444]/60 px-2 py-0.5 text-[10px] text-[#EF4444]"
                      >
                        Mark Complaint
                      </button>
                    </>
                  )}
                </div>
                {inspectDelivery?.id === d.id && deliveryTimeline && (
                  <div className="mt-2 space-y-1 border-t border-[#26313B] pt-2 text-[10px] text-[#94A3B8]">
                    <p>
                      Accepted: {d.acceptedAt ? formatDateShort(d.acceptedAt) : "—"} • Sent: {d.sentAt ? formatDateShort(d.sentAt) : "—"} • Delivered:{" "}
                      {d.deliveredAt ? formatDateShort(d.deliveredAt) : "—"}
                    </p>
                    {deliveryTimeline.events.map((ev) => (
                      <div key={ev.id} className="flex justify-between">
                        <span className="text-[#3DDC97]">{ev.eventType}</span>
                        <span>{formatDateShort(ev.processedAt)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Drawer>

      {/* Segment Recipients Preview Drawer */}
      <Drawer
        open={previewSegment !== null}
        title={previewSegment ? `Eligible Consented Recipients: ${previewSegment.name}` : "Segment Recipients"}
        onClose={() => setPreviewSegment(null)}
      >
        <div className="space-y-2 text-xs">
          <p className="text-[#94A3B8]">
            Verified strictly against <code className="font-mono text-[#3DDC97]">marketing_consent=TRUE</code> and non-suppression at query time.
          </p>
          {segmentRecipients.length === 0 ? (
            <p className="py-4 text-[#94A3B8]">No eligible consented contacts match this segment rule.</p>
          ) : (
            segmentRecipients.map((c) => (
              <div key={c.id} className="flex justify-between overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] p-3">
                <div>
                  <p className="font-medium text-[#E8EDF2]">{c.fullName}</p>
                  <p className="font-mono text-[#94A3B8]">{c.email}</p>
                </div>
                <span className="font-mono text-[10px] text-[#3DDC97]">{c.companyName || "Individual"}</span>
              </div>
            ))
          )}
        </div>
      </Drawer>

      <CrmConfirmDialog
        open={confirmSendCampaign !== null}
        title={confirmSendCampaign ? `Confirm Live Dispatch: ${confirmSendCampaign.name}` : "Confirm Live Dispatch"}
        description={
          confirmSendCampaign
            ? `This will submit "${confirmSendCampaign.subject}" via Resend to all matching consented, non-suppressed recipients (Reply-To: ${confirmSendCampaign.replyTo || "operations@ratvic.in"}). Delivery statuses start as Accepted and become Delivered only after webhook confirmation.`
            : ""
        }
        confirmLabel="Dispatch Campaign Now"
        busy={confirmBusy}
        onCancel={() => { if (!confirmBusy) setConfirmSendCampaign(null); }}
        onConfirm={async () => {
          if (!confirmSendCampaign) return;
          setConfirmBusy(true);
          try {
            const res = await apiClient.crm.sendCampaign(confirmSendCampaign.id);
            setConfirmSendCampaign(null);
            await qc.invalidateQueries({ queryKey: ["crm"] });
            setToast({
              variant: "success",
              title: `Submitted ${res.sentCount} accepted email(s)`,
              description: "Delivery confirmations update automatically via Resend webhooks.",
            });
          } catch (err) {
            setToast({ variant: "error", title: "Dispatch failed", description: extractErrorMessage(err, "Check campaign configuration.") });
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <CrmConfirmDialog
        open={confirmSuppressEmail !== null}
        title="Confirm Global Email Suppression"
        description={
          confirmSuppressEmail
            ? `Adding ${confirmSuppressEmail} to the global suppression registry immediately blocks all future marketing sends to this address.`
            : ""
        }
        confirmLabel="Suppress Address"
        destructive
        busy={confirmBusy}
        onCancel={() => { if (!confirmBusy) setConfirmSuppressEmail(null); }}
        onConfirm={async () => {
          if (!confirmSuppressEmail) return;
          setConfirmBusy(true);
          try {
            await apiClient.crm.addSuppression(confirmSuppressEmail, "CRM_MANUAL_SUPPRESSION");
            setSuppressEmail("");
            setConfirmSuppressEmail(null);
            await qc.invalidateQueries({ queryKey: ["crm"] });
            setToast({ variant: "success", title: "Added to suppression list" });
          } catch (err) {
            setToast({ variant: "error", title: "Suppression failed", description: extractErrorMessage(err, "Check email address.") });
          } finally {
            setConfirmBusy(false);
          }
        }}
      />

      <CrmConfirmDialog
        open={confirmBounceTarget !== null}
        title={confirmBounceTarget?.complaint ? "Confirm Spam Complaint" : "Confirm Hard Bounce"}
        description={
          confirmBounceTarget
            ? `Record ${confirmBounceTarget.complaint ? "SPAM_COMPLAINT (auto-withdraws marketing consent and suppresses)" : "HARD_BOUNCE_REPORTED (suppresses future sends)"} for ${confirmBounceTarget.delivery.recipientEmail}?`
            : ""
        }
        confirmLabel={confirmBounceTarget?.complaint ? "Confirm Complaint" : "Confirm Bounce"}
        destructive
        busy={confirmBusy}
        onCancel={() => setConfirmBounceTarget(null)}
        onConfirm={async () => {
          if (!confirmBounceTarget) return;
          setConfirmBusy(true);
          try {
            const { delivery, complaint } = confirmBounceTarget;
            await apiClient.crm.recordBounce(delivery.id, complaint ? "SPAM_COMPLAINT" : "HARD_BOUNCE_REPORTED", complaint);
            setConfirmBounceTarget(null);
            await qc.invalidateQueries({ queryKey: ["crm"] });
            setToast({
              variant: "info",
              title: complaint ? "Recorded complaint" : "Recorded hard bounce",
              description: `${delivery.recipientEmail} updated.`,
            });
          } catch (err) {
            setToast({ variant: "error", title: "Update failed", description: extractErrorMessage(err, "Try again.") });
          } finally {
            setConfirmBusy(false);
          }
        }}
      />
    </div>
  );
}
