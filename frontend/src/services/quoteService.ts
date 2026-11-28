import { apiClient } from './api';
import type {
  PagedQuotes,
  QuoteDetail,
  QuoteStats,
  QuoteStatus,
  SaveQuoteLineRequest,
  SaveQuoteRequest,
} from '../types/quote';

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export const quoteService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: QuoteStatus | '';
    opportunityId?: string;
    accountId?: string;
    priceListId?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedQuotes> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      status: params.status || undefined,
      opportunityId: params.opportunityId || undefined,
      accountId: params.accountId || undefined,
      priceListId: params.priceListId || undefined,
      sortBy: params.sortBy || 'createdAt',
      sortDirection: params.sortDirection || 'desc',
    };
    const res = await apiClient.get<PagedQuotes>('/quotes', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<QuoteStats> => {
    const res = await apiClient.get<QuoteStats>('/quotes/stats');
    return res.data;
  },

  getById: async (id: string): Promise<QuoteDetail> => {
    const res = await apiClient.get<QuoteDetail>(`/quotes/${id}`);
    return res.data;
  },

  create: async (payload: SaveQuoteRequest): Promise<QuoteDetail> => {
    const res = await apiClient.post<QuoteDetail>('/quotes', payload);
    return res.data;
  },

  update: async (id: string, payload: SaveQuoteRequest): Promise<QuoteDetail> => {
    const res = await apiClient.put<QuoteDetail>(`/quotes/${id}`, payload);
    return res.data;
  },

  addDetail: async (id: string, payload: SaveQuoteLineRequest): Promise<QuoteDetail> => {
    const res = await apiClient.post<QuoteDetail>(`/quotes/${id}/details`, payload);
    return res.data;
  },

  updateDetail: async (
    id: string,
    detailId: string,
    payload: SaveQuoteLineRequest
  ): Promise<QuoteDetail> => {
    const res = await apiClient.put<QuoteDetail>(`/quotes/${id}/details/${detailId}`, payload);
    return res.data;
  },

  deleteDetail: async (id: string, detailId: string): Promise<QuoteDetail> => {
    const res = await apiClient.delete<QuoteDetail>(`/quotes/${id}/details/${detailId}`);
    return res.data;
  },

  activate: async (id: string): Promise<QuoteDetail> => {
    const res = await apiClient.post<QuoteDetail>(`/quotes/${id}/activate`);
    return res.data;
  },

  accept: async (id: string): Promise<QuoteDetail> => {
    const res = await apiClient.post<QuoteDetail>(`/quotes/${id}/accept`);
    return res.data;
  },

  reject: async (id: string, reason?: string): Promise<QuoteDetail> => {
    const res = await apiClient.post<QuoteDetail>(`/quotes/${id}/reject`, {
      reason: reason || undefined,
    });
    return res.data;
  },

  expire: async (id: string): Promise<QuoteDetail> => {
    const res = await apiClient.post<QuoteDetail>(`/quotes/${id}/expire`);
    return res.data;
  },

  cancel: async (id: string, reason?: string): Promise<QuoteDetail> => {
    const res = await apiClient.post<QuoteDetail>(`/quotes/${id}/cancel`, {
      reason: reason || undefined,
    });
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/quotes/${id}`);
  },

  fetchPdfBlob: async (id: string): Promise<Blob> => {
    const res = await apiClient.get<Blob>(`/quotes/${id}/pdf`, {
      responseType: 'blob',
    });
    return res.data;
  },
};
