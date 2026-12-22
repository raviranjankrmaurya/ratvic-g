// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement,
        options: {
          sitekey: string;
          theme?: "dark" | "light" | "auto";
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_ID = "ratvic-turnstile-script";
const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY || "").trim();

export function isTurnstileUiEnabled(): boolean {
  return SITE_KEY.length > 0;
}

export function TurnstileWidget({
  resetCounter = 0,
  onTokenChange,
}: {
  resetCounter?: number;
  onTokenChange: (token: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const cbRef = useRef(onTokenChange);
  cbRef.current = onTokenChange;

  useEffect(() => {
    if (!SITE_KEY || typeof document === "undefined") return;
    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile || widgetIdRef.current) return;
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: SITE_KEY,
        theme: "auto",
        callback: (token) => cbRef.current(token),
        "expired-callback": () => cbRef.current(""),
        "error-callback": () => cbRef.current(""),
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
      if (!script) {
        script = document.createElement("script");
        script.id = TURNSTILE_SCRIPT_ID;
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener("load", mountWidget);
      return () => {
        cancelled = true;
        script?.removeEventListener("load", mountWidget);
        if (widgetIdRef.current && window.turnstile) {
          window.turnstile.remove(widgetIdRef.current);
          widgetIdRef.current = null;
        }
      };
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
        widgetIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (resetCounter > 0 && widgetIdRef.current && window.turnstile) {
      window.turnstile.reset(widgetIdRef.current);
      cbRef.current("");
    }
  }, [resetCounter]);

  if (!SITE_KEY) return null;

  return (
    <div>
      <p className="mb-1.5 text-xs font-medium text-[#E8EDF2]">
        Security Verification <span className="text-[#EF4444]" aria-hidden="true">*</span>
      </p>
      <div ref={containerRef} className="min-h-[65px]" />
    </div>
  );
}
