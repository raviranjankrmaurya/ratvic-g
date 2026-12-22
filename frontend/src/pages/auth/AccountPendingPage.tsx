// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link, useSearchParams } from "react-router-dom";
import { Clock } from "lucide-react";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { useSeo } from "../../lib/seo";

export default function AccountPendingPage() {
  useSeo({
    title: "Account Pending Verification",
    description: "Verify your email address to activate your RATVIC workspace session.",
    path: "/account-pending",
    noindex: true,
  });

  const [params] = useSearchParams();
  const email = params.get("email") || "";

  return (
    <AuthSplitLayout
      eyebrow="ACCOUNT STATUS"
      title="Verification pending"
      subtitle="Your workspace account requires email verification before accessing onboarding or app.ratvic.in."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 border border-[#F59E0B]/40 bg-[#0B0F14] p-4">
          <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
          <p className="text-sm leading-relaxed text-[#E8EDF2]">
            Check your inbox for the 6-digit OTP verification code{email ? ` sent to ${email}` : ""}.
          </p>
        </div>
        <Link
          to={email ? `/verify-email?email=${encodeURIComponent(email)}` : "/verify-email"}
          className="block border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-center text-sm font-medium text-[#E8EDF2]"
        >
          Enter 6-Digit Verification Code
        </Link>
        <Link
          to="/login"
          className="block border border-[#26313B] bg-[#0B0F14] px-4 py-2.5 text-center text-sm text-[#94A3B8] hover:text-[#E8EDF2]"
        >
          Back to Sign In
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
