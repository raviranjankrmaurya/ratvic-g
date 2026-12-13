# RATVIC Performance & Core Web Vitals Report

**Measured Baseline:** PageSpeed Insights (Mobile `84` / Desktop `99`) reported prior to optimization.  
**Post-Redesign Lab Benchmark:** Official Google Lighthouse CLI in GitHub Actions (`#49069475290`) against `npm run build && vite preview --port 5173`.

---

## Core Web Vitals & Lighthouse Scores (Before vs After)

| Metric | Mobile Before (PSI) | Mobile After (`CI #49069475290`) | Desktop Before (PSI) | Desktop After (`CI #49069475290`) |
| :--- | :--- | :--- | :--- | :--- |
| **Performance** | `84` | **`100`** | `99` | **`100`** |
| **Accessibility** | `96` | **`100`** | `96` | **`100`** |
| **Best Practices** | `96` | **`100`** | `96` | **`100`** |
| **SEO** | `100` | **`100`** | `100` | **`100`** |
| **FCP** | `1.9 s` | **`0.9 s`** | `0.4 s` | **`0.2 s`** |
| **LCP** | `3.8 s` | **`1.3 s`** | `0.9 s` | **`0.4 s`** |
| **Speed Index** | `4.3 s` | **`0.9 s`** | `0.6 s` | **`0.2 s`** |
| **TBT** | `70 ms` | **`10 ms`** | `0 ms` | **`0 ms`** |
| **CLS** | `0.049` | **`0`** | `0.001` | **`0`** |
| **INP (Field CrUX)** | `Unavailable` (No CrUX field data) | `Unavailable` (Lab Lighthouse does not collect field INP; TBT is `10 ms` mobile / `0 ms` desktop) | `Unavailable` | `Unavailable` |

---

## Asset & Bundle Optimizations

### JavaScript & CSS (`frontend/vite.config.ts`)
- Eager `HomePage` import in `frontend/src/App.tsx` eliminates lazy route round trips before LCP Hero paint; auth/onboarding/sub-pages load in code-split lazy chunks (`MotionConfig` & `framer-motion` isolated to lazy portal/sub-pages).
- Optional homepage CMS background revalidation `useQuery` calls defer `1800ms` after Hero paint.
- Verified CI (`#49000732991`) entry assets in `frontend/dist/assets/`:
  - Entry CSS (`index-AZdl126V.css`): `38.92 kB` raw (**`7.47 kB` gzip**)
  - Entry JS (`index-BBFOLJae.js`): `126.66 kB` raw (**`33.03 kB` gzip**)

### Images & Fonts
- **Logo:** `/ratvic-logo-64.png` (`64×64`, `3,793` bytes) replaces `78,685`-byte `ratvic-logo.png` in navbar, footer, and favicon.
- **Homepage Photography & WebP Compression (`frontend/public/assets/images/`):** Exported 28 responsive `.webp` photography variants across 13 original industrial/architectural assets (`546.8 kB` total across all 28 files). Hero visual (`hero-operations-facility.webp`, `1440×810`, `44.4 kB`, plus `800×450` `20.9 kB` and `400×225` `6.9 kB`) preloads eagerly with `fetchpriority="high"` and `decoding="sync"`, while all 6 Service cards and 5 Industry cards (`15.3–41.3 kB` main / `5.0–12.2 kB` `-400.webp`) use `loading="lazy"` with explicit dimensions. Previously compressed schematic assets (`800×450` / `400×225`) remain active for detail architecture routes.
- **Fonts & Caching:** Non-blocking Google Fonts preload activated by `/theme-init.js` with `display=optional` (`0` layout shift). Static `/assets/*` cached with `public, max-age=31536000, immutable`.
