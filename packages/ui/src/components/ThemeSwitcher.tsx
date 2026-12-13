import { Monitor, Moon, Sun } from "lucide-react";
import { useSystemThemeSync, type ThemePreference } from "../theme";

const THEME_OPTIONS: { id: ThemePreference; label: string; icon: typeof Monitor }[] = [
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
  { id: "system", label: "System", icon: Monitor },
];

export function ThemeSwitcher({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const { preference, setPreference } = useSystemThemeSync();

  return (
    <div
      role="radiogroup"
      aria-label="Theme mode"
      className={`inline-flex items-center rounded-lg border border-[#26313B] bg-[#141A20]/80 p-0.5 ${className}`}
    >
      {THEME_OPTIONS.map((opt) => {
        const Icon = opt.icon;
        const active = preference === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${opt.label} theme`}
            title={`${opt.label} theme`}
            onClick={() => setPreference(opt.id)}
            className={`inline-flex items-center justify-center gap-1 rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3DDC97] ${
              compact ? "h-8 w-8" : "min-h-[34px] px-2.5 py-1 text-xs font-medium"
            } ${
              active
                ? "bg-[#007A74] text-white shadow-sm"
                : "text-[#94A3B8] hover:text-[#E8EDF2]"
            }`}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            {!compact && <span>{opt.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
