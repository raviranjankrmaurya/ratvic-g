export const RATVIC_DARK_COLORS = {
  bg: "#111820",
  sidebar: "#141C25",
  surface: "#19232D",
  elevated: "#202D39",
  primary: "#24B6A6",
  cta: "#007A74",
  accent: "#3DDC97",
  accentText: "#3DDC97",
  textPrimary: "#F4F7FA",
  textSecondary: "#A5B2BF",
  border: "#344250",
  success: "#3DDC97",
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
  accent: "#16A982",
  accentText: "#0D7A5E",
  textPrimary: "#17212B",
  textSecondary: "#667085",
  border: "#E1E7ED",
  success: "#16A982",
  warning: "#B45309",
  error: "#B91C1C",
} as const;

export const RATVIC_COLORS = RATVIC_DARK_COLORS;

export const RATVIC_TYPOGRAPHY = {
  display: '"Lexend Deca Variable", "Open Sans Variable", system-ui, -apple-system, sans-serif',
  heading: '"Lexend Deca Variable", "Open Sans Variable", system-ui, -apple-system, sans-serif',
  body: '"Open Sans Variable", system-ui, -apple-system, sans-serif',
  sans: '"Open Sans Variable", system-ui, -apple-system, sans-serif',
  label: '"Lexend Deca Variable", "Open Sans Variable", system-ui, -apple-system, sans-serif',
  caption: '"Open Sans Variable", system-ui, -apple-system, sans-serif',
  button: '"Open Sans Variable", system-ui, -apple-system, sans-serif',
  code: '"Roboto Mono Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  tech: '"Roboto Mono Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
  mono: '"Roboto Mono Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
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
