# RATVIC Accessibility Report (WCAG 2.2 AA)

**Post-Upgrade Lab Accessibility Score:** **`100` (Mobile & Desktop)** in CI Lighthouse (`#49088515814`, audited in OS Light Mode).

---

## Verified Fixes

1. **Color Contrast (`4.42:1` -> `5.20:1` primary CTA; system-aware light & dark palettes)**
   - Enforced `#FFFFFF` foreground on `#007A74` (`5.20:1`) across `tokens.css`, `ButtonsAndHeadings.tsx`, marketing pages, auth pages, and portals.
   - Verified Light UI palette (`#F5F7FA` background, `#FFFFFF` surfaces, `#EDF2F7` elevated surfaces, `#17212B` main text, `#667085` secondary text, `#E1E7ED` borders, `#16A982` accent with `#0D7A5E` high-contrast text token, `#B45309`, `#B91C1C`, `#0369A1`), paired with `.ratvic-media-surface` dark scrim and `.ratvic-glass-card` dark translucent protection inside hero and featured solution panels.

2. **Skip Navigation & Landmark Structure**
   - `PublicLayout.tsx` renders `<a href="#main-content">Skip to main content</a>` targeting `<main id="main-content" tabIndex={-1}>`.

3. **Mobile Navigation, Focus Management & Touch Targets (`44px+`)**
   - `Navbar.tsx` mobile hamburger button (`44×44px`) sets `aria-expanded`, `aria-controls="mobile-nav-drawer"`, `aria-label`, Escape dismissal, and visible `focus-visible:ring-2 focus-visible:ring-[#3DDC97]` outlines; navbar `<ThemeSwitcher />` uses an accessible `radiogroup` (`Light theme`, `Dark theme`, `System theme`), and `AiSearchModal` closes on `Escape`.
   - Portal mobile drawer buttons in `apps/crm/src/App.tsx`, `apps/admin-console/src/App.tsx`, and primary auth/form CTAs enforce `min-h-[44px]` (`44px+`).

4. **Forms, Validation & Tables**
   - `ContactPage.tsx` and `BookConsultationPage.tsx` expose visible `*` required markers, `required`, `aria-required="true"`, `aria-invalid`, `aria-describedby` error IDs, `role="alert"` submission error regions, and `role="status"` live confirmation regions.
   - `ReconciliationPreview.tsx` binds `<label htmlFor="tol-select">` and adds a mobile `Swipe columns ->` affordance above `.overflow-x-auto`.

5. **Reduced Motion**
   - `tokens.css` preserves `@media (prefers-reduced-motion: reduce)` overrides; `MotionPrimitives.tsx` avoids `opacity: 0` viewport traps; portal apps wrap routes in `<MotionConfig reducedMotion="user">`.

---

## Remaining Limitations

- Automated checks (Lighthouse `100` Accessibility + Playwright keyboard/ARIA assertions) do not replace manual assistive-technology testing. Interactive VoiceOver / NVDA walkthroughs across authenticated dashboards (`app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) remain unexecuted without a live signed-in assistive-tech test session.
