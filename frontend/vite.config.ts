import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { ratvicFontPreloadPlugin } from "../packages/design-tokens/src/viteFontPreload";
import { buildSitemapXml, buildStaticRouteSnapshots, type StaticRouteSnapshot } from "./src/seo/staticRoutes";

const nm = (pkg: string) => new URL(`./node_modules/${pkg}`, import.meta.url).pathname;

function escapeAttr(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeText(val: string): string {
  return val.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function resolveOgPath(raw?: string): string {
  const map: Record<string, string> = {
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
  if (!raw) return "/og/og-default.jpg";
  if (raw.startsWith("/og/") || raw.startsWith("http")) return raw;
  return map[raw] || "/og/og-default.jpg";
}

function applyRouteMetadata(baseHtml: string, snap: StaticRouteSnapshot, rawSiteUrl: string): string {
  const siteUrl = rawSiteUrl.replace(/\/$/, "");
  const cleanPath = snap.path === "/" ? "/" : `/${snap.path.replace(/^\/+|\/+$/g, "")}`;
  const canonicalUrl = `${siteUrl}${cleanPath}`;
  const imagePath = resolveOgPath(snap.image);
  const imageUrl = imagePath.startsWith("http") ? imagePath : `${siteUrl}${imagePath}`;
  const imageAlt = snap.imageAlt || snap.title;
  const twitterCard = "summary_large_image";
  const robotsValue = snap.noindex ? "noindex,nofollow" : "index,follow";

  let html = baseHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeText(snap.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?\/>/i,
    `<meta name="description" content="${escapeAttr(snap.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="robots"[\s\S]*?\/>/i,
    `<meta name="robots" content="${robotsValue}" />`
  );

  if (snap.noindex) {
    html = html.replace(/\s*<link\s+rel="canonical"[\s\S]*?\/>\s*/i, "\n    ");
  } else {
    html = html.replace(
      /<link\s+rel="canonical"[\s\S]*?\/>/i,
      `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`
    );
  }

  const metaUpdates: Array<[RegExp, string]> = [
    [/<meta\s+property="og:type"[\s\S]*?\/>/i, `<meta property="og:type" content="${snap.type || "website"}" />`],
    [/<meta\s+property="og:title"[\s\S]*?\/>/i, `<meta property="og:title" content="${escapeAttr(snap.title)}" />`],
    [
      /<meta\s+property="og:description"[\s\S]*?\/>/i,
      `<meta property="og:description" content="${escapeAttr(snap.description)}" />`,
    ],
    [/<meta\s+property="og:url"[\s\S]*?\/>/i, `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`],
    [/<meta\s+property="og:image"[\s\S]*?\/>/i, `<meta property="og:image" content="${escapeAttr(imageUrl)}" />`],
    [
      /<meta\s+property="og:image:alt"[\s\S]*?\/>/i,
      `<meta property="og:image:alt" content="${escapeAttr(imageAlt)}" />`,
    ],
    [/<meta\s+name="twitter:card"[\s\S]*?\/>/i, `<meta name="twitter:card" content="${twitterCard}" />`],
    [
      /<meta\s+name="twitter:title"[\s\S]*?\/>/i,
      `<meta name="twitter:title" content="${escapeAttr(snap.title)}" />`,
    ],
    [
      /<meta\s+name="twitter:description"[\s\S]*?\/>/i,
      `<meta name="twitter:description" content="${escapeAttr(snap.description)}" />`,
    ],
    [
      /<meta\s+name="twitter:image"[\s\S]*?\/>/i,
      `<meta name="twitter:image" content="${escapeAttr(imageUrl)}" />`,
    ],
    [
      /<meta\s+name="twitter:image:alt"[\s\S]*?\/>/i,
      `<meta name="twitter:image:alt" content="${escapeAttr(imageAlt)}" />`,
    ],
  ];

  for (const [pattern, replacement] of metaUpdates) {
    html = html.replace(pattern, replacement);
  }

  if (snap.type === "article" && snap.publishedTime) {
    const articleTags = [
      `<meta property="article:published_time" content="${escapeAttr(snap.publishedTime)}" />`,
      snap.modifiedTime ? `<meta property="article:modified_time" content="${escapeAttr(snap.modifiedTime)}" />` : "",
    ]
      .filter(Boolean)
      .join("\n    ");
    html = html.replace("</head>", `    ${articleTags}\n  </head>`);
  }

  if (snap.noindex || snap.jsonLdGraph.length === 0) {
    html = html.replace(/\s*<script\s+id="ratvic-route-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>\s*/i, "\n  ");
  } else {
    const serializedJsonLd = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": snap.jsonLdGraph,
    }).replace(/</g, "\\u003c");
    html = html.replace(
      /<script\s+id="ratvic-route-jsonld"\s+type="application\/ld\+json">[\s\S]*?<\/script>/i,
      `<script id="ratvic-route-jsonld" type="application/ld+json">${serializedJsonLd}</script>`
    );
  }

  const navHtml = snap.links
    .map((l) => `<li><a href="${escapeAttr(l.href)}">${escapeText(l.label)}</a></li>`)
    .join("");
  const sectionsHtml = (snap.sections || [])
    .map((sec) => {
      const bodyHtml = sec.body ? `<p>${escapeText(sec.body)}</p>` : "";
      const listHtml = sec.items?.length
        ? `<ul>${sec.items.map((item) => `<li>${escapeText(item)}</li>`).join("")}</ul>`
        : "";
      return `<section><h2>${escapeText(sec.heading)}</h2>${bodyHtml}${listHtml}</section>`;
    })
    .join("");
  const faqsHtml = snap.faqs?.length
    ? `<section><h2>Frequently Asked Questions</h2>${snap.faqs
        .map(
          (faq) =>
            `<article><h3>${escapeText(faq.question)}</h3><p>${escapeText(faq.answer)}</p></article>`
        )
        .join("")}</section>`
    : "";
  const semanticShell = `<noscript><main data-ratvic-static="true" style="max-width:960px;margin:48px auto;padding:0 24px;font-family:system-ui,sans-serif;line-height:1.65"><header><p><strong>RATVIC AgentOS</strong> — Governed AI Agents for Enterprise Operations</p><nav aria-label="RATVIC Navigation"><ul>${navHtml}</ul></nav></header><article><h1>${escapeText(snap.heading)}</h1><p>${escapeText(snap.summary)}</p>${sectionsHtml}${faqsHtml}</article><footer><p>RATVIC — Greater Noida, Uttar Pradesh, India · <a href="/contact">Contact Engineering</a> · <a href="/book-consultation">Book a Demo</a> · <a href="/legal/privacy-policy">Privacy Policy</a></p></footer></main></noscript>`;
  html = html.replace('<div id="root"></div>', `<div id="root">${semanticShell}</div>`);

  return html;
}

function localRobotsPlugin(): Plugin {
  const robotsPath = path.resolve(__dirname, "public/robots-public.txt");
  const robotsHandler = (
    req: { url?: string },
    res: { setHeader: (k: string, v: string) => void; end: (b: string) => void },
    next: () => void
  ) => {
    if (req.url === "/robots.txt") {
      const robotsTxt = fs.readFileSync(robotsPath, "utf-8");
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.end(robotsTxt);
      return;
    }
    next();
  };
  return {
    name: "ratvic-local-robots",
    configureServer(server) {
      server.middlewares.use(robotsHandler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(robotsHandler);
    },
  };
}

function ratvicSeoStaticPlugin(): Plugin {
  const safeToken = /^[A-Za-z0-9_-]{8,128}$/;
  return {
    name: "ratvic-seo-static-snapshots",
    transformIndexHtml(html) {
      const tags: string[] = [];
      const gsc = (process.env.VITE_GSC_VERIFICATION || "").trim();
      const bing = (process.env.VITE_BING_VERIFICATION || "").trim();
      const sameAsRaw = (process.env.VITE_ORGANIZATION_SAME_AS || "").trim();
      let updatedHtml = html;
      if (sameAsRaw) {
        const sameAsList = sameAsRaw
          .split(",")
          .map((u) => u.trim())
          .filter((u) => /^https:\/\//i.test(u));
        if (sameAsList.length > 0) {
          const sameAsJson = JSON.stringify(sameAsList).replace(/</g, "\\u003c");
          updatedHtml = updatedHtml.replace(
            '"description": "Enterprise AI agent platform automating finance, procurement, manufacturing, logistics, and supply-chain operations with deterministic validation and human oversight."',
            `"sameAs": ${sameAsJson},\n            "description": "Enterprise AI agent platform automating finance, procurement, manufacturing, logistics, and supply-chain operations with deterministic validation and human oversight."`
          );
        }
      }
      if (safeToken.test(gsc)) {
        tags.push(`<meta name="google-site-verification" content="${escapeAttr(gsc)}" />`);
      }
      if (safeToken.test(bing)) {
        tags.push(`<meta name="msvalidate.01" content="${escapeAttr(bing)}" />`);
      }
      if (tags.length === 0) return updatedHtml;
      return updatedHtml.replace("</head>", `    ${tags.join("\n    ")}\n  </head>`);
    },
    closeBundle() {
      const distDir = path.resolve(__dirname, "dist");
      const baseIndexPath = path.join(distDir, "index.html");
      if (!fs.existsSync(baseIndexPath)) return;

      const baseHtml = fs.readFileSync(baseIndexPath, "utf-8");
      const siteUrl = (process.env.VITE_SITE_URL || "https://ratvic.in").replace(/\/$/, "");
      const snapshots = buildStaticRouteSnapshots(siteUrl);

      for (const snap of snapshots) {
        const rendered = applyRouteMetadata(baseHtml, snap, siteUrl);
        const outPath = path.join(distDir, snap.outFile);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, rendered, "utf-8");
      }

      fs.writeFileSync(path.join(distDir, "sitemap.xml"), buildSitemapXml(siteUrl), "utf-8");
    },
  };
}

export default defineConfig({
  plugins: [react(), localRobotsPlugin(), ratvicFontPreloadPlugin(), ratvicSeoStaticPlugin()],
  resolve: {
    alias: {
      react: nm("react"),
      "react-dom": nm("react-dom"),
      "lucide-react": nm("lucide-react"),
      "@phosphor-icons/react": nm("@phosphor-icons/react"),
      "framer-motion": nm("framer-motion"),
      zod: nm("zod"),
      "@tanstack/react-query": nm("@tanstack/react-query"),
      "react-router-dom": nm("react-router-dom"),
    },
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: process.env.VITE_API_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
      "/oauth2": {
        target: process.env.VITE_API_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
      "/login/oauth2": {
        target: process.env.VITE_API_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    allowedHosts: [".localhost", "localhost", "127.0.0.1"],
    proxy: {
      "/api": {
        target: process.env.VITE_API_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
      "/oauth2": {
        target: process.env.VITE_API_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
      "/login/oauth2": {
        target: process.env.VITE_API_PROXY_TARGET || "http://localhost:8080",
        changeOrigin: true,
      },
    },
  },
  build: {
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ["react", "react-dom", "react-router-dom"],
          query: ["@tanstack/react-query"],
          motion: ["framer-motion"],
        },
      },
    },
  },
});
