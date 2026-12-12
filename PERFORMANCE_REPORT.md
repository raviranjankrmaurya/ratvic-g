# RATVIC Performance & Core Web Vitals Report

**Measured Baseline:** PageSpeed Insights (Mobile `84` / Desktop `99`) reported prior to optimization.  
**Post-Optimization Lab Benchmark:** Official Google Lighthouse CLI in GitHub Actions (`#49000732991`) against `npm run build && vite preview --port 5173`.

---

## Core Web Vitals & Lighthouse Scores (Before vs After)

| Metric | Mobile Before (PSI) | Mobile After (`CI #49000732991`) | Desktop Before (PSI) | Desktop After (`CI #49000732991`) |
| :--- | :--- | :--- | :--- | :--- |
| **Performance** | `84` | **`100`** | `99` | **`100`** |
| **Accessibility** | `96` | **`100`** | `96` | **`100`** |
| **Best Practices** | `96` | **`100`** | `96` | **`100`** |
| **SEO** | `100` | **`100`** | `100` | **`100`** |
| **FCP** | `1.9 s` | **`0.9 s`** | `0.4 s` | **`0.3 s`** |
| **LCP** | `3.8 s` | **`1.6 s`** | `0.9 s` | **`0.4 s`** |
| **Speed Index** | `4.3 s` | **`0.9 s`** | `0.6 s` | **`0.3 s`** |
| **TBT** | `70 ms` | **`30 ms`** | `0 ms` | **`0 ms`** |
| **CLS** | `0.049` | **`0`** | `0.001` | **`0`** |
| **INP (Field CrUX)** | `Unavailable` (No CrUX field data) | `Unavailable` (Lab Lighthouse does not collect field INP; TBT is `30 ms` mobile / `0 ms` desktop) | `Unavailable` | `Unavailable` |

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
- **24 Hero & Card WebP Illustrations (`frontend/public/assets/images/`):** Compressed all `800×450` WebP assets from `135,036` bytes each down to `33,054–70,258` bytes and generated `400×225` mobile variants (`*-400.webp`, `5,564–7,550` bytes); mobile Hero LCP image (`hero-enterprise-technology-400.webp`) is preloaded via `imagesrcset` + `fetchpriority="high"`, while below-the-fold images use `loading="lazy"`.
- **Fonts & Caching:** Non-blocking Google Fonts preload activated by `/theme-init.js` with `display=optional` (`0` layout shift). Static `/assets/*` cached with `public, max-age=31536000, immutable`.
