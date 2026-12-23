import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

const nm = (pkg: string) => new URL(`./node_modules/${pkg}`, import.meta.url).pathname;

export default defineConfig({
  plugins: [react()],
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
  test: {
    environment: "jsdom",
    globals: false,
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
});
