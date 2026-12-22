// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

export const RATVIC_DARK_COLORS = {
  bg: "#111820",
  sidebar: "#141C25",
  surface: "#19232D",
  elevated: "#202D39",
  primary: "#007A74",
  cta: "#007A74",
  accent: "#007A74",
  accentText: "#007A74",
  textPrimary: "#F4F7FA",
  textSecondary: "#A5B2BF",
  border: "#26313B",
  success: "#22C55E",
  warning: "#F59E0B",
  error: "#EF4444",
} as const;

export const RATVIC_LIGHT_COLORS = {
  bg: "#F5F7FA",
  sidebar: "#FFFFFF",
  surface: "#FFFFFF",
  elevated: "#EDF2F7",
  primary: "#007A74",
  cta: "#007A74",
  accent: "#007A74",
  accentText: "#007A74",
  textPrimary: "#17212B",
  textSecondary: "#546175",
  border: "#DCE3E9",
  success: "#168B68",
  warning: "#B45309",
  error: "#B91C1C",
} as const;

export const RATVIC_COLORS = RATVIC_DARK_COLORS;

const LEXEND_DECA_STACK = '"Lexend Deca Variable", "Open Sans Variable", system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
const OPEN_SANS_STACK = '"Open Sans Variable", system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
const ROBOTO_MONO_STACK = '"Roboto Mono Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';

export const RATVIC_TYPOGRAPHY = {
  display: LEXEND_DECA_STACK,
  heading: LEXEND_DECA_STACK,
  body: OPEN_SANS_STACK,
  sans: OPEN_SANS_STACK,
  label: OPEN_SANS_STACK,
  caption: OPEN_SANS_STACK,
  button: OPEN_SANS_STACK,
  code: ROBOTO_MONO_STACK,
  tech: ROBOTO_MONO_STACK,
  mono: ROBOTO_MONO_STACK,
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
