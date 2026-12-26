// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { trackPublicEvent } from "../../lib/analytics";

/**
 * Renders an enterprise contact channel without exposing a plain-text email literal
 * in initial static HTML snapshots, while keeping human click/copy access effortless.
 */
export function ProtectedEmail({
  local,
  domain,
  className = "",
}: {
  local: string;
  domain: string;
  className?: string;
}) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const assemble = () => `${local}${String.fromCharCode(64)}${domain}`;

  const handleReveal = () => {
    setRevealed(true);
    trackPublicEvent("email_reveal", { channel: local });
  };

  const handleCopy = async () => {
    const addr = assemble();
    setRevealed(true);
    try {
      await navigator.clipboard?.writeText(addr);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted contexts; revealed link remains usable.
    }
  };

  if (!revealed) {
    return (
      <button
        type="button"
        onClick={handleReveal}
        className={`inline-flex min-h-[32px] items-center gap-1.5 font-mono text-xs text-[#3DDC97] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${className}`}
      >
        <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Reveal {local} address</span>
      </button>
    );
  }

  const address = assemble();
  return (
    <span className={`inline-flex flex-wrap items-center gap-2 font-mono text-xs ${className}`}>
      <a
        href={`mailto:${address}`}
        className="text-[#3DDC97] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]"
      >
        {address}
      </a>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={`Copy ${local} email address`}
        className="inline-flex min-h-[28px] items-center gap-1 rounded border border-[#26313B] bg-[#0B0F14] px-2 py-0.5 text-[11px] text-[#94A3B8] hover:text-[#E8EDF2]"
      >
        {copied ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
        <span>{copied ? "Copied" : "Copy"}</span>
      </button>
    </span>
  );
}
