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
