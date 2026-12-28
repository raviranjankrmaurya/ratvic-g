# RATVIC — Portal Button, Action & API Audit

This report documents the end-to-end audit and remediation of interactive buttons, dialogs, API contracts, accessibility labels, and responsive layouts across all four RATVIC web applications, verified on branch `fix/final-production-readiness` (CI Run [#52138475914](https://github.com/raviranjankrmaurya/ratvic-g/actions/runs/52138475914) at commit `418bdd8ae934e56a3ea4c0c49f1566d709079761`).

---

## 1. Public Corporate Website (`ratvic.in` — `frontend/`)

- **Intentional UX Boundary Preserved:** Top navigation (`Navbar.tsx`) intentionally renders `Sign In` (no Search icon button) on desktop, tablet, and mobile viewports per explicit prior user instruction; full public AI Search remains accessible via keyboard shortcut (`Cmd/Ctrl + K` -> `AiSearchModal`).
- **Fixes Applied & Verified:**
  - `frontend/src/components/ui/ToastContainer.tsx`: Switched toast container from `right-4 bottom-4` to `inset-x-4 bottom-4 ... sm:inset-x-auto sm:right-4` so 320px viewports never suffer horizontal overflow when notifications appear.
  - Self-hosted variable WOFF2 font bundling (`lexend-deca`), CSP inline theme script SHA-256 verification, consent-gated deduplicated GA4 events, and `ProtectedEmail` verified by Vitest (`21 passed`) and Playwright (`36 passed` across `1440x900` desktop and `390x844` mobile).

---

## 2. Shared UI & API Packages (`packages/*`)

- `packages/ui/src/components/FeedbackAndOverlays.tsx`: Added `preventClose?: boolean` to `Modal` guarding Escape key, backdrop clicks, and close `X` button during active destructive/mutating operations.
- `packages/ui/src/design-system/WorkspaceShell.tsx`: Compacted mobile search bar trigger (`h-9 px-2.5 gap-1.5 text-xs sm:h-11 sm:px-3 sm:gap-2`) to avoid topbar crowding at 320px.
- `packages/types/src/index.ts` & `packages/api-client/src/index.ts`:
  - Extended `AuditLedgerResponse` with `alertsTotalCount`, `alertsFilteredCount`, `openAlertsCount`, `criticalAlertsCount`, `openCriticalAlertsCount`, `alertPage`, `alertSize`, `alertTotalPages`, `maxAlertPageSize`.
  - Added `alertPage`, `alertSize`, `alertStatus` parameters to `apiClient.admin.queryAuditLedger(...)`.
  - Added `apiClient.downloadFileWithHeaders(...)` to surface server `X-Export-Total-Count`, `X-Export-Returned-Count`, `X-Export-Limit`, `X-Export-Truncated` headers cleanly in UI feedback banners.
  - Added `apiClient.app.acceptInvitation(...)` and `apiClient.app.restoreDocument(...)`.

---

## 3. Customer Application (`app.ratvic.in` — `apps/customer-app/`)

| Module / File | Audited Actions & Controls | Remediation Applied |
|---|---|---|
| **Auth & Session (`App.tsx`)** | Sign In, OAuth Google/LinkedIn, Logout | Preserved HttpOnly cookie auth, `401` handling, and error links for unverified/disposable accounts. |
| **Documents (`DocumentsPage.tsx`)** | Upload, Review, AI Review, Edit Lines/Save, Checksum Verify, Verify Document, Archive (Delete), **Archived Tab + Restore** | Gated `AI Review` strictly to `OWNER`/`ADMIN`/`OPERATOR`; hid empty-state upload CTA for `VIEWER`; added `Archived` tab wired to `getArchivedDocuments` + per-row `Restore` button (`restoringDocId` guard); fixed `sm:grid-cols-12` line-item grid for 320px; included `taxTotal`/`discountTotal` in checksum validation. |
| **Structured Document Review (`StructuredDocumentReviewPage.tsx`)** | PDF & Image Preview, Save Extraction Corrections | Tracked actual `fileMime` state and rendered `<img>` for `image/*` MIME types instead of `<iframe>`. |
| **Primitives (`DashboardPrimitives.tsx`)** | `ExtractionField`, `StatusBadge` | Bound deterministic `useId()` `htmlFor`/`id` on `ExtractionField`; guarded `StatusBadge` against null/undefined status strings. |
| **Financial Ops & Workbench (`FinancialOperationsPages.tsx`, `ReconciliationWorkbenchPage.tsx`)** | Create PO, Create GRN, Run 3-Way Match, Approve/Reject | Hid empty-state create actions for `VIEWER`; converted fixed `grid-cols-12` rows to `grid-cols-1 sm:grid-cols-12`. |
| **Governance & Team (`GovernancePages.tsx`)** | Save Org, Archive Org, Save Profile, Revoke Single/Other/All Sessions, Invite Member, Accept Invitation (`?inviteToken=`), Add Member, Remove Member, Deactivate/Reactivate Member, Save AI Policy, Workspace AI Provider Form | Added `ConfirmationDialog` + `try/catch` + pending guards on all session revocations, invite revocation, and member status toggles (`"ACTIVE" \| "DEACTIVATED"`); reset AI credential form state on org switch when `!aiSettings.configured`; updated Anthropic fallback model to `claude-3-7-sonnet-latest`; styled `NOT_CONFIGURED` neutrally (`text-[#94A3B8]`); added numeric bounds checks on `dailyBudgetUsd` & `maxRequestsPerMinute`; added explicit `?inviteToken=` acceptance UI. |
| **Operations (`OperationsPages.tsx`)** | Register Agent, Emergency Stop, Run Workflow, Create/Pause Automation, Connect/Sync Integration | Removed duplicate `try` block error; added `creatingAgent`, `emergencyStopping`, and per-action disabled/loading states. |
| **Billing & Notifications (`BillingAndNotificationsPages.tsx`)** | Mark Read, Mark All Read, Save Notification Preferences | Added `onError` toast handlers on `markReadMutation`, `markAllMutation`, and `prefsMutation`. |

---

## 4. Admin Operations Console (`console.ratvic.in` — `apps/admin-console/`)

| Module / File | Audited Actions & Controls | Remediation Applied |
|---|---|---|
| **Shell & Shared Primitives (`App.tsx`, `AdminPrimitives.tsx`)** | Logout, `ConfirmDialog` reason input & close locks | Wrapped logout state cleanup in `try/finally`; added `htmlFor`/`id` association on `ConfirmDialog` reason textarea; forwarded `disabled` to shared `Modal` `preventClose`. |
| **System & Health / AI Config (`SystemConfigPage.tsx`)** | Probe Health, Config Value Edit/Rollback/Reset, Org AI Settings, Delete AI Cred | Guarded `onCancel` during pending `rollbackTarget`, `resetDefaultTarget`, and `confirmDeleteCred`; corrected `SERVICE_REMEDIATION` env vars (`DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `RATVIC_CREDENTIAL_ENCRYPTION_KEY`, `API_PUBLIC_URL`); reset unconfigured org AI form state cleanly (`"OPENAI"` / `"gpt-4.1-mini"`) on org switch; fixed AI `unwired` probe returning `DISABLED` rather than `404`. |
| **Agents (`AgentsPage.tsx`)** | Emergency Stop, Agent Status Toggle | Added `disabled={emergencyStop.isPending}` / `disabled={toggleAgentStatus.isPending}` and guarded `onCancel` on `emergencyTarget` and `pendingStatusToggle` `ConfirmDialog`s. |
| **Audit & Security (`AuditSecurityPage.tsx`)** | Audit Event Ledger Filter/Pagination, Export JSON/CSV, Security Alerts Tab, Alert Pagination, Alert Status Filter, Acknowledge/Resolve Modal | Added server-backed `alertPage` (`PaginationBar`), `alertStatus` selector, exact header-driven CSV truncation feedback (`downloadFileWithHeaders`), `disabled={updateAlert.isPending}` + guarded `onCancel` on Alert Triage dialog, and read-time redacted `detailsJson`. |
| **Remaining Admin Console Modules (`OrganizationsPage`, `UsersPage`, `ProductsPage`, `IntegrationsPage`, `BillingPage`, `SupportPage`, `ProjectsPage`, `CmsPage`)** | Suspend/Reactivate Tenant, Role/Status Change, Archive SKU, Pause/Connect Integration, Billing Subscriptions/Invoices, Support Tickets, Projects, CMS Lifecycle | Wired `disabled={mutation.isPending}` + guarded `onCancel` across confirmation dialogs; added `htmlFor`/`id` accessibility labels (`SupportPage`, `CmsPage`); guarded `ProjectsPage` milestone toggle & `CmsPage` `Sanitized Preview`. |

---

## 5. Revenue Operations CRM (`crm.ratvic.in` — `apps/crm/`)

| Module / File | Audited Actions & Controls | Remediation Applied |
|---|---|---|
| **Auth Shell (`App.tsx`)** | Restricted session logout & retry | Attached `.catch().finally()` handling around async `onLogout` cleanup. |
| **CRM Primitives (`CrmPrimitives.tsx`)** | `ModalShell`, `CrmConfirmDialog` | Added `closeDisabled` on `ModalShell` wired to `CrmConfirmDialog.busy` so Escape/backdrop clicks cannot close in-flight actions. |
| **Email Marketing (`EmailMarketingView.tsx`)** | Add Segment, Save Template, Create Campaign, Send Test, Retry Failed, Schedule +1h, Pause, Dispatch/Suppress/Bounce Confirmations | Added `busyAction` disabled/loading guards alongside `confirmBusy` modal locks and guarded `onCancel` against closing while in progress. |
| **Overview (`OverviewDashboard.tsx`)** | Quick-complete open task | Added per-row `togglingTaskId` disabled guard. |
| **Leads & Contacts (`LeadsPage.tsx`, `ContactsPage.tsx`)** | Create/Import/Convert/Qualify Lead, Add/Import/Consent/Edit Contact | Added `submittingAction` pending state & disabled buttons across all flows. |
| **Companies, Deals, Tasks, Proposals (`CompaniesPage.tsx`, `CompanyDetailPage.tsx`, `DealsAndPipelinePages.tsx`, `TasksAndActivitiesPages.tsx`, `ProposalsPage.tsx`)** | Create/Merge/Update Company, Create/Closed-Lost/Edit/Archive/Restore Deal, Task Create/Toggle/Reminder, Log Activity, Proposal Revisions & Status Changes | Added `submittingAction` / `savingEdit` / `busyTaskKey` / `submittingLost` / `submittingActivity` guards plus `try/catch` error toast handling. |
