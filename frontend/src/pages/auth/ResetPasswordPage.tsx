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
    token: z.string().min(10, "Reset token is required"),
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
    description: "Complete password recovery and revoke existing refresh token families.",
    path: "/reset-password",
  });

  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { token: searchParams.get("token") || "" },
  });

  const onSubmit = async (values: ResetValues) => {
    try {
      const res = await api.resetPassword({
        token: values.token,
        newPassword: values.newPassword,
      });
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
      subtitle="Completing a reset invalidates all active refresh token families across devices."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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
          className="w-full border border-[#007A74] bg-[#007A74] px-4 py-2.5 text-sm font-medium text-[#E8EDF2]"
        >
          {isSubmitting ? "Updating..." : "Update Password"}
        </button>

        <p className="text-center text-xs text-[#94A3B8]">
          <Link to="/login" className="text-[#3DDC97] hover:underline">
            Return to Sign In
          </Link>
        </p>
      </form>
    </AuthSplitLayout>
  );
}
