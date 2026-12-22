// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import type { Plugin } from "vite";

const CRITICAL_FONT_PREFIXES = [
  "assets/lexend-deca-latin-wght-normal-",
  "assets/open-sans-latin-wght-normal-",
];

/**
 * Injects preload tags strictly for the critical above-the-fold Latin variable WOFF2 bundles
 * emitted by @fontsource-variable so first paint avoids duplicate fetches or unnecessary weight preloads.
 */
export function ratvicFontPreloadPlugin(): Plugin {
  return {
    name: "ratvic-critical-font-preload",
    enforce: "post",
    transformIndexHtml(html, ctx) {
      const bundle = ctx?.bundle;
      if (!bundle) return html;

      const tags = Object.keys(bundle)
        .filter((fileName) =>
          CRITICAL_FONT_PREFIXES.some((prefix) => fileName.startsWith(prefix)) && fileName.endsWith(".woff2")
        )
        .sort()
        .map((fileName) => ({
          tag: "link",
          attrs: {
            rel: "preload",
            as: "font",
            type: "font/woff2",
            href: `/${fileName}`,
            crossorigin: "anonymous",
          },
          injectTo: "head" as const,
        }));

      return tags.length > 0 ? { html, tags } : html;
    },
  };
}
