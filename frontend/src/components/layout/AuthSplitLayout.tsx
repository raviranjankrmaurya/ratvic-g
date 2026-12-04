import { Link } from "react-router-dom";
import { ShieldCheck, Lock, FileCode2 } from "lucide-react";
import { ThemeToggle } from "../../../../packages/ui/src";

const ARCH_SPECS = [
  {
    icon: Lock,
    title: "HttpOnly Cookie Sessions",
    detail: "15-minute access JWTs with rotating refresh token families and automatic reuse revocation.",
  },
  {
    icon: ShieldCheck,
    title: "6-Digit OTP & BCrypt(12)",
    detail: "SHA-256 hashed verification codes with 15-minute TTL, 5-attempt limit, and Argon/BCrypt password hashing.",
  },
  {
    icon: FileCode2,
    title: "Deterministic Rust Audit",
    detail: "PO and invoice arithmetic verified in fixed-point decimal Rust services with SHA-256 audit digests.",
  },
];

export function AuthSplitLayout({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#E8EDF2] lg:grid lg:grid-cols-12">
      {/* Left: Architecture & Security Specifications */}
      <aside className="hidden border-r border-[#26313B] bg-[#141A20] p-10 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="flex items-center justify-between gap-4">
            <Link to="/" className="inline-flex items-center gap-2.5 text-[#E8EDF2]">
              <img
                src="/ratvic-logo.png"
                alt="RATVIC"
                className="h-7 w-7 rounded-md object-contain"
              />
              <span className="text-sm font-semibold tracking-[0.14em]">RATVIC</span>
            </Link>
            <ThemeToggle />
          </div>

          <p className="mt-12 font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">
            CONTROL PLANE SECURITY
          </p>
          <h2 className="mt-3 text-2xl font-semibold leading-snug text-[#E8EDF2]">
            Governed AI Operations Infrastructure
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
            Build. Integrate. Automate. Govern. Access your organization workspace, onboarding
            configuration, and operational control plane at app.ratvic.in.
          </p>

          <div className="mt-10 space-y-4">
            {ARCH_SPECS.map((spec) => {
              const Icon = spec.icon;
              return (
                <div key={spec.title} className="border border-[#26313B] bg-[#0B0F14] p-4">
                  <div className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 text-[#3DDC97]" />
                    <h3 className="text-sm font-medium text-[#E8EDF2]">{spec.title}</h3>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">{spec.detail}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#26313B] pt-6 font-mono text-xs text-[#94A3B8]">
          ratvic.in • Zero localStorage tokens • PostgreSQL audit log
        </div>
      </aside>

      {/* Right: Focused Form */}
      <main className="flex min-h-screen flex-col justify-center px-4 py-12 sm:px-8 lg:col-span-7">
        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center justify-between gap-3 lg:hidden">
            <Link to="/" className="inline-flex items-center gap-2 text-[#E8EDF2]">
              <img
                src="/ratvic-logo.png"
                alt="RATVIC"
                className="h-7 w-7 rounded-md object-contain"
              />
              <span className="text-sm font-semibold tracking-[0.14em]">RATVIC</span>
            </Link>
            <ThemeToggle />
          </div>

          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#3DDC97]">{eyebrow}</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-[#E8EDF2]">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#94A3B8]">{subtitle}</p>

          <div className="mt-8 border border-[#26313B] bg-[#141A20] p-6 sm:p-8">{children}</div>

          <div className="mt-6 flex items-center justify-between text-xs text-[#94A3B8]">
            <Link to="/" className="hover:text-[#E8EDF2]">
              Return to ratvic.in
            </Link>
            <Link to="/contact" className="hover:text-[#E8EDF2]">
              Support
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
