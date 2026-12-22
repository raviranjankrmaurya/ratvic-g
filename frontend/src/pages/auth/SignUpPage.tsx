// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
      eyebrow="PROVISION WORKSPACE"
      title="Create your RATVIC account"
      subtitle="Verify via 6-digit OTP to launch your app.ratvic.in workspace."
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <a
          href={api.getOAuthUrl("google")}
          className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74]"
        >
          Sign up with Google
        </a>
        <a
          href={api.getOAuthUrl("linkedin")}
          className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74]"
        >
          Sign up with LinkedIn
        </a>
      </div>

      <div className="my-3.5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#26313B]" />
        <span className="font-mono text-[10px] text-[#94A3B8]">OR WORK EMAIL</span>
        <div className="h-px flex-1 bg-[#26313B]" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-2.5" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]"
          >
            {serverError}
          </div>
        )}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="su-name" className="block text-xs font-medium text-[#E8EDF2]">
              Full Name <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="su-name"
              {...register("fullName")}
              className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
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
              className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
            {errors.email && <p className="mt-0.5 text-[11px] text-[#EF4444]">{errors.email.message}</p>}
          </div>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <div>
            <label htmlFor="su-company" className="block text-xs font-medium text-[#E8EDF2]">
              Company <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="su-company"
              {...register("companyName")}
              className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
            {errors.companyName && (
              <p className="mt-0.5 text-[11px] text-[#EF4444]">{errors.companyName.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="su-title" className="block text-xs font-medium text-[#E8EDF2]">
              Job Title (Optional)
            </label>
            <input
              id="su-title"
              {...register("jobTitle")}
              className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="su-password" className="block text-xs font-medium text-[#E8EDF2]">
            Password (min 10 characters) <span className="text-[#EF4444]">*</span>
          </label>
          <input
            id="su-password"
            type="password"
            {...register("password")}
            className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-1.5 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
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
              <Link to="/legal/terms" className="text-[#3DDC97] hover:underline">
                Terms &amp; Conditions
              </Link>{" "}
              and{" "}
              <Link to="/legal/privacy-policy" className="text-[#3DDC97] hover:underline">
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
          className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#007A74]/90 disabled:opacity-50"
        >
          {isSubmitting ? "Creating account..." : "Create Account & Send OTP"}
        </button>
      </form>

      <p className="mt-3.5 text-center text-xs text-[#94A3B8]">
        Already verified?{" "}
        <Link to="/login" className="text-[#3DDC97] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
