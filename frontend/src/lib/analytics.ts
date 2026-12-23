// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

export type ConsentChoice = "accepted" | "essential";

const CONSENT_COOKIE_NAME = "ratvic_consent";
const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,20}$/i;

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
  initializePublicAnalytics();
}

export function declineAnalyticsConsent(): void {
  writeCookie(CONSENT_COOKIE_NAME, "essential", 180 * 24 * 3600);
}

export function isGa4Configured(): boolean {
  const measurementId = (import.meta.env.VITE_GA4_MEASUREMENT_ID || "").trim();
  return GA4_ID_PATTERN.test(measurementId);
}

function isPublicHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return !host.startsWith("app.") && !host.startsWith("crm.") && !host.startsWith("console.");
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

  const measurementId = (import.meta.env.VITE_GA4_MEASUREMENT_ID || "").trim();
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag(...args: unknown[]) {
    window.dataLayer?.push(args);
  };
  window.gtag("js", new Date());
  window.gtag("config", measurementId, {
    anonymize_ip: true,
    send_page_view: false,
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
  window.gtag("event", "page_view", {
    page_path: path,
    page_title: title,
  });
}

export function trackPublicEvent(
  eventName:
    | "generate_lead"
    | "book_consultation_click"
    | "solution_cta_click"
    | "nav_cta_click"
    | "contact_submit"
    | "consultation_submit"
    | "form_validation_error"
    | "form_submit_error",
  params: Record<string, string | number | boolean> = {}
): void {
  if (
    typeof window === "undefined" ||
    typeof window.gtag !== "function" ||
    !isGa4Configured() ||
    readConsentChoice() !== "accepted"
  ) {
    return;
  }
  window.gtag("event", eventName, params);
}
