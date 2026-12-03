import { useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { api, ApiError } from "../../lib/api";
import { useToast } from "../../context/ToastContext";
import { useSeo } from "../../lib/seo";

const forgotSchema = z.object({
  email: z.string().email("Enter a valid email address"),
});

export default function ForgotPasswordPage() {
  useSeo({
    title: "Forgot Password",
    description: "Request a secure password reset link for your RATVIC account.",
    path: "/forgot-password",
  });

  const { pushToast } = useToast();
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(forgotSchema) });

  const onSubmit = async (values: { email: string }) => {
    try {
      const res = await api.forgotPassword(values.email);
      setSent(true);
      pushToast({ variant: "info", title: "Reset requested", description: res.message });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not process request.";
      pushToast({ variant: "error", title: "Error", description: msg });
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="ACCOUNT RECOVERY"
      title="Reset your password"
      subtitle="Enter your account email. If registered, a 30-minute recovery link will be dispatched."
    >
      {sent ? (
        <div className="space-y-4">
          <p className="text-sm leading-relaxed text-[#E8EDF2]">
            If an account exists for that email address, a password reset link has been sent.
          </p>
          <Link
            to="/login"
            className="block border border-[#26313B] bg-[#0B0F14] px-4 py-2.5 text-center text-sm text-[#E8EDF2]"
          >
            Back to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div>
            <label htmlFor="fp-email" className="block text-xs font-medium text-[#E8EDF2]">
              Work Email
            </label>
            <input
              id="fp-email"
              type="email"
              {...register("email")}
              className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
            />
            {errors.email && <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2]"
          >
            {isSubmitting ? "Sending..." : "Send Reset Link"}
          </button>

          <p className="text-center text-xs text-[#94A3B8]">
            <Link to="/login" className="text-[#3DDC97] hover:underline">
              Return to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthSplitLayout>
  );
}
