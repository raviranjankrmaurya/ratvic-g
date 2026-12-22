// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Monitor, Moon, Sun } from "lucide-react";
import { useSystemThemeSync, type ThemePreference } from "../theme";

const THEME_SEQUENCE: ThemePreference[] = ["system", "light", "dark"];

const THEME_META: Record<ThemePreference, { label: string; icon: typeof Monitor }> = {
  system: { label: "System", icon: Monitor },
  light: { label: "Light", icon: Sun },
  dark: { label: "Dark", icon: Moon },
};

/**
 * Single-button theme switcher cycling System -> Light -> Dark.
 */
export function ThemeSwitcher({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const { preference, setPreference } = useSystemThemeSync();
  const idx = THEME_SEQUENCE.indexOf(preference);
  const next = THEME_SEQUENCE[(idx + 1) % THEME_SEQUENCE.length];
  const current = THEME_META[preference] ?? THEME_META.system;
  const nextMeta = THEME_META[next];
  const Icon = current.icon;

  return (
    <button
      type="button"
      onClick={() => setPreference(next)}
      data-theme-pref={preference}
      aria-label={`Theme: ${current.label}. Switch to ${nextMeta.label} mode`}
      title={`Theme: ${current.label} (click for ${nextMeta.label})`}
      className={`inline-flex items-center justify-center gap-2 rounded bg-[#141A20] text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
        compact ? "h-10 w-10" : "min-h-[38px] px-3 py-1.5 text-xs font-medium"
      } ${className}`}
    >
      <Icon className="h-4 w-4 shrink-0 text-[#007A74]" strokeWidth={1.75} />
      {!compact && <span>{current.label}</span>}
    </button>
  );
}
