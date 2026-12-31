// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { GoogleIcon, LinkedInIcon, TotpChallengeForm } from "../../../../packages/ui/src";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { api, ApiError, DASHBOARD_URL } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useSeo } from "../../lib/seo";

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid work email"),
  password: z.string().min(1, "Enter your password"),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  useSeo({
    title: "Log in",
    description: "Log in to your RATVIC workspace using HttpOnly session cookies or corporate SSO.",
    path: "/login",
    noindex: true,
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isLoading: authLoading, setUser, logout } = useAuth();
  const { pushToast } = useToast();
  const [loginError, setLoginError] = useState<string | null>(null);
  const [mfaChallengeToken, setMfaChallengeToken] = useState<string | null>(null);
  const [oauthMfaPending, setOauthMfaPending] = useState(false);
  const [verifyingMfa, setVerifyingMfa] = useState(false);

  const mfaParam = searchParams.get("mfa");
  useEffect(() => {
    if (mfaParam !== "required") return;
    let active = true;
    void api
      .getMfaChallengeStatus()
      .then((res) => {
        if (!active) return;
        if (res.pending) {
          setOauthMfaPending(true);
          setLoginError(null);
        } else {
          setOauthMfaPending(false);
          setLoginError("Two-factor authentication session expired. Log in again.");
          navigate("/login", { replace: true });
        }
      })
      .catch(() => {
        if (!active) return;
        setOauthMfaPending(false);
      });
    return () => {
      active = false;
    };
  }, [mfaParam, navigate]);
  const [remediationState, setRemediationState] = useState<{
    currentEmail: string;
    password: string;
    newEmail: string;
    otpCode: string;
    otpSent: boolean;
    error: string | null;
    busy: boolean;
  } | null>(null);

  const resolveSafeRedirect = () => {
    const target = searchParams.get("redirect");
    if (!target) return null;
    if (target.startsWith("/") && !target.startsWith("//")) return target;
    try {
      const u = new URL(target);
      if (u.protocol === "https:" && (u.hostname === "ratvic.in" || u.hostname.endsWith(".ratvic.in"))) {
        return u.toString();
      }
    } catch {
      return null;
    }
    return null;
  };

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = async (values: LoginValues) => {
    setLoginError(null);
    const normalizedEmail = values.email.trim();
    try {
      const res = await api.login({ email: normalizedEmail, password: values.password });
      if (res.mfaRequired && res.challengeToken) {
        setMfaChallengeToken(res.challengeToken);
        pushToast({
          variant: "info",
          title: "Two-factor authentication",
          description: res.message,
        });
        return;
      }
      if (res.user) {
        setUser(res.user);
      }
      pushToast({ variant: "success", title: "Logged in", description: res.message });
      if (res.user && !res.user.onboardingCompleted) {
        navigate("/onboarding");
      } else {
        const redirectTarget = resolveSafeRedirect();
        if (redirectTarget?.startsWith("/")) {
          navigate(redirectTarget);
        } else {
          window.location.href = redirectTarget || DASHBOARD_URL;
        }
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === "DISPOSABLE_EMAIL_REMEDIATION_REQUIRED") {
        setRemediationState({
          currentEmail: normalizedEmail,
          password: values.password,
          newEmail: "",
          otpCode: "",
          otpSent: false,
          error: err.message,
          busy: false,
        });
        pushToast({
          variant: "warning",
          title: "Permanent email required",
          description: err.message,
        });
        return;
      }
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        pushToast({
          variant: "warning",
          title: "Verification required",
          description: err.message,
        });
        navigate(`/verify-email?email=${encodeURIComponent(normalizedEmail)}`);
        return;
      }
      const msg = err instanceof ApiError ? err.message : "Unable to log in.";
      setLoginError(msg);
      pushToast({ variant: "error", title: "Log in failed", description: msg });
    }
  };

  const handleTotpVerify = async (payload: { code?: string; recoveryCode?: string }) => {
    if (!mfaChallengeToken && !oauthMfaPending) return;
    setLoginError(null);
    setVerifyingMfa(true);
    try {
      const res = await api.verifyTotpLogin({
        challengeToken: mfaChallengeToken || undefined,
        code: payload.code,
        recoveryCode: payload.recoveryCode,
      });
      if (res.user) {
        setUser(res.user);
      }
      setMfaChallengeToken(null);
      setOauthMfaPending(false);
      pushToast({ variant: "success", title: "Logged in", description: res.message });
      if (res.user && !res.user.onboardingCompleted) {
        navigate("/onboarding");
      } else {
        const redirectTarget = resolveSafeRedirect();
        if (redirectTarget?.startsWith("/")) {
          navigate(redirectTarget);
        } else {
          window.location.href = redirectTarget || DASHBOARD_URL;
        }
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Two-factor verification failed.";
      setLoginError(msg);
      pushToast({ variant: "error", title: "Verification failed", description: msg });
    } finally {
      setVerifyingMfa(false);
    }
  };

  if (mfaChallengeToken || oauthMfaPending) {
    return (
      <AuthSplitLayout
        eyebrow="Security Check"
        title="Two-factor authentication"
        subtitle="Complete verification with your authenticator app or recovery code."
      >
        <TotpChallengeForm
          onVerify={handleTotpVerify}
          onCancel={() => {
            if (oauthMfaPending) {
              void api.cancelMfaChallenge().catch(() => undefined);
            }
            setMfaChallengeToken(null);
            setOauthMfaPending(false);
            setLoginError(null);
            if (mfaParam === "required") {
              navigate("/login", { replace: true });
            }
          }}
          busy={verifyingMfa}
          error={loginError}
        />
      </AuthSplitLayout>
    );
  }

  if (!authLoading && user) {
    return (
      <AuthSplitLayout
        eyebrow="ACTIVE SESSION"
        title={`Logged in as ${user.fullName}`}
        subtitle={`${user.email}${user.organizationName ? ` · ${user.organizationName}` : ""} (${user.role})`}
      >
        <div className="space-y-4">
          <div className="border border-[#26313B] bg-[#0B0F14] p-4 space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#3DDC97]">Verified Account</p>
            <p className="text-sm font-medium text-[#E8EDF2]">{user.fullName}</p>
            <p className="font-mono text-xs text-[#94A3B8]">{user.email}</p>
          </div>
          <a
            href={DASHBOARD_URL}
            className="flex min-h-[44px] items-center justify-center border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-[#007A74]/90"
          >
            Open Customer Dashboard
          </a>
          <Link
            to="/onboarding"
            className="block border border-[#26313B] bg-[#0B0F14] px-4 py-2.5 text-center text-xs font-medium text-[#E8EDF2] hover:border-[#007A74]"
          >
            Workspace Onboarding Settings
          </Link>
          <button
            type="button"
            onClick={() => void logout()}
            className="w-full border border-[#EF4444]/50 bg-[#0B0F14] px-4 py-2 text-xs font-medium text-[#EF4444] hover:bg-[#EF4444]/10"
          >
            Log Out
          </button>
        </div>
      </AuthSplitLayout>
    );
  }

  if (remediationState) {
    return (
      <AuthSplitLayout
        eyebrow="ACCOUNT EMAIL UPDATE"
        title="Replace disposable email address"
        subtitle="Update your account to a permanent email address and complete 6-digit OTP verification to restore access."
      >
        <div className="space-y-4">
          {remediationState.error && (
            <div
              role="alert"
              className="rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#F59E0B]"
            >
              {remediationState.error}
            </div>
          )}
          <div>
            <label htmlFor="rem-current" className="block text-xs font-medium text-[#94A3B8]">
              Current Account Email
            </label>
            <input
              id="rem-current"
              type="email"
              readOnly
              value={remediationState.currentEmail}
              className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-2 font-mono text-xs text-[#94A3B8]"
            />
          </div>
          <div>
            <label htmlFor="rem-new-email" className="block text-xs font-medium text-[#E8EDF2]">
              New Permanent Email <span className="text-[#EF4444]">*</span>
            </label>
            <input
              id="rem-new-email"
              type="email"
              disabled={remediationState.otpSent}
              value={remediationState.newEmail}
              onChange={(e) => setRemediationState({ ...remediationState, newEmail: e.target.value, error: null })}
              placeholder="name@company.com"
              className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none disabled:opacity-60"
            />
          </div>
          {remediationState.otpSent && (
            <div>
              <label htmlFor="rem-otp" className="block text-xs font-medium text-[#E8EDF2]">
                6-Digit Verification Code <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="rem-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={remediationState.otpCode}
                onChange={(e) => setRemediationState({ ...remediationState, otpCode: e.target.value, error: null })}
                placeholder="123456"
                className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 font-mono text-sm tracking-[0.2em] text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
              />
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            {!remediationState.otpSent ? (
              <button
                type="button"
                disabled={remediationState.busy || !remediationState.newEmail.trim()}
                onClick={async () => {
                  setRemediationState((prev) => (prev ? { ...prev, busy: true, error: null } : prev));
                  try {
                    const res = await api.requestDisposableEmailRemediation({
                      currentEmail: remediationState.currentEmail,
                      password: remediationState.password,
                      newEmail: remediationState.newEmail.trim(),
                    });
                    pushToast({ variant: "success", title: "Verification sent", description: res.message });
                    setRemediationState((prev) => (prev ? { ...prev, otpSent: true, busy: false, error: null } : prev));
                  } catch (err) {
                    const msg = err instanceof ApiError ? err.message : "Could not send verification code.";
                    setRemediationState((prev) => (prev ? { ...prev, busy: false, error: msg } : prev));
                  }
                }}
                className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-white hover:bg-[#007A74]/90 disabled:opacity-50"
              >
                {remediationState.busy ? "Sending Code..." : "Send Verification Code"}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={remediationState.busy || remediationState.otpCode.trim().length !== 6}
                  onClick={async () => {
                    setRemediationState((prev) => (prev ? { ...prev, busy: true, error: null } : prev));
                    try {
                      const res = await api.confirmDisposableEmailRemediation({
                        currentEmail: remediationState.currentEmail,
                        newEmail: remediationState.newEmail.trim(),
                        otpCode: remediationState.otpCode.trim(),
                      });
                      if (res.user) {
                        setUser(res.user);
                      }
                      pushToast({ variant: "success", title: "Email updated", description: res.message });
                      setRemediationState(null);
                      if (res.user && !res.user.onboardingCompleted) {
                        navigate("/onboarding");
                      } else {
                        window.location.href = resolveSafeRedirect() || DASHBOARD_URL;
                      }
                    } catch (err) {
                      const msg = err instanceof ApiError ? err.message : "Verification failed.";
                      setRemediationState((prev) => (prev ? { ...prev, busy: false, error: msg } : prev));
                    }
                  }}
                  className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-white hover:bg-[#007A74]/90 disabled:opacity-50"
                >
                  {remediationState.busy ? "Verifying..." : "Verify & Log in"}
                </button>
                <button
                  type="button"
                  disabled={remediationState.busy}
                  onClick={() =>
                    setRemediationState((prev) =>
                      prev ? { ...prev, otpSent: false, otpCode: "", error: null } : prev
                    )
                  }
                  className="min-h-[44px] rounded-lg border border-[#26313B] bg-[#0B0F14] px-3 py-2 text-xs font-medium text-[#3DDC97] hover:border-[#007A74]"
                >
                  Request New Code
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setRemediationState(null)}
              className="min-h-[44px] rounded-lg border border-[#26313B] bg-[#0B0F14] px-4 py-2 text-xs font-medium text-[#94A3B8] hover:text-[#E8EDF2]"
            >
              Back
            </button>
          </div>
        </div>
      </AuthSplitLayout>
    );
  }

  return (
    <AuthSplitLayout
      eyebrow="Workspace"
      title="Log in to RATVIC"
      subtitle="Use Google, LinkedIn, or your work email."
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
        <span className="font-mono text-[10px] text-[#94A3B8]">OR EMAIL</span>
        <div className="h-px flex-1 bg-[#26313B]" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5" noValidate>
        {loginError && (
          <div
            role="alert"
            className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#EF4444]"
          >
            {loginError}
          </div>
        )}
        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-[#E8EDF2]">
            Work Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            {...register("email")}
            className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2 text-sm text-[#E8EDF2] transition-colors focus:border-[#007A74] focus:outline-none"
          />
          {errors.email && <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-medium text-[#E8EDF2]">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs font-medium text-[#007A74] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            {...register("password")}
            className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#26313B] bg-[#0B0F14] px-3.5 py-2 text-sm text-[#E8EDF2] transition-colors focus:border-[#007A74] focus:outline-none"
          />
          {errors.password && (
            <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-[#94A3B8]">
          By logging in, you agree to RATVIC&apos;s{" "}
          <Link to="/legal/terms" className="font-medium text-[#007A74] hover:underline">
            Terms &amp; Conditions
          </Link>{" "}
          and{" "}
          <Link to="/legal/privacy-policy" className="font-medium text-[#007A74] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#007A74] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#006863] disabled:opacity-50"
        >
          {isSubmitting ? "Logging in..." : "Log in"}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-[#94A3B8]">
        New to RATVIC?{" "}
        <Link to="/signup" className="font-medium text-[#007A74] hover:underline">
          Create account
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
