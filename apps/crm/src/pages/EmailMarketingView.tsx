import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Eye, RefreshCw, Send } from "lucide-react";
import {
  Drawer,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SelectField,
  TextAreaField,
  TextInput,
  Toast,
} from "../../../../packages/ui/src";
import type { EmailCampaignItem } from "../../../../packages/types/src";
import { apiClient, ApiError } from "../lib/api";

export default function EmailMarketingView() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [htmlBody, setHtmlBody] = useState(
    '<div style="font-family:Inter,sans-serif;background:#0B0F14;color:#E8EDF2;padding:24px;"><h2>RATVIC Engineering Update</h2><p>Read our deterministic verification guide.</p></div>',
  );
  const [templateId, setTemplateId] = useState("");
  const [segmentId, setSegmentId] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");

  const [tplName, setTplName] = useState("");
  const [segName, setSegName] = useState("");
  const [segFilter, setSegFilter] = useState("Contacts with marketing_consent = TRUE and suppressed = FALSE");
  const [suppressEmail, setSuppressEmail] = useState("");
  const [inspectCampaign, setInspectCampaign] = useState<EmailCampaignItem | null>(null);
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; msg: string } | null>(null);

  const { data: templates = [] } = useQuery({ queryKey: ["crm", "templates"], queryFn: apiClient.crm.getTemplates });
  const { data: segments = [] } = useQuery({ queryKey: ["crm", "segments"], queryFn: apiClient.crm.getSegments });
  const { data: campaigns = [] } = useQuery({ queryKey: ["crm", "campaigns"], queryFn: apiClient.crm.getCampaigns });
  const { data: suppressions = [] } = useQuery({ queryKey: ["crm", "suppressions"], queryFn: apiClient.crm.getSuppressions });
  const { data: deliveries = [] } = useQuery({
    queryKey: ["crm", "deliveries", inspectCampaign?.id],
    queryFn: () => (inspectCampaign ? apiClient.crm.getCampaignDeliveries(inspectCampaign.id) : Promise.resolve([])),
    enabled: Boolean(inspectCampaign),
  });

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="RESEND DELIVERY ENGINE"
        title="Email Campaigns & Consent Governance"
        description="Backend enforces marketing_consent=true and suppression-list filtering before dispatching or scheduling via Resend."
      />

      {toast && <Toast variant={toast.variant} title={toast.title} description={toast.msg} onDismiss={() => setToast(null)} />}

      {/* Audience Segments */}
      <div className="space-y-4">
        <div className="grid gap-3 border border-[#26313B] bg-[#141A20] p-4 sm:grid-cols-4">
          <TextInput id="seg-name" label="New Segment Name" value={segName} onChange={(e) => setSegName(e.target.value)} placeholder="Enterprise AP Controllers" />
          <div className="sm:col-span-2">
            <TextInput id="seg-flt" label="Consent Filter Rule" value={segFilter} onChange={(e) => setSegFilter(e.target.value)} />
          </div>
          <div className="flex items-end">
            <PrimaryButton
              type="button"
              className="w-full"
              onClick={async () => {
                if (!segName.trim()) return;
                await apiClient.crm.createSegment({ name: segName.trim(), filterDescription: segFilter });
                setSegName("");
                await qc.invalidateQueries({ queryKey: ["crm", "segments"] });
                setToast({ variant: "success", title: "Audience segment created", msg: "Consent-tracked audience registered." });
              }}
            >
              Add Segment
            </PrimaryButton>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {segments.map((s) => (
            <div key={s.id} className="border border-[#26313B] bg-[#141A20] p-5">
              <p className="font-mono text-xs text-[#3DDC97]">AUDIENCE SEGMENT</p>
              <h3 className="mt-1 text-base font-medium text-[#E8EDF2]">{s.name}</h3>
              <p className="mt-1 text-xs text-[#94A3B8]">{s.filterDescription}</p>
              <p className="mt-3 font-mono text-sm text-[#E8EDF2]">Eligible Consented Contacts: {s.consentedCount}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Visual Email Editor + Live Preview + Templates */}
      <div className="grid gap-6 border border-[#26313B] bg-[#141A20] p-6 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="font-mono text-xs uppercase text-[#3DDC97]">Visual Campaign Composer</p>
            <div className="flex items-center gap-2">
              <input
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Save as template name..."
                className="w-40 border border-[#26313B] bg-[#0B0F14] px-2 py-1 text-[11px] text-[#E8EDF2]"
              />
              <SecondaryButton
                type="button"
                onClick={async () => {
                  if (!tplName.trim() || !subject.trim()) return;
                  await apiClient.crm.createTemplate({ name: tplName.trim(), subject, htmlBody, category: "PRODUCT_UPDATE" });
                  setTplName("");
                  await qc.invalidateQueries({ queryKey: ["crm", "templates"] });
                  setToast({ variant: "success", title: "Template saved", msg: "Reusable template stored in PostgreSQL." });
                }}
              >
                Save Template
              </SecondaryButton>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <SelectField
              id="em-tpl"
              label="Load Reusable Template"
              value={templateId}
              onChange={(e) => {
                setTemplateId(e.target.value);
                const found = templates.find((t) => t.id === e.target.value);
                if (found) {
                  setSubject(found.subject);
                  setHtmlBody(found.htmlBody);
                }
              }}
            >
              <option value="">-- Custom Composer --</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </SelectField>
            <SelectField id="em-seg" label="Target Segment" value={segmentId} onChange={(e) => setSegmentId(e.target.value)}>
              <option value="">All Consented Non-Suppressed</option>
              {segments.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.consentedCount})
                </option>
              ))}
            </SelectField>
          </div>

          <TextInput id="em-name" label="Campaign Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Q1 Deterministic Automation Release" />
          <TextInput id="em-subj" label="Subject Line" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="RATVIC Product Note: Rust Policy Gate" />
          <TextAreaField id="em-html" label="HTML Body" rows={5} value={htmlBody} onChange={(e) => setHtmlBody(e.target.value)} className="font-mono text-xs" />

          <TextInput
            id="em-sched"
            label="Schedule Send UTC (Optional — leave blank to save Draft)"
            type="datetime-local"
            value={scheduledFor}
            onChange={(e) => setScheduledFor(e.target.value)}
          />

          <PrimaryButton
            type="button"
            onClick={async () => {
              if (!name.trim() || !subject.trim()) {
                setToast({ variant: "error", title: "Validation error", msg: "Campaign name and subject line are required." });
                return;
              }
              try {
                await apiClient.crm.createCampaign({
                  name: name.trim(),
                  subject: subject.trim(),
                  htmlBody,
                  templateId: templateId || undefined,
                  segmentId: segmentId || undefined,
                  scheduledFor: scheduledFor ? new Date(scheduledFor).toISOString() : undefined,
                });
                setName("");
                setSubject("");
                setScheduledFor("");
                await qc.invalidateQueries({ queryKey: ["crm"] });
                setToast({
                  variant: "success",
                  title: scheduledFor ? "Campaign scheduled" : "Draft campaign saved",
                  msg: "Ready for Resend consented delivery.",
                });
              } catch (err) {
                setToast({ variant: "error", title: "Save failed", msg: err instanceof ApiError ? err.message : "Error" });
              }
            }}
          >
            {scheduledFor ? "Schedule Campaign" : "Save Draft Campaign"}
          </PrimaryButton>
        </div>

        <div>
          <p className="font-mono text-xs uppercase text-[#94A3B8]">Live Email Render Preview</p>
          <div className="mt-3 border border-[#26313B] bg-[#0B0F14] p-4">
            <p className="border-b border-[#26313B] pb-2 font-mono text-xs text-[#E8EDF2]">
              Subject: {subject || "(Preview Subject)"}
            </p>
            <div className="mt-3 text-sm" dangerouslySetInnerHTML={{ __html: htmlBody }} />
          </div>
        </div>
      </div>

      {/* Campaigns List */}
      <div className="space-y-3">
        <h3 className="text-base font-medium text-[#E8EDF2]">Campaigns, Scheduling &amp; Delivery Analytics</h3>
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {campaigns.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{c.name}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  <span className="text-[#3DDC97]">{c.status}</span> • Sent: {c.sentCount} • Delivered: {c.deliveredCount} • Bounced: {c.bouncedCount} • Complaints: {c.unsubscribedCount}
                  {c.scheduledFor ? ` • Scheduled: ${c.scheduledFor}` : ""}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SecondaryButton type="button" onClick={() => setInspectCampaign(c)}>
                  <Eye className="h-3.5 w-3.5" /> Deliveries
                </SecondaryButton>
                {c.bouncedCount > 0 && (
                  <SecondaryButton
                    type="button"
                    onClick={async () => {
                      await apiClient.crm.retryFailedDeliveries(c.id);
                      await qc.invalidateQueries({ queryKey: ["crm"] });
                      setToast({ variant: "success", title: "Retried failed deliveries", msg: "Delivery records updated." });
                    }}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry Failed
                  </SecondaryButton>
                )}
                {c.status === "DRAFT" && (
                  <SecondaryButton
                    type="button"
                    onClick={async () => {
                      const inOneHour = new Date(Date.now() + 3600_000).toISOString();
                      await apiClient.crm.scheduleCampaign(c.id, inOneHour);
                      await qc.invalidateQueries({ queryKey: ["crm", "campaigns"] });
                      setToast({ variant: "success", title: "Campaign scheduled (+1h)", msg: "Backend scheduler owns dispatch timing." });
                    }}
                  >
                    <CalendarClock className="h-3.5 w-3.5" /> Schedule +1h
                  </SecondaryButton>
                )}
                <PrimaryButton
                  type="button"
                  onClick={async () => {
                    const res = await apiClient.crm.sendCampaign(c.id);
                    await qc.invalidateQueries({ queryKey: ["crm"] });
                    setToast({
                      variant: "success",
                      title: "Campaign dispatched",
                      msg: `Sent to ${res.sentCount} consented contact(s).`,
                    });
                  }}
                >
                  <Send className="h-3.5 w-3.5" /> Dispatch Consented Batch
                </PrimaryButton>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Suppression List */}
      <div className="space-y-3 border border-[#26313B] bg-[#141A20] p-5">
        <h3 className="text-sm font-medium text-[#E8EDF2]">Unsubscribe, Bounce &amp; Suppression List ({suppressions.length})</h3>
        <div className="flex gap-3">
          <input
            value={suppressEmail}
            onChange={(e) => setSuppressEmail(e.target.value)}
            placeholder="Suppress email address..."
            className="flex-1 border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-xs text-[#E8EDF2]"
          />
          <button
            type="button"
            onClick={async () => {
              if (!suppressEmail.trim()) return;
              await apiClient.crm.addSuppression(suppressEmail.trim(), "CRM_MANUAL_SUPPRESSION");
              setSuppressEmail("");
              await qc.invalidateQueries({ queryKey: ["crm"] });
              setToast({ variant: "success", title: "Address added to suppression list", msg: "Contact blocked from future campaigns." });
            }}
            className="border border-[#EF4444]/60 bg-[#EF4444]/15 px-3 py-1.5 font-mono text-xs text-[#EF4444]"
          >
            Suppress Address
          </button>
        </div>
        <div className="divide-y divide-[#26313B] font-mono text-xs">
          {suppressions.map((s) => (
            <div key={s.id} className="flex justify-between py-2">
              <span className="text-[#E8EDF2]">{s.email}</span>
              <span className="text-[#94A3B8]">{s.reason}</span>
            </div>
          ))}
        </div>
      </div>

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
              <div key={d.id} className="border border-[#26313B] bg-[#141A20] p-3 space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#E8EDF2]">{d.recipientEmail}</span>
                  <span className={d.status === "DELIVERED" ? "text-[#22C55E]" : "text-[#EF4444]"}>{d.status}</span>
                </div>
                {d.providerMessageId && <p className="text-[10px] text-[#94A3B8]">Provider ID: {d.providerMessageId}</p>}
                {d.status === "DELIVERED" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.crm.recordBounce(d.id, "HARD_BOUNCE_REPORTED", false);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: "Recorded hard bounce", msg: `${d.recipientEmail} suppressed.` });
                      }}
                      className="border border-[#F59E0B]/60 px-2 py-0.5 text-[10px] text-[#F59E0B]"
                    >
                      Mark Bounce
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await apiClient.crm.recordBounce(d.id, "SPAM_COMPLAINT", true);
                        await qc.invalidateQueries({ queryKey: ["crm"] });
                        setToast({ variant: "success", title: "Recorded complaint", msg: `${d.recipientEmail} unsubscribed & suppressed.` });
                      }}
                      className="border border-[#EF4444]/60 px-2 py-0.5 text-[10px] text-[#EF4444]"
                    >
                      Mark Complaint
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Drawer>
    </div>
  );
}
