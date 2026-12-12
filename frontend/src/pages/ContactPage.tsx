import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { CheckCircle2 } from "lucide-react";
import { PublicLayout } from "../components/layout/PublicLayout";
import { api, ApiError } from "../lib/api";
import { useToast } from "../context/ToastContext";
import { useSeo } from "../lib/seo";

const contactSchema = z.object({
  fullName: z.string().min(2, "Enter your full name"),
  workEmail: z.string().email("Enter a valid work email"),
  companyName: z.string().min(2, "Enter your company name"),
  phone: z.string().optional(),
  topic: z.string().min(2, "Select an engineering topic"),
  message: z.string().min(10, "Provide at least 10 characters describing your requirement"),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export default function ContactPage() {
  useSeo({
    title: "Contact Us",
    description: "Reach RATVIC engineering for AI agent systems, ERP integrations, and deterministic workflow automation.",
    path: "/contact",
  });

  const { pushToast } = useToast();
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { topic: "Invoice & PO Reconciliation" },
  });

  const onSubmit = async (values: ContactFormValues) => {
    try {
      const res = await api.submitContact({ ...values, sourcePage: "/contact" });
      setSubmittedId(res.id);
      reset();
      pushToast({
        variant: "success",
        title: "Enquiry logged",
        description: res.message,
      });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Failed to submit enquiry.";
      pushToast({ variant: "error", title: "Submission failed", description: msg });
    }
  };

  return (
    <PublicLayout>
      <section className="border-b border-[#26313B] py-16 sm:py-20">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
              CONTACT ENGINEERING
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[#E8EDF2] sm:text-4xl">
              Speak directly with our systems team.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#94A3B8]">
              Share your target ERP, document volume, or compliance requirements. All enquiries
              persist to our PostgreSQL intake queue and notify our engineering desk.
            </p>

            <div className="mt-8 space-y-4 border-t border-[#26313B] pt-6 font-mono text-xs text-[#94A3B8]">
              <div>
                <p className="text-[#E8EDF2]">GENERAL &amp; ARCHITECTURE</p>
                <p className="mt-1">operations@ratvic.in</p>
              </div>
              <div>
                <p className="text-[#E8EDF2]">SECURITY &amp; GOVERNANCE</p>
                <p className="mt-1">security@ratvic.in</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="border border-[#26313B] bg-[#141A20] p-6 sm:p-8">
              {submittedId ? (
                <div className="py-6">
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
                    className="mt-6 border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs text-[#E8EDF2]"
                  >
                    Submit another enquiry
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="fullName" className="block text-xs font-medium text-[#E8EDF2]">
                        Full Name
                      </label>
                      <input
                        id="fullName"
                        {...register("fullName")}
                        className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
                      />
                      {errors.fullName && (
                        <p className="mt-1 text-xs text-[#EF4444]">{errors.fullName.message}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="workEmail" className="block text-xs font-medium text-[#E8EDF2]">
                        Work Email
                      </label>
                      <input
                        id="workEmail"
                        type="email"
                        {...register("workEmail")}
                        className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
                      />
                      {errors.workEmail && (
                        <p className="mt-1 text-xs text-[#EF4444]">{errors.workEmail.message}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="companyName" className="block text-xs font-medium text-[#E8EDF2]">
                        Company Name
                      </label>
                      <input
                        id="companyName"
                        {...register("companyName")}
                        className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
                      />
                      {errors.companyName && (
                        <p className="mt-1 text-xs text-[#EF4444]">{errors.companyName.message}</p>
                      )}
                    </div>
                    <div>
                      <label htmlFor="phone" className="block text-xs font-medium text-[#E8EDF2]">
                        Phone (Optional)
                      </label>
                      <input
                        id="phone"
                        {...register("phone")}
                        className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="topic" className="block text-xs font-medium text-[#E8EDF2]">
                      Topic
                    </label>
                    <select
                      id="topic"
                      {...register("topic")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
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
                      Project Context
                    </label>
                    <textarea
                      id="message"
                      rows={4}
                      {...register("message")}
                      className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
                    />
                    {errors.message && (
                      <p className="mt-1 text-xs text-[#EF4444]">{errors.message.message}</p>
                    )}
                  </div>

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
      </section>
    </PublicLayout>
  );
}
