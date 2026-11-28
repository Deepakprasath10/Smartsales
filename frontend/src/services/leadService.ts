import { apiClient } from './api';
import type {
  AccountOption,
  DuplicateLeadMatch,
  Lead,
  LeadRating,
  LeadSource,
  LeadStatus,
  LeadSummary,
  PagedResult,
  QualifyLeadRequest,
  QualifyLeadResult,
  SaveLeadRequest,
} from '../types/lead';

export interface LeadListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  status?: LeadStatus | '';
  leadSource?: LeadSource | '';
  rating?: LeadRating | '';
  sortBy?: string;
  sortDirection?: 'asc' | 'desc';
}

export const leadService = {
  list: async (params: LeadListParams): Promise<PagedResult<Lead>> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      status: params.status || undefined,
      leadSource: params.leadSource || undefined,
      rating: params.rating || undefined,
      sortBy: params.sortBy || 'createdAt',
      sortDirection: params.sortDirection || 'desc',
    };
    const res = await apiClient.get<PagedResult<Lead>>('/leads', { params: cleanParams });
    return res.data;
  },

  summary: async (): Promise<LeadSummary> => {
    const res = await apiClient.get<LeadSummary>('/leads/summary');
    return res.data;
  },

  getById: async (id: string): Promise<Lead> => {
    const res = await apiClient.get<Lead>(`/leads/${id}`);
    return res.data;
  },

  checkDuplicates: async (params: {
    email?: string;
    phone?: string;
    firstName?: string;
    lastName?: string;
    companyName?: string;
    excludeLeadId?: string;
  }): Promise<DuplicateLeadMatch[]> => {
    const res = await apiClient.get<DuplicateLeadMatch[]>('/leads/duplicates', { params });
    return res.data;
  },

  getAccountOptions: async (): Promise<AccountOption[]> => {
    const res = await apiClient.get<AccountOption[]>('/leads/account-options');
    return res.data;
  },

  create: async (payload: SaveLeadRequest): Promise<Lead> => {
    const res = await apiClient.post<Lead>('/leads', payload);
    return res.data;
  },

  update: async (id: string, payload: SaveLeadRequest): Promise<Lead> => {
    const res = await apiClient.put<Lead>(`/leads/${id}`, payload);
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/leads/${id}`);
  },

  qualify: async (id: string, payload: QualifyLeadRequest): Promise<QualifyLeadResult> => {
    const res = await apiClient.post<QualifyLeadResult>(`/leads/${id}/qualify`, payload);
    return res.data;
  },

  disqualify: async (id: string, reason: string): Promise<Lead> => {
    const res = await apiClient.post<Lead>(`/leads/${id}/disqualify`, { reason });
    return res.data;
  },
};
