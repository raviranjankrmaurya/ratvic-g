import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const nm = (pkg: string) => new URL(`./node_modules/${pkg}`, import.meta.url).pathname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      react: nm("react"),
      "react-dom": nm("react-dom"),
      "lucide-react": nm("lucide-react"),
      "framer-motion": nm("framer-motion"),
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
  build: { sourcemap: false },
});
