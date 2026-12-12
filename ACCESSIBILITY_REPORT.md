# RATVIC Accessibility Report (WCAG 2.2 AA)

**Post-Remediation Lighthouse Accessibility Score:** **`100` (Mobile & Desktop)** in CI Lighthouse (`#48994640995`).

---

## Verified Issues & Implemented Fixes

1. **Primary CTA Color Contrast (`4.42:1` -> `5.20:1`)**
   - **File:** `packages/design-tokens/src/tokens.css`, `packages/ui/src/components/ButtonsAndHeadings.tsx`, `frontend/src/pages/HomePage.tsx`, `ContactPage.tsx`, `BookConsultationPage.tsx`, `frontend/src/pages/auth/*.tsx`
   - **Fix:** Switched `#007A74` button foreground text from `#E8EDF2` (`4.42:1`) to `#FFFFFF` (`5.20:1`), clearing WCAG AA `4.5:1` for normal text in both dark and light modes.

2. **Light-Mode Semantic Status & Variance Contrast (`2.02:1–3.76:1` -> `4.71:1–6.47:1`)**
   - **File:** `packages/design-tokens/src/tokens.css`
   - **Fix:** Added `html.light` overrides for `.text-[#22C55E]` -> `#15803D` (`5.02:1` on `#FFFFFF`), `.text-[#F59E0B]` -> `#B45309` (`5.02:1` on `#FFFFFF`), and `.text-[#EF4444]` -> `#B91C1C` (`6.47:1` on `#FFFFFF`). Non-color status icons (`CheckCircle2`, `AlertTriangle`, `ShieldAlert`) and text labels accompany colors in `ReconciliationPreview.tsx`.

3. **Skip-to-Content Keyboard Navigation**
   - **File:** `frontend/src/components/layout/PublicLayout.tsx`
   - **Fix:** Added keyboard-focusable `<a href="#main-content">Skip to main content</a>` targeting `<main id="main-content" tabIndex={-1}>`.

4. **Mobile Navigation Accessibility & Focus Management**
   - **File:** `frontend/src/components/layout/Navbar.tsx`, `frontend/e2e/ratvic.spec.ts`
   - **Fix:** Set hamburger button to `h-11 w-11` (`44×44px`) with `aria-expanded`, `aria-controls="mobile-nav-drawer"`, `aria-label="Toggle navigation menu"`, Escape-key dismissal, visible `focus-visible:ring-2 focus-visible:ring-[#3DDC97]` rings, and `min-h-[44px]` drawer/auth links.

5. **Form Controls & Tables**
   - Verified associated `<label htmlFor="...">` bindings across `ReconciliationPreview.tsx` (`#tol-select`), `ContactPage.tsx`, `BookConsultationPage.tsx`, and auth forms; added `Swipe columns ->` mobile affordance above `.overflow-x-auto` reconciliation table.

6. **Reduced Motion Support**
   - Preserved `@media (prefers-reduced-motion: reduce)` CSS rules in `packages/design-tokens/src/tokens.css` and eliminated `opacity: 0` viewport traps in `packages/ui/src/components/MotionPrimitives.tsx`.

---

## Remaining Limitations / Manual Audits

- Full manual screen-reader (VoiceOver / NVDA) walkthroughs across authenticated portal sub-pages (`app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`) were not performed interactively after host Chrome DevTools became inactive; Playwright and Lighthouse automated accessibility checks verified public and auth routes (`100` A11y).
