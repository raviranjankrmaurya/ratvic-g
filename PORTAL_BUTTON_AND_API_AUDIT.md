# RATVIC — Portal Button, Action & API Audit

This report documents the end-to-end audit and remediation of interactive buttons, dialogs, API contracts, accessibility labels, and responsive layouts across all four RATVIC web applications, verified on branch `fix/final-production-readiness` (CI Run [#52121773599](https://github.com/raviranjankrmaurya/ratvic-g/actions/runs/52121773599)).

---

## 1. Public Corporate Website (`ratvic.in` — `frontend/`)

- **Intentional UX Boundary Preserved:** Top navigation (`Navbar.tsx`) intentionally renders `Sign In` (no Search icon button) on desktop, tablet, and mobile viewports per explicit prior user instruction; full public AI Search remains accessible via keyboard shortcut (`Cmd/Ctrl + K` -> `AiSearchModal`).
- **Fixes Applied & Verified:**
  - `frontend/src/components/ui/ToastContainer.tsx`: Switched toast container from `right-4 bottom-4` to `inset-x-4 bottom-4 ... sm:inset-x-auto sm:right-4` so 320px viewports never suffer horizontal overflow when notifications appear.
  - Self-hosted variable WOFF2 font bundling (`lexend-deca`), CSP inline theme script SHA-256 verification, consent-gated deduplicated GA4 events, and `ProtectedEmail` verified by Vitest (`21 passed`) and Playwright (`desktop-chromium` 1440x900 & `mobile-chromium` 390x844).

---

## 2. Shared UI & API Packages (`packages/*`)

- `packages/types/src/index.ts` & `packages/api-client/src/index.ts`:
  - Extended `AuditLedgerResponse` with `alertsTotalCount`, `alertsFilteredCount`, `openAlertsCount`, `criticalAlertsCount`, `openCriticalAlertsCount`, `alertPage`, `alertSize`, `alertTotalPages`, `maxAlertPageSize`.
  - Added `alertPage`, `alertSize`, `alertStatus` parameters to `apiClient.admin.queryAuditLedger(...)`.
  - Added `apiClient.downloadFileWithHeaders(...)` to surface server `X-Export-Total-Count`, `X-Export-Returned-Count`, `X-Export-Limit`, `X-Export-Truncated` headers cleanly in UI feedback banners.
  - Added `apiClient.app.acceptInvitation(...)` and `apiClient.app.restoreDocument(...)`.
- `packages/ui/src/design-system/WorkspaceShell.tsx`:
  - Compacted mobile search bar trigger (`h-9 px-2.5 gap-1.5 text-xs sm:h-11 sm:px-3 sm:gap-2`) to avoid topbar crowding at 320px.

---

## 3. Customer Application (`app.ratvic.in` — `apps/customer-app/`)

| Module / File | Audited Actions & Controls | Remediation Applied |
|---|---|---|
| **Auth & Session (`App.tsx`)** | Sign In, OAuth Google/LinkedIn, Logout | Preserved HttpOnly cookie auth, `401` handling, and error links for unverified/disposable accounts. |
| **Documents (`DocumentsPage.tsx`)** | Upload, Review, AI Review, Edit Lines/Save, Checksum Verify, Verify Document, Archive (Delete), **Archived Tab + Restore** | Gated `AI Review` action strictly to `OWNER`/`ADMIN`/`OPERATOR`; hid empty-state upload CTA for `VIEWER`; added `Archived` tab wired to `getArchivedDocuments` + per-row `Restore` button (`restoringDocId` loading guard); fixed `sm:grid-cols-12` line-item grid for 320px; included `taxTotal`/`discountTotal` in checksum validation. |
| **Structured Document Review (`StructuredDocumentReviewPage.tsx`)** | PDF & Image Preview, Save Extraction Corrections | Tracked actual `fileMime` state and rendered `<img>` for `image/*` MIME types instead of `<iframe>`. |
| **Primitives (`DashboardPrimitives.tsx`)** | `ExtractionField`, `StatusBadge` | Bound deterministic `useId()` `htmlFor`/`id` on `ExtractionField`; guarded `StatusBadge` against null/undefined status strings. |
| **Financial Ops & Workbench (`FinancialOperationsPages.tsx`, `ReconciliationWorkbenchPage.tsx`)** | Create PO, Create GRN, Run 3-Way Match, Approve/Reject | Hid empty-state create actions for `VIEWER`; converted fixed `grid-cols-12` rows to `grid-cols-1 sm:grid-cols-12`. |
| **Governance & Team (`GovernancePages.tsx`)** | Save Org, Archive Org, Save Profile, Revoke Single/Other/All Sessions, Invite Member, Accept Invitation (`?inviteToken=`), Add Member, Remove Member, Deactivate/Reactivate Member, Save AI Policy | Added `ConfirmationDialog` + `try/catch` + pending guards on all session revocations, invite revocation, and member status toggles (`"ACTIVE" \| "DEACTIVATED"`); added pending guards on org/profile/member forms; added numeric bounds checks on `dailyBudgetUsd` & `maxRequestsPerMinute`; added invitation acceptance card when `?inviteToken=` is present. |
| **Operations (`OperationsPages.tsx`)** | Register Agent, Emergency Stop, Run Workflow, Create/Pause Automation, Connect/Sync Integration | Removed duplicate `try` block error; added `creatingAgent`, `emergencyStopping`, and per-action disabled/loading states to prevent duplicate submissions. |
| **Billing & Notifications (`BillingAndNotificationsPages.tsx`)** | Mark Read, Mark All Read, Save Notification Preferences | Added `onError` toast handlers on `markReadMutation`, `markAllMutation`, and `prefsMutation`. |

---

## 4. Admin Operations Console (`console.ratvic.in` — `apps/admin-console/`)

| Module / File | Audited Actions & Controls | Remediation Applied |
|---|---|---|
| **Shell & Shared Primitives (`App.tsx`, `AdminPrimitives.tsx`)** | Logout, `ConfirmDialog` reason input | Wrapped logout state cleanup in `try/finally`; added `htmlFor`/`id` accessibility association on `ConfirmDialog` reason textarea + `disabled` prop support. |
| **Audit & Security (`AuditSecurityPage.tsx`)** | Audit Event Ledger Filter/Pagination, Export JSON/CSV, Security Alerts Tab, Alert Pagination, Alert Status Filter, Acknowledge/Resolve Modal | Added server-backed `alertPage` (`PaginationBar`), `alertStatus` selector, exact header-driven CSV truncation feedback (`downloadFileWithHeaders`), `disabled={updateAlert.isPending}` + guarded `onCancel` on Alert Triage dialog, and read-time redacted `detailsJson`. |
| **All Destructive / Mutating `ConfirmDialog` Flows (`OrganizationsPage`, `UsersPage`, `ProductsPage`, `AgentsPage`, `IntegrationsPage`, `BillingPage`, `SupportPage`, `ProjectsPage`, `CmsPage`)** | Suspend/Reactivate Tenant, Role/Status Change, Archive SKU, Revoke Tool, Pause/Connect Integration, Subscription & Credit/Paid Invoice Actions, Ticket Status, Project Transition, Article Lifecycle, FAQ Visibility | Wired `disabled={mutation.isPending}` and guarded `onCancel={() => { if (!mutation.isPending) ... }}` consistently across all Admin Console confirmation modals; added `htmlFor`/`id` accessibility labels (`SupportPage` priority, `CmsPage` FAQ/Media/Article/Catalog fields); guarded `ProjectsPage` milestone toggle & `CmsPage` `Sanitized Preview`. |

---

## 5. Revenue Operations CRM (`crm.ratvic.in` — `apps/crm/`)

| Module / File | Audited Actions & Controls | Remediation Applied |
|---|---|---|
| **Auth Shell (`App.tsx`)** | Restricted session logout & retry | Attached `.catch().finally()` handling on logout cleanup. |
| **Overview (`OverviewDashboard.tsx`)** | Quick-complete open task | Added per-row `togglingTaskId` disabled guard. |
| **Leads (`LeadsPage.tsx`)** | Create Lead, Import Leads CSV, Convert Lead, Update Lead Qualification | Added `submittingAction` pending state & disabled buttons across all 4 flows. |
| **Contacts (`ContactsPage.tsx`)** | Add Contact, Import Contacts CSV, Grant/Withdraw Consent, Edit Contact | Added `submittingAction` pending state & disabled buttons across all 4 flows. |
| **Companies & Detail (`CompaniesPage.tsx`, `CompanyDetailPage.tsx`)** | Create Company, Merge Duplicate Companies (`CrmConfirmDialog`), Update Company | Added `submittingAction` (`busy={submittingAction === "merge"}`) and `savingEdit` guards. |
| **Deals & Pipeline (`DealsAndPipelinePages.tsx`)** | Create Deal, Mark Closed Lost (modal & Kanban), Edit Deal, Archive/Restore Deal (`CrmConfirmDialog`) | Added `submittingAction` / `submittingLost` disabled guards plus `try/catch` error toast handling on Archive/Restore confirmation. |
| **Tasks & Activities (`TasksAndActivitiesPages.tsx`)** | Add Task, Task Reminder, Status Select, Complete/Reopen, Log Activity | Added `creatingTask`, row-level `busyTaskKey`, and `submittingActivity` pending guards. |
| **Proposals (`ProposalsPage.tsx`)** | Create SOW/Proposal, Save Revision, Confirm Status Change | Added `submittingAction` (`busy={submittingAction === "status"}`) guards. |
| **Email Marketing (`EmailMarketingView.tsx`)** | Add Segment, Save Template, Create Campaign, Send Test, Retry Failed, Schedule +1h, Pause, Dispatch/Suppress/Bounce Confirmations | Added `busyAction` disabled/loading guards alongside existing `confirmBusy` modal locks. |
