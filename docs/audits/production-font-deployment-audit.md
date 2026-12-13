# RATVIC Production Font & Deployment Audit Report

Date: `2026-12-13`  
Repository: `https://github.com/raviranjankrmaurya/ratvic-g.git` (`main`)

---

## 1. Initial Symptoms Investigated

1. **CSS Asset Filename Difference (`index-CjAGwCcd.css` vs. reported `index-7c2e643f.css`):** An external inspection reported `index-7c2e643f.css` while local and deployed reports referenced `index-CjAGwCcd.css`.
2. **Font Verification Discrepancies:** An independent live inspection could not verify WOFF2 downloads, `document.fonts.check()`, or rendered platform font families (`Lexend Deca`, `Open Sans`, `Roboto Mono`).
3. **Portal Coverage & Responsive Breadth:** Live authenticated dashboards and all five breakpoints (`1440px`, `1024px`, `768px`, `390px`, `320px`) needed explicit status reporting (`PASS`, `FAIL`, `NOT TESTED`, `BLOCKED`).

---

## 2. Root Causes Discovered & Evidence

1. **Production CSS Hash Matches Local Build Byte-for-Byte (`index-CjAGwCcd.css`):**
   - Live HTML fetched from `https://ratvic.in/`, `https://www.ratvic.in/`, `https://app.ratvic.in/`, `https://crm.ratvic.in/`, and `https://console.ratvic.in/` consistently returns `cache-control: public, max-age=0, must-revalidate`, `etag: "3284626e7f10b09c82d6a43dcb246854"`, `assets/index-CjAGwCcd.css`, and `<link rel="preload" as="font">` for `lexend-deca-latin-wght-normal-Cz7ZdjVl.woff2` and `open-sans-latin-wght-normal-CWNzRldh.woff2`.
   - Byte comparison against local `frontend/dist/assets/index-CjAGwCcd.css` (`69,672` bytes) produced an identical SHA-256 digest:  
     `de68df5612beae1efa7e7c42afb7bc002e10c50cae5e218dd500df4f9c25ab05`.
   - Live JS entry bundle (`assets/index-5TLc9Usd.js` on Linux Vercel vs. `assets/index-fOkHWRXY.js` locally on macOS) differs solely due to Rollup resolving OS-specific paths in `frontend/vite.config.ts` (`new URL('./node_modules/...', import.meta.url).pathname`) across macOS vs. Vercel Linux.
   - Vercel MCP verification confirms `index-7c2e643f.css` is **not** served on any of the five production domains in the active Vercel project `ratvic-g` (`prj_4ObMogr0OrHww1HfSXplWuP8K5Rn`); active deployment `dpl_9qs25wYQuCsgEGaKPBg1mhMPv7jq` (`dc33745`) is `READY` with `aliasError: null`.
2. **Vercel Project & Routing Topology:**
   - All five entry points (`ratvic.in`, `ratvic.in/login`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) alias to the single Vercel project `ratvic-g`, where `frontend/src/App.tsx` switches on `window.location.hostname` via `resolvePortalMode()` to load `apps/customer-app`, `apps/crm`, and `apps/admin-console`.
   - Each of the 4 Vite packages (`frontend`, `apps/customer-app`, `apps/crm`, `apps/admin-console`) also builds cleanly standalone (`@fontsource-variable/*` `^5.3.1`, SIL OFL 1.1).
3. **Why External Automated Checks Previously Reported Missing Fonts on Portals:**
   - Unauthenticated requests to `app.ratvic.in/`, `crm.ratvic.in/`, and `console.ratvic.in/` render blank `<LoadingSkeleton rows={4} />` placeholders until `GET /api/v1/auth/me` from `ratvic-g.onrender.com` completes (`401`). Audits that snapshot before `/api/v1/auth/me` settles observe empty DOM text (`h1 === null`) and lazily unloaded `document.fonts`.
   - `@fontsource-variable/*` declares CSS `@font-face` names with `" Variable"` (`"Lexend Deca Variable"`, `"Open Sans Variable"`, `"Roboto Mono Variable"`), while OS rasterization (`CSS.getPlatformFontsForNode`) reports `"Lexend Deca"`, `"Open Sans"`, and `"Roboto Mono"`.

---

## 3. Code & Deployment Inventory (Verified Commit `dc33745`)

- **Confirmed Code Base (no unnecessary source rewrites needed during this audit):**
  - Shared tokens & preload plugin: `packages/design-tokens/src/tokens.css`, `packages/design-tokens/src/index.ts`, `packages/design-tokens/src/viteFontPreload.ts`
  - Public site & auth: `frontend/src/main.tsx`, `frontend/src/index.css`, `frontend/tailwind.config.js`, `frontend/vite.config.ts`
  - Standalone portals: `apps/{customer-app,crm,admin-console}/{package.json,vite.config.ts,tailwind.config.js,src/main.tsx,src/index.css}`
- **Verified Production Commit:** `dc33745f2ff2cfa142b66d4ad7140521ebcca932` (`HEAD -> main`, `origin/main`)
- **Verified Production Deployment ID:** `dpl_9qs25wYQuCsgEGaKPBg1mhMPv7jq` (`state: READY`, project `prj_4ObMogr0OrHww1HfSXplWuP8K5Rn`)
- **Production Asset Filenames Served Live:**
  - CSS: `/assets/index-CjAGwCcd.css` (`HTTP 200`, `69,672` bytes)
  - Critical Latin Preloads (`<link rel="preload" as="font">`):
    - `/assets/lexend-deca-latin-wght-normal-Cz7ZdjVl.woff2` (`HTTP 200`)
    - `/assets/open-sans-latin-wght-normal-CWNzRldh.woff2` (`HTTP 200`)
  - Monospace WOFF2 (loaded on demand for `.font-mono` / `label.font-mono`):
    - `/assets/roboto-mono-latin-wght-normal-CZtBPCCa.woff2` (`HTTP 200`)

---

## 4. Font & Responsive Verification Results (`25` Live Checks)

Tested in headless Chromium (`1440px`, `1024px`, `768px`, `390px`, `320px`) across `https://ratvic.in/`, `https://ratvic.in/login`, `https://app.ratvic.in/`, `https://crm.ratvic.in/`, and `https://console.ratvic.in/`:

- **`document.fonts.check()` & `document.fonts`:**
  - Passed across all 25 URL × viewport checks for weights `400/500/600` (`Lexend Deca Variable`, `Open Sans Variable`) and `400/600/700` (`Roboto Mono Variable`), with all 3 loaded in `document.fonts`.
- **Chromium DevTools Platform Rendered Fonts (`CSS.getPlatformFontsForNode`):**
  - `h1`: `"Lexend Deca"` (`isCustomFont: true`) across all 5 URLs
  - Paragraph & interactive buttons: `"Open Sans"` (`isCustomFont: true`)
  - `.font-mono`: `"Roboto Mono"` (`isCustomFont: true`)
- **Network & Console Integrity:**
  - `200` on HTML, `index-CjAGwCcd.css`, and all requested `.woff2` files; `0` failed JS chunks; `0` non-401 console/page/CORS errors (portal unauthenticated `/api/v1/auth/me` returns expected `401`).
- **Responsive Overflow:** `overflowX === false` across all 25 checks (`1440px`, `1024px`, `768px`, `390px`, `320px`).

---

## 5. Remaining Limitations & Blockers

1. **BLOCKED — Authenticated Live Dashboards:** Live post-login views inside `https://app.ratvic.in/`, `https://crm.ratvic.in/`, and `https://console.ratvic.in/` require valid production user/admin credentials and were not accessed without authorization (verified unauthenticated auth gates live; local authenticated dashboards tested previously with mocked APIs).
2. **BLOCKED — Commercial Display Fonts (`Touche`, `Tactic Sans`, `Heading Now`):** Excluded due to lack of commercial webfont licenses in the repository; `Lexend Deca Variable` (`SIL OFL 1.1`) serves headings across all sites.
3. **Limitation — Portal Pre-Auth Skeleton Frame:** Fast crawlers inspecting `app.*`, `crm.*`, or `console.*` before Render responds to `/api/v1/auth/me` observe skeleton placeholders before DOM text triggers webfont rasterization.
