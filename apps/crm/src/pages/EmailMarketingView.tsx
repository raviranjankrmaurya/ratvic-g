import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { PrimaryButton, SectionHeading, TextAreaField, TextInput, Toast } from "../../../../packages/ui/src";
import { apiClient, ApiError } from "../lib/api";

export default function EmailMarketingView() {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [subject, setSubject] = useState("");
  const [htmlBody, setHtmlBody] = useState("<div style=\"font-family:Inter,sans-serif;background:#0B0F14;color:#E8EDF2;padding:24px;\"><h2>RATVIC Engineering Update</h2><p>Read our deterministic verification guide.</p></div>");
  const [suppressEmail, setSuppressEmail] = useState("");
  const [toast, setToast] = useState<{ variant: "success" | "error"; title: string; msg: string } | null>(null);

  const { data: segments = [] } = useQuery({ queryKey: ["crm", "segments"], queryFn: apiClient.crm.getSegments });
  const { data: campaigns = [] } = useQuery({ queryKey: ["crm", "campaigns"], queryFn: apiClient.crm.getCampaigns });
  const { data: suppressions = [] } = useQuery({ queryKey: ["crm", "suppressions"], queryFn: apiClient.crm.getSuppressions });

  return (
    <div className="space-y-8">
      <SectionHeading
        eyebrow="RESEND DELIVERY ENGINE"
        title="Email Campaigns & Consent Governance"
        description="Backend enforces marketing_consent=true and suppression-list filtering before dispatching via Resend."
      />

      {toast && <Toast variant={toast.variant} title={toast.title} description={toast.msg} onDismiss={() => setToast(null)} />}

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

      {/* Visual Email Editor + Live Preview */}
      <div className="grid gap-6 border border-[#26313B] bg-[#141A20] p-6 lg:grid-cols-2">
        <div className="space-y-4">
          <p className="font-mono text-xs uppercase text-[#3DDC97]">Campaign Composer</p>
          <TextInput id="em-name" label="Campaign Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Q1 Deterministic Automation Release" />
          <TextInput id="em-subj" label="Subject Line" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="RATVIC Product Note: Rust Policy Gate" />
          <TextAreaField id="em-html" label="HTML Body" rows={6} value={htmlBody} onChange={(e) => setHtmlBody(e.target.value)} className="font-mono text-xs" />
          <PrimaryButton
            type="button"
            onClick={async () => {
              if (!name || !subject) return;
              try {
                await apiClient.crm.createCampaign({ name, subject, htmlBody });
                setName(""); setSubject("");
                await qc.invalidateQueries({ queryKey: ["crm", "campaigns"] });
                setToast({ variant: "success", title: "Campaign saved", msg: "Ready to dispatch to consented contacts." });
              } catch (err) {
                setToast({ variant: "error", title: "Save failed", msg: err instanceof ApiError ? err.message : "Error" });
              }
            }}
          >
            Save Draft Campaign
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
        <h3 className="text-base font-medium text-[#E8EDF2]">Campaigns &amp; Delivery Analytics</h3>
        <div className="divide-y divide-[#26313B] border border-[#26313B] bg-[#141A20]">
          {campaigns.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
              <div>
                <p className="text-sm font-medium text-[#E8EDF2]">{c.name}</p>
                <p className="font-mono text-xs text-[#94A3B8]">
                  {c.status} • Sent: {c.sentCount} • Delivered: {c.deliveredCount} • Bounced: {c.bouncedCount}
                </p>
              </div>
              <PrimaryButton
                type="button"
                onClick={async () => {
                  const res = await apiClient.crm.sendCampaign(c.id);
                  await qc.invalidateQueries({ queryKey: ["crm", "campaigns"] });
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
          ))}
        </div>
      </div>

      {/* Suppression List */}
      <div className="space-y-3 border border-[#26313B] bg-[#141A20] p-5">
        <h3 className="text-sm font-medium text-[#E8EDF2]">Unsubscribe &amp; Suppression List ({suppressions.length})</h3>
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
              if (!suppressEmail) return;
              await apiClient.crm.addSuppression(suppressEmail, "MANUAL_ADMIN_SUPPRESSION");
              setSuppressEmail("");
              await qc.invalidateQueries({ queryKey: ["crm"] });
            }}
            className="border border-[#EF4444]/60 px-3 py-1.5 font-mono text-xs text-[#EF4444]"
          >
            Suppress
          </button>
        </div>
        <ul className="space-y-1 font-mono text-xs text-[#94A3B8]">
          {suppressions.map((s) => (
            <li key={s.id}>{s.email} — {s.reason}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
