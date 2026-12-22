// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";

const ARCH_SPECS = [
  {
    title: "HttpOnly Cookie Sessions",
    detail: "15m JWTs with rotating refresh tokens.",
  },
  {
    title: "6-Digit OTP & BCrypt(12)",
    detail: "SHA-256 OTP codes & strict domain guard.",
  },
  {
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
    <div className="flex min-h-[100dvh] items-center justify-center bg-[#0B0F14] px-3 py-5 text-[#E8EDF2] sm:px-6">
      <div className="w-full max-w-[820px] overflow-hidden rounded-md bg-[#141A20] shadow-lg lg:grid lg:grid-cols-12">
        {/* Left: Compact Architecture & Security Specs */}
        <aside className="hidden bg-[#141A20] p-6 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
          <div>
            <Link to="/" className="inline-flex min-h-[40px] items-center gap-2 text-[#E8EDF2]">
              <img
                src="/ratvic-logo-64.png"
                alt="RATVIC"
                width={24}
                height={24}
                className="h-6 w-6 rounded object-contain"
              />
              <span className="text-xs font-semibold">RATVIC</span>
            </Link>

            <h2 className="mt-6 text-lg font-semibold leading-snug text-[#E8EDF2]">
              Governed AI Operations
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8]">
              Enterprise workspace &amp; verification access at app.ratvic.in.
            </p>

            <div className="mt-6 space-y-3">
              {ARCH_SPECS.map((spec) => (
                <div
                  key={spec.title}
                  className="rounded bg-[#0B0F14] p-3.5"
                >
                  <h3 className="text-xs font-semibold text-[#E8EDF2]">{spec.title}</h3>
                  <p className="mt-1 text-xs leading-snug text-[#94A3B8]">{spec.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 text-xs text-[#94A3B8]">
            HttpOnly cookie sessions · PostgreSQL audit log
          </div>
        </aside>

        {/* Right: Focused Auth Panel */}
        <main className="flex flex-col justify-center bg-[#0B0F14] p-6 sm:p-8 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between lg:hidden">
            <Link to="/" className="inline-flex min-h-[40px] items-center gap-2 text-[#E8EDF2]">
              <img
                src="/ratvic-logo-64.png"
                alt="RATVIC"
                width={24}
                height={24}
                className="h-6 w-6 rounded object-contain"
              />
              <span className="text-xs font-semibold">RATVIC</span>
            </Link>
            <Link to="/" className="text-xs text-[#94A3B8] hover:text-[#E8EDF2]">
              ratvic.in
            </Link>
          </div>

          <p className="text-xs font-medium text-[#007A74]">{eyebrow}</p>
          <h1 className="mt-1 text-xl font-semibold text-[#E8EDF2]">{title}</h1>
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
