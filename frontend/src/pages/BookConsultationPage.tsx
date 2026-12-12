import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api, ApiError } from "../lib/api";
import { useToast } from "../context/ToastContext";
import { useSeo } from "../lib/seo";

function getTodayInTimezone(tz: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

const TIMEZONES = [
  "Asia/Kolkata",
  "UTC",
  "America/New_York",
  "America/Los_Angeles",
  "Europe/London",
  "Asia/Singapore",
  "Asia/Dubai",
];

const SLOTS = ["09:30", "11:00", "14:00", "16:00", "18:00"];

export default function BookConsultationPage() {
  useSeo({
    title: "Book a Consultation",
    description: "Schedule a timezone-aware technical architecture consultation with RATVIC engineers.",
    path: "/book-consultation",
  });

  const { pushToast } = useToast();
  const [bookedId, setBookedId] = useState<string | null>(null);
  const detectedTz = useMemo(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return TIMEZONES.includes(local) ? local : "Asia/Kolkata";
  }, []);

  const [selectedTz, setSelectedTz] = useState(detectedTz);
  const minDate = useMemo(() => getTodayInTimezone(selectedTz), [selectedTz]);

  const schema = useMemo(
    () =>
      z.object({
        fullName: z.string().min(2, "Full name is required"),
        workEmail: z.string().email("Valid work email is required"),
        companyName: z.string().min(2, "Company name is required"),
        roleTitle: z.string().optional(),
        industry: z.string().min(2, "Select an industry"),
        preferredDate: z
          .string()
          .min(1, "Select a date")
          .refine((val) => val >= getTodayInTimezone(selectedTz), {
            message: `Date cannot be in the past for ${selectedTz}`,
          }),
        preferredTimeSlot: z.string().min(1, "Select a time slot"),
        timezone: z.string().min(1),
        focusArea: z.string().min(2, "Select a focus area"),
        erpStack: z.string().optional(),
        notes: z.string().optional(),
      }),
    [selectedTz]
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      industry: "Manufacturing",
      timezone: detectedTz,
      preferredTimeSlot: "11:00",
      focusArea: "Invoice & PO Reconciliation",
      preferredDate: minDate,
    },
  });

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await api.submitConsultation(values);
      setBookedId(res.id);
      pushToast({
        variant: "success",
        title: "Consultation requested",
        description: res.message,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to book consultation.";
      pushToast({ variant: "error", title: "Booking error", description: msg });
    }
  };

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            ARCHITECTURE CONSULTATION
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
            Schedule a technical consultation
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
            Select your timezone and preferred future date. Past dates in the selected timezone
            are blocked automatically on both client and server.
          </p>

          <div className="mt-8 border border-[#26313B] bg-[#141A20] p-6 sm:p-8">
            {bookedId ? (
              <div className="py-6">
                <CheckCircle2 className="h-8 w-8 text-[#22C55E]" />
                <h2 className="mt-4 text-xl font-medium text-[#E8EDF2]">
                  Consultation request confirmed in queue
                </h2>
                <p className="mt-2 text-sm text-[#94A3B8]">
                  Request ID: <span className="font-mono text-[#3DDC97]">{bookedId}</span>
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-fullName" className="block text-xs font-medium text-[#E8EDF2]">
                      Full Name
                    </label>
                    <input
                      id="c-fullName"
                      {...register("fullName")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                    />
                    {errors.fullName && (
                      <p className="mt-1 text-xs text-[#EF4444]">{errors.fullName.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-email" className="block text-xs font-medium text-[#E8EDF2]">
                      Work Email
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      {...register("workEmail")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                    />
                    {errors.workEmail && (
                      <p className="mt-1 text-xs text-[#EF4444]">{errors.workEmail.message}</p>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="c-company" className="block text-xs font-medium text-[#E8EDF2]">
                      Company Name
                    </label>
                    <input
                      id="c-company"
                      {...register("companyName")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                    />
                    {errors.companyName && (
                      <p className="mt-1 text-xs text-[#EF4444]">{errors.companyName.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-role" className="block text-xs font-medium text-[#E8EDF2]">
                      Role Title
                    </label>
                    <input
                      id="c-role"
                      {...register("roleTitle")}
                      placeholder="VP Operations"
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-industry" className="block text-xs font-medium text-[#E8EDF2]">
                      Industry
                    </label>
                    <select
                      id="c-industry"
                      {...register("industry")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                    >
                      <option value="Manufacturing">Manufacturing</option>
                      <option value="Export & Supply Chain">Export &amp; Supply Chain</option>
                      <option value="Enterprise Software">Enterprise Software</option>
                      <option value="Financial Operations">Financial Operations</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="c-tz" className="block text-xs font-medium text-[#E8EDF2]">
                      Timezone
                    </label>
                    <select
                      id="c-tz"
                      value={selectedTz}
                      onChange={(e) => {
                        setSelectedTz(e.target.value);
                        setValue("timezone", e.target.value);
                      }}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-xs text-[#E8EDF2]"
                    >
                      {TIMEZONES.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="c-date" className="block text-xs font-medium text-[#E8EDF2]">
                      Preferred Date
                    </label>
                    <input
                      id="c-date"
                      type="date"
                      min={minDate}
                      {...register("preferredDate")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-xs text-[#E8EDF2]"
                    />
                    {errors.preferredDate && (
                      <p className="mt-1 text-xs text-[#EF4444]">{errors.preferredDate.message}</p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-slot" className="block text-xs font-medium text-[#E8EDF2]">
                      Time Slot ({selectedTz})
                    </label>
                    <select
                      id="c-slot"
                      {...register("preferredTimeSlot")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-xs text-[#E8EDF2]"
                    >
                      {SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-focus" className="block text-xs font-medium text-[#E8EDF2]">
                      Focus Area
                    </label>
                    <select
                      id="c-focus"
                      {...register("focusArea")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                    >
                      <option value="Invoice & PO Reconciliation">Invoice &amp; PO Reconciliation</option>
                      <option value="AI Agent Development">AI Agent Development</option>
                      <option value="Business Process Automation">Business Process Automation</option>
                      <option value="Document Intelligence">Document Intelligence</option>
                      <option value="AI Governance & Operations">AI Governance &amp; Operations</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="c-erp" className="block text-xs font-medium text-[#E8EDF2]">
                      Current ERP / Stack (Optional)
                    </label>
                    <input
                      id="c-erp"
                      {...register("erpStack")}
                      placeholder="SAP S/4HANA, Oracle NetSuite, Zoho..."
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="c-notes" className="block text-xs font-medium text-[#E8EDF2]">
                    Architecture Notes (Optional)
                  </label>
                  <textarea
                    id="c-notes"
                    rows={3}
                    {...register("notes")}
                    className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex min-h-[44px] w-full items-center justify-center border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] disabled:opacity-50"
                >
                  {isSubmitting ? "Scheduling..." : "Confirm Consultation Request"}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
