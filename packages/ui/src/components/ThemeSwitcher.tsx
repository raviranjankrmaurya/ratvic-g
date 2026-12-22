// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { Moon, Sun } from "lucide-react";
import { useSystemThemeSync, type ThemePreference } from "../theme";

const THEME_META: Record<ThemePreference, { label: string; icon: typeof Sun }> = {
  light: { label: "Light", icon: Sun },
  dark: { label: "Dark", icon: Moon },
};

/**
 * Direct Light/Dark theme switcher button (no system option).
 */
export function ThemeSwitcher({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const { effectiveTheme, setPreference } = useSystemThemeSync();
  const next: ThemePreference = effectiveTheme === "dark" ? "light" : "dark";
  const current = THEME_META[effectiveTheme] ?? THEME_META.dark;
  const nextMeta = THEME_META[next];
  const Icon = current.icon;

  return (
    <button
      type="button"
      onClick={() => setPreference(next)}
      data-theme-pref={effectiveTheme}
      aria-label={`Theme: ${current.label}. Switch to ${nextMeta.label} mode`}
      title={`Theme: ${current.label} (switch to ${nextMeta.label})`}
      className={`inline-flex items-center justify-center gap-2 rounded-full border border-[#26313B] bg-[#141A20] text-[#E8EDF2] transition-colors hover:bg-[#1B232B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74] ${
        compact ? "h-10 w-10" : "min-h-[38px] px-3.5 py-1.5 text-xs font-medium"
      } ${className}`}
    >
      <Icon className="h-4 w-4 shrink-0 text-[#007A74]" strokeWidth={1.75} />
      {!compact && <span>{current.label}</span>}
    </button>
  );
}
