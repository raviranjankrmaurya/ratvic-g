import { Link } from "react-router-dom";
import { Icon3DBadge } from "../../../../packages/ui/src";

const ARCH_SPECS = [
  {
    variant: "security" as const,
    title: "HttpOnly Cookie Sessions",
    detail: "15m JWTs with rotating refresh tokens.",
  },
  {
    variant: "governance" as const,
    title: "6-Digit OTP & BCrypt(12)",
    detail: "SHA-256 OTP codes & strict domain guard.",
  },
  {
    variant: "reconciliation" as const,
    title: "Deterministic Rust Audit",
    detail: "Fixed-point verification & SHA-256 logs.",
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
    <div className="hairline-grid flex min-h-[100dvh] items-center justify-center bg-[#0B0F14] px-3 py-5 text-[#E8EDF2] sm:px-6">
      <div className="ratvic-glass-card w-full max-w-[820px] overflow-hidden rounded-2xl border border-[#26313B] bg-[#141A20] shadow-2xl lg:grid lg:grid-cols-12">
        {/* Left: Compact Architecture & Security Specs */}
        <aside className="hidden border-r border-[#26313B] bg-[#141A20]/90 p-6 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <div>
            <Link to="/" className="inline-flex min-h-[40px] items-center gap-2 text-[#E8EDF2]">
              <img
                src="/ratvic-logo-64.png"
                alt="RATVIC"
                width={24}
                height={24}
                className="h-6 w-6 rounded-md object-contain"
              />
              <span className="text-xs font-semibold tracking-[0.16em]">RATVIC</span>
            </Link>

            <p className="mt-6 font-mono text-[10px] uppercase tracking-[0.16em] text-[#3DDC97]">
              CONTROL PLANE SECURITY
            </p>
            <h2 className="mt-1.5 text-lg font-semibold leading-snug text-[#E8EDF2]">
              Governed AI Operations
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
              Enterprise workspace &amp; verification access at app.ratvic.in.
            </p>

            <div className="mt-5 space-y-2.5">
              {ARCH_SPECS.map((spec) => (
                <div
                  key={spec.title}
                  className="ratvic-card-3d group flex items-center gap-3 rounded-xl border border-[#26313B] bg-[#0B0F14]/80 p-3"
                >
                  <Icon3DBadge variant={spec.variant} size="sm" />
                  <div className="min-w-0">
                    <h3 className="text-xs font-medium text-[#E8EDF2]">{spec.title}</h3>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#94A3B8]">{spec.detail}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 border-t border-[#26313B] pt-4 font-mono text-[10px] text-[#94A3B8]">
            Zero localStorage tokens · PostgreSQL audit log
          </div>
        </aside>

        {/* Right: Minimized Focused Window */}
        <main className="flex flex-col justify-center bg-[#0B0F14]/70 p-5 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <Link to="/" className="inline-flex min-h-[40px] items-center gap-2 text-[#E8EDF2]">
              <img
                src="/ratvic-logo-64.png"
                alt="RATVIC"
                width={24}
                height={24}
                className="h-6 w-6 rounded-md object-contain"
              />
              <span className="text-xs font-semibold tracking-[0.16em]">RATVIC</span>
            </Link>
            <Link to="/" className="font-mono text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]">
              ratvic.in
            </Link>
          </div>

          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#3DDC97]">{eyebrow}</p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#E8EDF2]">{title}</h1>
          <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{subtitle}</p>

          <div className="mt-4">{children}</div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#26313B] pt-3 text-[11px] text-[#94A3B8]">
            <Link to="/" className="hover:text-[#E8EDF2]">
              Return to ratvic.in
            </Link>
            <div className="flex items-center gap-3">
              <Link to="/legal/terms" className="hover:text-[#E8EDF2]">
                Terms
              </Link>
              <Link to="/legal/privacy-policy" className="hover:text-[#E8EDF2]">
                Privacy
              </Link>
              <Link to="/contact" className="hover:text-[#E8EDF2]">
                Support
              </Link>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
