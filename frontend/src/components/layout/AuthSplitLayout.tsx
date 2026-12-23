// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ThemeSwitcher } from "../../../../packages/ui/src";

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
    <div className="relative flex min-h-[100dvh] items-center justify-center ratvic-portal-bg px-4 py-8 text-[#E8EDF2] sm:px-6">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeSwitcher compact />
      </div>

      <motion.main
        initial={{ opacity: 0.3, y: 12, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[460px] rounded-3xl ratvic-glass-card p-6 sm:p-8"
      >
        <div className="flex items-center justify-between gap-3">
          <Link to="/" className="inline-flex items-center gap-2.5 text-[#E8EDF2]">
            <img
              src="/ratvic-logo-64.png"
              alt="RATVIC"
              width={30}
              height={30}
              className="h-7.5 w-7.5 rounded-xl object-contain"
            />
            <span className="text-sm font-semibold text-[#E8EDF2]">RATVIC</span>
          </Link>
          <span className="text-xs font-medium text-[#007A74]">{eyebrow}</span>
        </div>

        <div className="mt-5">
          <h1 className="text-2xl font-semibold text-[#E8EDF2]">{title}</h1>
          {subtitle && (
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{subtitle}</p>
          )}
        </div>

        <div className="mt-5">{children}</div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#26313B] pt-4 text-[11px] text-[#94A3B8]">
          <Link to="/" className="transition-colors hover:text-[#E8EDF2]">
            &larr; ratvic.in
          </Link>
          <div className="flex items-center gap-3.5">
            <Link to="/legal/terms" className="transition-colors hover:text-[#E8EDF2]">
              Terms
            </Link>
            <Link to="/legal/privacy-policy" className="transition-colors hover:text-[#E8EDF2]">
              Privacy
            </Link>
            <Link to="/contact" className="transition-colors hover:text-[#E8EDF2]">
              Support
            </Link>
          </div>
        </div>
      </motion.main>
    </div>
  );
}
