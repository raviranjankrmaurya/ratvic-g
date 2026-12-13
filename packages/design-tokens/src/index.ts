export const RATVIC_DARK_COLORS = {
  bg: "#0B0F14",
  sidebar: "#10161D",
  surface: "#141A20",
  elevated: "#1B232B",
  primary: "#007A74",
  accent: "#3DDC97",
  accentText: "#3DDC97",
  textPrimary: "#E8EDF2",
  textSecondary: "#94A3B8",
  border: "#26313B",
  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
} as const;

export const RATVIC_LIGHT_COLORS = {
  bg: "#F5F7F9",
  sidebar: "#FFFFFF",
  surface: "#FFFFFF",
  elevated: "#EDF2F6",
  primary: "#007A74",
  accent: "#168B68",
  accentText: "#117054",
  textPrimary: "#18232D",
  textSecondary: "#647383",
  border: "#DCE3E9",
  success: "#168B68",
  warning: "#B45309",
  error: "#B91C1C",
} as const;

export const RATVIC_COLORS = RATVIC_DARK_COLORS;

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
