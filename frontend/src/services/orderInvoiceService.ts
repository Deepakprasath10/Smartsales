import { apiClient } from './api';
import type {
  EligibleOrderForInvoice,
  EligibleQuoteForOrder,
  InvoiceDetail,
  InvoiceStats,
  InvoiceStatus,
  PagedInvoices,
  PagedSalesOrders,
  SalesOrderDetail,
  SalesOrderStats,
  SalesOrderStatus,
} from '../types/orderInvoice';

export const orderService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: SalesOrderStatus | '';
    accountId?: string;
    quoteId?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedSalesOrders> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      status: params.status || undefined,
      accountId: params.accountId || undefined,
      quoteId: params.quoteId || undefined,
      sortBy: params.sortBy || 'createdAt',
      sortDirection: params.sortDirection || 'desc',
    };
    const res = await apiClient.get<PagedSalesOrders>('/orders', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<SalesOrderStats> => {
    const res = await apiClient.get<SalesOrderStats>('/orders/stats');
    return res.data;
  },

  acceptedQuotes: async (): Promise<EligibleQuoteForOrder[]> => {
    const res = await apiClient.get<EligibleQuoteForOrder[]>('/orders/accepted-quotes');
    return res.data;
  },

  getById: async (id: string): Promise<SalesOrderDetail> => {
    const res = await apiClient.get<SalesOrderDetail>(`/orders/${id}`);
    return res.data;
  },

  createFromQuote: async (payload: {
    quoteId: string;
    orderDate?: string | null;
    notes?: string | null;
    allowDuplicate?: boolean;
  }): Promise<SalesOrderDetail> => {
    const res = await apiClient.post<SalesOrderDetail>('/orders/from-quote', payload);
    return res.data;
  },

  confirm: async (id: string): Promise<SalesOrderDetail> => {
    const res = await apiClient.post<SalesOrderDetail>(`/orders/${id}/confirm`);
    return res.data;
  },

  fulfill: async (id: string): Promise<SalesOrderDetail> => {
    const res = await apiClient.post<SalesOrderDetail>(`/orders/${id}/fulfill`);
    return res.data;
  },

  cancel: async (id: string): Promise<SalesOrderDetail> => {
    const res = await apiClient.post<SalesOrderDetail>(`/orders/${id}/cancel`);
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/orders/${id}`);
  },

  fetchPdfBlob: async (id: string): Promise<Blob> => {
    const res = await apiClient.get<Blob>(`/orders/${id}/pdf`, { responseType: 'blob' });
    return res.data;
  },
};

export const invoiceService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: InvoiceStatus | '';
    accountId?: string;
    salesOrderId?: string;
    overdueOnly?: boolean;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedInvoices> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      status: params.status || undefined,
      accountId: params.accountId || undefined,
      salesOrderId: params.salesOrderId || undefined,
      overdueOnly: params.overdueOnly || undefined,
      sortBy: params.sortBy || 'createdAt',
      sortDirection: params.sortDirection || 'desc',
    };
    const res = await apiClient.get<PagedInvoices>('/invoices', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<InvoiceStats> => {
    const res = await apiClient.get<InvoiceStats>('/invoices/stats');
    return res.data;
  },

  eligibleOrders: async (): Promise<EligibleOrderForInvoice[]> => {
    const res = await apiClient.get<EligibleOrderForInvoice[]>('/invoices/eligible-orders');
    return res.data;
  },

  getById: async (id: string): Promise<InvoiceDetail> => {
    const res = await apiClient.get<InvoiceDetail>(`/invoices/${id}`);
    return res.data;
  },

  createFromOrder: async (payload: {
    salesOrderId: string;
    invoiceDate?: string | null;
    dueDate?: string | null;
    notes?: string | null;
  }): Promise<InvoiceDetail> => {
    const res = await apiClient.post<InvoiceDetail>('/invoices/from-order', payload);
    return res.data;
  },

  updateDraft: async (
    id: string,
    payload: { dueDate?: string | null; notes?: string | null }
  ): Promise<InvoiceDetail> => {
    const res = await apiClient.put<InvoiceDetail>(`/invoices/${id}`, payload);
    return res.data;
  },

  issue: async (id: string): Promise<InvoiceDetail> => {
    const res = await apiClient.post<InvoiceDetail>(`/invoices/${id}/issue`);
    return res.data;
  },

  recordPayment: async (
    id: string,
    payload: {
      amount: number;
      paymentDate?: string | null;
      paymentMethod: string;
      referenceNumber?: string | null;
      notes?: string | null;
    }
  ): Promise<InvoiceDetail> => {
    const res = await apiClient.post<InvoiceDetail>(`/invoices/${id}/payments`, payload);
    return res.data;
  },

  markOverdue: async (id: string): Promise<InvoiceDetail> => {
    const res = await apiClient.post<InvoiceDetail>(`/invoices/${id}/mark-overdue`);
    return res.data;
  },

  cancel: async (id: string): Promise<InvoiceDetail> => {
    const res = await apiClient.post<InvoiceDetail>(`/invoices/${id}/cancel`);
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/invoices/${id}`);
  },

  fetchPdfBlob: async (id: string): Promise<Blob> => {
    const res = await apiClient.get<Blob>(`/invoices/${id}/pdf`, { responseType: 'blob' });
    return res.data;
  },
};
