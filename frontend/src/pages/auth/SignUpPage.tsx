// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { GoogleIcon, LinkedInIcon } from "../../../../packages/ui/src";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { api, ApiError } from "../../lib/api";
import { useToast } from "../../context/ToastContext";
import { useSeo } from "../../lib/seo";

const signUpSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Valid work email is required"),
  companyName: z.string().trim().min(2, "Organization name is required"),
  jobTitle: z.string().optional(),
  password: z.string().min(10, "Password must be at least 10 characters"),
  acceptedTerms: z.boolean().refine((val) => val === true, {
    message: "Please accept the Terms & Conditions and Privacy Policy",
  }),
});

type SignUpValues = z.infer<typeof signUpSchema>;

export default function SignUpPage() {
  useSeo({
    title: "Create Workspace Account",
    description: "Register your organization on RATVIC and verify your work email with a 6-digit OTP.",
    path: "/signup",
    noindex: true,
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { pushToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: searchParams.get("email") || "", acceptedTerms: false },
  });

  const onSubmit = async (values: SignUpValues) => {
    setServerError(null);
    const cleaned = {
      fullName: values.fullName.trim(),
      email: values.email.trim(),
      companyName: values.companyName.trim(),
      jobTitle: values.jobTitle?.trim(),
      password: values.password,
    };
    try {
      const res = await api.signup(cleaned);
      pushToast({ variant: "success", title: "Account created", description: res.message });
      navigate(`/verify-email?email=${encodeURIComponent(cleaned.email)}`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not create account.";
      setServerError(msg);
      if (
        err instanceof ApiError &&
        (err.code === "DISPOSABLE_EMAIL_NOT_ALLOWED" ||
          err.code === "INVALID_EMAIL_DOMAIN" ||
          err.code === "INVALID_EMAIL" ||
          err.code === "EMAIL_ALREADY_REGISTERED")
      ) {
        setError("email", { type: "server", message: msg });
      }
      pushToast({ variant: "error", title: "Registration error", description: msg });
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="New Workspace"
      title="Create your RATVIC account"
      subtitle="Verify your work email to launch your workspace."
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <a
          href={api.getOAuthUrl("google")}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-4 py-2 text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
        >
          <GoogleIcon />
          <span>Google</span>
        </a>
        <a
          href={api.getOAuthUrl("linkedin")}
          className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] px-4 py-2 text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] hover:bg-[#1B232B]"
        >
          <LinkedInIcon />
          <span>LinkedIn</span>
        </a>
      </div>

      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#26313B]" />
        <span className="font-mono text-[10px] text-[#94A3B8]">OR WORK EMAIL</span>
        <div className="h-px flex-1 bg-[#26313B]" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]"
          >
            {serverError}
          </div>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="su-name" className="block text-xs font-medium text-[#E8EDF2]">
              Full Name <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="su-name"
              {...register("fullName")}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
            {errors.fullName && <p className="mt-0.5 text-[11px] text-[#EF4444]">{errors.fullName.message}</p>}
          </div>

          <div>
            <label htmlFor="su-email" className="block text-xs font-medium text-[#E8EDF2]">
              Work Email <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="su-email"
              type="email"
              {...register("email")}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
            {errors.email && <p className="mt-0.5 text-[11px] text-[#EF4444]">{errors.email.message}</p>}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="su-company" className="block text-xs font-medium text-[#E8EDF2]">
              Company <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="su-company"
              {...register("companyName")}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
            {errors.companyName && (
              <p className="mt-0.5 text-[11px] text-[#EF4444]">{errors.companyName.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="su-title" className="block text-xs font-medium text-[#E8EDF2]">
              Role (Optional)
            </label>
            <input
              id="su-title"
              {...register("jobTitle")}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="su-password" className="block text-xs font-medium text-[#E8EDF2]">
            Password <span className="text-[#94A3B8]">(10+ chars)</span> <span className="text-[#EF4444]">*</span>
          </label>
          <input
            id="su-password"
            type="password"
            {...register("password")}
            className="mt-1 min-h-[40px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
          />
          {errors.password && (
            <p className="mt-0.5 text-[11px] text-[#EF4444]">{errors.password.message}</p>
          )}
        </div>

        <div>
          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-[#94A3B8]">
            <input
              id="su-terms"
              type="checkbox"
              aria-required="true"
              {...register("acceptedTerms")}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#26313B] accent-[#007A74]"
            />
            <span className="leading-snug">
              I agree to RATVIC&apos;s{" "}
              <Link to="/legal/terms" className="font-medium text-[#007A74] hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link to="/legal/privacy-policy" className="font-medium text-[#007A74] hover:underline">
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {errors.acceptedTerms && (
            <p className="mt-1 text-[11px] text-[#EF4444]">{errors.acceptedTerms.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#006863] disabled:opacity-50"
        >
          {isSubmitting ? "Creating account..." : "Create Account & Send OTP"}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-[#94A3B8]">
        Already verified?{" "}
        <Link to="/login" className="font-medium text-[#007A74] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
