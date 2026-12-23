// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

export const RATVIC_DARK_COLORS = {
  bg: "#1B1C1F",
  sidebar: "#1B1C1F",
  surface: "#24262B",
  elevated: "#30333B",
  primary: "#1A73E8",
  cta: "#1A73E8",
  accent: "#8AB4F8",
  accentText: "#8AB4F8",
  navActiveBg: "#2B3548",
  navActiveText: "#A8C7FA",
  textPrimary: "#F1F3F4",
  textSecondary: "#9AA0A6",
  border: "#32353D",
  success: "#34A853",
  warning: "#FBBC04",
  error: "#F28B82",
} as const;

export const RATVIC_LIGHT_COLORS = {
  bg: "#F6F8FC",
  sidebar: "#F6F8FC",
  surface: "#FFFFFF",
  elevated: "#EAF1FB",
  primary: "#0B57D0",
  cta: "#0B57D0",
  accent: "#0B57D0",
  accentText: "#0B57D0",
  navActiveBg: "#D3E3FD",
  navActiveText: "#0842A0",
  textPrimary: "#202124",
  textSecondary: "#5F6368",
  border: "#E5E7EB",
  success: "#188038",
  warning: "#B06000",
  error: "#D93025",
} as const;

export const RATVIC_COLORS = RATVIC_LIGHT_COLORS;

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
