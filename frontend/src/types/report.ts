import type { PagedResult } from './lead';

export interface ChartCategoryPoint {
  label: string;
  count: number;
  value: number;
}

export interface MonthlyRevenuePoint {
  monthKey: string;
  monthLabel: string;
  wonRevenue: number;
  invoicedRevenue: number;
  cashCollected: number;
}

export interface MonthlyOpportunityPoint {
  monthKey: string;
  monthLabel: string;
  createdCount: number;
  estimatedValue: number;
}

export interface DashboardMetrics {
  totalLeads: number;
  qualifiedLeads: number;
  leadConversionRate: number;
  openOpportunities: number;
  wonOpportunities: number;
  lostOpportunities: number;
  totalOpportunityValue: number;
  weightedPipelineValue: number;
  totalWonRevenue: number;
  totalInvoicedRevenue: number;
  totalCashCollected: number;
  outstandingInvoiceBalance: number;
  overdueActivities: number;
  currentPeriodWonRevenue: number;
  previousPeriodWonRevenue: number;
  salesGrowthPercent?: number | null;
  monthlyRevenue: MonthlyRevenuePoint[];
  leadStatusDistribution: ChartCategoryPoint[];
  leadSourceDistribution: ChartCategoryPoint[];
  opportunityStageDistribution: ChartCategoryPoint[];
  wonVsLostOpportunities: ChartCategoryPoint[];
  monthlyOpportunityCreation: MonthlyOpportunityPoint[];
}

export type ReportKey =
  | 'leads'
  | 'accounts'
  | 'contacts'
  | 'opportunities'
  | 'sales-revenue'
  | 'quotes'
  | 'invoices'
  | 'activities';

export interface ReportFilterParams {
  fromDate?: string;
  toDate?: string;
  status?: string;
  salesStage?: string;
  leadSource?: string;
  page?: number;
  pageSize?: number;
}

export interface LeadReportRow {
  leadId: string;
  fullName: string;
  companyName?: string | null;
  email?: string | null;
  leadSource: string;
  rating: string;
  status: string;
  estimatedBudget: number;
  createdAt: string;
  qualifiedAt?: string | null;
}

export interface LeadReport {
  totalLeads: number;
  qualifiedLeads: number;
  disqualifiedLeads: number;
  leadConversionRate: number;
  totalEstimatedBudget: number;
  byStatus: ChartCategoryPoint[];
  bySource: ChartCategoryPoint[];
  rows: PagedResult<LeadReportRow>;
}

export interface AccountReportRow {
  accountId: string;
  accountName: string;
  industry?: string | null;
  isActive: boolean;
  contactCount: number;
  opportunityCount: number;
  openPipelineValue: number;
  invoicedRevenue: number;
  cashCollected: number;
  outstandingBalance: number;
  createdAt: string;
}

export interface AccountReport {
  totalAccounts: number;
  activeAccounts: number;
  inactiveAccounts: number;
  totalInvoicedRevenue: number;
  totalOutstandingBalance: number;
  byIndustry: ChartCategoryPoint[];
  rows: PagedResult<AccountReportRow>;
}

export interface ContactReportRow {
  contactId: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  accountId: string;
  accountName: string;
  isActive: boolean;
  linkedOpportunitiesCount: number;
  createdAt: string;
}

export interface ContactReport {
  totalContacts: number;
  activeContacts: number;
  inactiveContacts: number;
  distinctAccountsCount: number;
  rows: PagedResult<ContactReportRow>;
}

export interface OpportunityReportRow {
  opportunityId: string;
  name: string;
  accountName: string;
  primaryContactName?: string | null;
  salesStage: string;
  status: string;
  estimatedRevenue: number;
  actualRevenue?: number | null;
  probability: number;
  weightedRevenue: number;
  expectedCloseDate?: string | null;
  createdAt: string;
}

export interface OpportunityReport {
  totalOpportunities: number;
  openCount: number;
  wonCount: number;
  lostCount: number;
  totalOpportunityValue: number;
  weightedPipelineValue: number;
  totalWonRevenue: number;
  winRatePercent: number;
  byStage: ChartCategoryPoint[];
  wonVsLost: ChartCategoryPoint[];
  rows: PagedResult<OpportunityReportRow>;
}

export interface AccountSalesRevenueRow {
  accountId: string;
  accountName: string;
  wonRevenue: number;
  orderedRevenue: number;
  invoicedRevenue: number;
  cashCollected: number;
  outstandingBalance: number;
}

export interface SalesRevenueReport {
  wonRevenue: number;
  orderedRevenue: number;
  invoicedRevenue: number;
  cashCollected: number;
  outstandingInvoiceBalance: number;
  currentPeriodWonRevenue: number;
  previousPeriodWonRevenue: number;
  salesGrowthPercent?: number | null;
  monthlyBreakdown: MonthlyRevenuePoint[];
  accountBreakdown: PagedResult<AccountSalesRevenueRow>;
}

export interface QuoteReportRow {
  quoteId: string;
  quoteNumber: string;
  accountName: string;
  opportunityName: string;
  status: string;
  currency: string;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  quoteDate: string;
  expiryDate?: string | null;
}

export interface QuoteReport {
  totalQuotes: number;
  draftCount: number;
  activeCount: number;
  acceptedCount: number;
  rejectedOrExpiredCount: number;
  acceptedValue: number;
  acceptanceRatePercent: number;
  byStatus: ChartCategoryPoint[];
  rows: PagedResult<QuoteReportRow>;
}

export interface InvoiceReportRow {
  invoiceId: string;
  invoiceNumber: string;
  orderNumber: string;
  accountName: string;
  status: string;
  currency: string;
  invoiceDate: string;
  dueDate?: string | null;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  isPastDue: boolean;
}

export interface InvoiceReport {
  totalInvoices: number;
  paidCount: number;
  overdueCount: number;
  totalInvoicedRevenue: number;
  totalCashCollected: number;
  outstandingInvoiceBalance: number;
  byStatus: ChartCategoryPoint[];
  rows: PagedResult<InvoiceReportRow>;
}

export interface ActivityReportRow {
  activityId: string;
  subject: string;
  activityType: string;
  priority: string;
  status: string;
  regardingEntityType: string;
  regardingEntityId: string;
  dueDate?: string | null;
  completedAt?: string | null;
  isOverdue: boolean;
  createdAt: string;
}

export interface ActivityReport {
  totalActivities: number;
  openCount: number;
  inProgressCount: number;
  completedCount: number;
  overdueCount: number;
  completionRatePercent: number;
  byType: ChartCategoryPoint[];
  byStatus: ChartCategoryPoint[];
  rows: PagedResult<ActivityReportRow>;
}
