export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  jobTitle?: string | null;
  avatarUrl?: string | null;
  role: string;
  accountStatus: string;
  emailVerified: boolean;
  onboardingCompleted: boolean;
  organizationId?: string | null;
  organizationName?: string | null;
  lastLoginAt?: string | null;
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

// Customer App Domain Types
export interface AgentConfigItem {
  id: string;
  organizationId: string;
  name: string;
  purpose: string;
  modelProvider: string;
  status: "ACTIVE" | "PAUSED" | "DISABLED_EMERGENCY";
  requireHumanApproval: boolean;
  allowedTools: string[];
  maxSpendPerRunUsd: number;
  updatedAt: string;
}

export interface AutomationWorkflowItem {
  id: string;
  organizationId: string;
  name: string;
  triggerType: string;
  targetSystem: string;
  enabled: boolean;
  lastRunAt?: string | null;
  runCount: number;
}

export interface IntegrationConnectorItem {
  id: string;
  organizationId: string;
  provider: string;
  category: string;
  status: "CONNECTED" | "SYNCING" | "ERROR" | "DISCONNECTED";
  endpointUrl?: string | null;
  lastSyncedAt?: string | null;
}

export interface DocumentRecordItem {
  id: string;
  organizationId: string;
  documentType: "PURCHASE_ORDER" | "VENDOR_INVOICE" | "GOODS_RECEIPT" | "PACKING_LIST" | "CONTRACT";
  documentNumber: string;
  vendorName: string;
  currency: string;
  totalAmount: number;
  extractionStatus: "EXTRACTED" | "VERIFIED" | "QUARANTINED";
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
  currency: string;
  decision: string;
  approvalStatus: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "AUTO_CLEARED";
  poGrandTotal: number;
  invoiceGrandTotal: number;
  totalVariance: number;
  exceptions: string[];
  lineComparisons: LineComparison[];
  auditDigestSha256: string;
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
  totalReconciledPoValue: number;
  totalReconciledInvoiceValue: number;
  totalAbsoluteVariance: number;
  autoClearanceRatePct: number;
  documentsCount: number;
  activeAgentsCount: number;
  enabledAutomationsCount: number;
}

export interface OrganizationMemberItem {
  userId: string;
  email: string;
  fullName: string;
  memberRole: string;
  accountStatus: string;
  createdAt: string;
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
  industry?: string | null;
  companySize?: string | null;
  country?: string | null;
  memberRole: string;
  createdAt: string;
}

export interface AuthSessionItem {
  id: string;
  familyId: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: string;
  expiresAt: string;
}

// Admin Console Types
export interface AdminOrganizationSummary {
  id: string;
  name: string;
  slug: string;
  industry?: string | null;
  companySize?: string | null;
  country?: string | null;
  memberCount: number;
  createdAt: string;
}

export interface SupportTicketItem {
  id: string;
  organizationName: string;
  requesterEmail: string;
  subject: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED";
  createdAt: string;
}

export interface AdminProjectItem {
  id: string;
  organizationName: string;
  name: string;
  phase: string;
  status: "ON_TRACK" | "AT_RISK" | "COMPLETED";
  ownerEmail: string;
  updatedAt: string;
}

export interface PlatformProductItem {
  id: string;
  code: string;
  name: string;
  category: string;
  version: string;
  releaseStatus: "GA" | "BETA" | "DEPRECATED";
  defaultMonthlyUsd: number;
  createdAt: string;
}

export interface BillingSubscriptionItem {
  id: string;
  organizationName: string;
  planTier: string;
  monthlyUsd: number;
  seatLimit: number;
  billingStatus: "ACTIVE" | "PENDING_INVOICE" | "PAST_DUE";
  nextRenewalDate?: string | null;
  updatedAt: string;
}

export interface SystemConfigItem {
  configKey: string;
  configValue: string;
  category: string;
  description: string;
  updatedByEmail?: string | null;
  updatedAt: string;
}

export interface AdminSystemConfigSummary {
  rustEngineHealthy: boolean;
  rlsEnabled: boolean;
  configs: SystemConfigItem[];
}

export interface AdminCmsSummary {
  services: ServiceItem[];
  solutions: SolutionItem[];
  industries: IndustryItem[];
  caseStudies: CaseStudyItem[];
  articles: ArticleItem[];
}

// CRM & Email Marketing Types
export interface CrmLeadItem {
  id: string;
  email: string;
  fullName: string;
  companyName: string;
  leadSource: string;
  qualificationStage: string;
  createdAt: string;
}

export interface CrmCompanyItem {
  id: string;
  name: string;
  domain?: string | null;
  industry?: string | null;
  country?: string | null;
  employeeBand?: string | null;
  createdAt: string;
}

export interface CrmContactItem {
  id: string;
  companyId?: string | null;
  companyName?: string | null;
  fullName: string;
  email: string;
  phone?: string | null;
  jobTitle?: string | null;
  marketingConsent: boolean;
  consentSource?: string | null;
  consentCapturedAt?: string | null;
  suppressed: boolean;
  createdAt: string;
}

export interface CrmDealItem {
  id: string;
  companyId?: string | null;
  companyName?: string | null;
  title: string;
  stage: "DISCOVERY" | "ARCHITECTURE_REVIEW" | "PROPOSAL" | "NEGOTIATION" | "CLOSED_WON" | "CLOSED_LOST";
  amountUsd: number;
  ownerEmail: string;
  expectedCloseDate?: string | null;
  createdAt: string;
}

export interface CrmTaskItem {
  id: string;
  title: string;
  relatedType?: string | null;
  assigneeEmail: string;
  dueDate?: string | null;
  status: "OPEN" | "DONE";
  createdAt: string;
}

export interface EmailTemplateItem {
  id: string;
  name: string;
  subject: string;
  htmlBody: string;
  category: string;
  createdAt: string;
}

export interface AudienceSegmentItem {
  id: string;
  name: string;
  filterDescription: string;
  consentedCount: number;
  createdAt: string;
}

export interface EmailCampaignItem {
  id: string;
  name: string;
  subject: string;
  templateId?: string | null;
  segmentId?: string | null;
  status: "DRAFT" | "SCHEDULED" | "SENT" | "PAUSED";
  scheduledFor?: string | null;
  sentCount: number;
  deliveredCount: number;
  bouncedCount: number;
  unsubscribedCount: number;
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
  relatedId?: string | null;
  createdAt: string;
}

export interface CrmProposalItem {
  id: string;
  dealId?: string | null;
  title: string;
  status: "DRAFT" | "SENT" | "ACCEPTED" | "DECLINED";
  totalValueUsd: number;
  createdAt: string;
}

export interface CrmReportsSummary {
  totalLeads: number;
  convertedLeads: number;
  totalContacts: number;
  consentedContacts: number;
  suppressedContacts: number;
  totalCompanies: number;
  totalDeals: number;
  openPipelineUsd: number;
  closedWonUsd: number;
  totalProposals: number;
  acceptedProposalsUsd: number;
  totalCampaigns: number;
  totalEmailsSent: number;
  totalEmailsDelivered: number;
  totalEmailsBounced: number;
}

export interface EmailDeliveryRecord {
  id: string;
  campaignId: string;
  contactId?: string | null;
  recipientEmail: string;
  status: string;
  providerMessageId?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}
