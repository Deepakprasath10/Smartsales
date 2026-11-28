import type { PagedResult } from './lead';

export type ActivityType = 'Task' | 'PhoneCall' | 'Appointment' | 'Email';
export type ActivityStatus = 'Open' | 'InProgress' | 'Completed' | 'Cancelled';
export type ActivityPriority = 'Low' | 'Normal' | 'High';
export type RegardingEntityType =
  | 'Lead'
  | 'Account'
  | 'Contact'
  | 'Opportunity'
  | 'Quote'
  | 'SalesOrder'
  | 'Invoice';

export interface AccountSummary {
  accountId: string;
  accountName: string;
  industry?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  isActive: boolean;
  contactCount: number;
  openOpportunityCount: number;
  totalInvoicedRevenue: number;
  createdAt: string;
  modifiedAt: string;
}

export interface AccountStats {
  totalAccounts: number;
  activeAccounts: number;
  inactiveAccounts: number;
  totalLinkedContacts: number;
  openPipelineRevenue: number;
}

export interface Contact {
  contactId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  accountId: string;
  accountName: string;
  isActive: boolean;
  createdAt: string;
  modifiedAt: string;
}

export interface ContactStats {
  totalContacts: number;
  activeContacts: number;
  inactiveContacts: number;
}

export interface RelatedOpportunityItem {
  opportunityId: string;
  name: string;
  primaryContactName?: string | null;
  estimatedRevenue: number;
  probability: number;
  salesStage: string;
  status: string;
  expectedCloseDate?: string | null;
}

export interface RelatedActivityItem {
  activityId: string;
  subject: string;
  activityType: ActivityType;
  description?: string | null;
  dueDate?: string | null;
  status: ActivityStatus;
  regardingEntityType: RegardingEntityType;
  regardingEntityId: string;
  createdAt: string;
  priority?: ActivityPriority;
  completedAt?: string | null;
}

export interface RelatedQuoteItem {
  quoteId: string;
  quoteNumber: string;
  quoteDate: string;
  expiryDate?: string | null;
  status: string;
  totalAmount: number;
}

export interface RelatedOrderItem {
  salesOrderId: string;
  orderNumber: string;
  orderDate: string;
  status: string;
  totalAmount: number;
}

export interface RelatedInvoiceItem {
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate?: string | null;
  status: string;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
}

export interface AccountSalesHistory {
  totalQuotedAmount: number;
  totalOrderedAmount: number;
  totalInvoicedAmount: number;
  totalCollectedAmount: number;
  outstandingBalance: number;
  quotes: RelatedQuoteItem[];
  orders: RelatedOrderItem[];
  invoices: RelatedInvoiceItem[];
}

export interface AccountDetail {
  accountId: string;
  accountName: string;
  industry?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  isActive: boolean;
  createdAt: string;
  modifiedAt: string;
  contacts: Contact[];
  opportunities: RelatedOpportunityItem[];
  activities: RelatedActivityItem[];
  salesHistory: AccountSalesHistory;
}

export interface ContactDetail extends Contact {
  opportunities: RelatedOpportunityItem[];
  activities: RelatedActivityItem[];
}

export interface SaveAccountRequest {
  accountName: string;
  industry?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  isActive: boolean;
}

export interface SaveContactRequest {
  firstName: string;
  lastName: string;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  accountId: string;
  isActive: boolean;
}

export interface LogRelatedActivityRequest {
  activityType: ActivityType;
  subject: string;
  description?: string | null;
  dueDate?: string | null;
  priority?: ActivityPriority;
  status?: ActivityStatus;
}

export type PagedAccounts = PagedResult<AccountSummary>;
export type PagedContacts = PagedResult<Contact>;
