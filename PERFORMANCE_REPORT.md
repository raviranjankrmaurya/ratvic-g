# RATVIC Performance & Core Web Vitals Report

**Measured Baseline:** PageSpeed Insights (Mobile `84` / Desktop `99`) provided prior to remediation.  
**Post-Optimization Lab Benchmark:** Official Google Lighthouse CLI running in GitHub Actions against `npm run build && vite preview --port 5173`.

---

## Core Web Vitals & Lighthouse Scores (Before vs After)

| Metric | Mobile Before (PSI) | Mobile After (Lighthouse CI) | Desktop Before (PSI) | Desktop After (Lighthouse CI) |
| :--- | :--- | :--- | :--- | :--- |
| **Performance** | `84` | **`100`** | `99` | **`100`** |
| **Accessibility** | `96` | **`100`** | `96` | **`100`** |
| **Best Practices** | `96` | **`100`** | `96` | **`100`** |
| **SEO** | `100` | **`100`** | `100` | **`100`** |
| **FCP** | `1.9 s` | **`0.9 s`** | `0.4 s` | **`0.3 s`** |
| **LCP** | `3.8 s` | **`1.6 s`** | `0.9 s` | **`0.4 s`** |
| **Speed Index** | `4.3 s` | **`0.9 s`** | `0.6 s` | **`0.3 s`** |
| **TBT** | `70 ms` | **`20 ms`** | `0 ms` | **`0 ms`** |
| **CLS** | `0.049` | **`0`** | `0.001` | **`0`** |
| **INP** | `NOT MEASURED` (No CrUX field data) | `NOT MEASURED` (Lab Lighthouse measures TBT cleanly) | `NOT MEASURED` | `NOT MEASURED` |

---

## Asset & Bundle Optimizations

### JavaScript & CSS (`frontend/vite.config.ts`)
- `frontend/src/App.tsx`: Made `HomePage` eager (eliminating route-chunk round trip to LCP Hero image), moved all 9 auth pages (`LoginPage`–`OnboardingPage`) into lazy chunks, and removed unused `framer-motion` `<MotionConfig>` from the root entry.
- `frontend/src/pages/HomePage.tsx`: Deferred optional CMS revalidation `useQuery` calls (`1800ms`) until after initial Hero paint.
- Latest CI production build chunks (`frontend/dist/assets/`, run `#48996448058`):
  - Entry CSS (`index-*.css`): `38.89 kB` raw (**`7.46 kB` gzip**)
  - Entry JS (`index-*.js`): `126.24 kB` raw (**`32.95 kB` gzip**)
  - Shared React vendor (`vendor-*.js`): `165.48 kB` raw (`54.14 kB` gzip)
  - TanStack Query (`query-*.js`): `42.19 kB` raw (`12.72 kB` gzip)
  - Framer Motion (`motion-*.js`): `114.67 kB` raw (`37.88 kB` gzip — isolated to lazy sub-pages/portals)

### Image Optimization (`frontend/public/`)
- **Navbar / Footer / Favicon Logo**: Created `/ratvic-logo-64.png` (`64×64`, **`3,793` bytes**) replacing the `78,685`-byte (`1024×1024`) `ratvic-logo.png` in navbar/footer/favicon.
- **24 Hero & Feature Illustrations (`frontend/public/assets/images/*.webp`)**:
  - Re-encoded all `24` `800×450` WebP assets from `135,036` bytes (`131.9 KiB` lossless each; `3,164.9 KiB` total) to **`33,054–70,258` bytes** each (`1,303.8 KiB` total).
  - Generated `24` responsive `400×225` mobile variants (`*-400.webp`, **`5,564–7,550` bytes** each; `156.4 KiB` total).
  - Specifically, mobile Hero LCP (`hero-enterprise-technology-400.webp`) dropped from **`135,036` bytes -> `6,754` bytes (~95% reduction)**, preloaded via `<link rel="preload" as="image" imagesrcset="..." fetchpriority="high">` in `frontend/index.html` and rendered with `loading="eager"`, `decoding="sync"`, `fetchPriority="high"`, `width={800}`, `height={450}`.
  - Below-the-fold cards in `packages/ui/src/components/MotionPrimitives.tsx` (`ImageReveal`) use `loading="lazy"`, `decoding="async"`, explicit `width`/`height`, and responsive `srcSet`/`sizes`.

### Font Loading & Caching
- Switched Google Fonts (`Inter` + `JetBrains Mono`) to non-blocking `rel="preload" as="style"` activated via `/theme-init.js` with `display=optional` (eliminating late font-swap mobile CLS `0.128` -> `0`).
- `/assets/(.*)` served with `Cache-Control: public, max-age=31536000, immutable` on Vercel (`verified live via curl`).
