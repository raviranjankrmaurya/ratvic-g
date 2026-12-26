// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { trackPublicEvent } from "../../lib/analytics";
import { SITE_URL } from "../../lib/seo";

/**
 * Privacy-preserving share strip using native web-share intents (zero external SDKs/pixels).
 */
export function SocialShareBar({
  path,
  title,
}: {
  path: string;
  title: string;
}) {
  const [copied, setCopied] = useState(false);
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const shareUrl = `${SITE_URL}${cleanPath}`;
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedTitle = encodeURIComponent(title);

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText(shareUrl);
      setCopied(true);
      trackPublicEvent("share_click", { method: "copy_link", path: cleanPath });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored cleanly when clipboard permissions are restricted
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#94A3B8]">
        <Share2 className="h-3.5 w-3.5" aria-hidden="true" /> Share
      </span>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackPublicEvent("share_click", { method: "linkedin", path: cleanPath })}
        className="inline-flex min-h-[32px] items-center rounded border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs text-[#E8EDF2] hover:border-[#007A74]"
      >
        LinkedIn
      </a>
      <a
        href={`https://x.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => trackPublicEvent("share_click", { method: "x", path: cleanPath })}
        className="inline-flex min-h-[32px] items-center rounded border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs text-[#E8EDF2] hover:border-[#007A74]"
      >
        X
      </a>
      <button
        type="button"
        onClick={() => void handleCopy()}
        className="inline-flex min-h-[32px] items-center gap-1 rounded border border-[#26313B] bg-[#141A20] px-2.5 py-1 text-xs text-[#E8EDF2] hover:border-[#007A74]"
      >
        {copied ? <Check className="h-3 w-3 text-[#22C55E]" /> : <Copy className="h-3 w-3" />}
        <span>{copied ? "Link copied" : "Copy link"}</span>
      </button>
    </div>
  );
}
