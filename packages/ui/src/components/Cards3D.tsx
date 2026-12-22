// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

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
  type LucideIcon,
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

const ICON_MAP: Record<Ratvic3DIconVariant, LucideIcon> = {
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
  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center text-[#007A74] ${className}`}
    >
      <Icon className={iconSize} strokeWidth={1.75} />
    </span>
  );
}
