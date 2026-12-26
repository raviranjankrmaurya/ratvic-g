# RATVIC — UI, Responsive & Accessibility Audit Report

**Audit Date:** 2026-12-26  
**Scope:** Multi-viewport visual layout, overflow, interactive controls, design consistency, and WCAG 2.2 AA alignment across `ratvic.in`, `app.ratvic.in`, `console.ratvic.in`, and `crm.ratvic.in`.

---

## 1. Tested Viewports Matrix

| Domain | Routes Tested Responsive | Desktop (`1920x1080`, `1440x900`, `1366x768`) | Tablet (`1024x768`, `768x1024`) | Mobile (`430x932`, `390x844`, `360x800`) |
| --- | --- | --- | --- | --- |
| `https://ratvic.in` | `/`, `/solutions/invoice-po-reconciliation`, `/login`, plus all 31 routes at `1440x900` & detail routes at `390x844` | 0px page overflow; `Solutions`/`Industries`/`Platform`/`Company` dropdowns & Escape pass | `768x1024` collapses to mobile drawer toggle cleanly; sticky header stays at `y=0`, 65px height | 0px page overflow; mobile drawer 2-column grid + Dark/Light + 7-locale menu work; inner evaluator table scrolls inside 308px box |
| `https://app.ratvic.in` | `/` (gate + auth), `/reconciliation`, `/documents`, `/agents`, `/settings` + all 16 routes at `1440x900` | 0px overflow; sidebar collapses `260px -> 72px -> 260px`; `Cmd+K`, Dark/Light, Bell popover pass | `768x1024` opens `288px` overlay drawer without pushing content sideways | 0px page overflow; **Notifications popover overflows left (`x < 0`) at `390x844`**; **Topbar search truncates to `"Se..."` at `390px` and loses label at `360px`** |
| `https://console.ratvic.in` | `/` (gate + auth), `/organizations`, `/audit-security`, `/system-config` + all 12 routes at `1440x900` | 0px overflow; sidebar collapse `260px -> 72px -> 260px`; quickJump, Alerts, Runtime Health work | `768x1024` mobile drawer opens & closes on Escape | 0px page overflow; wide tables (`721px`–`1111px`) sit in horizontal scroll wrappers; **Alerts button unlabelled at `390x844`/`360x800`** |
| `https://crm.ratvic.in` | `/` (gate + auth), `/pipeline`, `/leads`, `/email-campaigns` + all 11 routes at `1440x900` | 0px overflow; Kanban 6 columns, `Cmd+K`, Dark/Light, Attention Queue popover cleanly inside viewport (`x=1044..1332`) | `768x1024` Kanban flows cleanly to 2 columns; mobile drawer works | 0px page overflow; Kanban stacks cleanly to 1 column (`390px`/`360px`); Attention Queue popover fits cleanly (`x=2..290, w=288` at `390x844`) |

---

## 2. Detailed UI & Responsive Defects

### U-01 [P1] — Customer App Notifications Popover Clipped Left at `390x844`
- **Route:** All `https://app.ratvic.in/*` routes (`390x844` & narrower mobile screens)
- **Root Cause:** In `apps/customer-app/src/components/AppShell.tsx` (line 311), the notifications popover uses `absolute right-0 top-11 z-50 w-80` anchored to `<div ref={notifRef} className="relative">`. Because the bell icon sits left of ThemeSwitcher and Avatar (around `x ≈ 290px` on `390px` viewport), anchoring `right-0` with `w-80` (`320px`) pushes the left edge to `~ -30px`.
- **Evidence:** `browser_sandbox/screenshots/step_138_shot_3_mobile_notif_390.png` (`"Notifications"` rendered clipped as `"otifications"`).
- **Recommended Fix:** Use viewport-constrained mobile positioning: `fixed inset-x-3 top-16 z-50 w-auto sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-80`.

### U-02 [P2] — Workspace Topbar Search Truncates & Loses Accessible Name (`390px` / `360px`)
- **Route:** `https://app.ratvic.in/*` at `390x844` and `360x800`
- **Root Cause:** `packages/ui/src/design-system/WorkspaceShell.tsx` (line 413) renders `<button type="button" onClick={onSearchButtonClick}>` containing `<span className="truncate">{searchPlaceholder}</span>` without `aria-label`. At `390x844` it truncates to `"Se..."`; at `360x800` flexbox shrinks the span to `0px`, leaving an unlabelled icon-only button.
- **Evidence:** `step_138_shot_3_mobile_notif_390.png` and `step_128_shot_1_vp360_home.png`.
- **Recommended Fix:** Add `aria-label={searchPlaceholder}` on the search button and render a clean icon-only circle on `< sm:` or hide placeholder text gracefully below `400px`.

### U-03 [P2] — Public PO-to-Invoice Evaluator Table Requires Horizontal Swipe on Mobile
- **Route:** `https://ratvic.in/` and `https://ratvic.in/solutions/invoice-po-reconciliation` (`430x932`, `390x844`, `360x800`)
- **Problem:** The 5-column evaluator table renders `447.8px` wide inside a `308px` scroll wrapper (`"Swipe columns ->"`), hiding the `Status` verdict (`MATCHED`, `PRICE_VARIANCE_EXCEEDED`) off-screen until swiped horizontally.
- **Evidence:** `browser_sandbox/screenshots/step_24_shot_1.png`.
- **Recommended Fix:** Switch line items in `frontend/src/components/interactive/ReconciliationPreview.tsx` to a stacked card list below `sm:` so SKU, variance, and status badge remain visible without horizontal swiping.

### U-04 [P2] — Narrow Screen Stepper Clipping, Placeholder Clipping, and Button Wrapping
- **Routes:** `app.ratvic.in/reconciliation` (`390x844`), `app.ratvic.in/documents` (`360x800`), `crm.ratvic.in/deals` (intermediate widths)
- **Problem:**
  - `/reconciliation` 7-step progress indicator clips step 3 label at `390x844`.
  - `/documents` search placeholder clips (`"...supplier, filenam"`) at `360x800` (`step_128_shot_2_vp360_documents.png`).
  - `/deals` primary action `+ New Deal` wraps onto 2 lines at narrower container widths.
- **Recommended Fix:** Make the 7-step indicator horizontally scrollable or compact numeric pills on `< md:`, shorten the documents filter placeholder (e.g., `"Search documents..."`), and add `whitespace-nowrap` to primary action buttons.

### U-05 [P2] — Full-Main Skeleton Replacement During Filter Refetch
- **Routes:** `https://app.ratvic.in/analytics` and `https://crm.ratvic.in/`
- **Problem:** Clicking `7D`/`30D`/`90D`/`12M` (or `ALL`) unmounts `<main>`—including the page `<h1>` and filter toolbar—and replaces the page with loading skeletons until the API responds.
- **Recommended Fix:** Use React Query `placeholderData: keepPreviousData` and show a subtle inline spinner/opacity state on KPI/chart cards while keeping headers and range controls mounted.

### U-06 [P3] — KPI Subtitle Truncation & Public Mobile Drawer Contrast Polish
- **Routes:** `app.ratvic.in/` & `app.ratvic.in/analytics` (`1440x900`); `ratvic.in` mobile menu (`390x844`)
- **Problem:** Several KPI card hint lines truncate with `...` even at `1440x900`; in `final_step_69.png`, secondary labels inside the dark mobile navigation drawer appear visually dim against `#141A20`.
- **Recommended Fix:** Remove unnecessary `truncate` on KPI hint copy where wrapping to 2 lines fits cleanly, and verify muted nav link tokens meet >= 4.5:1 WCAG AA contrast against `#141A20`.

---

## 3. Accessibility Findings (WCAG 2.2 AA Targets)

| Check Area | Public (`ratvic.in`) | Customer App (`app.ratvic.in`) | Admin Console (`console.ratvic.in`) | CRM (`crm.ratvic.in`) |
| --- | --- | --- | --- | --- |
| Single `<h1>` per page | **PASS** (1 `<h1>` on all 31 routes checked) | **PARTIAL** (15/16 main routes have 1 `<h1>`; `/documents/:id/structured-review` error state has `0` `<h1>`) | **FAIL (P1)** (`h1Count = 0` on all 12 routes; starts at `<h2>`) | **PASS** (1 `<h1>` on all 11 routes + `/companies/:id`) |
| Icon-only buttons labelled | **PASS** | **FAIL (P2)** (360px search trigger lacks `aria-label`) | **FAIL (P1)** (390px/360px Alerts button lacks `aria-label`) | **PASS** (Bell button has `aria-label="Operational reminders"`) |
| Form labels & controls | **PASS** (Contact, Book Demo, Login, Signup labelled) | **MINOR (P3)** (Hidden `<input type="file">` inside dropzone button lacks explicit `aria-label`) | **FAIL (P2)** (Filter inputs/selects on 10 modules lack `<label>`/`aria-label`) | **FAIL (P2)** (Owner/assignee filter inputs & Deals bulk checkbox on 6 views lack `<label>`/`aria-label`) |
| Valid interactive semantics | **PASS** | **FAIL (P2)** (`/` wraps `<button>Run Reconciliation</button>` inside `<Link>`) | **PASS** | **PASS** |
| Images & `alt` attributes | **PASS** (0 broken images, 0 missing alt attributes) | **PASS** | **PASS** | **PASS** |
| Keyboard `Escape` & focus | **PASS** (MegaMenu & MobileDrawer close on `Escape`; focus rings visible) | **PASS** (`Cmd+K`, Bell popover, Mobile drawer close on `Escape`) | **PASS** (Mobile drawer closes on `Escape`) | **PASS** (`Cmd+K`, Notifications popover, Mobile drawer close on `Escape`) |
| Reduced motion support | **PASS** (`MotionConfig reducedMotion="user"` enabled) | **PASS** (`MotionConfig reducedMotion="user"`) | **PASS** (`MotionConfig reducedMotion="user"`) | **PASS** (`MotionConfig reducedMotion="user"`) |
| Programmatic contrast scan | **NOT TESTED** (`page.evaluate()` / Lighthouse disabled in sandbox; visual check surfaced dim drawer text in `final_step_69.png`) | Visual pass in dark/light screenshots | Visual pass in dark/light screenshots | Visual pass in dark/light screenshots |

---

## 4. Typography & Theme Consistency
- **Fonts:** Webfont bundles (`lexend-deca-latin-wght-normal`, `lexend-deca-latin-ext-wght-normal`, `open-sans-latin-wght-normal`) load cleanly with HTTP `200`. Exact `getComputedStyle().fontFamily` could not be queried via `page.evaluate()` due to sandbox restriction (`webview_browser`).
- **Dark / Light Themes:** Tested on `ratvic.in` (`1440x900` & `390x844`), `app.ratvic.in` (`1440x900`), `console.ratvic.in` (`1440x900`), and `crm.ratvic.in` (`1440x900`). Theme toggles transition cleanly and remain responsive without introducing layout shifts or unreadable white-on-white surfaces.
