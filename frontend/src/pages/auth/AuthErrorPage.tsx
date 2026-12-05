import { Link, useSearchParams } from "react-router-dom";
import { AlertCircle } from "lucide-react";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { useSeo } from "../../lib/seo";

export default function AuthErrorPage() {
  useSeo({
    title: "Authentication Error",
    description: "Authentication could not be completed.",
    path: "/auth-error",
    noindex: true,
  });

  const [params] = useSearchParams();
  const reason = params.get("reason") || "Authentication session could not be verified.";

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
          className="block border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-center text-sm font-medium text-[#E8EDF2]"
        >
          Return to Sign In
        </Link>
        <Link
          to="/contact"
          className="block border border-[#26313B] bg-[#0B0F14] px-4 py-2.5 text-center text-sm text-[#94A3B8] hover:text-[#E8EDF2]"
        >
          Contact Support
        </Link>
      </div>
    </AuthSplitLayout>
  );
}
