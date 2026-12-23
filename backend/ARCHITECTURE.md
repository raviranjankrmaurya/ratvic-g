# RATVIC Backend & Frontend Architecture Map

RATVIC preserves its production Spring Boot (Java 21) + Rust Axum + 4-SPA Vite/TypeScript deployments (`ratvic.in`, `app.ratvic.in`, `crm.ratvic.in`, `console.ratvic.in`), structured along clean modular boundaries matching Mailflare's workspace architecture:

## Frontend & Shared Design System

```text
packages/
  design-tokens/src/
    index.ts              # Light (#F6F8FC) & Dark (#1B1C1F) semantic color & font tokens
    tokens.css            # Global CSS custom properties, workspace canvas & nav pill utilities
  ui/src/
    design-system/
      icons.tsx           # Curated @phosphor-icons/react primitives
      WorkspaceShell.tsx  # Shared collapsible fixed sidebar, search pill, avatar menu, Panel
    components/           # Auth icons, forms, dialogs, ThemeSwitcher, NavigationBlocks
apps/
  customer-app/           # app.ratvic.in — Customer Workspace (WorkspaceShell + AppShell)
  crm/                    # crm.ratvic.in — Revenue & Growth Workspace
  admin-console/          # console.ratvic.in — Internal Operations Control Plane
frontend/                 # ratvic.in — Public corporate site, workspace hero preview, auth pages
```

## Backend Modular Domain Map (`backend/src/main/java/in/ratvic` + `backend/rust-engine`)

Each backend module cleanly separates HTTP routes (`web/controller`), request/response schemas (`web/dto`), domain rules (`service`), persistence (`domain` + `repository`), and security (`security` + `config`):

| Domain Module | Controllers (`web/controller`) | Core Services (`service`) |
|---|---|---|
| **Auth & Sessions** | `AuthController` | `AuthService`, `EmailDomainSecurityService`, `JwtService`, `OAuth2SuccessHandler`, `TurnstileVerificationService` |
| **Customer Workspace** | `CustomerAppController`, `OnboardingController` | `CustomerAppService`, `OnboardingService`, `TenantContextService` |
| **Reconciliation & Rust** | `ReconciliationController`, `StructuredDocumentReviewController` | `ReconciliationService`, `RustEngineClient` (`backend/rust-engine`), `StructuredDocumentExtractionService`, `DocumentExtractionWorker` |
| **CRM & Growth** | `CrmController`, `LeadController` | `CrmService`, `LeadCaptureService`, `EmailService` |
| **Admin Console** | `AdminConsoleController`, `AiProviderSettingsController` | `AdminConsoleService`, `AdminGovernanceService`, `AiProviderGatewayService`, `AuditLogService` |
| **Public CMS & Search** | `PublicCmsController`, `HealthController` | `PublicCmsService`, `PublicSearchService` |
