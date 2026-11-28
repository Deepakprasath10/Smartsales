export type LeadStatus = 'New' | 'Contacted' | 'Qualified' | 'Disqualified';
export type LeadSource = 'Website' | 'Referral' | 'Advertisement' | 'SocialMedia' | 'ColdCall' | 'Other';
export type LeadRating = 'Hot' | 'Warm' | 'Cold';

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface Lead {
  leadId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  industry?: string | null;
  leadSource: LeadSource;
  estimatedBudget: number;
  rating: LeadRating;
  status: LeadStatus;
  disqualificationReason?: string | null;
  qualifiedAt?: string | null;
  qualifiedAccountId?: string | null;
  qualifiedAccountName?: string | null;
  qualifiedContactId?: string | null;
  qualifiedContactName?: string | null;
  qualifiedOpportunityId?: string | null;
  qualifiedOpportunityName?: string | null;
  createdAt: string;
  modifiedAt: string;
}

export interface LeadSummary {
  totalLeads: number;
  newCount: number;
  contactedCount: number;
  qualifiedCount: number;
  disqualifiedCount: number;
  totalEstimatedBudget: number;
}

export interface DuplicateLeadMatch {
  leadId: string;
  fullName: string;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  status: LeadStatus;
  matchReason: string;
}

export interface AccountOption {
  accountId: string;
  accountName: string;
}

export interface SaveLeadRequest {
  firstName: string;
  lastName: string;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  website?: string | null;
  industry?: string | null;
  leadSource: LeadSource;
  estimatedBudget: number;
  rating: LeadRating;
  status?: LeadStatus | null;
  allowDuplicate?: boolean;
}

export interface QualifyLeadRequest {
  existingAccountId?: string | null;
  accountName?: string | null;
  opportunityName?: string | null;
  estimatedRevenue?: number | null;
  expectedCloseDate?: string | null;
  description?: string | null;
}

export interface QualifyLeadResult {
  leadId: string;
  accountId: string;
  accountName: string;
  reusedExistingAccount: boolean;
  contactId: string;
  contactName: string;
  reusedExistingContact: boolean;
  opportunityId: string;
  opportunityName: string;
}

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  Website: 'Website',
  Referral: 'Referral',
  Advertisement: 'Advertisement',
  SocialMedia: 'Social Media',
  ColdCall: 'Cold Call',
  Other: 'Other',
};
