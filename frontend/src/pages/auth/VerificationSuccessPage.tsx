// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { CheckCircle2, ArrowRight } from "lucide-react";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { DASHBOARD_URL } from "../../lib/api";
import { useSeo } from "../../lib/seo";

export default function VerificationSuccessPage() {
  useSeo({
    title: "Email Verified",
    description: "Your RATVIC workspace email is verified and your authenticated session is active.",
    path: "/verification-success",
    noindex: true,
  });

  return (
    <AuthSplitLayout
      eyebrow="VERIFICATION COMPLETE"
      title="Your workspace email is verified"
      subtitle="Your HttpOnly session cookies are active. Complete onboarding or launch the operational dashboard."
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3 border border-[#22C55E]/40 bg-[#0B0F14] p-4">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#22C55E]" />
          <p className="text-sm text-[#E8EDF2]">
            Identity verified and recorded in PostgreSQL audit logs.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Link
            to="/onboarding"
            className="inline-flex items-center justify-center gap-2 border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2]"
          >
            Continue to Workspace Onboarding <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href={DASHBOARD_URL}
            className="border border-[#26313B] bg-[#0B0F14] px-4 py-2.5 text-center text-sm text-[#E8EDF2] hover:border-[#007A74]"
          >
            Skip directly to app.ratvic.in
          </a>
        </div>
      </div>
    </AuthSplitLayout>
  );
}
