// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type ConsentChoice = "accepted" | "essential";

export type PublicAnalyticsEventName =
  | "generate_lead"
  | "book_consultation_click"
  | "platform_cta_click"
  | "solution_cta_click"
  | "nav_cta_click"
  | "contact_submit"
  | "consultation_submit"
  | "form_validation_error"
  | "form_submit_error"
  | "share_click"
  | "email_reveal";

const CONSENT_COOKIE_NAME = "ratvic_consent";
const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,20}$/i;
const DEDUP_WINDOW_MS = 1500;

let lastTrackedPageKey = "";
const recentEventTimestamps = new Map<string, number>();
const firedOnceKeys = new Set<string>();

export function resetAnalyticsDeduplicationForTest(): void {
  lastTrackedPageKey = "";
  recentEventTimestamps.clear();
  firedOnceKeys.clear();
}

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie ? document.cookie.split("; ") : [];
  for (const part of cookies) {
    const idx = part.indexOf("=");
    if (idx > 0 && part.slice(0, idx) === name) {
      return decodeURIComponent(part.slice(idx + 1));
    }
  }
  return null;
}

function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === "undefined" || typeof window === "undefined") return;
  const host = window.location.hostname.toLowerCase();
  const isProd = host === "ratvic.in" || host.endsWith(".ratvic.in");
  const domainPart = isProd ? "; Domain=.ratvic.in" : "";
  const securePart = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax${domainPart}${securePart}`;
}

export function readConsentChoice(): ConsentChoice | null {
  const val = readCookie(CONSENT_COOKIE_NAME);
  if (val === "accepted" || val === "essential") return val;
  return null;
}

export function acceptAnalyticsConsent(): void {
  writeCookie(CONSENT_COOKIE_NAME, "accepted", 180 * 24 * 3600);
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }
  initializePublicAnalytics();
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    trackPublicPageView(window.location.pathname || "/", document.title);
  }
}

export function declineAnalyticsConsent(): void {
  writeCookie(CONSENT_COOKIE_NAME, "essential", 180 * 24 * 3600);
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("consent", "update", {
      analytics_storage: "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    });
  }
}

export function getGa4MeasurementId(): string {
  return (import.meta.env.VITE_GA4_MEASUREMENT_ID || "").trim();
}

export function isGa4Configured(): boolean {
  return GA4_ID_PATTERN.test(getGa4MeasurementId());
}

function isPublicHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return !host.startsWith("app.") && !host.startsWith("crm.") && !host.startsWith("console.");
}

function isDebugModeEnabled(): boolean {
  if (typeof window === "undefined") return false;
  if (import.meta.env.DEV) return true;
  try {
    return new URLSearchParams(window.location.search).get("ga_debug") === "1";
  } catch {
    return false;
  }
}

export function initializePublicAnalytics(): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }
  if (!isPublicHost() || !isGa4Configured()) {
    return;
  }
  if (readConsentChoice() !== "accepted") {
    return;
  }
  if (document.getElementById("ratvic-ga4-script")) {
    return;
  }

  const measurementId = getGa4MeasurementId();
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag(...args: unknown[]) {
      window.dataLayer?.push(args);
    };
  }
  window.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("js", new Date());
  window.gtag("config", measurementId, {
    anonymize_ip: true,
    send_page_view: false,
    ...(isDebugModeEnabled() ? { debug_mode: true } : {}),
  });

  const script = document.createElement("script");
  script.id = "ratvic-ga4-script";
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
  document.head.appendChild(script);
}

export function trackPublicPageView(path: string, title: string): void {
  if (
    typeof window === "undefined" ||
    typeof window.gtag !== "function" ||
    !isGa4Configured() ||
    readConsentChoice() !== "accepted"
  ) {
    return;
  }
  const pageKey = `${path}|${title}`;
  if (lastTrackedPageKey === pageKey) {
    return;
  }
  lastTrackedPageKey = pageKey;
  window.gtag("event", "page_view", {
    page_path: path,
    page_title: title,
    ...(isDebugModeEnabled() ? { debug_mode: true } : {}),
  });
}

export function trackPublicEvent(
  eventName: PublicAnalyticsEventName,
  params: Record<string, string | number | boolean> = {},
  dedupKey?: string
): void {
  if (
    typeof window === "undefined" ||
    typeof window.gtag !== "function" ||
    !isGa4Configured() ||
    readConsentChoice() !== "accepted"
  ) {
    return;
  }

  if (dedupKey) {
    const onceId = `${eventName}:${dedupKey}`;
    if (firedOnceKeys.has(onceId)) {
      return;
    }
    firedOnceKeys.add(onceId);
  } else {
    const signature = `${eventName}:${JSON.stringify(params)}`;
    const now = Date.now();
    const prev = recentEventTimestamps.get(signature);
    if (prev !== undefined && now - prev < DEDUP_WINDOW_MS) {
      return;
    }
    recentEventTimestamps.set(signature, now);
  }

  window.gtag("event", eventName, {
    ...params,
    ...(isDebugModeEnabled() ? { debug_mode: true } : {}),
  });
}
