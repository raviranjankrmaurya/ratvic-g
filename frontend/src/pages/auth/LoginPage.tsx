import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { AuthSplitLayout } from "../../components/layout/AuthSplitLayout";
import { api, ApiError, DASHBOARD_URL } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { useSeo } from "../../lib/seo";

const loginSchema = z.object({
  email: z.string().email("Enter a valid work email"),
  password: z.string().min(1, "Enter your password"),
});

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  useSeo({
    title: "Sign In",
    description: "Sign in to your RATVIC workspace using HttpOnly session cookies or corporate SSO.",
    path: "/login",
    noindex: true,
  });

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, isLoading: authLoading, setUser, logout } = useAuth();
  const { pushToast } = useToast();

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
    try {
      const res = await api.login(values);
      if (res.user) {
        setUser(res.user);
      }
      pushToast({ variant: "success", title: "Signed in", description: res.message });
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
      if (err instanceof ApiError && err.code === "EMAIL_NOT_VERIFIED") {
        pushToast({
          variant: "warning",
          title: "Verification required",
          description: err.message,
        });
        navigate(`/verify-email?email=${encodeURIComponent(values.email)}`);
        return;
      }
      const msg = err instanceof ApiError ? err.message : "Unable to sign in.";
      pushToast({ variant: "error", title: "Sign in failed", description: msg });
    }
  };

  if (!authLoading && user) {
    return (
      <AuthSplitLayout
        eyebrow="ACTIVE SESSION"
        title={`Signed in as ${user.fullName}`}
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

  return (
    <AuthSplitLayout
      eyebrow="WORKSPACE ACCESS"
      title="Sign in to RATVIC"
      subtitle="Authenticate using your work email or corporate OAuth provider."
    >
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <a
          href={api.getOAuthUrl("google")}
          className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74]"
        >
          Continue with Google
        </a>
        <a
          href={api.getOAuthUrl("linkedin")}
          className="flex min-h-[44px] items-center justify-center rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-center text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74]"
        >
          Continue with LinkedIn
        </a>
      </div>

      <div className="my-3.5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#26313B]" />
        <span className="font-mono text-[10px] text-[#94A3B8]">OR EMAIL</span>
        <div className="h-px flex-1 bg-[#26313B]" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate>
        <div>
          <label htmlFor="login-email" className="block text-xs font-medium text-[#E8EDF2]">
            Work Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            {...register("email")}
            className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
          />
          {errors.email && <p className="mt-1 text-xs text-[#EF4444]">{errors.email.message}</p>}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-medium text-[#E8EDF2]">
              Password
            </label>
            <Link to="/forgot-password" className="text-xs text-[#3DDC97] hover:underline">
              Forgot password?
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            {...register("password")}
            className="mt-1 w-full rounded-lg border border-[#26313B] bg-[#141A20] px-3 py-2 text-sm text-[#E8EDF2] focus:border-[#007A74] focus:outline-none"
          />
          {errors.password && (
            <p className="mt-1 text-xs text-[#EF4444]">{errors.password.message}</p>
          )}
        </div>

        <p className="text-[11px] leading-relaxed text-[#94A3B8]">
          By signing in, you agree to RATVIC&apos;s{" "}
          <Link to="/legal/terms" className="text-[#3DDC97] hover:underline">
            Terms &amp; Conditions
          </Link>{" "}
          and{" "}
          <Link to="/legal/privacy-policy" className="text-[#3DDC97] hover:underline">
            Privacy Policy
          </Link>
          .
        </p>

        <button
          type="submit"
          disabled={isSubmitting}
          className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-[#007A74] bg-[#007A74] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#007A74]/90 disabled:opacity-50"
        >
          {isSubmitting ? "Authenticating..." : "Sign In"}
        </button>
      </form>

      <p className="mt-3.5 text-center text-xs text-[#94A3B8]">
        Need a workspace account?{" "}
        <Link to="/signup" className="text-[#3DDC97] hover:underline">
          Create account
        </Link>
      </p>
    </AuthSplitLayout>
  );
}
