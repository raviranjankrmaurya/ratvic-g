// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { api, ApiError } from "../../lib/api";
import { useToast } from "../../context/ToastContext";
import { useSeo } from "../../lib/seo";

const forgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

const otpResetSchema = z
  .object({
    otpCode: z.string().regex(/^[0-9]{6}$/, "Enter the 6-digit recovery OTP sent to your email"),
    newPassword: z.string().min(10, "Password must be at least 10 characters"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

type ForgotValues = z.infer<typeof forgotSchema>;
type OtpResetValues = z.infer<typeof otpResetSchema>;

export default function ForgotPasswordPage() {
  useSeo({
    title: "Forgot Password",
    description: "Recover your registered RATVIC account using a 6-digit email OTP or password reset link.",
    path: "/forgot-password",
    noindex: true,
  });

  const navigate = useNavigate();
  const { pushToast } = useToast();
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [notRegisteredEmail, setNotRegisteredEmail] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [resending, setResending] = useState(false);

  const emailForm = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema) });
  const resetForm = useForm<OtpResetValues>({ resolver: zodResolver(otpResetSchema) });

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const onRequestRecovery = async (values: ForgotValues) => {
    setNotRegisteredEmail(null);
    const cleanedEmail = values.email.trim();
    try {
      const res = await api.forgotPassword(cleanedEmail);
      setSentEmail(cleanedEmail);
      setCooldown(30);
      pushToast({ variant: "success", title: "OTP & reset link sent", description: res.message });
    } catch (err) {
      if (err instanceof ApiError && (err.code === "USER_NOT_REGISTERED" || err.status === 404)) {
        setNotRegisteredEmail(cleanedEmail);
        pushToast({
          variant: "warning",
          title: "Account not registered",
          description: "No account is registered with this email. Please register first.",
        });
        return;
      }
      const msg = err instanceof ApiError ? err.message : "Could not process request.";
      pushToast({ variant: "error", title: "Error", description: msg });
    }
  };

  const onResetWithOtp = async (values: OtpResetValues) => {
    if (!sentEmail) return;
    try {
      const res = await api.resetPassword({
        email: sentEmail,
        otpCode: values.otpCode,
        newPassword: values.newPassword,
      });
      pushToast({ variant: "success", title: "Password updated", description: res.message });
      navigate("/login");
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not update password.";
      pushToast({ variant: "error", title: "Verification failed", description: msg });
    }
  };

  const handleResend = async () => {
    if (!sentEmail) return;
    setResending(true);
    try {
      const res = await api.forgotPassword(sentEmail);
      setCooldown(30);
      pushToast({ variant: "success", title: "Recovery email resent", description: res.message });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not resend OTP.";
      pushToast({ variant: "error", title: "Resend failed", description: msg });
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthSplitLayout
      eyebrow="ACCOUNT RECOVERY"
      title={sentEmail ? "Verify OTP & set new password" : "Reset your password"}
      subtitle={
        sentEmail
          ? "Enter the 6-digit recovery OTP sent to your email, or click the Reset Password link inside that email."
          : "Enter your registered email to receive a 6-digit recovery OTP and 30-minute reset link."
      }
    >
      {sentEmail ? (
        <div className="space-y-4">
          <div className="border border-[#007A74]/60 bg-[#0B0F14] p-3 text-xs leading-relaxed text-[#E8EDF2]">
            A 6-digit recovery OTP and password reset link have been sent to{" "}
            <span className="font-mono text-[#3DDC97]">{sentEmail}</span>.
          </div>

          <form onSubmit={resetForm.handleSubmit(onResetWithOtp)} className="space-y-4" noValidate>
            <div>
              <label htmlFor="fp-otp" className="block text-xs font-medium text-[#E8EDF2]">
                6-Digit Recovery OTP
              </label>
              <input
                id="fp-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                placeholder="000000"
                {...resetForm.register("otpCode")}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2.5 text-center font-mono text-xl tracking-[0.35em] text-[#E8EDF2]"
              />
              {resetForm.formState.errors.otpCode && (
                <p className="mt-1 text-xs text-[#EF4444]">
                  {resetForm.formState.errors.otpCode.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="fp-new-pass" className="block text-xs font-medium text-[#E8EDF2]">
                New Password
              </label>
              <input
                id="fp-new-pass"
                type="password"
                {...resetForm.register("newPassword")}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
              />
              {resetForm.formState.errors.newPassword && (
                <p className="mt-1 text-xs text-[#EF4444]">
                  {resetForm.formState.errors.newPassword.message}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="fp-confirm-pass" className="block text-xs font-medium text-[#E8EDF2]">
                Confirm New Password
              </label>
              <input
                id="fp-confirm-pass"
                type="password"
                {...resetForm.register("confirmPassword")}
                className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
              />
              {resetForm.formState.errors.confirmPassword && (
                <p className="mt-1 text-xs text-[#EF4444]">
                  {resetForm.formState.errors.confirmPassword.message}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={resetForm.formState.isSubmitting}
              className="w-full border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/90 disabled:opacity-50"
            >
              {resetForm.formState.isSubmitting ? "Updating Password..." : "Verify OTP & Reset Password"}
            </button>
          </form>

          <div className="flex items-center justify-between border-t border-[#26313B] pt-4 text-xs text-[#94A3B8]">
            <button
              type="button"
              onClick={() => {
                setSentEmail(null);
                resetForm.reset();
              }}
              className="hover:text-[#E8EDF2]"
            >
              Change Email
            </button>
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || resending}
              className="font-mono text-[#3DDC97] hover:underline disabled:text-[#94A3B8] disabled:no-underline"
            >
              {cooldown > 0 ? `Resend in ${cooldown}s` : resending ? "Sending..." : "Resend OTP & Link"}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={emailForm.handleSubmit(onRequestRecovery)} className="space-y-4" noValidate>
          {notRegisteredEmail && (
            <div className="space-y-3 border border-[#EF4444]/60 bg-[#0B0F14] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#EF4444]">
                Email Not Registered
              </p>
              <p className="text-xs leading-relaxed text-[#E8EDF2]">
                No RATVIC account is registered for{" "}
                <span className="font-mono">{notRegisteredEmail}</span>. Only registered users can
                receive a password reset OTP and link.
              </p>
              <Link
                to={`/signup?email=${encodeURIComponent(notRegisteredEmail)}`}
                className="block border border-[#007A74] bg-[#007A74] px-4 py-2 text-center text-xs font-medium text-[#E8EDF2] hover:bg-[#007A74]/90"
              >
                Register This Email
              </Link>
            </div>
          )}

          <div>
            <label htmlFor="fp-email" className="block text-xs font-medium text-[#E8EDF2]">
              Registered Work Email
            </label>
            <input
              id="fp-email"
              type="email"
              {...emailForm.register("email")}
              className="mt-1.5 w-full border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-sm text-[#E8EDF2]"
            />
            {emailForm.formState.errors.email && (
              <p className="mt-1 text-xs text-[#EF4444]">
                {emailForm.formState.errors.email.message}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={emailForm.formState.isSubmitting}
            className="w-full border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2] hover:bg-[#007A74]/90 disabled:opacity-50"
          >
            {emailForm.formState.isSubmitting ? "Checking & Sending..." : "Send OTP & Reset Link"}
          </button>

          <p className="text-center text-xs text-[#94A3B8]">
            New to RATVIC?{" "}
            <Link to="/signup" className="text-[#3DDC97] hover:underline">
              Create an account
            </Link>{" "}
            ·{" "}
            <Link to="/login" className="text-[#3DDC97] hover:underline">
              Return to Sign In
            </Link>
          </p>
        </form>
      )}
    </AuthSplitLayout>
  );
}
