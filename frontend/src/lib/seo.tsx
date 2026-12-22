// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { useEffect } from "react";
import { trackPublicPageView } from "./analytics";

export const SITE_URL = (import.meta.env.VITE_SITE_URL || "https://ratvic.in").replace(/\/$/, "");
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

const OG_IMAGE_BY_ASSET: Record<string, string> = {
  "/assets/images/hero-operations-facility.webp": "/og/og-default.jpg",
  "/assets/images/solution-reconciliation-photo.webp": "/og/og-reconciliation.jpg",
  "/assets/images/service-engineering-photo.webp": "/og/og-services.jpg",
  "/assets/images/service-agents-photo.webp": "/og/og-agents.jpg",
  "/assets/images/service-documents-photo.webp": "/og/og-documents.jpg",
  "/assets/images/service-governance-photo.webp": "/og/og-governance.jpg",
  "/assets/images/service-bpa-photo.webp": "/og/og-bpa.jpg",
  "/assets/images/service-integration-photo.webp": "/og/og-integration.jpg",
  "/assets/images/industry-manufacturing-photo.webp": "/og/og-manufacturing.jpg",
  "/assets/images/industry-supply-chain-photo.webp": "/og/og-supply-chain.jpg",
  "/assets/images/industry-financial-operations-photo.webp": "/og/og-finance.jpg",
  "/assets/images/industry-logistics-photo.webp": "/og/og-logistics.jpg",
  "/assets/images/industry-professional-services-photo.webp": "/og/og-professional.jpg",
};

export function resolveOgImagePath(imagePath?: string): string {
  if (!imagePath) return "/og/og-default.jpg";
  if (imagePath.startsWith("/og/") || imagePath.startsWith("http")) return imagePath;
  return OG_IMAGE_BY_ASSET[imagePath] || "/og/og-default.jpg";
}

export function getOrganizationSameAs(): string[] {
  const raw = (import.meta.env.VITE_ORGANIZATION_SAME_AS || "").trim();
  if (!raw) return [];
  return raw
    .split(",")
    .map((u: string) => u.trim())
    .filter((u: string) => /^https:\/\//i.test(u));
}

const SAME_AS_URLS = getOrganizationSameAs();

export const PUBLISHER_ORGANIZATION = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "RATVIC",
  url: SITE_URL,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}/ratvic-logo.png`,
  },
  ...(SAME_AS_URLS.length > 0 ? { sameAs: SAME_AS_URLS } : {}),
};

export interface BreadcrumbJsonLdItem {
  name: string;
  path?: string;
}

export function buildBreadcrumbList(items: BreadcrumbJsonLdItem[], canonicalPath: string) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => {
      const targetPath = item.path ?? canonicalPath;
      const itemUrl = targetPath === "/" ? `${SITE_URL}/` : `${SITE_URL}${targetPath}`;
      return {
        "@type": "ListItem",
        position: idx + 1,
        name: item.name,
        item: itemUrl,
      };
    }),
  };
}

export interface SeoOptions {
  title: string;
  description: string;
  path?: string;
  type?: "website" | "article";
  image?: string;
  imageAlt?: string;
  twitterCard?: "summary" | "summary_large_image";
  publishedTime?: string;
  modifiedTime?: string;
  noindex?: boolean;
  jsonLd?: Record<string, unknown> | Record<string, unknown>[];
}

export function useSeo({
  title,
  description,
  path = "/",
  type = "website",
  image = "/og/og-default.jpg",
  imageAlt,
  twitterCard = "summary_large_image",
  publishedTime,
  modifiedTime,
  noindex = false,
  jsonLd,
}: SeoOptions) {
  useEffect(() => {
    const cleanPath = path === "/" ? "/" : `/${path.replace(/^\/+|\/+$/g, "")}`;
    const canonicalUrl = `${SITE_URL}${cleanPath}`;
    const fullTitle = title.includes("RATVIC") ? title : `${title} | RATVIC`;
    const ogImagePath = resolveOgImagePath(image);
    const imageUrl = ogImagePath.startsWith("http") ? ogImagePath : `${SITE_URL}${ogImagePath}`;
    const resolvedAlt = imageAlt || `${fullTitle} visual overview`;
    const resolvedCard = twitterCard;
    document.title = fullTitle;

    const setMeta = (selector: string, attr: string, value: string) => {
      let el = document.querySelector(selector);
      if (!el) {
        el = document.createElement("meta");
        if (selector.includes("property=")) {
          const prop = selector.match(/property="([^"]+)"/)?.[1];
          if (prop) el.setAttribute("property", prop);
        } else {
          const name = selector.match(/name="([^"]+)"/)?.[1];
          if (name) el.setAttribute("name", name);
        }
        document.head.appendChild(el);
      }
      el.setAttribute(attr, value);
    };

    const removeMeta = (selector: string) => {
      document.querySelector(selector)?.remove();
    };

    setMeta('meta[name="description"]', "content", description);
    setMeta('meta[name="robots"]', "content", noindex ? "noindex,nofollow" : "index,follow");
    setMeta('meta[property="og:locale"]', "content", "en_US");
    setMeta('meta[property="og:site_name"]', "content", "RATVIC");
    setMeta('meta[property="og:type"]', "content", type);
    setMeta('meta[property="og:title"]', "content", fullTitle);
    setMeta('meta[property="og:description"]', "content", description);
    setMeta('meta[property="og:url"]', "content", canonicalUrl);
    setMeta('meta[property="og:image"]', "content", imageUrl);
    setMeta('meta[property="og:image:type"]', "content", "image/jpeg");
    setMeta('meta[property="og:image:width"]', "content", "1200");
    setMeta('meta[property="og:image:height"]', "content", "630");
    setMeta('meta[property="og:image:alt"]', "content", resolvedAlt);
    setMeta('meta[name="twitter:card"]', "content", resolvedCard);
    setMeta('meta[name="twitter:title"]', "content", fullTitle);
    setMeta('meta[name="twitter:description"]', "content", description);
    setMeta('meta[name="twitter:image"]', "content", imageUrl);
    setMeta('meta[name="twitter:image:alt"]', "content", resolvedAlt);

    if (type === "article" && publishedTime) {
      setMeta('meta[property="article:published_time"]', "content", publishedTime);
    } else {
      removeMeta('meta[property="article:published_time"]');
    }

    if (type === "article" && modifiedTime) {
      setMeta('meta[property="article:modified_time"]', "content", modifiedTime);
    } else {
      removeMeta('meta[property="article:modified_time"]');
    }

    let canonical = document.querySelector('link[rel="canonical"]');
    if (noindex) {
      canonical?.remove();
    } else {
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.setAttribute("rel", "canonical");
        document.head.appendChild(canonical);
      }
      canonical.setAttribute("href", canonicalUrl);
    }

    const existingScript = document.getElementById("ratvic-route-jsonld");
    if (jsonLd && !noindex) {
      const script = existingScript || document.createElement("script");
      script.id = "ratvic-route-jsonld";
      script.setAttribute("type", "application/ld+json");
      script.textContent = JSON.stringify({
        "@context": "https://schema.org",
        "@graph": Array.isArray(jsonLd) ? jsonLd : [jsonLd],
      });
      if (!existingScript) {
        document.head.appendChild(script);
      }
    } else if (existingScript) {
      existingScript.remove();
    }

    if (!noindex) {
      trackPublicPageView(cleanPath, fullTitle);
    }
  }, [title, description, path, type, image, imageAlt, twitterCard, publishedTime, modifiedTime, noindex, jsonLd]);
}
