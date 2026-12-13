import React from "react";
import {
  Bot,
  Briefcase,
  Building2,
  Code2,
  Cpu,
  FileSpreadsheet,
  GitBranch,
  Landmark,
  Layers,
  Lock,
  Scale,
  ShieldCheck,
  Ship,
  Truck,
  Workflow,
} from "lucide-react";

export type Ratvic3DIconVariant =
  | "agents"
  | "automation"
  | "integration"
  | "documents"
  | "engineering"
  | "governance"
  | "reconciliation"
  | "manufacturing"
  | "supply"
  | "finance"
  | "logistics"
  | "services"
  | "security"
  | "analytics"
  | "default";

const ICON_MAP: Record<Ratvic3DIconVariant, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  agents: Bot,
  automation: Workflow,
  integration: GitBranch,
  documents: FileSpreadsheet,
  engineering: Code2,
  governance: ShieldCheck,
  reconciliation: Scale,
  manufacturing: Cpu,
  supply: Ship,
  finance: Landmark,
  logistics: Truck,
  services: Briefcase,
  security: Lock,
  analytics: Building2,
  default: Layers,
};

export function infer3DVariant(hint?: string): Ratvic3DIconVariant {
  const key = (hint || "").toLowerCase();
  if (key.includes("agent") || key.includes("artificial")) return "agents";
  if (key.includes("reconcil") || key.includes("match")) return "reconciliation";
  if (key.includes("document") || key.includes("invoice") || key.includes("extr")) return "documents";
  if (key.includes("integrat") || key.includes("erp") || key.includes("api")) return "integration";
  if (key.includes("govern") || key.includes("policy") || key.includes("approv")) return "governance";
  if (key.includes("secur") || key.includes("auth") || key.includes("audit")) return "security";
  if (key.includes("manufactur")) return "manufacturing";
  if (key.includes("export") || key.includes("supply")) return "supply";
  if (key.includes("financ")) return "finance";
  if (key.includes("logistic") || key.includes("freight")) return "logistics";
  if (key.includes("professional") || key.includes("sow")) return "services";
  if (key.includes("engineer") || key.includes("software") || key.includes("stack")) return "engineering";
  if (key.includes("process") || key.includes("automat") || key.includes("workflow")) return "automation";
  return "default";
}

/**
 * Multi-layered isometric 2.5D extruded badge representing component domain functionality.
 */
export function Icon3DBadge({
  variant = "default",
  hint,
  size = "md",
  className = "",
}: {
  variant?: Ratvic3DIconVariant;
  hint?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const resolved = hint && variant === "default" ? infer3DVariant(hint) : variant;
  const Icon = ICON_MAP[resolved] || Layers;
  const boxSize = size === "sm" ? "h-8 w-8" : "h-10 w-10";
  const iconSize = size === "sm" ? "h-4 w-4" : "h-[18px] w-[18px]";

  return (
    <span
      aria-hidden="true"
      className={`ratvic-icon-3d relative inline-flex shrink-0 items-center justify-center ${boxSize} ${className}`}
    >
      {/* Isometric 3D extruded shadow plate */}
      <span
        className="absolute inset-0 translate-x-[3px] translate-y-[3px] rounded-xl border border-[#007A74]/35 bg-[#007A74]/20 transition-transform duration-300 group-hover:translate-x-[4px] group-hover:translate-y-[4px]"
      />
      {/* Isometric wireframe grid facet */}
      <svg
        viewBox="0 0 40 40"
        className="pointer-events-none absolute inset-0 h-full w-full"
        fill="none"
      >
        <defs>
          <linearGradient id={`ratvic-cube-${resolved}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3DDC97" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#007A74" stopOpacity="0.16" />
          </linearGradient>
        </defs>
        <rect
          x="2"
          y="2"
          width="36"
          height="36"
          rx="10"
          fill={`url(#ratvic-cube-${resolved})`}
          stroke="#24B6A6"
          strokeOpacity="0.45"
          strokeWidth="1"
        />
        <path d="M8 2L32 2" stroke="#3DDC97" strokeOpacity="0.65" strokeWidth="1" />
      </svg>
      <Icon
        className={`relative z-10 text-[#3DDC97] transition-transform duration-300 group-hover:scale-110 ${iconSize}`}
        strokeWidth={1.75}
      />
    </span>
  );
}
