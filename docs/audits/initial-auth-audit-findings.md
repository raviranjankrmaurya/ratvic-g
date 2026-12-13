# RATVIC — Phase 1 Authentication & Production Inspection Findings

**Inspection Date:** December 13, 2026  
**Branch / Commit:** `main` @ `99dec52e7ecf0fc7724170ffe006dd2dff2a1c89` (`origin/main` aligned)  
**Vercel Production Deployment:** `dpl_AhBZareCtRyioSkT7je4Zi2jeXy4` (`READY`, commit `99dec52e7ecf0fc7724170ffe006dd2dff2a1c89`)

## 1. Authentication Entry Points Mapped

- **Public Corporate Login & Signup (`https://ratvic.in/login`, `/signup`, `/verify-email`, `/forgot-password`, `/reset-password`):**
  - Frontend: `frontend/src/pages/auth/LoginPage.tsx`, `SignUpPage.tsx`, `VerifyEmailPage.tsx`, `ForgotPasswordPage.tsx`, `ResetPasswordPage.tsx`, `AuthContext.tsx`, `frontend/src/lib/api.ts`, `packages/api-client/src/index.ts`.
- **Customer Portal (`https://app.ratvic.in/`):**
  - Mounted via `resolvePortalMode()` in `frontend/src/App.tsx` -> `apps/customer-app/src/App.tsx`, calling `/api/v1/auth/login` and `/api/v1/auth/me` via Vercel same-origin `/api/*` rewrite to `https://ratvic-g.onrender.com`.
- **CRM Portal (`https://crm.ratvic.in/`):**
  - Mounted via `apps/crm/src/App.tsx` (restricted to `ADMIN`, `CRM_MANAGER`, `SALES_REP`, `MARKETING_MANAGER`, `VIEWER` on frontend and `@PreAuthorize` on `CrmController`).
- **Admin Console (`https://console.ratvic.in/`):**
  - Mounted via `apps/admin-console/src/App.tsx` (restricted to `ADMIN` on frontend and `@PreAuthorize("hasRole('ADMIN')")` on `AdminConsoleController`).
- **Backend Authentication Core:**
  - `AuthController` (`/api/v1/auth/*`), `AuthDtos`, `AuthService`, `EmailDomainSecurityService`, `SecurityConfig`, `JwtAuthenticationFilter`, `JwtService`, `CookieUtil`, `OriginValidationFilter`, `RateLimitFilter`, `OAuth2SuccessHandler`, `OAuth2FailureHandler`, `UserRepository`, `EmailChangeRequestRepository`.

## 2. Confirmed Root Causes & Production Reproduction Findings

1. **P0 — Whitespace & Trailing-Dot Email Rejection on Login/Auth DTOs (`400 VALIDATION_ERROR`):**
   - **Live Reproduction (`https://ratvic.in/api/v1/auth/login`):**
     - `{"email":" employee@company.com ", "password":"..."}` -> `HTTP 400 VALIDATION_ERROR` (`fieldErrors.email: "must be a well-formed email address"`).
     - `{"email":"employee@company.com.", "password":"..."}` -> `HTTP 400 VALIDATION_ERROR`.
   - **Cause:** `AuthDtos` (`LoginRequest`, `SignUpRequest`, `VerifyOtpRequest`, `ResendOtpRequest`, `ForgotPasswordRequest`, `RequestEmailChangeRequest`, `DisposableEmailRemediationRequest`, `DisposableEmailConfirmRequest`) enforce Hibernate `@Email` on untrimmed input before service normalization runs. Likewise, frontend `LoginPage.tsx`, `SignUpPage.tsx`, `VerifyEmailPage.tsx`, `ForgotPasswordPage.tsx`, `packages/validation/src/index.ts`, and portal login forms (`apps/customer-app`, `apps/crm`, `apps/admin-console`) validate/submit raw untrimmed email values.

2. **P0 — Inconsistent Email Lookup Normalization (`IDN.toASCII` & Trailing Dot Mismatch):**
   - `AuthService.signUp`, `requestEmailChange`, `requestDisposableEmailRemediation`, `CustomerAppService.inviteMember`, and `AdminControlPlaneService.createUser`/`updateUser` normalize emails using `EmailDomainSecurityService` (`IDN.toASCII` Punycode conversion + trailing dot removal).
   - Conversely, `AuthService.login`, `verifyOtp`, `resendOtp`, `forgotPassword`, `resetPassword`, and `upsertOAuthLogin` only apply `email.trim().toLowerCase(Locale.ROOT)`. Internationalized corporate domains or trailing-dot variants stored canonically fail to match on login/OTP/reset.

3. **P1 — Multi-Record DNS MX/A/AAAA Lookup Fragility (`EmailDomainSecurityService.jndiMxCheck`):**
   - `application-prod.yml` enables `ratvic.auth.verify-email-mx: true`. Querying `{"MX", "A", "AAAA"}` in a single JNDI `getAttributes` call rejected `accounts@company.in` (`HTTP 400 INVALID_EMAIL_DOMAIN`) on live signup even though `company.in` resolves an `A` record (`209.61.162.6`) when no `MX` record is published.

4. **P1 — Disabled Account Gap & Inconsistent Portal Auth Error/Remediation UX:**
   - `AuthService.login`, `refreshSession`, `upsertOAuthLogin`, `completeEmailVerification`, and `JwtAuthenticationFilter` check `"SUSPENDED"` status but omit `"DISABLED"` (even though `AdminControlPlaneService` supports `"DISABLED"`).
   - `LoginPage.tsx` does not render an inline `role="alert"` error banner on credential/server failure (toast-only), and `apps/customer-app`, `apps/crm`, `apps/admin-console` do not surface remediation/verification redirects cleanly or trim submitted email addresses consistently.
