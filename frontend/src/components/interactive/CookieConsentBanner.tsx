// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck } from "lucide-react";
import {
  acceptAnalyticsConsent,
  declineAnalyticsConsent,
  readConsentChoice,
} from "../../lib/analytics";

export const OPEN_CONSENT_EVENT = "ratvic:open-cookie-consent";

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (readConsentChoice() === null) {
      setVisible(true);
    }
    const onReopen = () => setVisible(true);
    window.addEventListener(OPEN_CONSENT_EVENT, onReopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, onReopen);
  }, []);

  if (!visible) return null;

  return (
    <aside
      aria-label="Cookie and Privacy Preferences"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-4xl rounded-xl border border-[#26313B] bg-[#141A20]/95 p-4 shadow-2xl backdrop-blur-xl sm:inset-x-6 sm:bottom-5 sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#3DDC97]" aria-hidden="true" />
          <div className="text-xs leading-relaxed text-[#94A3B8]">
            <p className="font-medium text-[#E8EDF2]">Cookie &amp; Privacy Controls</p>
            <p className="mt-1">
              We use strictly necessary <code className="text-[#3DDC97]">HttpOnly</code> cookies for workspace
              authentication and theme preferences, plus optional privacy-respecting analytics. See our{" "}
              <Link to="/legal/privacy-policy" className="text-[#3DDC97] underline hover:opacity-80">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link to="/legal/cookie-policy" className="text-[#3DDC97] underline hover:opacity-80">
                Cookie Policy
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              declineAnalyticsConsent();
              setVisible(false);
            }}
            className="min-h-[40px] rounded-md border border-[#26313B] bg-[#0B0F14] px-3.5 py-2 text-xs font-medium text-[#E8EDF2] transition-colors hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
          >
            Essential Only
          </button>
          <button
            type="button"
            onClick={() => {
              acceptAnalyticsConsent();
              setVisible(false);
            }}
            className="min-h-[40px] rounded-md border border-[#007A74] bg-[#007A74] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#006863] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97]"
          >
            Accept Analytics
          </button>
        </div>
      </div>
    </aside>
  );
}
