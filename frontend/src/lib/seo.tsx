import { useEffect } from "react";
import { trackPublicPageView } from "./analytics";

export const SITE_URL = (import.meta.env.VITE_SITE_URL || "https://ratvic.in").replace(/\/$/, "");
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;

export const PUBLISHER_ORGANIZATION = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "RATVIC",
  url: SITE_URL,
  logo: {
    "@type": "ImageObject",
    url: `${SITE_URL}/ratvic-logo.png`,
  },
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
  image = "/assets/images/hero-operations-facility.webp",
  imageAlt,
  twitterCard,
  publishedTime,
  modifiedTime,
  noindex = false,
  jsonLd,
}: SeoOptions) {
  useEffect(() => {
    const cleanPath = path === "/" ? "/" : `/${path.replace(/^\/+|\/+$/g, "")}`;
    const canonicalUrl = `${SITE_URL}${cleanPath}`;
    const fullTitle = title.includes("RATVIC") ? title : `${title} | RATVIC`;
    const imageUrl = image.startsWith("http") ? image : `${SITE_URL}${image}`;
    const resolvedAlt = imageAlt || `${fullTitle} visual overview`;
    const resolvedCard = twitterCard ?? (image === "/ratvic-logo.png" ? "summary" : "summary_large_image");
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
