# RATVIC Typography System Architecture

This document is the canonical reference for typography tokens, font licensing, asset loading, responsive scale, and cross-application verification across all RATVIC web applications.

---

## 1. Applications Covered & Deployment Architecture

| Entry Point | Purpose | Primary Package Root | Standalone App Root |
|---|---|---|---|
| `https://ratvic.in/` | Public Corporate Website | `frontend/` | `frontend/` |
| `https://ratvic.in/login` | Unified Auth & SSO Entry (`LoginPage`, `AuthSplitLayout`) | `frontend/` | `frontend/` |
| `https://app.ratvic.in/` | Customer Operations Portal | Routed via `frontend/src/App.tsx` | `apps/customer-app/` |
| `https://crm.ratvic.in/` | Internal CRM & Campaigns | Routed via `frontend/src/App.tsx` | `apps/crm/` |
| `https://console.ratvic.in/` | Internal Admin Control Plane | Routed via `frontend/src/App.tsx` | `apps/admin-console/` |

Shared tokens live in `packages/design-tokens/src/tokens.css` and `packages/design-tokens/src/index.ts`, with critical WOFF2 preloading shared via `packages/design-tokens/src/viteFontPreload.ts`.

---

## 2. Font Selection, Files & Licensing Status

| Role | Target Brand Direction | Installed Family | Package (`^5.3.1`) | Variable Weights (`woff2-variations`) | License | Latin Variable Bundle (`dist/assets/`) |
|---|---|---|---|---|---|---|
| Corporate Display | **Touche** *(subject to commercial license)* | Fallback to `Lexend Deca Variable` *(Touche unbundled — commercial ITF webfont license not present in repo)* | `@fontsource-variable/lexend-deca` | `100 900` (`normal`, `font-display: swap`) | SIL Open Font License 1.1 (`LICENSE`) | `lexend-deca-latin-wght-normal-Cz7ZdjVl.woff2` (`39.68 kB`) |
| Headings, Navigation & Labels | **Lexend Deca** | `Lexend Deca Variable` | `@fontsource-variable/lexend-deca` | `100 900` (`normal`, `font-display: swap`) | SIL Open Font License 1.1 (`LICENSE`) | `lexend-deca-latin-wght-normal-Cz7ZdjVl.woff2` (`39.68 kB`) |
| Body Copy, Forms, Inputs, Buttons & Captions | **Open Sans** | `Open Sans Variable` | `@fontsource-variable/open-sans` | `300 800` (`normal`, `font-display: swap`) | SIL Open Font License 1.1 (`LICENSE`) | `open-sans-latin-wght-normal-CWNzRldh.woff2` (`48.32 kB`) |
| Technical Identifiers, Code & Ledger Data | **Monospace** | `Roboto Mono Variable` | `@fontsource-variable/roboto-mono` | `100 700` (`normal`, `font-display: swap`) | SIL Open Font License 1.1 (`LICENSE`) | `roboto-mono-latin-wght-normal-CZtBPCCa.woff2` (`32.80 kB`) |

- **No External Font CDNs:** Zero `fonts.googleapis.com` or `fonts.gstatic.com` requests exist; Content Security Policy (`font-src 'self'`) permits self-hosted static fonts exclusively.
- **No Unlicensed Commercial Fonts:** Commercial typefaces (**Touche**, **Tactic Sans**, **Heading Now**) are not bundled or redistributed without an active commercial webfont license. To activate **Touche** strictly on `ratvic.in` display headings once licensed, self-host licensed `.woff2` files inside `frontend/src/assets/fonts/`, register `@font-face { font-family: "Touche"; font-display: swap; ... }`, and prepend `"Touche"` only to `frontend`'s `--ratvic-font-display` override.
- **Removed Unused Assets:** External Google Fonts links, `Inter`, `JetBrains Mono`, proportional `@fontsource-variable/roboto`, and unused `@fontsource-variable/open-sans/wght-italic.css` were removed across all four applications and Tailwind configurations.

---

## 3. Centralized Typography Tokens & Inheritance Rules

Defined in `packages/design-tokens/src/tokens.css` (and exported cleanly for JS/TS tests via `RATVIC_TYPOGRAPHY` in `packages/design-tokens/src/index.ts`):

```css
:root,
html.dark {
  --ratvic-font-display: "Lexend Deca Variable", "Open Sans Variable", system-ui, -apple-system, sans-serif;
  --ratvic-font-heading: "Lexend Deca Variable", "Open Sans Variable", system-ui, -apple-system, sans-serif;
  --ratvic-font-body: "Open Sans Variable", system-ui, -apple-system, sans-serif;
  --ratvic-font-sans: var(--ratvic-font-body);
  --ratvic-font-label: var(--ratvic-font-heading);
  --ratvic-font-caption: var(--ratvic-font-body);
  --ratvic-font-button: var(--ratvic-font-body);
  --ratvic-font-code: "Roboto Mono Variable", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --ratvic-font-tech: var(--ratvic-font-code);

  --ratvic-text-hero: clamp(2rem, 1.55rem + 1.8vw, 3.25rem);
  --ratvic-text-h2: clamp(1.5rem, 1.25rem + 1.05vw, 2.25rem);
  --ratvic-text-h3: clamp(1.25rem, 1.12rem + 0.5vw, 1.625rem);
  --ratvic-text-body: clamp(0.9375rem, 0.91rem + 0.12vw, 1rem);
}
```

### Explicit Control, Dialog & Theme Inheritance

- **Root Scaling Safety:** `html` explicitly keeps `font-size: 100%` (`16px` base), while only `body` uses `font-size: var(--ratvic-text-body)` so `rem`-based spacing and Tailwind scale utilities never double-shrink on mobile (`320px`–`390px`).
- **Interactive Controls & Overlays:** Base selectors (`button, [role="button"]`, `input, select, textarea`, `label`, `[role="dialog"], [role="menu"], [role="listbox"], [role="tooltip"]`) bind explicitly to `--ratvic-font-button`, `--ratvic-font-body`, and `--ratvic-font-label` so portals, dropdowns, modals, and login inputs never revert to OS browser-default UI fonts.
- **Financial & Table Readability:** All `table th` and `table td` as well as `.font-mono`, `.font-code`, and `.font-tech` enforce `font-variant-numeric: tabular-nums lining-nums`.
- **Light / Dark / System Theme Parity:** Font tokens live on `:root` (`color-scheme` and surface variables override colors only under `html.light` / `html.dark` / `@media (prefers-color-scheme: light)`), keeping identical font families and weights across every theme.

---

## 4. Loading Strategy & Performance

- Each application entry point (`frontend/src/main.tsx`, `apps/customer-app/src/main.tsx`, `apps/crm/src/main.tsx`, `apps/admin-console/src/main.tsx`) imports `@fontsource-variable/lexend-deca`, `@fontsource-variable/open-sans`, and `@fontsource-variable/roboto-mono`.
- Single variable `.woff2` files cover all needed UI weights (`100–900` / `300–800` / `100–700`) via Unicode-range subsetting, avoiding multi-file static weight downloads while setting `font-display: swap`.
- `ratvicFontPreloadPlugin()` (`packages/design-tokens/src/viteFontPreload.ts`) injects `<link rel="preload" as="font" type="font/woff2" href="/assets/..." crossorigin="anonymous">` during Vite production builds strictly for the two above-the-fold Latin variable fonts (`lexend-deca-latin-wght-normal-*.woff2` and `open-sans-latin-wght-normal-*.woff2`).
- Static assets under `/assets/*` are served with `Cache-Control: public, max-age=31536000, immutable` across all four `vercel.json` manifests.

---

## 5. How to Add or Replace Fonts

1. Prefer self-hosted `.woff2` variable fonts with verified redistribution rights (for open fonts, `@fontsource-variable/*`).
2. Add the dependency to every package where standalone builds run (`frontend/package.json` and `apps/{customer-app,admin-console,crm}/package.json`), and import it in each `src/main.tsx`.
3. Update `packages/design-tokens/src/tokens.css`, `packages/design-tokens/src/index.ts`, and `tailwind.config.js` across `frontend` and `apps/*`.
4. Update `CRITICAL_FONT_PREFIXES` in `packages/design-tokens/src/viteFontPreload.ts` only for primary above-the-fold Latin `.woff2` files.
5. Run `vitest`, `tsc && vite build` across all 4 projects, and verify live `CSS.getPlatformFontsForNode` in Chromium.

---

## 6. Verified Browser Audit (`2026-12-13`, Live Production + CDP)

Verified via headless Chromium (`CSS.enable` / `DOM.enable` / `CSS.getPlatformFontsForNode`) across all five entry points at `1440×900` (Dark & Light), `1024×768`, `768×1024`, `390×844` (Dark & Light), and `320×568`:

| URL | `.woff2` Status | Preloaded Critical Fonts | Rendered Platform Fonts (`isCustomFont: true`) | Overflow (`overflowX`) | Non-401 Console/CORS Errors |
|---|---|---|---|---|---|
| `https://ratvic.in/` | HTTP `200` (all 3 `.woff2`) | `lexend-deca` + `open-sans` | `Lexend Deca` (`h1`, `nav`), `Open Sans` (`p`, `button`, `select`), `Roboto Mono` (`label.font-mono`, `.font-mono`) | `false` (`320px`–`1440px`) | `0` |
| `https://ratvic.in/login` | HTTP `200` (all 3 `.woff2`) | `lexend-deca` + `open-sans` | `Lexend Deca` (`h1`, `label`), `Open Sans` (`button`), `Roboto Mono` (`.font-mono`) | `false` (`320px`–`1440px`) | `0` |
| `https://app.ratvic.in/` | HTTP `200` (all 3 `.woff2`) | `lexend-deca` + `open-sans` | `Lexend Deca` (`h1`, `label`), `Open Sans` (`button`), `Roboto Mono` (`.font-mono`) | `false` (`320px`–`1440px`) | `0` |
| `https://crm.ratvic.in/` | HTTP `200` (all 3 `.woff2`) | `lexend-deca` + `open-sans` | `Lexend Deca` (`h1`, `label`), `Open Sans` (`button`), `Roboto Mono` (`.font-mono`) | `false` (`320px`–`1440px`) | `0` |
| `https://console.ratvic.in/` | HTTP `200` (all 3 `.woff2`) | `lexend-deca` + `open-sans` | `Lexend Deca` (`h1`, `label`), `Open Sans` (`p`, `button`), `Roboto Mono` (`.font-mono`) | `false` (`320px`–`1440px`) | `0` |
