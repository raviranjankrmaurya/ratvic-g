// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { MotionConfig } from "framer-motion";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { CookieConsentBanner } from "../interactive/CookieConsentBanner";

export function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen flex-col bg-[#0B0F14] text-[#E8EDF2]">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:border focus:border-[#3DDC97] focus:bg-[#0B0F14] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-[#E8EDF2]"
        >
          Skip to main content
        </a>
        <Navbar />
        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          {children}
        </main>
        <Footer />
        <CookieConsentBanner />
      </div>
    </MotionConfig>
  );
}
