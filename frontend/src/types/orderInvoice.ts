import type { PagedResult } from './lead';
import type { RelatedInvoiceItem } from './accountContact';

export type SalesOrderStatus = 'Draft' | 'Confirmed' | 'Fulfilled' | 'Cancelled';
export type InvoiceStatus =
  | 'Draft'
  | 'Issued'
  | 'PartiallyPaid'
  | 'Paid'
  | 'Overdue'
  | 'Cancelled';

export const SALES_ORDER_STATUSES: SalesOrderStatus[] = [
  'Draft',
  'Confirmed',
  'Fulfilled',
  'Cancelled',
];

export const INVOICE_STATUSES: InvoiceStatus[] = [
  'Draft',
  'Issued',
  'PartiallyPaid',
  'Paid',
  'Overdue',
  'Cancelled',
];

export interface SalesOrderSummary {
  salesOrderId: string;
  orderNumber: string;
  quoteId?: string | null;
  quoteNumber?: string | null;
  accountId: string;
  accountName: string;
  contactId?: string | null;
  contactName?: string | null;
  currency: string;
  orderDate: string;
  status: SalesOrderStatus;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  lineCount: number;
  invoiceCount: number;
  createdAt: string;
  modifiedAt: string;
}

export interface SalesOrderLine {
  salesOrderDetailId: string;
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

export interface SalesOrderDetail {
  salesOrderId: string;
  orderNumber: string;
  quoteId?: string | null;
  quoteNumber?: string | null;
  accountId: string;
  accountName: string;
  contactId?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  currency: string;
  orderDate: string;
  status: SalesOrderStatus;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  notes?: string | null;
  createdAt: string;
  modifiedAt: string;
  lines: SalesOrderLine[];
  invoices: RelatedInvoiceItem[];
}

export interface SalesOrderStats {
  totalOrders: number;
  draftCount: number;
  confirmedCount: number;
  fulfilledCount: number;
  cancelledCount: number;
  totalActiveOrderValue: number;
  totalFulfilledValue: number;
}

export interface EligibleQuoteForOrder {
  quoteId: string;
  quoteNumber: string;
  accountName: string;
  contactName?: string | null;
  currency: string;
  totalAmount: number;
  hasExistingOrder: boolean;
  existingOrderNumber?: string | null;
}

export interface InvoiceSummary {
  invoiceId: string;
  invoiceNumber: string;
  salesOrderId: string;
  orderNumber: string;
  accountId: string;
  accountName: string;
  contactId?: string | null;
  contactName?: string | null;
  currency: string;
  invoiceDate: string;
  dueDate?: string | null;
  status: InvoiceStatus;
  isPastDue: boolean;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  paymentCount: number;
  createdAt: string;
  modifiedAt: string;
}

export interface InvoiceLine {
  invoiceDetailId: string;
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

export interface InvoicePayment {
  invoicePaymentId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  referenceNumber?: string | null;
  notes?: string | null;
  createdAt: string;
}

export interface InvoiceDetail {
  invoiceId: string;
  invoiceNumber: string;
  salesOrderId: string;
  orderNumber: string;
  accountId: string;
  accountName: string;
  contactId?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  currency: string;
  invoiceDate: string;
  dueDate?: string | null;
  status: InvoiceStatus;
  isPastDue: boolean;
  subtotal: number;
  discount: number;
  tax: number;
  totalAmount: number;
  amountPaid: number;
  balanceDue: number;
  notes?: string | null;
  createdAt: string;
  modifiedAt: string;
  lines: InvoiceLine[];
  payments: InvoicePayment[];
}

export interface InvoiceStats {
  totalInvoices: number;
  draftCount: number;
  issuedCount: number;
  partiallyPaidCount: number;
  paidCount: number;
  overdueCount: number;
  totalBilledAmount: number;
  totalCollectedAmount: number;
  totalOutstandingBalance: number;
}

export interface EligibleOrderForInvoice {
  salesOrderId: string;
  orderNumber: string;
  accountName: string;
  status: SalesOrderStatus;
  currency: string;
  totalAmount: number;
  hasExistingInvoice: boolean;
  existingInvoiceNumber?: string | null;
}

export type PagedSalesOrders = PagedResult<SalesOrderSummary>;
export type PagedInvoices = PagedResult<InvoiceSummary>;
