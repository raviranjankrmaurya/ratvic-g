// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useState } from "react";

export type ThemePreference = "light" | "dark";
export type EffectiveTheme = "light" | "dark";

const THEME_COOKIE_NAME = "ratvic_theme";
const THEME_EVENT = "ratvic-theme-change";

export function resolveSystemTheme(): EffectiveTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return "dark";
  }
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function readThemePreference(): ThemePreference {
  if (typeof document === "undefined") return "dark";
  const match = document.cookie.match(/(?:^|;\s*)ratvic_theme=([^;]+)/);
  const val = match?.[1]?.toLowerCase();
  if (val === "light" || val === "dark") {
    return val;
  }
  return resolveSystemTheme();
}

export function hasExplicitThemeCookie(): boolean {
  if (typeof document === "undefined") return false;
  const match = document.cookie.match(/(?:^|;\s*)ratvic_theme=([^;]+)/);
  const val = match?.[1]?.toLowerCase();
  return val === "light" || val === "dark";
}

export function resolveEffectiveTheme(pref: ThemePreference): EffectiveTheme {
  return pref === "light" ? "light" : "dark";
}

export function applyThemePreference(pref: ThemePreference = readThemePreference()): EffectiveTheme {
  const effective = resolveEffectiveTheme(pref);
  if (typeof document !== "undefined") {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(effective);
    root.dataset.themePref = effective;
    root.style.colorScheme = effective;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", effective === "dark" ? "#111820" : "#F5F7FA");
    }
  }
  return effective;
}

export function writeThemePreference(pref: ThemePreference): EffectiveTheme {
  const effective = resolveEffectiveTheme(pref);
  if (typeof document !== "undefined") {
    const isProdDomain =
      typeof window !== "undefined" &&
      (window.location.hostname === "ratvic.in" || window.location.hostname.endsWith(".ratvic.in"));
    const domainAttr = isProdDomain ? "; Domain=.ratvic.in; Secure" : "";
    document.cookie = `${THEME_COOKIE_NAME}=${effective}; Path=/; Max-Age=31536000; SameSite=Lax${domainAttr}`;
  }
  applyThemePreference(effective);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { pref: effective, effective } }));
  }
  return effective;
}

export function useSystemThemeSync(): {
  preference: ThemePreference;
  effectiveTheme: EffectiveTheme;
  setPreference: (next: ThemePreference) => void;
} {
  const [preference, setPreferenceState] = useState<ThemePreference>(() => readThemePreference());

  useEffect(() => {
    const syncFromCookieOrOs = () => {
      const next = readThemePreference();
      setPreferenceState(next);
      applyThemePreference(next);
    };

    const syncOnOsChange = () => {
      if (!hasExplicitThemeCookie()) {
        syncFromCookieOrOs();
      }
    };

    syncFromCookieOrOs();

    const mq =
      typeof window !== "undefined" && typeof window.matchMedia === "function"
        ? window.matchMedia("(prefers-color-scheme: dark)")
        : null;

    if (mq) {
      if (typeof mq.addEventListener === "function") {
        mq.addEventListener("change", syncOnOsChange);
      } else if (typeof mq.addListener === "function") {
        mq.addListener(syncOnOsChange);
      }
    }

    window.addEventListener(THEME_EVENT, syncFromCookieOrOs);

    return () => {
      if (mq) {
        if (typeof mq.removeEventListener === "function") {
          mq.removeEventListener("change", syncOnOsChange);
        } else if (typeof mq.removeListener === "function") {
          mq.removeListener(syncOnOsChange);
        }
      }
      window.removeEventListener(THEME_EVENT, syncFromCookieOrOs);
    };
  }, []);

  const setPreference = (next: ThemePreference) => {
    const normalized = resolveEffectiveTheme(next);
    setPreferenceState(normalized);
    writeThemePreference(normalized);
  };

  return { preference, effectiveTheme: preference, setPreference };
}
