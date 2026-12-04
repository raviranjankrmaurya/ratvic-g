export const RATVIC_COLORS = {
  bg: "#0B0F14",
  surface: "#141A20",
  elevated: "#1B232B",
  primary: "#007A74",
  accent: "#3DDC97",
  textPrimary: "#E8EDF2",
  textSecondary: "#94A3B8",
  border: "#26313B",
  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
} as const;

export const RATVIC_TYPOGRAPHY = {
  sans: '"Inter", "Geist Sans", system-ui, -apple-system, sans-serif',
  mono: '"JetBrains Mono", "Geist Mono", ui-monospace, SFMono-Regular, monospace',
} as const;

export const RATVIC_BRAND = {
  name: "RATVIC",
  positioning: "Governed AI Operations Infrastructure",
  tagline: "Build. Integrate. Automate. Govern.",
  domains: {
    website: "https://ratvic.in",
    app: "https://app.ratvic.in",
    console: "https://console.ratvic.in",
    crm: "https://crm.ratvic.in",
  },
} as const;
