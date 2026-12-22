// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";

export type ThemePreference = "system" | "light" | "dark";
export type EffectiveTheme = "light" | "dark";

const THEME_COOKIE_NAME = "ratvic_theme";
const THEME_EVENT = "ratvic-theme-change";

export function readThemePreference(): ThemePreference {
  if (typeof document === "undefined") return "system";
  const match = document.cookie.match(/(?:^|;\s*)ratvic_theme=([^;]+)/);
  const val = match?.[1]?.toLowerCase();
  if (val === "light" || val === "dark" || val === "system") {
    return val;
  }
  return "system";
}

export function resolveSystemTheme(): EffectiveTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function resolveEffectiveTheme(pref: ThemePreference): EffectiveTheme {
  return pref === "system" ? resolveSystemTheme() : pref;
}

export function applyThemePreference(pref: ThemePreference = readThemePreference()): EffectiveTheme {
  const effective = resolveEffectiveTheme(pref);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(effective);
    root.dataset.themePref = pref;
    root.style.colorScheme = effective;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", effective === "dark" ? "#111820" : "#F5F7FA");
    }
  }
  return effective;
}

export function writeThemePreference(pref: ThemePreference): EffectiveTheme {
  if (typeof document !== "undefined") {
    const isProdDomain =
      typeof window !== "undefined" &&
      (window.location.hostname === "ratvic.in" || window.location.hostname.endsWith(".ratvic.in"));
    const domainAttr = isProdDomain ? "; Domain=.ratvic.in; Secure" : "";
    document.cookie = `${THEME_COOKIE_NAME}=${pref}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}`;
  }
  const effective = applyThemePreference(pref);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { pref, effective } }));
  }
  return effective;
}

export function useSystemThemeSync(): {
  preference: ThemePreference;
  effectiveTheme: EffectiveTheme;
  setPreference: (next: ThemePreference) => void;
} {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => readThemePreference());
  const [effectiveTheme, setEffectiveTheme] = useState<EffectiveTheme>(() =>
    applyThemePreference(readThemePreference()),
  );

  useEffect(() => {
    const sync = () => {
      const currentPref = readThemePreference();
      setPreferenceState(currentPref);
      setEffectiveTheme(applyThemePreference(currentPref));
    };

    sync();

    const mq =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    if (mq) {
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", sync);
      } else if (typeof mq.addListener === "function") {
        mq.addListener(sync);
      }
    }

    window.addEventListener(THEME_EVENT, sync);

    return () => {
      if (mq) {
        if (typeof mq.removeEventListener === "function") {
          mq.removeEventListener("change", sync);
        } else if (typeof mq.removeListener === "function") {
          mq.removeListener(sync);
        }
      }
      window.removeEventListener(THEME_EVENT, sync);
    };
  }, []);

  const setPreference = (next: ThemePreference) => {
    setPreferenceState(next);
    setEffectiveTheme(writeThemePreference(next));
  };

  return { preference, effectiveTheme, setPreference };
}
