// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

export type RatvicBrandVariant = "horizontal" | "monogram";

export function RatvicLogoMark({
  size = 32,
  className = "",
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <rect width="512" height="512" rx="116" fill="#0B0F14" />
      <rect x="8" y="8" width="496" height="496" rx="108" stroke="#26313B" strokeWidth="14" />
      <path
        d="M174 232L256 138L374 274"
        stroke="#F4F7FA"
        strokeWidth="46"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M138 238L256 374L336 282"
        stroke="#F4F7FA"
        strokeWidth="46"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M142 308L164 282" stroke="#F4F7FA" strokeWidth="34" strokeLinecap="round" />
      <path d="M348 228L370 202" stroke="#F4F7FA" strokeWidth="34" strokeLinecap="round" />
      <circle cx="256" cy="256" r="28" fill="#3DDC97" />
    </svg>
  );
}

/**
 * Canonical RATVIC brand lockup used across public site, customer workspace, admin console, and CRM.
 * Never falls back to a plain single-letter tile.
 */
export function RatvicBrand({
  variant = "horizontal",
  portalTag,
  size = "md",
  className = "",
}: {
  variant?: RatvicBrandVariant;
  portalTag?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const markSize = size === "sm" ? 28 : size === "lg" ? 36 : 32;
  const wordSize =
    size === "sm"
      ? "text-sm tracking-[0.06em]"
      : size === "lg"
        ? "text-lg tracking-[0.06em]"
        : "text-[15px] tracking-[0.06em]";

  if (variant === "monogram") {
    return (
      <span className={`inline-flex items-center justify-center ${className}`} aria-label="RATVIC">
        <RatvicLogoMark size={markSize} />
      </span>
    );
  }

  return (
    <span className={`inline-flex min-w-0 items-center gap-2.5 ${className}`}>
      <RatvicLogoMark size={markSize} />
      <span className="flex min-w-0 items-baseline gap-2">
        <span className={`font-heading font-semibold text-[#E8EDF2] ${wordSize}`}>RATVIC</span>
        {portalTag && (
          <span className="shrink-0 rounded-md border border-[#007A74]/30 bg-[#007A74]/12 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#007A74]">
            {portalTag}
          </span>
        )}
      </span>
    </span>
  );
}
