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
  fullName: z.string().min(2, "Full name is required"),
  email: z.string().email("Valid work email is required"),
  companyName: z.string().min(2, "Organization name is required"),
  jobTitle: z.string().optional(),
  password: z.string().min(10, "Password must be at least 10 characters"),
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
    defaultValues: { email: searchParams.get("email") || "" },
  });

  const onSubmit = async (values: SignUpValues) => {
    setServerError(null);
    const cleaned = { ...values, email: values.email.trim() };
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
      subtitle="Verify your email via 6-digit OTP to configure your workspace and launch app.ratvic.in."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <a
          href={api.getOAuthUrl("google")}
          className="flex min-h-[44px] items-center justify-center border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
        >
          Sign up with Google
        </a>
        <a
          href={api.getOAuthUrl("linkedin")}
          className="flex min-h-[44px] items-center justify-center border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
        >
          Sign up with LinkedIn
        </a>
      </div>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#26313B]" />
        <span className="font-mono text-[11px] text-[#94A3B8]">OR WORK EMAIL</span>
        <div className="h-px flex-1 bg-[#26313B]" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]"
          >
            {serverError}
          </div>
        )}
        <div>
          <label htmlFor="su-name" className="block text-xs font-medium text-[#E8EDF2]">
            Full Name
          </label>
          <input
            id="su-name"
            {...register("fullName")}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          />
          {errors.fullName && <p className="mt-1 text-xs text-[#EF4444]">{errors.fullName.message}</p>}
        </div>

        <div>
          <label htmlFor="su-email" className="block text-xs font-medium text-[#E8EDF2]">
            Work Email
          </label>
          <input
            id="su-email"
            type="email"
            {...register("email")}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          />
          {errors.email && <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="su-company" className="block text-xs font-medium text-[#E8EDF2]">
              Company
            </label>
            <input
              id="su-company"
              {...register("companyName")}
              className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
            />
            {errors.companyName && (
              <p className="mt-1 text-xs text-[#EF4444]">{errors.companyName.message}</p>
            )}
          </div>
          <div>
            <label htmlFor="su-title" className="block text-xs font-medium text-[#E8EDF2]">
              Job Title (Optional)
            </label>
            <input
              id="su-title"
              {...register("jobTitle")}
              className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
            />
          </div>
        </div>

        <div>
          <label htmlFor="su-password" className="block text-xs font-medium text-[#E8EDF2]">
            Password (min 10 characters)
          </label>
          <input
            id="su-password"
            type="password"
            {...register("password")}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          />
          {errors.password && (
            <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[44px] w-full items-center justify-center border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#007A74]/85 disabled:opacity-50"
        >
          {isSubmitting ? "Creating account..." : "Create Account & Send OTP"}
        </button>
      </form>

      <p className="mt-5 text-center text-xs text-[#94A3B8]">
        Already verified?{" "}
        <Link to="/login" className="text-[#3DDC97] hover:underline">
          Sign in
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
