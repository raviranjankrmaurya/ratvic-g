import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { ratvicFontPreloadPlugin } from "../packages/design-tokens/src/viteFontPreload";

const nm = (pkg: string) => new URL(`./node_modules/${pkg}`, import.meta.url).pathname;

function localRobotsPlugin(): Plugin {
  const robotsTxt = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /login",
    "Disallow: /signup",
    "Disallow: /forgot-password",
    "Disallow: /onboarding",
    "Disallow: /reset-password",
    "Disallow: /verify-email",
    "Disallow: /verification-success",
    "Disallow: /account-pending",
    "Disallow: /auth-error",
    "Disallow: /dashboard",
    "",
    "Sitemap: https://ratvic.in/sitemap.xml",
    "",
  ].join("\n");
  const robotsHandler = (req: { url?: string }, res: { setHeader: (k: string, v: string) => void; end: (b: string) => void }, next: () => void) => {
    if (req.url === "/robots.txt") {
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

export default defineConfig({
  plugins: [react(), localRobotsPlugin(), ratvicFontPreloadPlugin()],
  resolve: {
    alias: {
      react: nm("react"),
      "react-dom": nm("react-dom"),
      "lucide-react": nm("lucide-react"),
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
