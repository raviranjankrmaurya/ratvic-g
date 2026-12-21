declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA4_ID_PATTERN = /^G-[A-Z0-9]{6,20}$/i;

export function initializePublicAnalytics(): void {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return;
  }

  const measurementId = (import.meta.env.VITE_GA4_MEASUREMENT_ID || "").trim();
  if (!GA4_ID_PATTERN.test(measurementId)) {
    return;
  }

  const host = window.location.hostname.toLowerCase();
  if (host.startsWith("app.") || host.startsWith("crm.") || host.startsWith("console.")) {
    return;
  }

  if (document.getElementById("ratvic-ga4-script")) {
    return;
  }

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
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }
  const measurementId = (import.meta.env.VITE_GA4_MEASUREMENT_ID || "").trim();
  if (!GA4_ID_PATTERN.test(measurementId)) {
    return;
  }
  window.gtag("event", "page_view", {
    page_path: path,
    page_title: title,
  });
}
