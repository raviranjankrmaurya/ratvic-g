# RATVIC Accessibility Report (WCAG 2.2 AA)

**Post-Remediation Lab Accessibility Score:** **`100` (Mobile & Desktop)** in CI Lighthouse (`#49000732991`).

---

## Verified Fixes

1. **Color Contrast (`4.42:1` -> `5.20:1` primary CTA; light-mode semantic overrides)**
   - Enforced `#FFFFFF` foreground on `#007A74` (`5.20:1`) across `tokens.css`, `ButtonsAndHeadings.tsx`, marketing pages, auth pages, and portals.
   - Added `html.light` AA overrides for semantic statuses (`#15803D` `5.02:1`, `#B45309` `5.02:1`, `#B91C1C` `6.47:1`), paired with non-color icons (`CheckCircle2`, `AlertTriangle`, `ShieldAlert`) and explicit text labels.

2. **Skip Navigation & Landmark Structure**
   - `PublicLayout.tsx` renders `<a href="#main-content">Skip to main content</a>` targeting `<main id="main-content" tabIndex={-1}>`.

3. **Mobile Navigation, Focus Management & Touch Targets (`44px+`)**
   - `Navbar.tsx` mobile hamburger button (`44×44px`) sets `aria-expanded`, `aria-controls="mobile-nav-drawer"`, `aria-label`, Escape dismissal, and visible `focus-visible:ring-2 focus-visible:ring-[#3DDC97]` outlines.
   - Portal mobile drawer buttons in `apps/crm/src/App.tsx`, `apps/admin-console/src/App.tsx`, and primary auth/form CTAs enforce `min-h-[44px]` (`44px+`).

4. **Forms, Validation & Tables**
   - `ContactPage.tsx` and `BookConsultationPage.tsx` expose visible `*` required markers, `required`, `aria-required="true"`, `aria-invalid`, `aria-describedby` error IDs, `role="alert"` submission error regions, and `role="status"` live confirmation regions.
   - `ReconciliationPreview.tsx` binds `<label htmlFor="tol-select">` and adds a mobile `Swipe columns ->` affordance above `.overflow-x-auto`.

5. **Reduced Motion**
   - `tokens.css` preserves `@media (prefers-reduced-motion: reduce)` overrides; `MotionPrimitives.tsx` avoids `opacity: 0` viewport traps; portal apps wrap routes in `<MotionConfig reducedMotion="user">`.

---

## Remaining Limitations

- Automated checks (Lighthouse `100` Accessibility + Playwright keyboard/ARIA assertions) do not replace manual assistive-technology testing. Interactive VoiceOver / NVDA walkthroughs across authenticated dashboards (`app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) remain unexecuted without a live signed-in assistive-tech test session.
