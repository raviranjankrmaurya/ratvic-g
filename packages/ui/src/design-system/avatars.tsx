// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import React, { useEffect, useState } from "react";
import {
  Briefcase,
  Building2,
  Cpu,
  Factory,
  GitBranch,
  Globe2,
  Layers,
  ShieldCheck,
} from "lucide-react";

export type AvatarCategory =
  | "Professional Male"
  | "Professional Female"
  | "Neutral"
  | "Geometric"
  | "Initials";

export interface PresetAvatarSpec {
  id: string;
  key: string;
  label: string;
  category: AvatarCategory;
  bg: string;
  accent: string;
  skin?: string;
  hair?: string;
  suit?: string;
  variant: "person" | "neutral" | "geometric" | "initials";
  hairStyle?: "short" | "side" | "bob" | "bun" | "waves" | "curly" | "cap" | "none";
}

export const PRESET_AVATARS: PresetAvatarSpec[] = [
  // 4 Professional Male
  {
    id: "pro-male-1",
    key: "preset:pro-male-1",
    label: "Executive Navy",
    category: "Professional Male",
    bg: "#13293D",
    accent: "#3DDC97",
    skin: "#E2B49A",
    hair: "#1E293B",
    suit: "#0F172A",
    variant: "person",
    hairStyle: "short",
  },
  {
    id: "pro-male-2",
    key: "preset:pro-male-2",
    label: "Architect Teal",
    category: "Professional Male",
    bg: "#0D3B38",
    accent: "#2DD4BF",
    skin: "#C68B6B",
    hair: "#18181B",
    suit: "#1E293B",
    variant: "person",
    hairStyle: "side",
  },
  {
    id: "pro-male-3",
    key: "preset:pro-male-3",
    label: "Operations Lead",
    category: "Professional Male",
    bg: "#1E293B",
    accent: "#60A5FA",
    skin: "#F1C7B0",
    hair: "#475569",
    suit: "#0F172A",
    variant: "person",
    hairStyle: "short",
  },
  {
    id: "pro-male-4",
    key: "preset:pro-male-4",
    label: "Controller Slate",
    category: "Professional Male",
    bg: "#1F2937",
    accent: "#3DDC97",
    skin: "#9C6B4E",
    hair: "#111827",
    suit: "#111827",
    variant: "person",
    hairStyle: "curly",
  },

  // 4 Professional Female
  {
    id: "pro-female-1",
    key: "preset:pro-female-1",
    label: "Director Emerald",
    category: "Professional Female",
    bg: "#0F3433",
    accent: "#3DDC97",
    skin: "#E5B79C",
    hair: "#1E1B18",
    suit: "#13293D",
    variant: "person",
    hairStyle: "bob",
  },
  {
    id: "pro-female-2",
    key: "preset:pro-female-2",
    label: "Finance Lead",
    category: "Professional Female",
    bg: "#1E2538",
    accent: "#818CF8",
    skin: "#C98E6E",
    hair: "#271C19",
    suit: "#1E293B",
    variant: "person",
    hairStyle: "bun",
  },
  {
    id: "pro-female-3",
    key: "preset:pro-female-3",
    label: "Procurement Partner",
    category: "Professional Female",
    bg: "#16302B",
    accent: "#34D399",
    skin: "#F0C8B3",
    hair: "#5C3A21",
    suit: "#0F172A",
    variant: "person",
    hairStyle: "waves",
  },
  {
    id: "pro-female-4",
    key: "preset:pro-female-4",
    label: "Audit Principal",
    category: "Professional Female",
    bg: "#232936",
    accent: "#2DD4BF",
    skin: "#9A674A",
    hair: "#141414",
    suit: "#0B0F14",
    variant: "person",
    hairStyle: "bob",
  },

  // 3 Neutral Illustrated
  {
    id: "neutral-1",
    key: "preset:neutral-1",
    label: "Operator Emblem",
    category: "Neutral",
    bg: "#0E2D2F",
    accent: "#3DDC97",
    variant: "neutral",
  },
  {
    id: "neutral-2",
    key: "preset:neutral-2",
    label: "Verifier Studio",
    category: "Neutral",
    bg: "#182433",
    accent: "#38BDF8",
    variant: "neutral",
  },
  {
    id: "neutral-3",
    key: "preset:neutral-3",
    label: "Ledger Core",
    category: "Neutral",
    bg: "#1F262E",
    accent: "#A7F3D0",
    variant: "neutral",
  },

  // 4 Abstract Geometric
  {
    id: "geo-1",
    key: "preset:geo-1",
    label: "Prism Matrix",
    category: "Geometric",
    bg: "#0B192C",
    accent: "#3DDC97",
    variant: "geometric",
  },
  {
    id: "geo-2",
    key: "preset:geo-2",
    label: "Hex Lattice",
    category: "Geometric",
    bg: "#0A2E2A",
    accent: "#2DD4BF",
    variant: "geometric",
  },
  {
    id: "geo-3",
    key: "preset:geo-3",
    label: "Delta Orbit",
    category: "Geometric",
    bg: "#1E1B3A",
    accent: "#60A5FA",
    variant: "geometric",
  },
  {
    id: "geo-4",
    key: "preset:geo-4",
    label: "Vector Node",
    category: "Geometric",
    bg: "#14212B",
    accent: "#34D399",
    variant: "geometric",
  },

  // 3 Minimal Initials
  {
    id: "initials-teal",
    key: "preset:initials-teal",
    label: "Initials · Teal",
    category: "Initials",
    bg: "#007A74",
    accent: "#E8EDF2",
    variant: "initials",
  },
  {
    id: "initials-emerald",
    key: "preset:initials-emerald",
    label: "Initials · Emerald",
    category: "Initials",
    bg: "#064E3B",
    accent: "#3DDC97",
    variant: "initials",
  },
  {
    id: "initials-slate",
    key: "preset:initials-slate",
    label: "Initials · Slate",
    category: "Initials",
    bg: "#1E293B",
    accent: "#E8EDF2",
    variant: "initials",
  },
];

export const ORG_ICON_OPTIONS: Array<{ id: string; label: string }> = [
  { id: "building", label: "Enterprise HQ" },
  { id: "factory", label: "Manufacturing" },
  { id: "shield", label: "Governed Ops" },
  { id: "cpu", label: "Automation Core" },
  { id: "globe", label: "Supply Chain" },
  { id: "layers", label: "Finance Ops" },
  { id: "briefcase", label: "Advisory" },
  { id: "workflow", label: "Reconciliation" },
];

export function getInitialsText(fullName?: string | null): string {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function PresetAvatarSvg({
  spec,
  fullName,
  className = "h-10 w-10",
}: {
  spec: PresetAvatarSpec;
  fullName?: string | null;
  className?: string;
}) {
  if (spec.variant === "initials") {
    return (
      <svg viewBox="0 0 64 64" className={`${className} rounded-full`} aria-hidden="true">
        <rect width="64" height="64" rx="32" fill={spec.bg} />
        <text
          x="32"
          y="37"
          textAnchor="middle"
          fill={spec.accent}
          fontSize="22"
          fontWeight="600"
          fontFamily="sans-serif"
        >
          {getInitialsText(fullName)}
        </text>
      </svg>
    );
  }

  if (spec.variant === "geometric") {
    return (
      <svg viewBox="0 0 64 64" className={`${className} rounded-full`} aria-hidden="true">
        <rect width="64" height="64" rx="32" fill={spec.bg} />
        {spec.id === "geo-1" && (
          <>
            <polygon points="32,12 52,46 12,46" fill="none" stroke={spec.accent} strokeWidth="3.5" />
            <circle cx="32" cy="34" r="6" fill={spec.accent} />
          </>
        )}
        {spec.id === "geo-2" && (
          <>
            <polygon points="32,11 49,21 49,43 32,53 15,43 15,21" fill="none" stroke={spec.accent} strokeWidth="3" />
            <circle cx="32" cy="32" r="7" fill={spec.accent} opacity="0.9" />
          </>
        )}
        {spec.id === "geo-3" && (
          <>
            <circle cx="32" cy="32" r="18" fill="none" stroke={spec.accent} strokeWidth="3" strokeDasharray="8 5" />
            <rect x="24" y="24" width="16" height="16" rx="4" fill={spec.accent} />
          </>
        )}
        {spec.id === "geo-4" && (
          <>
            <path d="M18 38 L32 16 L46 38 Z" fill={spec.accent} opacity="0.25" />
            <path d="M18 28 L32 48 L46 28" fill="none" stroke={spec.accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="32" cy="28" r="4" fill="#F8FAFC" />
          </>
        )}
      </svg>
    );
  }

  if (spec.variant === "neutral") {
    return (
      <svg viewBox="0 0 64 64" className={`${className} rounded-full`} aria-hidden="true">
        <rect width="64" height="64" rx="32" fill={spec.bg} />
        <circle cx="32" cy="24" r="10" fill={spec.accent} opacity="0.9" />
        <path d="M16 52 C16 40 23 36 32 36 C41 36 48 40 48 52" fill={spec.accent} opacity="0.7" />
        {spec.id === "neutral-2" && (
          <circle cx="32" cy="32" r="24" fill="none" stroke={spec.accent} strokeWidth="2" opacity="0.5" />
        )}
      </svg>
    );
  }

  // Professional Male / Female stylized portraits
  const skin = spec.skin || "#E2B49A";
  const hair = spec.hair || "#1E293B";
  const suit = spec.suit || "#0F172A";
  return (
    <svg viewBox="0 0 64 64" className={`${className} rounded-full`} aria-hidden="true">
      <rect width="64" height="64" rx="32" fill={spec.bg} />
      {/* Shoulders & Suit */}
      <path d="M11 64 C13 47 21 43 32 43 C43 43 51 47 53 64 Z" fill={suit} />
      <path d="M26 44 L32 54 L38 44" fill="#F8FAFC" opacity="0.9" />
      <path d="M30 47 L32 56 L34 47 Z" fill={spec.accent} />
      {/* Back hair for bob / waves / bun */}
      {(spec.hairStyle === "bob" || spec.hairStyle === "waves") && (
        <path d="M18 27 C18 14 46 14 46 27 L47 41 C41 43 23 43 17 41 Z" fill={hair} />
      )}
      {spec.hairStyle === "bun" && <circle cx="32" cy="12" r="7" fill={hair} />}
      {/* Neck & Face */}
      <rect x="28" y="36" width="8" height="9" rx="3" fill={skin} />
      <ellipse cx="32" cy="27" rx="11" ry="12" fill={skin} />
      {/* Hair front */}
      {spec.hairStyle === "short" && (
        <path d="M21 25 C21 15 43 15 43 25 C40 20 24 20 21 25 Z" fill={hair} />
      )}
      {spec.hairStyle === "side" && (
        <path d="M20 26 C21 14 44 14 44 25 C37 18 25 20 20 26 Z" fill={hair} />
      )}
      {spec.hairStyle === "curly" && (
        <path d="M19 25 C19 14 45 14 45 25 C42 21 38 19 32 19 C26 19 22 21 19 25 Z" fill={hair} />
      )}
      {(spec.hairStyle === "bob" || spec.hairStyle === "waves" || spec.hairStyle === "bun") && (
        <path d="M21 26 C22 15 42 15 43 26 C37 19 27 19 21 26 Z" fill={hair} />
      )}
      {/* Subtle eyes */}
      <circle cx="28" cy="27.5" r="1.4" fill="#0F172A" />
      <circle cx="36" cy="27.5" r="1.4" fill="#0F172A" />
      <path d="M28.5 32.5 Q32 34.5 35.5 32.5" fill="none" stroke="#9A5B47" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function UserAvatarDisplay({
  fullName,
  avatarUrl,
  sizeClass = "h-9 w-9 text-xs",
}: {
  fullName: string;
  avatarUrl?: string | null;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  if (avatarUrl && avatarUrl.startsWith("preset:")) {
    const preset = PRESET_AVATARS.find((p) => p.key === avatarUrl);
    if (preset) {
      return <PresetAvatarSvg spec={preset} fullName={fullName} className={`${sizeClass} shrink-0`} />;
    }
  }

  const safeImgUrl =
    avatarUrl && (avatarUrl.startsWith("https://") || avatarUrl.startsWith("/api/v1/auth/avatar/"))
      ? avatarUrl
      : null;

  if (safeImgUrl && !imgFailed) {
    return (
      <img
        src={safeImgUrl}
        alt={`${fullName} profile photo`}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-[#26313B] object-cover`}
      />
    );
  }

  return (
    <span
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-[#007A74] font-semibold text-white`}
    >
      {getInitialsText(fullName)}
    </span>
  );
}

export function OrgIconGlyph({ iconId, className = "h-4 w-4" }: { iconId?: string | null; className?: string }) {
  switch (iconId) {
    case "factory":
      return <Factory className={className} />;
    case "shield":
      return <ShieldCheck className={className} />;
    case "cpu":
      return <Cpu className={className} />;
    case "globe":
      return <Globe2 className={className} />;
    case "layers":
      return <Layers className={className} />;
    case "briefcase":
      return <Briefcase className={className} />;
    case "workflow":
      return <GitBranch className={className} />;
    default:
      return <Building2 className={className} />;
  }
}

export function OrgBrandDisplay({
  name,
  logoUrl,
  logoIcon,
  sizeClass = "h-7 w-7 text-[10px]",
}: {
  name: string;
  logoUrl?: string | null;
  logoIcon?: string | null;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [logoUrl]);

  const safeLogoUrl =
    logoUrl && (logoUrl.startsWith("https://") || logoUrl.startsWith("/api/v1/app/organization/"))
      ? logoUrl
      : null;

  if (safeLogoUrl && !imgFailed) {
    return (
      <img
        src={safeLogoUrl}
        alt={`${name} logo`}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-[#26313B] object-cover`}
      />
    );
  }

  if (logoIcon) {
    return (
      <span
        className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full border border-[#007A74]/30 bg-[#007A74]/15 text-[#007A74]`}
      >
        <OrgIconGlyph iconId={logoIcon} className="h-3.5 w-3.5" />
      </span>
    );
  }

  const parts = (name || "ORG").trim().split(/\s+/).filter(Boolean);
  const initials = parts.length === 1 ? parts[0].slice(0, 2).toUpperCase() : ((parts[0]?.[0] || "O") + (parts[1]?.[0] || "G")).toUpperCase();
  return (
    <span
      className={`flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-[#007A74]/20 font-mono font-semibold text-[#007A74]`}
    >
      {initials}
    </span>
  );
}
