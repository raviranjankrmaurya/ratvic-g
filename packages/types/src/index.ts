// Copyright (c) 2026 Raviranjan Kumar (RATVIC). All rights reserved.

export interface OAuthAccountSummary {
  provider: string;
  email?: string | null;
  profileName?: string | null;
  emailVerified: boolean;
  verifiedAt?: string | null;
  linkedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  displayName?: string | null;
  jobTitle?: string | null;
  phoneNumber?: string | null;
  timezone?: string | null;
  preferredLanguage?: string | null;
  avatarUrl?: string | null;
  role: string;
  accountStatus: string;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  hasPassword?: boolean;
  disposableDomainFlagged?: boolean;
  organizationId?: string | null;
  organizationName?: string | null;
  lastLoginAt?: string | null;
  deletionRequestedAt?: string | null;
  deletionScheduledFor?: string | null;
  connectedAccounts?: OAuthAccountSummary[];
}

export interface AccountDeletionPreview {
  email: string;
  hasPassword: boolean;
  recentAuthValid: boolean;
  canProceedNow: boolean;
  blockingOwnedOrganizations: Array<{ id: string; name: string; status: string; memberCount: number }>;
  activeMembershipsCount: number;
  gracePeriodDays: number;
  willBeRemoved: string[];
  retainedForCompliance: string[];
}

export interface AuthMessageResponse {
  status: string;
  message: string;
  user?: UserProfile | null;
}

export interface ServiceItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  deliveryModel: string;
  architectureNotes: string;
  capabilities: string[];
  governanceControls: string[];
  deliverables: string[];
  imagePath: string;
  displayOrder: number;
}

export interface WorkflowStep {
  step: string;
  title: string;
  detail: string;
}

export interface SolutionItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  domain: string;
  architectureOverview: string;
  workflowSteps: WorkflowStep[];
  controls: string[];
  integrations: string[];
  imagePath: string;
  displayOrder: number;
}

export interface IndustryItem {
  id: string;
  slug: string;
  title: string;
  summary: string;
  operationalContext: string;
  painPoints: string[];
  automations: string[];
  compliance: string[];
  imagePath: string;
  displayOrder: number;
}

export interface CaseStudyItem {
  id: string;
  slug: string;
  title: string;
  classificationLabel: string;
  industrySlug: string;
  summary: string;
  challenge: string;
  architecture: string;
  governanceNotes: string;
  stack: string[];
  outcomes: string[];
  imagePath: string;
  displayOrder: number;
}

export interface ArticleItem {
  id: string;
  slug: string;
  title: string;
  category: string;
  excerpt: string;
  bodyMarkdown: string;
  authorName: string;
  authorRole: string;
  readTimeMinutes: number;
  publishedDate: string;
  imagePath: string;
}

export interface OnboardingProfile {
  companyName?: string | null;
  industry?: string | null;
  teamSize?: string | null;
  primaryUseCase?: string | null;
  erpSystems: string[];
  deploymentPreference?: string | null;
  complianceRequirements: string[];
  skipped: boolean;
  completed: boolean;
  completedAt?: string | null;
  redirectUrl: string;
}

export interface LineItemInput {
  sku: string;
  description: string;
  quantity: number;
  unitPrice: number;
  taxRatePct?: number;
  hsnCode?: string | null;
  discountAmount?: number | null;
  rejectedQuantity?: number | null;
  damagedQuantity?: number | null;
}

export interface ReconcileRequest {
  tenantId: string;
  purchaseOrderNumber: string;
  invoiceNumber: string;
  currency: string;
  unitPriceTolerancePct: number;
  quantityTolerancePct: number;
  taxToleranceAbs: number;
  poLines: LineItemInput[];
  invoiceLines: LineItemInput[];
  poTaxTotal: number;
  invoiceTaxTotal: number;
}

export interface LineComparison {
  sku: string;
  description: string;
  poQuantity: number;
  invoiceQuantity: number;
  poUnitPrice: number;
  invoiceUnitPrice: number;
  poLineTotal: number;
  invoiceLineTotal: number;
  varianceAmount: number;
  status: string;
  exceptionReason?: string | null;
}

export interface ReconcileResponse {
  purchaseOrderNumber: string;
  invoiceNumber: string;
  currency: string;
  decision: "AUTO_APPROVE" | "APPROVE_WITHIN_TOLERANCE" | "HOLD_FOR_HUMAN_APPROVAL";
  poSubtotal: number;
  invoiceSubtotal: number;
  poTaxTotal: number;
  invoiceTaxTotal: number;
  poGrandTotal: number;
  invoiceGrandTotal: number;
  totalVariance: number;
  exceptions: string[];
  lineComparisons: LineComparison[];
  auditDigestSha256: string;
  evaluatedAtUtc: string;
  engineVersion: string;
  executionMode: string;
}

export interface BatchReconcileRequest {
  items: ReconcileRequest[];
}

export interface BatchReconcileResponse {
  totalItems: number;
  autoApprovedCount: number;
  approveWithinToleranceCount: number;
  holdForHumanApprovalCount: number;
  totalPoGrandSum: number;
  totalInvoiceGrandSum: number;
  totalNetVarianceSum: number;
  currencies: string[];
  results: ReconcileResponse[];
  batchDigestSha256: string;
  evaluatedAtUtc: string;
  engineVersion: string;
  executionMode: string;
}

export interface DocumentChecksumRequest {
  documentNumber: string;
  documentType: string;
  currency: string;
  claimedSubtotal: number;
  claimedTaxTotal: number;
  claimedGrandTotal: number;
  toleranceAbs?: number;
  lines: LineItemInput[];
}

export interface DocumentChecksumResponse {
  documentNumber: string;
  documentType: string;
  currency: string;
  arithmeticValid: boolean;
  lineCount: number;
  computedSubtotal: number;
  claimedSubtotal: number;
  subtotalDelta: number;
  computedTaxFromLines: number;
  claimedTaxTotal: number;
  taxDelta: number;
  computedGrandTotal: number;
  claimedGrandTotal: number;
  grandTotalDelta: number;
  warnings: string[];
  canonicalSha256: string;
  evaluatedAtUtc: string;
  engineVersion: string;
  executionMode: string;
}

// Customer App Domain Types
export interface AgentConfigItem {
  id: string;
  organizationId: string;
  name: string;
  purpose: string;
  operationalRole?: string;
  modelProvider: string;
  status: "ACTIVE" | "PAUSED" | "DISABLED_EMERGENCY";
  requireHumanApproval: boolean;
  allowedTools: string[];
  maxSpendPerRunUsd: number;
  version?: number;
  timeoutMs?: number;
  maxRetries?: number;
  operationalReadiness?: "READY" | "DEGRADED" | "DISABLED" | "ERROR";
  readinessReasons?: string[];
  updatedAt: string;
}

export interface AgentVersionItem {
  id: string;
  organizationId: string;
  agentId: string;
  version: number;
  name: string;
  purpose: string;
  operationalRole: string;
  modelProvider: string;
  allowedTools: string[];
  requireHumanApproval: boolean;
  maxSpendPerRunUsd: number;
  timeoutMs: number;
  maxRetries: number;
  createdByEmail?: string | null;
  createdAt: string;
}

export interface AutomationWorkflowItem {
  id: string;
  organizationId: string;
  name: string;
  triggerType: string;
  targetSystem: string;
  enabled: boolean;
  conditionExpr?: string | null;
  timeoutMs?: number;
  maxRetries?: number;
  version?: number;
  lastStatus?: string | null;
  lastRunAt?: string | null;
  runCount: number;
}

export interface AutomationExecutionItem {
  id: string;
  organizationId: string;
  automationId: string;
  triggerEvent: string;
  idempotencyKey: string;
  status: "QUEUED" | "RUNNING" | "SUCCEEDED" | "FAILED" | "DEAD_LETTER";
  attemptCount: number;
  maxAttempts: number;
  resultSummary?: string | null;
  errorMessage?: string | null;
  nextRetryAt?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt: string;
}

export interface IntegrationConnectorItem {
  id: string;
  organizationId: string;
  provider: string;
  category: string;
  status: "CONNECTED" | "CONFIGURED" | "NOT_CONNECTED" | "SYNCING" | "ERROR" | "DISCONNECTED";
  verificationStatus?: string;
  authType?: string;
  keyFingerprint?: string | null;
  endpointUrl?: string | null;
  lastSyncedAt?: string | null;
  lastVerifiedAt?: string | null;
  lastErrorMessage?: string | null;
  retryCount?: number;
  dlqStatus?: string | null;
}

export interface IntegrationSyncLogItem {
  id: string;
  organizationId: string;
  integrationId: string;
  operation: string;
  status: string;
  httpStatus?: number | null;
  latencyMs?: number | null;
  summary?: string | null;
  errorDetail?: string | null;
  createdAt: string;
}

export interface DocumentRecordItem {
  id: string;
  organizationId: string;
  documentType: "PURCHASE_ORDER" | "VENDOR_INVOICE" | "INVOICE" | "GOODS_RECEIPT" | "PACKING_LIST" | "CONTRACT";
  documentNumber: string;
  vendorName: string;
  supplierGstin?: string | null;
  invoiceDate?: string | null;
  dueDate?: string | null;
  receiptDate?: string | null;
  warehouseName?: string | null;
  linkedPoDocumentId?: string | null;
  currency: string;
  subtotalAmount?: number | null;
  taxTotal?: number | null;
  discountTotal?: number | null;
  totalAmount: number;
  amountState?: "VERIFIED" | "MISSING" | "UNVERIFIED" | "EXTRACTION_FAILED";
  version?: number;
  extractionConfidence?: Record<string, unknown>;
  extractionStatus: "EXTRACTED" | "TEXT_EXTRACTED_REVIEW" | "VERIFIED" | "HUMAN_VERIFIED" | "QUARANTINED" | "PENDING_EXTRACTION";
  malwareScanStatus?: "CLEAN" | "PENDING" | "INFECTED" | "ERROR" | "NOT_SCANNED";
  storageKey: string;
  fileName?: string | null;
  contentType?: string | null;
  fileSizeBytes?: number | null;
  hasFile?: boolean;
  lineItems: LineItemInput[];
  createdAt: string;
}

export interface ReconciliationRunRecord {
  id: string;
  organizationId: string;
  purchaseOrderNumber: string;
  invoiceNumber: string;
  goodsReceiptNumber?: string | null;
  currency: string;
  decision: string;
  reconciliationStatus?: "PROCESSING" | "MATCHED" | "NEEDS_REVIEW" | "MISMATCHED" | "APPROVED" | "REJECTED" | "FAILED";
  exceptionStatus?: "NONE" | "OPEN" | "RESOLVED" | "OVERRIDDEN";
  approvalStatus: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "CHANGES_REQUESTED" | "AUTO_CLEARED";
  poGrandTotal: number;
  invoiceGrandTotal: number;
  totalVariance: number;
  exceptions: string[];
  lineComparisons: LineComparison[];
  auditDigestSha256: string;
  executionMode?: string;
  ruleVersion?: string;
  escalationLevel?: number;
  requestedChangesNote?: string | null;
  purchaseOrderDocumentId?: string | null;
  invoiceDocumentId?: string | null;
  goodsReceiptDocumentId?: string | null;
  reviewedByEmail?: string | null;
  reviewNotes?: string | null;
  createdAt: string;
  reviewedAt?: string | null;
}

export interface CustomerOverviewStats {
  organizationId?: string;
  activeAgents: number;
  connectedIntegrations: number;
  documentsProcessed: number;
  totalDocumentsCount?: number;
  pendingApprovals: number;
  autoClearedReconciliations: number;
  heldReconciliations: number;
  configuredAutomations?: number;
  enabledAutomations?: number;
}

export interface CustomerAnalyticsSummary {
  totalRuns: number;
  autoClearedRuns: number;
  pendingApprovals: number;
  approvedRuns: number;
  rejectedRuns: number;
  mismatchedRuns?: number;
  totalReconciledPoValue: number;
  totalReconciledInvoiceValue: number;
  totalAbsoluteVariance: number;
  autoClearanceRatePct: number;
  documentsCount: number;
  verifiedDocumentsCount?: number;
  purchaseOrdersCount?: number;
  goodsReceiptsCount?: number;
  activeAgentsCount: number;
  enabledAutomationsCount: number;
  connectedIntegrationsCount?: number;
  rangeDays?: number | null;
  fromDate?: string | null;
  toDate?: string | null;
}

export interface OrganizationMemberItem {
  userId: string;
  email: string;
  fullName: string;
  displayName?: string | null;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  memberRole: string;
  memberStatus?: "ACTIVE" | "DEACTIVATED";
  accountStatus: string;
  createdAt: string;
}

export interface OrganizationInvitationItem {
  id: string;
  organizationId: string;
  email: string;
  memberRole: string;
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  acceptedAt?: string | null;
  createdAt: string;
}

export interface WorkspaceNotificationItem {
  id: string;
  organizationId: string;
  category: string;
  severity: "INFO" | "WARNING" | "ERROR";
  title: string;
  message: string;
  resourceType?: string | null;
  resourceId?: string | null;
  actionRoute?: string | null;
  readAt?: string | null;
  createdAt: string;
}

export interface WorkspaceNotificationPreferences {
  id?: string;
  notifyDocEvents: boolean;
  notifyReconciliation: boolean;
  notifyApprovals: boolean;
  notifyIntegrations: boolean;
  notifySecurity: boolean;
  emailDigestEnabled: boolean;
}

export interface CustomerBillingSummary {
  organizationId: string;
  organizationName: string;
  hasActiveSubscription: boolean;
  subscription?: BillingSubscriptionItem | null;
  invoices: BillingInvoiceItem[];
  planCatalog: Array<{
    code: string;
    name: string;
    monthlyUsd: number;
    seatLimit: number;
    docQuotaMonthly: number;
    features: string[];
  }>;
  metering: {
    documentsLast30Days: number;
    activeDocumentsTotal: number;
    activeSeats: number;
    aiRequestsTotal: number;
    aiTokensTotal: number;
    paymentGatewayConfigured: boolean;
    paymentGatewayNote: string;
  };
}

export interface AuditLogRecord {
  id: string;
  organizationId?: string | null;
  actorUserId?: string | null;
  eventType: string;
  resourceType?: string | null;
  resourceId?: string | null;
  outcome: string;
  ipAddress?: string | null;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  industry?: string | null;
  companySize?: string | null;
  country?: string | null;
  website?: string | null;
  primaryContact?: string | null;
  businessEmail?: string | null;
  businessPhone?: string | null;
  ownerEmail?: string | null;
  ownerUserId?: string | null;
  logoUrl?: string | null;
  logoIcon?: string | null;
  isDefaultPersonal?: boolean;
  status?: string;
  archivedAt?: string | null;
  gstin?: string | null;
  billingAddress?: string | null;
  defaultCurrency?: string;
  timezone?: string;
  profileCompletionPct?: number;
  missingProfileFields?: string[];
  memberRole: string;
  createdAt: string;
}

export interface OrgDeletionPreview {
  id: string;
  name: string;
  status: string;
  isDefaultPersonal: boolean;
  memberCount: number;
  documentCount: number;
  reconciliationCount: number;
  invoiceCount: number;
  integrationCount: number;
  connectedIntegrationCount: number;
  agentCount: number;
  auditLogCount: number;
  hasPassword: boolean;
  recentAuthValid: boolean;
  legalRetentionApplies: boolean;
  consequences: string[];
}

export interface AuthSessionItem {
  id: string;
  familyId: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  expiresAt: string;
  current?: boolean;
}

// Admin Console Types
export interface InfrastructureHealthCheckItem {
  serviceName: string;
  status: "HEALTHY" | "DEGRADED" | "DISABLED" | "UNAVAILABLE" | "MISCONFIGURED" | "UNREACHABLE" | "UNKNOWN";
  latencyMs?: number | null;
  endpointOrTarget?: string | null;
  errorMessage?: string | null;
  reason?: string | null;
  configurationStatus?: string | null;
  deploymentMode?: string | null;
  details?: Record<string, unknown>;
  lastCheckedAt: string;
  lastSuccessAt?: string | null;
  lastFailureAt?: string | null;
}

export interface ConfigurationChangeHistoryItem {
  id: string;
  configKey: string;
  previousValue?: string | null;
  newValue: string;
  changedByEmail?: string | null;
  reason: string;
  correlationId?: string | null;
  changedAt: string;
}

export interface SecurityAlertItem {
  id: string;
  auditLogId?: string | null;
  alertType: string;
  severity: "INFO" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "ACKNOWLEDGED" | "INVESTIGATING" | "RESOLVED";
  organizationId?: string | null;
  actorEmail?: string | null;
  summary: string;
  detailsJson: Record<string, unknown>;
  acknowledgedByEmail?: string | null;
  acknowledgedAt?: string | null;
  resolvedByEmail?: string | null;
  resolvedAt?: string | null;
  resolutionNote?: string | null;
  dedupKey?: string | null;
  occurrenceCount?: number;
  firstSeenAt?: string;
  lastSeenAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOverviewSummary {
  totalOrganizations: number;
  activeOrganizations: number;
  suspendedOrganizations: number;
  totalUsers: number;
  verifiedUsers: number;
  adminUsers: number;
  activeProducts: number;
  activeAgents: number;
  emergencyDisabledAgents: number;
  connectedIntegrations: number;
  pausedOrErroredIntegrations: number;
  activeMrrUsd: number;
  totalInvoicedUsd: number;
  totalCollectedUsd: number;
  openSupportTickets: number;
  escalatedOrCriticalTickets: number;
  totalProjects: number;
  projectsAtRisk: number;
  openSecurityAlerts: number;
  subscriptionBreakdown: Record<string, number>;
  projectHealthBreakdown: Record<string, number>;
  recentAdminActivity: Array<{
    id: string;
    eventType: string;
    resourceType?: string | null;
    resourceId?: string | null;
    outcome: string;
    severity?: string;
    actorEmail?: string | null;
    createdAt: string;
  }>;
  securityAlerts: SecurityAlertItem[];
  runtimeHealth: InfrastructureHealthCheckItem[];
}

export interface AdminOrganizationSummary {
  id: string;
  name: string;
  slug: string;
  industry?: string | null;
  companySize?: string | null;
  country?: string | null;
  status?: "ACTIVE" | "SUSPENDED" | "ARCHIVED" | "DELETED";
  website?: string | null;
  primaryContact?: string | null;
  businessEmail?: string | null;
  ownerEmail?: string | null;
  memberCount: number;
  agentCount?: number;
  integrationCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminOrganizationDetail {
  organization: AdminOrganizationSummary;
  members: Array<{
    userId: string;
    memberRole: string;
    joinedAt: string;
    email?: string;
    fullName?: string;
    systemRole?: string;
    accountStatus?: string;
    lastLoginAt?: string | null;
  }>;
  products: PlatformProductItem[];
  agents: AdminAgentItem[];
  integrations: AdminIntegrationItem[];
  projects: AdminProjectItem[];
  billing: BillingSubscriptionItem[];
  tickets: SupportTicketItem[];
  documentsCount: number;
  documents: Array<{
    id: string;
    documentType: string;
    documentNumber: string;
    vendorName: string;
    currency: string;
    totalAmount: number;
    extractionStatus: string;
    createdAt: string;
  }>;
  auditLogs: AuditLogRecord[];
}

export interface AdminUserDetail {
  user: UserProfile & { createdAt?: string };
  organizations: Array<{
    organizationId: string;
    organizationName?: string;
    organizationStatus?: string;
    memberRole: string;
    joinedAt: string;
  }>;
  activeSessionsCount: number;
  auditLogs: AuditLogRecord[];
}

export interface DisposableEmailAuditReport {
  totalUsersScanned: number;
  flaggedCount: number;
  flaggedUsers: Array<{
    userId: string;
    email: string;
    domain?: string | null;
    fullName: string;
    role: string;
    accountStatus: string;
    emailVerified: boolean;
    lastLoginAt?: string | null;
    createdAt: string;
    remediationRequired: boolean;
  }>;
  blocklistStatus: {
    loadedDomainCount: number;
    bundledDomainCount: number;
    dynamicDomainCount: number;
    lastRefreshedAt?: string | null;
    lastRefreshStatus: string;
    scheduledUpdateEnabled: boolean;
    reputationApiEnabled: boolean;
    mxVerificationEnabled: boolean;
  };
  recentBlockedAttempts: AuditLogRecord[];
  policyNote: string;
}

export interface AdminAgentItem extends AgentConfigItem {
  organizationName?: string;
  operationalReadiness?: "READY" | "DEGRADED" | "DISABLED" | "ERROR";
  readinessReasons?: string[];
  monthlyBudgetUsd?: number;
  disabledReason?: string | null;
  disabledByEmail?: string | null;
  disabledAt?: string | null;
  lastRunAt?: string | null;
  createdAt?: string;
}

export interface AdminIntegrationItem extends IntegrationConnectorItem {
  organizationName?: string;
  verificationStatus?: string;
  lastVerifiedAt?: string | null;
  nextRetryAt?: string | null;
  dlqStatus?: string | null;
  syncFrequency?: string;
  retryCount?: number;
  lastErrorMessage?: string | null;
  secretRef?: string | null;
  environment?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface SupportTicketMessageItem {
  id: string;
  ticketId: string;
  authorEmail: string;
  authorRole: string;
  internalNote: boolean;
  body: string;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  ticketCode?: string | null;
  organizationId?: string | null;
  organizationName: string;
  requesterEmail: string;
  subject: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_PROGRESS" | "WAITING_FOR_CUSTOMER" | "ESCALATED" | "RESOLVED" | "CLOSED";
  assignedEngineer?: string | null;
  slaDeadline?: string | null;
  resolutionSummary?: string | null;
  messages?: SupportTicketMessageItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface AdminProjectMilestoneItem {
  id: string;
  projectId: string;
  title: string;
  ownerEmail: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "BLOCKED";
  dueDate?: string | null;
  completedAt?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface AdminProjectHistoryItem {
  id: string;
  projectId: string;
  previousPhase?: string | null;
  newPhase: string;
  previousStatus?: string | null;
  newStatus: string;
  changedByEmail?: string | null;
  note?: string | null;
  changedAt: string;
}

export interface AdminProjectItem {
  id: string;
  organizationId?: string | null;
  organizationName: string;
  name: string;
  phase: string;
  status: "ON_TRACK" | "AT_RISK" | "BLOCKED" | "COMPLETED";
  health?: "ON_TRACK" | "AT_RISK" | "BLOCKED" | "COMPLETED";
  computedHealth?: "ON_TRACK" | "AT_RISK" | "BLOCKED" | "COMPLETED";
  totalMilestones?: number;
  completedMilestones?: number;
  overdueMilestones?: number;
  completionPct?: number;
  ownerEmail: string;
  startDate?: string;
  targetDate?: string | null;
  summary?: string | null;
  milestones?: AdminProjectMilestoneItem[];
  history?: AdminProjectHistoryItem[];
  createdAt?: string;
  updatedAt: string;
}

export interface PlatformProductPriceHistoryItem {
  id: string;
  productId: string;
  version: string;
  currency: string;
  monthlyAmount: number;
  changedByEmail?: string | null;
  reason?: string | null;
  changedAt: string;
}

export interface PlatformProductItem {
  id: string;
  code: string;
  name: string;
  category: string;
  version: string;
  releaseStatus: "DEVELOPMENT" | "BETA" | "GA" | "GENERAL_AVAILABILITY" | "DEPRECATED";
  defaultMonthlyUsd: number;
  currency?: string;
  active?: boolean;
  archivedAt?: string | null;
  description?: string | null;
  entitlements?: string[];
  linkedSubscriptionsCount?: number;
  priceHistory?: PlatformProductPriceHistoryItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface BillingSubscriptionItem {
  id: string;
  organizationId?: string | null;
  organizationName: string;
  productCode?: string | null;
  planTier: string;
  billingInterval?: string;
  currency?: string;
  monthlyUsd: number;
  discountPct?: number;
  seatLimit: number;
  billingStatus: "TRIAL" | "ACTIVE" | "PENDING_INVOICE" | "PAST_DUE" | "SUSPENDED" | "CANCELLED" | "EXPIRED";
  startDate?: string;
  nextRenewalDate?: string | null;
  contractValue?: number;
  invoicedAmount?: number;
  collectedAmount?: number;
  notes?: string | null;
  updatedAt: string;
}

export interface BillingInvoiceItem {
  id: string;
  subscriptionId: string;
  organizationName: string;
  invoiceNumber: string;
  currency: string;
  subtotalAmount: number;
  discountAmount: number;
  totalAmount: number;
  collectedAmount: number;
  status: "PAID" | "UNPAID" | "OVERDUE";
  issuedAt: string;
  dueDate: string;
  paidAt?: string | null;
  adjustmentNote?: string | null;
  createdAt: string;
}

export interface BillingAdjustmentItem {
  id: string;
  subscriptionId: string;
  invoiceId?: string | null;
  adjustmentType: string;
  amount: number;
  currency: string;
  reason: string;
  createdByEmail?: string | null;
  createdAt: string;
}

export interface BillingWorkspaceResponse {
  activeMrrUsd: number;
  totalContractValueUsd: number;
  totalInvoicedUsd: number;
  totalCollectedUsd: number;
  outstandingReceivableUsd: number;
  subscriptions: BillingSubscriptionItem[];
  invoices: BillingInvoiceItem[];
  adjustments: BillingAdjustmentItem[];
}

export interface SystemConfigItem {
  configKey: string;
  configValue: string;
  category: string;
  description: string;
  dataType?: "STRING" | "INTEGER" | "DECIMAL" | "BOOLEAN" | "JSON";
  defaultValue?: string | null;
  allowedRange?: string | null;
  environment?: string;
  sensitive?: boolean;
  updatedByEmail?: string | null;
  updatedAt: string;
}

export interface AdminSystemConfigSummary {
  rustEngineHealthy: boolean;
  rlsEnabled: boolean;
  configs: SystemConfigItem[];
  healthChecks?: InfrastructureHealthCheckItem[];
  changeHistory?: ConfigurationChangeHistoryItem[];
  checkedAt?: string;
}

export interface CmsFaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  status: string;
  published: boolean;
  displayOrder: number;
  updatedAt: string;
}

export interface CmsMediaAssetItem {
  id: string;
  title: string;
  fileName: string;
  contentType: string;
  fileSizeBytes: number;
  storageUrl: string;
  altText?: string | null;
  uploadedByEmail?: string | null;
  createdAt: string;
}

export interface CmsContentRevisionItem {
  id: string;
  entityType: string;
  entityId: string;
  slug: string;
  versionNumber: number;
  status: string;
  snapshotJson: Record<string, unknown>;
  changedByEmail?: string | null;
  changeNote?: string | null;
  createdAt: string;
}

export interface AdminCmsArticleItem extends ArticleItem {
  published?: boolean;
  status?: "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "SCHEDULED" | "ARCHIVED";
  scheduledFor?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  ogImage?: string | null;
  updatedAt?: string;
}

export interface AdminCmsSummary {
  services: Array<ServiceItem & { published?: boolean; status?: string; seoTitle?: string | null; seoDescription?: string | null }>;
  solutions: Array<SolutionItem & { published?: boolean; status?: string; seoTitle?: string | null; seoDescription?: string | null }>;
  industries: Array<IndustryItem & { published?: boolean; status?: string; seoTitle?: string | null; seoDescription?: string | null }>;
  caseStudies: Array<CaseStudyItem & { published?: boolean; status?: string; seoTitle?: string | null; seoDescription?: string | null }>;
  articles: AdminCmsArticleItem[];
  faqs?: CmsFaqItem[];
  mediaAssets?: CmsMediaAssetItem[];
  recentRevisions?: CmsContentRevisionItem[];
}

export interface AuditLedgerRow extends AuditLogRecord {
  organizationName?: string | null;
  actorEmail?: string | null;
  severity?: "INFO" | "MEDIUM" | "HIGH" | "CRITICAL";
  correlationId?: string | null;
}

export interface AuditLedgerResponse {
  items: AuditLedgerRow[];
  totalCount: number;
  page: number;
  size: number;
  openAlertsCount: number;
  criticalEventsCount: number;
  highSeverityEventsCount: number;
  ledgerGuaranteeNote: string;
  alerts: SecurityAlertItem[];
}

// CRM & Email Marketing Types
export interface CrmSearchHit {
  category: "LEAD" | "CONTACT" | "COMPANY" | "DEAL" | "PROPOSAL";
  id: string;
  title: string;
  subtitle: string;
  status: string;
  route: string;
}

export interface CrmLeadItem {
  id: string;
  email: string;
  fullName: string;
  companyName: string;
  phone?: string | null;
  jobTitle?: string | null;
  industry?: string | null;
  country?: string | null;
  city?: string | null;
  leadSource: string;
  qualificationStage: string;
  priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | string;
  ownerEmail?: string | null;
  nextFollowupAt?: string | null;
  estimatedValueUsd?: number | null;
  currency?: string | null;
  notes?: string | null;
  convertedContactId?: string | null;
  convertedCompanyId?: string | null;
  convertedDealId?: string | null;
  convertedAt?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmLeadStatusHistoryItem {
  id: string;
  leadId: string;
  fromStage?: string | null;
  toStage: string;
  changedByEmail: string;
  note?: string | null;
  createdAt: string;
}

export interface CrmCompanyItem {
  id: string;
  name: string;
  domain?: string | null;
  industry?: string | null;
  country?: string | null;
  employeeBand?: string | null;
  relationshipStatus?: "PROSPECT" | "QUALIFIED_PROSPECT" | "CUSTOMER" | "PARTNER" | "INACTIVE" | string;
  website?: string | null;
  businessEmail?: string | null;
  phone?: string | null;
  address?: string | null;
  taxId?: string | null;
  ownerEmail?: string | null;
  description?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmContactItem {
  id: string;
  companyId?: string | null;
  companyName?: string | null;
  fullName: string;
  email: string;
  phone?: string | null;
  jobTitle?: string | null;
  country?: string | null;
  city?: string | null;
  ownerEmail?: string | null;
  lifecycleStage?: string;
  marketingConsent: boolean;
  consentStatus?: "NOT_CONSENTED" | "CONSENTED" | "WITHDRAWN" | string;
  consentSource?: string | null;
  consentCapturedAt?: string | null;
  consentWithdrawnAt?: string | null;
  consentPolicyVersion?: string | null;
  suppressed: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmContactConsentRecordItem {
  id: string;
  contactId: string;
  email: string;
  action: string;
  consentSource?: string | null;
  policyVersion?: string | null;
  actorEmail?: string | null;
  ipAddress?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface CrmDealItem {
  id: string;
  companyId?: string | null;
  contactId?: string | null;
  companyName?: string | null;
  title: string;
  stage: "DISCOVERY" | "ARCHITECTURE_REVIEW" | "PROPOSAL" | "NEGOTIATION" | "CLOSED_WON" | "CLOSED_LOST";
  amountUsd: number;
  currency?: string;
  probability?: number;
  ownerEmail: string;
  expectedCloseDate?: string | null;
  lostReason?: string | null;
  closedAt?: string | null;
  notes?: string | null;
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface CrmDealStageHistoryItem {
  id: string;
  dealId: string;
  fromStage?: string | null;
  toStage: string;
  changedByEmail: string;
  lostReason?: string | null;
  createdAt: string;
}

export interface CrmTaskItem {
  id: string;
  title: string;
  description?: string | null;
  priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | string;
  relatedType?: string | null;
  relatedId?: string | null;
  relatedLabel?: string | null;
  assigneeEmail: string;
  dueDate?: string | null;
  status: "OPEN" | "IN_PROGRESS" | "DONE" | "CANCELLED";
  completedAt?: string | null;
  reminderSentAt?: string | null;
  reminderCount?: number;
  overdue?: boolean;
  daysOverdue?: number;
  createdAt: string;
}

export interface EmailTemplateItem {
  id: string;
  name: string;
  subject: string;
  htmlBody: string;
  plainTextBody?: string | null;
  category: string;
  createdAt: string;
}

export interface AudienceSegmentItem {
  id: string;
  name: string;
  filterDescription: string;
  criteriaJson?: Record<string, unknown>;
  consentedCount: number;
  createdAt: string;
}

export interface EmailCampaignItem {
  id: string;
  name: string;
  subject: string;
  htmlBody?: string;
  plainTextBody?: string | null;
  fromName?: string | null;
  replyTo?: string | null;
  templateId?: string | null;
  segmentId?: string | null;
  status: "DRAFT" | "SCHEDULED" | "SENT" | "PAUSED";
  scheduledFor?: string | null;
  sentAt?: string | null;
  sentCount: number;
  deliveredCount: number;
  bouncedCount: number;
  unsubscribedCount: number;
  complainedCount?: number;
  failedCount?: number;
  suppressedSkippedCount?: number;
  createdAt: string;
}

export interface EmailSuppressionItem {
  id: string;
  email: string;
  reason: string;
  createdAt: string;
}

export interface CrmActivityItem {
  id: string;
  activityType: string;
  summary: string;
  actorEmail: string;
  relatedType?: string | null;
  relatedId?: string | null;
  relatedLabel?: string | null;
  notes?: string | null;
  outcome?: string | null;
  createdAt: string;
}

export interface CrmProposalLineItem {
  description: string;
  quantity?: number;
  unitPrice?: number;
  lineTotal?: number;
  unitPriceUsd?: number;
  amountUsd?: number;
}

export interface CrmProposalItem {
  id: string;
  proposalNumber?: string | null;
  dealId?: string | null;
  companyId?: string | null;
  contactId?: string | null;
  title: string;
  status: "DRAFT" | "IN_REVIEW" | "SENT" | "VIEWED" | "ACCEPTED" | "REJECTED" | "DECLINED" | "EXPIRED" | "CANCELLED";
  lineItemsJson?: CrmProposalLineItem[];
  subtotalAmount?: number;
  taxRatePct?: number;
  taxAmount?: number;
  totalValueUsd: number;
  currency?: string;
  version?: number;
  validUntil?: string | null;
  scopeSummary?: string | null;
  deliverables?: string | null;
  paymentTerms?: string | null;
  approvalStatus?: string | null;
  approvedByEmail?: string | null;
  approvedAt?: string | null;
  viewedCount?: number;
  lastViewedAt?: string | null;
  viewedAt?: string | null;
  ownerEmail?: string | null;
  sentAt?: string | null;
  acceptedAt?: string | null;
  rejectedReason?: string | null;
  createdAt: string;
}

export interface CrmProposalVersionItem {
  id: string;
  proposalId: string;
  version: number;
  title: string;
  lineItemsJson?: CrmProposalLineItem[];
  subtotalAmount?: number;
  taxRatePct?: number;
  taxAmount?: number;
  totalValueUsd: number;
  scopeSummary?: string | null;
  deliverables?: string | null;
  paymentTerms?: string | null;
  createdByEmail: string;
  createdAt: string;
}

export interface CrmReportsSummary {
  totalLeads: number;
  convertedLeads: number;
  leadConversionRatePct?: number;
  totalContacts: number;
  consentedContacts: number;
  suppressedContacts: number;
  totalCompanies: number;
  activeCompanies?: number;
  totalDeals: number;
  openPipelineUsd: number;
  weightedPipelineUsd?: number;
  closedWonUsd: number;
  closedLostUsd?: number;
  winRatePct?: number;
  averageDealSizeUsd?: number;
  avgSalesCycleDays?: number;
  totalProposals: number;
  pendingProposalsCount?: number;
  acceptedProposalsUsd: number;
  proposalAcceptanceRatePct?: number;
  totalCampaigns: number;
  totalEmailsSent: number;
  totalEmailsAccepted?: number;
  totalEmailsDelivered: number;
  totalEmailsBounced: number;
  totalEmailsComplained?: number;
  emailBounceRatePct?: number;
  leadsBySource?: Record<string, number>;
}

export interface CrmOverviewResponse {
  kpis: {
    totalLeads: number;
    qualifiedLeads: number;
    convertedLeads: number;
    leadConversionRatePct: number;
    totalContacts: number;
    consentedContacts: number;
    suppressedContacts: number;
    totalCompanies: number;
    activeCompanies?: number;
    customerCompanies: number;
    openDealsCount: number;
    openPipelineUsd: number;
    weightedPipelineUsd: number;
    closedWonContractValueUsd: number;
    overdueTasksCount: number;
    openTasksCount: number;
    pendingProposalsCount: number;
    acceptedProposalsUsd: number;
    totalCampaigns: number;
    totalEmailsAccepted: number;
    totalEmailsDelivered: number;
    totalEmailsBounced: number;
    totalEmailsComplained?: number;
    emailBounceRatePct?: number;
  };
  pipelineFunnel: Array<{ stage: string; count: number; valueUsd: number }>;
  ownerPerformance: Array<{
    ownerEmail: string;
    dealCount: number;
    pipelineUsd: number;
    closedWonUsd: number;
    wonCount: number;
  }>;
  recentLeads: CrmLeadItem[];
  upcomingTasks: CrmTaskItem[];
  recentActivities: CrmActivityItem[];
  recentDeals: CrmDealItem[];
  recentProposals: CrmProposalItem[];
  recentCampaigns: EmailCampaignItem[];
}

export interface CrmPipelineBoardResponse {
  columns: Array<{
    stage: CrmDealItem["stage"];
    count: number;
    totalUsd: number;
    weightedUsd: number;
    deals: CrmDealItem[];
  }>;
  winRatePct: number;
  totalDeals: number;
}

export interface EmailDeliveryRecord {
  id: string;
  campaignId: string;
  contactId?: string | null;
  recipientEmail: string;
  status: string;
  providerMessageId?: string | null;
  errorMessage?: string | null;
  lastEventType?: string | null;
  acceptedAt?: string | null;
  sentAt?: string | null;
  deliveredAt?: string | null;
  delayedAt?: string | null;
  bouncedAt?: string | null;
  complainedAt?: string | null;
  createdAt: string;
}

export interface EmailDeliveryEventItem {
  id: string;
  svixId?: string | null;
  providerMessageId?: string | null;
  eventType: string;
  payloadJson?: Record<string, unknown>;
  processedAt: string;
}

export interface CrmEmailDiagnosticsResponse {
  resendConfigured: boolean;
  webhookSecretConfigured: boolean;
  fromEmail: string;
  defaultReplyTo: string;
  deliveryStatusCounts: Record<string, number>;
  recentWebhookEvents: EmailDeliveryEventItem[];
}

export interface CrmDuplicatesResponse {
  duplicateLeads: Array<{ email: string; count: number; leads: CrmLeadItem[] }>;
  duplicateCompanies: Array<{ normalizedKey: string; count: number; companies: CrmCompanyItem[] }>;
  policyNote?: string;
}

export interface AgentWorkflowStepItem {
  id: string;
  stepOrder: number;
  stageName: string;
  status: string;
  durationMs: number;
  toolName?: string | null;
  summary?: string | null;
}

export interface AgentWorkflowRunItem {
  id: string;
  organizationId: string;
  organizationName?: string | null;
  agentId: string;
  purchaseOrderDocumentId: string;
  invoiceDocumentId: string;
  reconciliationRunId?: string | null;
  idempotencyKey: string;
  workflowName: string;
  workflowVersion: string;
  status: string;
  currentStage: string;
  executionMode: string;
  discrepancyClassification?: string | null;
  recommendedAction?: string | null;
  exceptionSummary?: string | null;
  langfuseTraceId?: string | null;
  approvalDecision?: string | null;
  resumeStatus?: string | null;
  resumeAttempts?: number;
  resumeLastError?: string | null;
  steps?: AgentWorkflowStepItem[];
  createdAt: string;
  completedAt?: string | null;
}

export interface AdminAgentWorkflowsResponse {
  workflows: AgentWorkflowRunItem[];
  stackHealth: {
    docling: Record<string, unknown>;
    liteLlm: Record<string, unknown>;
    langGraphOrchestrator: Record<string, unknown>;
    langfuseEnabled: boolean;
  };
}
