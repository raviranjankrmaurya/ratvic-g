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

const resetSchema = z
  .object({
    token: z.string().optional(),
    email: z.string().optional(),
    otpCode: z.string().optional(),
    newPassword: z.string().min(10, "Password must be at least 10 characters"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ResetValues = z.infer<typeof resetSchema>;

export default function ResetPasswordPage() {
  useSeo({
    title: "Set New Password",
    description: "Complete password recovery via email link or 6-digit OTP and revoke existing sessions.",
    path: "/reset-password",
    noindex: true,
  });

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const urlToken = searchParams.get("token") || "";
  const urlEmail = searchParams.get("email") || "";
  const [mode, setMode] = useState<"token" | "otp">(urlToken ? "token" : "otp");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: urlToken, email: urlEmail, otpCode: "" },
  });

  const onSubmit = async (values: ResetValues) => {
    if (mode === "token") {
      if (!values.token || values.token.trim().length < 10) {
        setError("token", { message: "Recovery token link is required" });
        return;
      }
    } else {
      if (!values.email || !z.string().email().safeParse(values.email.trim()).success) {
        setError("email", { message: "Enter your registered work email" });
        return;
      }
      if (!values.otpCode || !/^[0-9]{6}$/.test(values.otpCode.trim())) {
        setError("otpCode", { message: "Enter the 6-digit recovery OTP" });
        return;
      }
    }

    try {
      const res = await api.resetPassword(
        mode === "token"
          ? { token: values.token?.trim(), newPassword: values.newPassword }
          : {
              email: values.email?.trim(),
              otpCode: values.otpCode?.trim(),
              newPassword: values.newPassword,
            }
      );
      pushToast({ variant: "success", title: "Password updated", description: res.message });
      navigate("/login");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Reset failed.";
      pushToast({ variant: "error", title: "Reset failed", description: msg });
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="PASSWORD RECOVERY"
      title="Choose a new password"
      subtitle="Completing a reset updates your password and invalidates all active refresh token families across devices."
    >
      <div className="mb-5 grid grid-cols-2 gap-2 border border-[#26313B] bg-[#0B0F14] p-1">
        <button
          type="button"
          onClick={() => setMode("otp")}
          className={`px-3 py-1.5 text-xs font-medium ${
            mode === "otp" ? "bg-[#007A74] text-[#E8EDF2]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
          }`}
        >
          6-Digit OTP
        </button>
        <button
          type="button"
          onClick={() => setMode("token")}
          className={`px-3 py-1.5 text-xs font-medium ${
            mode === "token" ? "bg-[#007A74] text-[#E8EDF2]" : "text-[#94A3B8] hover:text-[#E8EDF2]"
          }`}
        >
          Email Link Token
        </button>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {mode === "token" ? (
          <div>
            <label htmlFor="rp-token" className="block text-xs font-medium text-[#E8EDF2]">
              Recovery Token
            </label>
            <input
              id="rp-token"
              {...register("token")}
              className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-xs text-[#E8EDF2]"
            />
            {errors.token && <p className="mt-1 text-xs text-[#EF4444]">{errors.token.message}</p>}
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="rp-email" className="block text-xs font-medium text-[#E8EDF2]">
                Registered Email
              </label>
              <input
                id="rp-email"
                type="email"
                {...register("email")}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
              />
              {errors.email && <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="rp-otp" className="block text-xs font-medium text-[#E8EDF2]">
                6-Digit Recovery OTP
              </label>
              <input
                id="rp-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                {...register("otpCode")}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2.5 text-center font-mono text-xl tracking-[0.35em] text-[#E8EDF2]"
              />
              {errors.otpCode && (
                <p className="mt-1 text-xs text-[#EF4444]">{errors.otpCode.message}</p>
              )}
            </div>
          </>
        )}

        <div>
          <label htmlFor="rp-pass" className="block text-xs font-medium text-[#E8EDF2]">
            New Password
          </label>
          <input
            id="rp-pass"
            type="password"
            {...register("newPassword")}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          />
          {errors.newPassword && (
            <p className="mt-1 text-xs text-[#EF4444]">{errors.newPassword.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="rp-confirm" className="block text-xs font-medium text-[#E8EDF2]">
            Confirm Password
          </label>
          <input
            id="rp-confirm"
            type="password"
            {...register("confirmPassword")}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-[#EF4444]">{errors.confirmPassword.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/90 disabled:opacity-50"
        >
          {isSubmitting ? "Updating..." : "Update Password"}
        </button>

        <p className="text-center text-xs text-[#94A3B8]">
          Need a code?{" "}
          <Link to="/forgot-password" className="text-[#3DDC97] hover:underline">
            Request Recovery OTP
          </Link>{" "}
          ·{" "}
          <Link to="/login" className="text-[#3DDC97] hover:underline">
            Return to Sign In
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}
