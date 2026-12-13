# RATVIC — Final Production Verification & Audit Report

**Audit Date:** December 13, 2026  
**Scope:** `https://ratvic.in/`, `https://ratvic.in/login`, `https://app.ratvic.in/`, `https://crm.ratvic.in/`, `https://console.ratvic.in/`  
**Verified Production Commit SHA:** `6ce69b916e2d02c1ca13ed6b52f4f4263caf3fcf` (`main`)  
**Vercel Production Deployment ID:** `dpl_5GNPoK4CeyBaTbGBdr2XZLhWczzc` (`prj_4ObMogr0OrHww1HfSXplWuP8K5Rn` / `ratvic-g`, state `READY`)

---

## 1. Root Cause Analysis & Fixes Applied

### Issue A — CSS Asset Verification (`index-7c2e643f.css`)
- **Initial Symptom:** Earlier external inspections reported `index-7c2e643f.css` missing while live CSS hashes could not be matched consistently.
- **Root Cause Discovered:**
  1. `index-7c2e643f.css` was an older superseded Vite asset hash replaced by later builds (`index-CjAGwCcd.css` on commit `122fd15496c135e3c5905a0a5573a9dce3d0d642`, and `index-CSdXNBbG.css` on `6ce69b916e2d02c1ca13ed6b52f4f4263caf3fcf`).
  2. `frontend/vercel.json` (and `apps/*/vercel.json`) used a catch-all SPA rewrite `{"source": "/(.*)", "destination": "/index.html"}`. Because of that wildcard, any request to a stale or missing `/assets/*.css` path (including `/assets/index-7c2e643f.css`) returned `HTTP/2 200` with `content-type: text/html; charset=utf-8` (`index.html`) instead of HTTP `404`, masking missing asset diagnostics.
  3. Notice also that all five production aliases (`ratvic.in`, `www.ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) route through Vercel project `ratvic-g` (`frontend/vercel.json`) and dynamically mount portal bundles via `resolvePortalMode()` in `frontend/src/App.tsx`.
- **Fix Applied:**
  - Updated `frontend/vercel.json`, `apps/customer-app/vercel.json`, `apps/crm/vercel.json`, and `apps/admin-console/vercel.json` SPA catch-all rewrite from `"/(.*)"` to `"/((?!assets/).*)"` so SPA routes continue resolving to `/index.html` while stale or missing `/assets/*` paths truthfully return `HTTP 404`.
- **Before / After Evidence:**
  - Before (`122fd15`): `GET https://ratvic.in/assets/index-7c2e643f.css` -> `200 text/html; charset=utf-8`; active CSS was `/assets/index-CjAGwCcd.css` (`200 text/css; charset=utf-8`, `69,672` bytes).
  - After (`6ce69b9`): `GET https://ratvic.in/assets/index-7c2e643f.css` -> `404 text/plain; charset=utf-8`; active CSS across all five aliases is `/assets/index-CSdXNBbG.css` (`200 text/css; charset=utf-8`, `69,714` bytes).

### Issue B — Actual Font Rendering Verification
- **Architecture Inspected:**
  - All 4 frontend packages (`frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console`) bundle self-hosted `@fontsource-variable/lexend-deca` (`100 900`), `@fontsource-variable/open-sans` (`300 800`), and `@fontsource-variable/roboto-mono` (`100 700`) via `src/main.tsx` and map semantic CSS variables inside `packages/design-tokens/src/tokens.css` and each app's `tailwind.config.js` / `src/index.css`.
  - `packages/design-tokens/src/viteFontPreload.ts` injects `<link rel="preload" as="font" type="font/woff2" crossorigin="anonymous">` strictly for the two critical above-the-fold Latin variable WOFF2 files (`lexend-deca-latin-wght-normal-*.woff2` and `open-sans-latin-wght-normal-*.woff2`), preventing duplicate downloads and render-blocking font requests.
- **Root Cause Check:** No font regression or missing `@font-face` existed; CSS declares all 19 subset WOFF2 files (`unicode-range`), all 19 return `HTTP 200 font/woff2`, and browsers download only the 3 Latin subset WOFF2 files needed.

---

## 2. Live Production Asset & Deployment Inventory (`6ce69b9` / `dpl_5GNPoK4CeyBaTbGBdr2XZLhWczzc`)

- **Vercel Project:** `prj_4ObMogr0OrHww1HfSXplWuP8K5Rn` (`ratvic-g`, Framework: `vite`, Regions: `iad1`)
- **Aliases Verified on `dpl_5GNPoK4CeyBaTbGBdr2XZLhWczzc`:** `ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`, `www.ratvic.in`, `ratvic-g-mu.vercel.app`
- **Production HTML Assets Referenced & Verified HTTP 200:**
  - CSS: `/assets/index-CSdXNBbG.css` (`HTTP 200`, `text/css; charset=utf-8`, `69,714` bytes)
  - Entry JS (Vercel production build): `/assets/index-Bl_38g0x.js` (`HTTP 200`, `application/javascript; charset=utf-8`, `158,633` bytes)
  - Shared Chunks: `/assets/vendor-BoGjCVii.js` (`HTTP 200`, `165,476` bytes), `/assets/query-EEVHg9P0.js` (`HTTP 200`, `42,189` bytes), `/theme-init.js` (`HTTP 200`, `1,032` bytes)
  - Preloaded Latin WOFF2:
    - `/assets/lexend-deca-latin-wght-normal-Cz7ZdjVl.woff2` (`HTTP 200`, `font/woff2`, `39,680` bytes)
    - `/assets/open-sans-latin-wght-normal-CWNzRldh.woff2` (`HTTP 200`, `font/woff2`, `48,320` bytes)
  - On-demand Latin Mono WOFF2:
    - `/assets/roboto-mono-latin-wght-normal-CZtBPCCa.woff2` (`HTTP 200`, `font/woff2`, `32,796` bytes)
  - All 19 `@font-face` WOFF2 files inside CSS verified `HTTP 200 font/woff2`.
- **Standalone Build Verification Across All 4 Packages (`tsc && vite build`):**
  - `frontend`: `index-CSdXNBbG.css` + `19/19` WOFF2 + `vitest run` (`10/10` passed)
  - `apps/customer-app`: `index-DuBQWrMY.css` + `19/19` WOFF2
  - `apps/admin-console`: `index-C9S1_g5L.css` + `19/19` WOFF2
  - `apps/crm`: `index-B8VH3yAY.css` + `19/19` WOFF2

---

## 3. Chrome DevTools Protocol (CDP) Rendered Font Evidence

All five live URLs returned `document.fonts.check() === true` for `Lexend Deca Variable` (`400`, `600`), `Open Sans Variable` (`400`, `600`), and `Roboto Mono Variable` (`400`, `500`), with `0` console errors and `0` asset errors:

| Production URL | H1 Platform Font (`CSS.getPlatformFontsForNode`) | Body / Paragraph / Input / Button Platform Font | Technical / Mono Platform Font |
|---|---|---|---|
| `https://ratvic.in/` | `Lexend Deca` (`LexendDeca-Medium`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://ratvic.in/login` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, button + typed `#login-email` input `16 glyphs`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://app.ratvic.in/` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://crm.ratvic.in/` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular`, `isCustomFont: true`) |
| `https://console.ratvic.in/` | `Lexend Deca` (`LexendDeca-SemiBold`, `isCustomFont: true`) | `Open Sans` (`OpenSans-Regular`, `isCustomFont: true`) | `Roboto Mono` (`RobotoMono-Regular` / `RobotoMono-Bold`, `isCustomFont: true`) |

---

## 4. Responsive Layout Verification (`1440px`, `1024px`, `768px`, `390px`, `320px`)

Tested all five production URLs post-deploy (`6ce69b9` / `dpl_5GNPoK4CeyBaTbGBdr2XZLhWczzc`) plus Light/Dark multi-route checks (`/solutions/invoice-po-reconciliation`, `/contact`, `/signup`, `/forgot-password`):
- `1440px`: `scrollWidth === 1440`, `overflowX: false`, `clippedCount: 0`, header controls non-overlapping.
- `1024px`: `scrollWidth === 1024`, `overflowX: false`, `clippedCount: 0`.
- `768px`: `scrollWidth === 768`, `overflowX: false`, `clippedCount: 0`.
- `390px`: `scrollWidth === 390`, `overflowX: false`, `clippedCount: 0`, mobile `#mobile-nav-drawer` opens & closes via Escape cleanly.
- `320px`: `scrollWidth === 320`, `overflowX: false`, `clippedCount: 0`, auth inputs and portal forms remain within viewport bounds.
- Scrolled image integrity check (`https://ratvic.in/`): `15/15` images loaded (`broken: []`).

---

## 5. Authentication & Dashboard Verification

- **Public & Entry Authentication Gates (Verified Live):**
  - `https://ratvic.in/login`, `/signup`, `/forgot-password`: Form controls, validation UI, and links render cleanly across `320px–1440px`.
  - OAuth Initiation: `GET https://ratvic.in/oauth2/authorization/google` and `/oauth2/authorization/linkedin` return `HTTP/2 302` redirecting to Google/LinkedIn with `redirect_uri=https://ratvic.in/login/oauth2/code/{google|linkedin}`.
  - Portal Authentication Gates: `https://app.ratvic.in/`, `https://crm.ratvic.in/`, and `https://console.ratvic.in/` query `/api/v1/auth/me` -> `HTTP 401` when unauthenticated and cleanly render their respective gated sign-in screens without leaking protected data.
  - Backend Runtime Health: `GET https://ratvic.in/api/v1/health` returned `{"status":"UP","service":"ratvic-backend","rustEngineUp":true,"rustEngineStatus":"HEALTHY"}`.
- **Authenticated Dashboards (`app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`):** **BLOCKED** — interactive customer/CRM/admin credentials are not available in this automated session, and security controls were not bypassed.

---

## 6. Files Modified

- `frontend/vercel.json`
- `apps/customer-app/vercel.json`
- `apps/crm/vercel.json`
- `apps/admin-console/vercel.json`
- `docs/audits/ratvic-final-production-verification.md`
- `agent.md`
