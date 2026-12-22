// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { useSeo } from "../../lib/seo";

const ERROR_MESSAGES: Record<string, string> = {
  oauth_session_expired: "Your sign-in session expired before completion. Please try signing in again.",
  invalid_oauth_state: "Security state validation failed. Please restart sign-in cleanly.",
  oauth_cancelled: "Authentication was cancelled at the identity provider.",
  redirect_uri_mismatch: "OAuth callback URL configuration mismatch. Contact operations@ratvic.in.",
  account_suspended: "This workspace account has been suspended. Contact operations@ratvic.in.",
  disposable_email_not_allowed: "We don't accept temporary or disposable email addresses. Please use a permanent email address to create your RATVIC account.",
  disposable_email_remediation_required: "This account uses a disposable email address. Sign in with your credentials or contact operations@ratvic.in to replace it with a permanent email.",
  email_not_verified: "Your identity provider account does not have a verified email address.",
  missing_email: "The identity provider did not return an email address required for workspace access.",
  invalid_oauth_token: "OAuth authentication token could not be verified.",
  oauth_failed: "Corporate SSO verification could not be completed. Please try again.",
};

export default function AuthErrorPage() {
  useSeo({
    title: "Authentication Error",
    description: "Authentication could not be completed.",
    path: "/auth-error",
    noindex: true,
  });

  const [params] = useSearchParams();
  const rawReason = params.get("reason") || "oauth_failed";
  const reason = ERROR_MESSAGES[rawReason] || rawReason;

  return (
    <AuthSplitLayout
      eyebrow="AUTHENTICATION ERROR"
      title="Unable to complete sign-in"
      subtitle="Corporate SSO or session verification returned an error."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 border border-[#EF4444]/40 bg-[#0B0F14] p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
          <p className="break-words font-mono text-xs leading-relaxed text-[#E8EDF2]">{reason}</p>
        </div>
        <Link
          to="/login"
          className="flex min-h-[44px] items-center justify-center border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-center text-sm font-medium text-white hover:bg-[#006863]"
        >
          Return to Sign In
        </Link>
        <Link
          to="/contact"
          className="flex min-h-[44px] items-center justify-center border border-[#26313B] bg-[#0B0F14] px-4 py-2.5 text-center text-sm text-[#94A3B8] hover:text-[#E8EDF2]"
        >
          Contact Support
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
