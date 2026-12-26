// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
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
import { ProtectedEmail } from "../components/interactive/ProtectedEmail";
import { TurnstileWidget, isTurnstileUiEnabled } from "../components/interactive/TurnstileWidget";
import { buildBreadcrumbList, ORGANIZATION_ID, SITE_URL, useSeo, WEBSITE_ID } from "../lib/seo";

const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name (at least 2 characters)"),
  workEmail: z.string().trim().email("Enter a valid work email address"),
  companyName: z.string().trim().min(2, "Enter your company name"),
  phone: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^[+0-9()\s-]{6,32}$/.test(val), {
      message: "Enter a valid phone number (digits, spaces, +, -, parentheses)",
    }),
  topic: z.string().min(2, "Select an engineering topic"),
  message: z.string().trim().min(10, "Provide at least 10 characters describing your requirement"),
  website: z.string().max(160).optional(),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export default function ContactPage() {
  useSeo({
    title: "Contact Us",
    description:
      "Reach RATVIC engineering for AI agent systems, ERP integrations, and deterministic workflow automation.",
    path: "/contact",
    image: "/assets/images/service-integration-photo.webp",
    imageAlt: "Contact RATVIC systems engineering team",
    jsonLd: [
      {
        "@type": "ContactPage",
        "@id": `${SITE_URL}/contact#webpage`,
        name: "Contact Us | RATVIC",
        description:
          "Reach RATVIC engineering for AI agent systems, ERP integrations, and deterministic workflow automation.",
        url: `${SITE_URL}/contact`,
        inLanguage: "en",
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: { "@id": ORGANIZATION_ID },
      },
      buildBreadcrumbList([{ name: "Home", path: "/" }, { name: "Contact Us" }], "/contact"),
    ],
  });

  const { pushToast } = useToast();
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { topic: "Invoice & PO Reconciliation", website: "" },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitError(null);
    if (isTurnstileUiEnabled() && !captchaToken) {
      setSubmitError("Please complete the security verification check before submitting.");
      return;
    }
    try {
      const res = await api.submitContact({
        ...values,
        sourcePage: "/contact",
        ...(captchaToken ? { captchaToken } : {}),
      });
      setSubmittedId(res.id);
      setCaptchaReset((v) => v + 1);
      trackPublicEvent("generate_lead", { form_name: "contact_enquiry", topic: values.topic }, res.id);
      trackPublicEvent("contact_submit", { topic: values.topic }, res.id);
      reset({ topic: "Invoice & PO Reconciliation", website: "" });
      pushToast({
        variant: "success",
        title: "Enquiry logged",
        description: res.message,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to submit enquiry.";
      setSubmitError(msg);
      setCaptchaReset((v) => v + 1);
      trackPublicEvent("form_submit_error", { form_name: "contact_enquiry" });
      pushToast({ variant: "error", title: "Submission failed", description: msg });
    }
  };

  return (
    <PublicLayout>
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-8">
            <Breadcrumb
              items={[{ label: "Home", href: "/" }, { label: "Contact" }]}
              renderLink={(href, label) => (
                <Link to={href} className="hover:text-[#E8EDF2]">
                  {label}
                </Link>
              )}
            />
          </div>
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
            <h1 className="text-3xl font-semibold text-[#E8EDF2] sm:text-4xl">
              Speak directly with our systems team
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#94A3B8]">
              Share your target ERP, document volume, or compliance requirements. All enquiries
              persist to our PostgreSQL intake queue and notify our engineering desk.
            </p>

            <div className="mt-8 space-y-4 pt-4 text-xs text-[#94A3B8]">
              <div>
                <p className="font-semibold text-[#E8EDF2]">General &amp; Architecture</p>
                <div className="mt-1">
                  <ProtectedEmail local="operations" domain="ratvic.in" />
                </div>
              </div>
              <div>
                <p className="font-semibold text-[#E8EDF2]">Security &amp; Governance</p>
                <div className="mt-1">
                  <ProtectedEmail local="security" domain="ratvic.in" />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="border border-[#26313B] bg-[#141A20] p-6 sm:p-8">
              {submittedId ? (
                <div className="py-6" role="status" aria-live="polite">
                  <CheckCircle2 className="h-8 w-8 text-[#22C55E]" />
                  <h2 className="mt-4 text-xl font-medium text-[#E8EDF2]">
                    Enquiry logged with RATVIC
                  </h2>
                  <p className="mt-2 text-sm text-[#94A3B8]">
                    Reference ID: <span className="font-mono text-[#3DDC97]">{submittedId}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmittedId(null)}
                    className="mt-6 min-h-[44px] border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs text-[#E8EDF2] hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                  >
                    Submit another enquiry
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit(onSubmit, (fieldErrs) =>
                    trackPublicEvent("form_validation_error", {
                      form_name: "contact_enquiry",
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
                      <label htmlFor="fullName" className="block text-xs font-medium text-[#E8EDF2]">
                        Full Name <span className="text-[#EF4444]" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="fullName"
                        required
                        aria-required="true"
                        aria-invalid={Boolean(errors.fullName)}
                        aria-describedby={errors.fullName ? "fullName-error" : undefined}
                        {...register("fullName")}
                        className="mt-1.5 min-h-[44px] w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                      />
                      {errors.fullName && (
                        <p id="fullName-error" className="mt-1 text-xs text-[#EF4444]">
                          {errors.fullName.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="workEmail" className="block text-xs font-medium text-[#E8EDF2]">
                        Work Email <span className="text-[#EF4444]" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="workEmail"
                        type="email"
                        required
                        aria-required="true"
                        aria-invalid={Boolean(errors.workEmail)}
                        aria-describedby={errors.workEmail ? "workEmail-error" : undefined}
                        {...register("workEmail")}
                        className="mt-1.5 min-h-[44px] w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                      />
                      {errors.workEmail && (
                        <p id="workEmail-error" className="mt-1 text-xs text-[#EF4444]">
                          {errors.workEmail.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="companyName" className="block text-xs font-medium text-[#E8EDF2]">
                        Company Name <span className="text-[#EF4444]" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="companyName"
                        required
                        aria-required="true"
                        aria-invalid={Boolean(errors.companyName)}
                        aria-describedby={errors.companyName ? "companyName-error" : undefined}
                        {...register("companyName")}
                        className="mt-1.5 min-h-[44px] w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                      />
                      {errors.companyName && (
                        <p id="companyName-error" className="mt-1 text-xs text-[#EF4444]">
                          {errors.companyName.message}
                        </p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="phone" className="block text-xs font-medium text-[#E8EDF2]">
                        Phone (Optional)
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        aria-invalid={Boolean(errors.phone)}
                        aria-describedby={errors.phone ? "phone-error" : undefined}
                        {...register("phone")}
                        className="mt-1.5 min-h-[44px] w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                      />
                      {errors.phone && (
                        <p id="phone-error" className="mt-1 text-xs text-[#EF4444]">
                          {errors.phone.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="topic" className="block text-xs font-medium text-[#E8EDF2]">
                      Topic <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <select
                      id="topic"
                      required
                      aria-required="true"
                      {...register("topic")}
                      className="mt-1.5 min-h-[44px] w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                    >
                      <option value="Invoice & PO Reconciliation">Invoice &amp; PO Reconciliation</option>
                      <option value="AI Agent Development">AI Agent Development</option>
                      <option value="Business Process Automation">Business Process Automation</option>
                      <option value="AI Integration">AI Integration</option>
                      <option value="Software Engineering">Software Engineering</option>
                      <option value="AI Governance & Operations">AI Governance &amp; Operations</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="message" className="block text-xs font-medium text-[#E8EDF2]">
                      Project Context <span className="text-[#EF4444]" aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id="message"
                      rows={4}
                      required
                      aria-required="true"
                      aria-invalid={Boolean(errors.message)}
                      aria-describedby={errors.message ? "message-error" : undefined}
                      {...register("message")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
                    />
                    {errors.message && (
                      <p id="message-error" className="mt-1 text-xs text-[#EF4444]">
                        {errors.message.message}
                      </p>
                    )}
                  </div>

                  <TurnstileWidget resetCounter={captchaReset} onTokenChange={setCaptchaToken} />

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="flex min-h-[44px] w-full items-center justify-center border border-[#007A74] bg-[#007A74] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] disabled:opacity-50"
                  >
                    {isSubmitting ? "Submitting..." : "Send Engineering Enquiry"}
                  </button>
                </form>
              )}
            </div>
          </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
