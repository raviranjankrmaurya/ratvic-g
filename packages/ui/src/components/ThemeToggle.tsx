import { useCallback, useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";

export type ThemeMode = "system" | "light" | "dark";

const THEME_COOKIE = "ratvic_theme";
const VALID_MODES: ThemeMode[] = ["system", "light", "dark"];

function readStoredTheme(): ThemeMode {
  if (typeof document === "undefined") return "system";
  const match = document.cookie.match(/(?:^|;\s*)ratvic_theme=([^;]+)/);
  const raw = match ? decodeURIComponent(match[1]) : "system";
  return VALID_MODES.includes(raw as ThemeMode) ? (raw as ThemeMode) : "system";
}

function writeStoredTheme(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const host = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";
  const domainPart = host === "ratvic.in" || host.endsWith(".ratvic.in") ? "; domain=.ratvic.in" : "";
  document.cookie = `${THEME_COOKIE}=${encodeURIComponent(mode)}; path=/${domainPart}; max-age=31536000; SameSite=Lax`;
}

export function resolveEffectiveTheme(mode: ThemeMode): "light" | "dark" {
  if (mode === "light" || mode === "dark") return mode;
  if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  return "dark";
}

export function applyThemeToDocument(mode: ThemeMode) {
  if (typeof document === "undefined") return;
  const resolved = resolveEffectiveTheme(mode);
  const root = document.documentElement;
  root.classList.remove("light", "dark");
  root.classList.add(resolved);
  root.dataset.themeMode = mode;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", resolved === "dark" ? "#0B0F14" : "#F6F8FA");
  }
}

export function useTheme() {
  const [mode, setModeState] = useState<ThemeMode>(() => readStoredTheme());
  const [resolved, setResolved] = useState<"light" | "dark">(() =>
    resolveEffectiveTheme(readStoredTheme())
  );

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    writeStoredTheme(next);
    applyThemeToDocument(next);
    setResolved(resolveEffectiveTheme(next));
  }, []);

  useEffect(() => {
    applyThemeToDocument(mode);
    setResolved(resolveEffectiveTheme(mode));
    if (mode !== "system" || typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      applyThemeToDocument("system");
      setResolved(resolveEffectiveTheme("system"));
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [mode]);

  return { mode, resolved, setMode };
}

export function ThemeToggle({ variant = "cycle" }: { variant?: "cycle" | "segmented" }) {
  const { mode, resolved, setMode } = useTheme();

  const cycleOrder: ThemeMode[] = ["system", "light", "dark"];
  const nextMode = cycleOrder[(cycleOrder.indexOf(mode) + 1) % cycleOrder.length];

  if (variant === "segmented") {
    return (
      <div
        role="group"
        aria-label="Color theme mode"
        className="inline-flex items-center border border-[#26313B] bg-[#141A20] p-0.5"
      >
        {(
          [
            { id: "system", label: "System", Icon: Monitor },
            { id: "light", label: "Light", Icon: Sun },
            { id: "dark", label: "Dark", Icon: Moon },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            aria-pressed={mode === id}
            className={`inline-flex items-center gap-1 px-2 py-1 font-mono text-[11px] transition-colors ${
              mode === id
                ? "bg-[#007A74] text-[#E8EDF2]"
                : "text-[#94A3B8] hover:text-[#E8EDF2]"
            }`}
          >
            <Icon className="h-3 w-3" />
            <span>{label}</span>
          </button>
        ))}
      </div>
    );
  }

  const ActiveIcon = mode === "system" ? Monitor : resolved === "dark" ? Moon : Sun;
  const label = mode === "system" ? "System" : mode === "light" ? "Light" : "Dark";

  return (
    <button
      type="button"
      onClick={() => setMode(nextMode)}
      aria-label={`Theme: ${label}. Click to switch to ${nextMode}`}
      title={`Theme: ${label} (${resolved}). Click to switch to ${nextMode}`}
      className="inline-flex items-center gap-1.5 border border-[#26313B] bg-[#141A20] px-2.5 py-1.5 font-mono text-xs text-[#E8EDF2] hover:bg-[#1B232B]"
    >
      <ActiveIcon className="h-3.5 w-3.5 text-[#3DDC97]" />
      <span>{label}</span>
    </button>
  );
}
