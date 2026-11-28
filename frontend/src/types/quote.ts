import type { PagedResult } from './lead';

export type QuoteStatus = 'Draft' | 'Active' | 'Accepted' | 'Rejected' | 'Expired' | 'Cancelled';

export const QUOTE_STATUSES: QuoteStatus[] = [
  'Draft',
  'Active',
  'Accepted',
  'Rejected',
  'Expired',
  'Cancelled',
];

export interface QuoteSummary {
  quoteId: string;
  quoteNumber: string;
  opportunityId: string;
  opportunityName: string;
  accountId: string;
  accountName: string;
  contactId?: string | null;
  contactName?: string | null;
  priceListId?: string | null;
  priceListName?: string | null;
  currency: string;
  quoteDate: string;
  expiryDate?: string | null;
  status: QuoteStatus;
  subtotal: number;
  quoteLevelDiscount: number;
  lineDiscountsTotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  lineCount: number;
  createdAt: string;
  modifiedAt: string;
}

export interface QuoteDetailLine {
  quoteDetailId: string;
  productId: string;
  productCodeSnapshot: string;
  productNameSnapshot: string;
  unitSnapshot: string;
  quantity: number;
  unitPrice: number;
  lineSubtotal: number;
  discount: number;
  tax: number;
  lineTotal: number;
}

export interface QuoteDetail {
  quoteId: string;
  quoteNumber: string;
  opportunityId: string;
  opportunityName: string;
  accountId: string;
  accountName: string;
  contactId?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  priceListId?: string | null;
  priceListName?: string | null;
  currency: string;
  quoteDate: string;
  expiryDate?: string | null;
  status: QuoteStatus;
  subtotal: number;
  lineDiscountsTotal: number;
  quoteLevelDiscount: number;
  discount: number;
  tax: number;
  lineTotalsSum: number;
  totalAmount: number;
  notes?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  modifiedAt: string;
  lines: QuoteDetailLine[];
}

export interface QuoteStats {
  totalQuotes: number;
  draftCount: number;
  activeCount: number;
  acceptedCount: number;
  rejectedOrExpiredCount: number;
  totalActiveValue: number;
  totalAcceptedValue: number;
}

export interface SaveQuoteLineRequest {
  productId: string;
  quantity: number;
  unitPrice?: number | null;
  discount: number;
  tax: number;
}

export interface SaveQuoteRequest {
  opportunityId: string;
  accountId: string;
  contactId?: string | null;
  priceListId?: string | null;
  quoteDate?: string | null;
  expiryDate?: string | null;
  quoteLevelDiscount: number;
  notes?: string | null;
  lines?: SaveQuoteLineRequest[];
}

export type PagedQuotes = PagedResult<QuoteSummary>;
