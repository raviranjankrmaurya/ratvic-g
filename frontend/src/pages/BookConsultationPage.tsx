// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { Breadcrumb } from "../../../packages/ui/src";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api, ApiError } from "../lib/api";
import { trackPublicEvent } from "../lib/analytics";
import { useToast } from "../context/ToastContext";
import { TurnstileWidget, isTurnstileUiEnabled } from "../components/interactive/TurnstileWidget";
import { buildBreadcrumbList, ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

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
    image: "/assets/images/solution-reconciliation-photo.webp",
    imageAlt: "Schedule a technical architecture consultation with RATVIC engineers",
    jsonLd: [
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/book-consultation#webpage`,
        name: "Book a Consultation | RATVIC",
        description:
          "Schedule a timezone-aware technical architecture consultation with RATVIC engineers.",
        url: `${SITE_URL}/book-consultation`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORGANIZATION_ID },
      },
      buildBreadcrumbList(
        [{ name: "Home", path: "/" }, { name: "Book a Consultation" }],
        "/book-consultation"
      ),
    ],
  });

  const { pushToast } = useToast();
  const [bookedId, setBookedId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const detectedTz = useMemo(() => {
    const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return TIMEZONES.includes(local) ? local : "Asia/Kolkata";
  }, []);

  const [selectedTz, setSelectedTz] = useState(detectedTz);
  const minDate = useMemo(() => getTodayInTimezone(selectedTz), [selectedTz]);

  const schema = useMemo(
    () =>
      z.object({
        fullName: z.string().trim().min(2, "Full name is required (at least 2 characters)"),
        workEmail: z.string().trim().email("Valid work email is required"),
        companyName: z.string().trim().min(2, "Company name is required"),
        roleTitle: z.string().trim().optional(),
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
        erpStack: z.string().trim().optional(),
        notes: z.string().trim().optional(),
        website: z.string().max(160).optional(),
      }),
    [selectedTz]
  );

  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      industry: "Manufacturing",
      timezone: detectedTz,
      preferredTimeSlot: "11:00",
      focusArea: "Invoice & PO Reconciliation",
      preferredDate: minDate,
      website: "",
    },
  });

  const onSubmit = async (values: FormValues) => {
    setSubmitError(null);
    if (isTurnstileUiEnabled() && !captchaToken) {
      setSubmitError("Please complete the security verification check before scheduling.");
      return;
    }
    try {
      const res = await api.submitConsultation({
        ...values,
        ...(captchaToken ? { captchaToken } : {}),
      });
      setBookedId(res.id);
      setCaptchaReset((v) => v + 1);
      trackPublicEvent(
        "generate_lead",
        {
          form_name: "consultation_booking",
          industry: values.industry,
          focus_area: values.focusArea,
        },
        res.id
      );
      trackPublicEvent("consultation_submit", { industry: values.industry }, res.id);
      reset({
        industry: "Manufacturing",
        timezone: selectedTz,
        preferredTimeSlot: "11:00",
        focusArea: "Invoice & PO Reconciliation",
        preferredDate: getTodayInTimezone(selectedTz),
        website: "",
      });
      pushToast({
        variant: "success",
        title: "Consultation requested",
        description: res.message,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to book consultation.";
      setSubmitError(msg);
      setCaptchaReset((v) => v + 1);
      trackPublicEvent("form_submit_error", { form_name: "consultation_booking" });
      pushToast({ variant: "error", title: "Booking error", description: msg });
    }
  };

  const fieldCls =
    "mt-1.5 min-h-[44px] w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]";
  const monoFieldCls =
    "mt-1.5 min-h-[44px] w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-xs text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]";

  return (
    <PublicLayout>
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6">
          <div className="mb-6">
            <Breadcrumb
              items={[{ label: "Home", href: "/" }, { label: "Book Consultation" }]}
              renderLink={(href, label) => (
                <Link to={href} className="hover:text-[#E8EDF2]">
                  {label}
                </Link>
              )}
            />
          </div>
          <h1 className="text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
            Schedule a technical consultation
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
            Select your timezone and preferred future date. Past dates in the selected timezone
            are blocked automatically on both client and server.
          </p>

          <div className="mt-8 rounded-md bg-[#141A20] p-6 sm:p-8">
            {bookedId ? (
              <div className="py-6" role="status" aria-live="polite">
                <CheckCircle2 className="h-8 w-8 text-[#22C55E]" />
                <h2 className="mt-4 text-xl font-medium text-[#E8EDF2]">
                  Consultation request confirmed in queue
                </h2>
                <p className="mt-2 text-sm text-[#94A3B8]">
                  Request ID: <span className="font-mono text-[#3DDC97]">{bookedId}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setBookedId(null)}
                  className="mt-6 min-h-[44px] border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs text-[#E8EDF2] hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                >
                  Schedule another consultation
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit, (fieldErrs) =>
                  trackPublicEvent("form_validation_error", {
                    form_name: "consultation_booking",
                    invalid_count: Object.keys(fieldErrs).length,
                  })
                )}
                className="space-y-5"
                noValidate
              >
                <p className="text-xs text-[#94A3B8]">
                  Fields marked with <span className="text-[#EF4444]">*</span> are required.
                </p>

                {submitError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 border border-[#EF4444]/40 bg-[#EF4444]/10 p-3 text-xs text-[#EF4444]"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{submitError}</span>
                  </div>
                )}

                {/* Honeypot anti-spam trap */}
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  {...register("website")}
                  className="hidden"
                />

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="c-fullName" className="block text-xs font-medium text-[#E8EDF2]">
                      Full Name <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="c-fullName"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.fullName)}
                      aria-describedby={errors.fullName ? "c-fullName-err" : undefined}
                      {...register("fullName")}
                      className={fieldCls}
                    />
                    {errors.fullName && (
                      <p id="c-fullName-err" className="mt-1 text-xs text-[#EF4444]">
                        {errors.fullName.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-email" className="block text-xs font-medium text-[#E8EDF2]">
                      Work Email <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.workEmail)}
                      aria-describedby={errors.workEmail ? "c-email-err" : undefined}
                      {...register("workEmail")}
                      className={fieldCls}
                    />
                    {errors.workEmail && (
                      <p id="c-email-err" className="mt-1 text-xs text-[#EF4444]">
                        {errors.workEmail.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-3">
                  <div>
                    <label htmlFor="c-company" className="block text-xs font-medium text-[#E8EDF2]">
                      Company Name <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="c-company"
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.companyName)}
                      aria-describedby={errors.companyName ? "c-company-err" : undefined}
                      {...register("companyName")}
                      className={fieldCls}
                    />
                    {errors.companyName && (
                      <p id="c-company-err" className="mt-1 text-xs text-[#EF4444]">
                        {errors.companyName.message}
                      </p>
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
                      className={fieldCls}
                    />
                  </div>
                  <div>
                    <label htmlFor="c-industry" className="block text-xs font-medium text-[#E8EDF2]">
                      Industry <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <select
                      id="c-industry"
                      required
                      aria-required="true"
                      {...register("industry")}
                      className={fieldCls}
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
                      Timezone <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <select
                      id="c-tz"
                      value={selectedTz}
                      onChange={(e) => {
                        setSelectedTz(e.target.value);
                        setValue("timezone", e.target.value);
                      }}
                      className={monoFieldCls}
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
                      Preferred Date <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <input
                      id="c-date"
                      type="date"
                      min={minDate}
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.preferredDate)}
                      aria-describedby={errors.preferredDate ? "c-date-err" : undefined}
                      {...register("preferredDate")}
                      className={monoFieldCls}
                    />
                    {errors.preferredDate && (
                      <p id="c-date-err" className="mt-1 text-xs text-[#EF4444]">
                        {errors.preferredDate.message}
                      </p>
                    )}
                  </div>
                  <div>
                    <label htmlFor="c-slot" className="block text-xs font-medium text-[#E8EDF2]">
                      Time Slot ({selectedTz}) <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <select
                      id="c-slot"
                      required
                      aria-required="true"
                      {...register("preferredTimeSlot")}
                      className={monoFieldCls}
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
                      Focus Area <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <select
                      id="c-focus"
                      required
                      aria-required="true"
                      {...register("focusArea")}
                      className={fieldCls}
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
                      className={fieldCls}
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
                    className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                  />
                </div>

                <TurnstileWidget resetCounter={captchaReset} onTokenChange={setCaptchaToken} />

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
