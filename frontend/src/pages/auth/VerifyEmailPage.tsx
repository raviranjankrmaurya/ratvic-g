// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { api, ApiError } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useSeo } from "../../lib/seo";

const otpSchema = z.object({
  email: z.string().trim().email("Enter your registered work email"),
  otpCode: z.string().trim().regex(/^[0-9]{6}$/, "Enter the 6-digit numeric verification code"),
});

type OtpValues = z.infer<typeof otpSchema>;

export default function VerifyEmailPage() {
  useSeo({
    title: "Verify Email",
    description: "Verify your RATVIC account with the 6-digit OTP sent to your email.",
    path: "/verify-email",
    noindex: true,
  });

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { setUser } = useAuth();
  const { pushToast } = useToast();

  const initialEmail = searchParams.get("email") || "";
  const urlToken = searchParams.get("token");
  const mode = searchParams.get("mode");
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<OtpValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { email: initialEmail, otpCode: "" },
  });

  useEffect(() => {
    if (!urlToken) return;
    const req =
      mode === "email-change"
        ? api.confirmEmailChange({ token: urlToken })
        : api.verifyEmailToken(urlToken);
    req
      .then((res) => {
        if (res.user) setUser(res.user);
        pushToast({ variant: "success", title: "Email verified", description: res.message });
        navigate("/verification-success", { replace: true });
      })
      .catch((err) => {
        const msg = err instanceof ApiError ? err.message : "Verification link invalid or expired.";
        setInlineError(msg);
        pushToast({ variant: "error", title: "Verification failed", description: msg });
      });
  }, [urlToken, mode, navigate, setUser, pushToast]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const onSubmit = async (values: OtpValues) => {
    setInlineError(null);
    try {
      const res = await api.verifyOtp({
        email: values.email.trim(),
        otpCode: values.otpCode.trim(),
      });
      if (res.user) setUser(res.user);
      pushToast({ variant: "success", title: "Email verified", description: res.message });
      navigate("/verification-success");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Verification failed.";
      setInlineError(msg);
      pushToast({ variant: "error", title: "Invalid code", description: msg });
    }
  };

  const handleResend = async () => {
    const email = getValues("email")?.trim();
    if (!email) {
      pushToast({ variant: "warning", title: "Email required", description: "Enter your email first." });
      return;
    }
    setResending(true);
    try {
      const res = await api.resendOtp(email);
      setCooldown(30);
      pushToast({ variant: "success", title: "Code sent", description: res.message });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not resend OTP.";
      pushToast({ variant: "error", title: "Resend blocked", description: msg });
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="EMAIL VERIFICATION"
      title="Enter 6-digit verification code"
      subtitle="Codes expire after 15 minutes and allow up to 5 attempts. A 30-second cooldown applies between resends."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {inlineError && (
          <div
            role="alert"
            className="rounded-md border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]"
          >
            {inlineError}
          </div>
        )}
        <div>
          <label htmlFor="v-email" className="block text-xs font-medium text-[#E8EDF2]">
            Work Email
          </label>
          <input
            id="v-email"
            type="email"
            {...register("email")}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
          />
          {errors.email && <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="v-otp" className="block text-xs font-medium text-[#E8EDF2]">
            6-Digit Verification Code
          </label>
          <input
            id="v-otp"
            type="text"
            inputMode="numeric"
            maxLength={6}
            placeholder="000000"
            {...register("otpCode")}
            className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2.5 text-center font-mono text-xl tracking-[0.35em] text-[#E8EDF2]"
          />
          {errors.otpCode && <p className="mt-1 text-xs text-[#EF4444]">{errors.otpCode.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/85 disabled:opacity-50"
        >
          {isSubmitting ? "Verifying..." : "Verify Email"}
        </button>
      </form>

      <div className="mt-5 flex items-center justify-between border-t border-[#26313B] pt-4 text-xs text-[#94A3B8]">
        <span>Didn&apos;t receive the email?</span>
        <button
          type="button"
          onClick={handleResend}
          disabled={cooldown > 0 || resending}
          className="font-mono text-[#3DDC97] hover:underline disabled:text-[#94A3B8] disabled:no-underline"
        >
          {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? "Sending..." : "Resend OTP"}
        </button>
      </div>
    </AuthSplitLayout>
  );
}
