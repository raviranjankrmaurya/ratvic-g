// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { ratvicFontPreloadPlugin } from "../../packages/design-tokens/src/viteFontPreload";

const nm = (pkg: string) => new URL(`./node_modules/${pkg}`, import.meta.url).pathname;

export default defineConfig({
  plugins: [react(), ratvicFontPreloadPlugin()],
  resolve: {
    alias: {
      react: nm("react"),
      "react-dom": nm("react-dom"),
      "lucide-react": nm("lucide-react"),
      "@phosphor-icons/react": nm("@phosphor-icons/react"),
      "framer-motion": nm("framer-motion"),
      zod: nm("zod"),
      "react-router-dom": nm("react-router-dom"),
    },
  },
  server: {
    port: 5174,
    proxy: {
      "/api": {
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
