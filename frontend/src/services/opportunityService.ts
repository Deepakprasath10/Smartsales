import { apiClient } from './api';
import type { LogRelatedActivityRequest, RelatedActivityItem } from '../types/accountContact';
import type {
  ChangeOpportunityStageRequest,
  LoseOpportunityRequest,
  OpportunityDetail,
  OpportunityStage,
  OpportunityStats,
  OpportunityStatus,
  PagedOpportunities,
  ReopenOpportunityRequest,
  SaveOpportunityRequest,
  WinOpportunityRequest,
} from '../types/opportunity';

export const opportunityService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    salesStage?: OpportunityStage | '';
    status?: OpportunityStatus | '';
    accountId?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedOpportunities> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      salesStage: params.salesStage || undefined,
      status: params.status || undefined,
      accountId: params.accountId || undefined,
      sortBy: params.sortBy || 'createdAt',
      sortDirection: params.sortDirection || 'desc',
    };
    const res = await apiClient.get<PagedOpportunities>('/opportunities', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<OpportunityStats> => {
    const res = await apiClient.get<OpportunityStats>('/opportunities/stats');
    return res.data;
  },

  getById: async (id: string): Promise<OpportunityDetail> => {
    const res = await apiClient.get<OpportunityDetail>(`/opportunities/${id}`);
    return res.data;
  },

  create: async (payload: SaveOpportunityRequest): Promise<OpportunityDetail> => {
    const res = await apiClient.post<OpportunityDetail>('/opportunities', payload);
    return res.data;
  },

  update: async (id: string, payload: SaveOpportunityRequest): Promise<OpportunityDetail> => {
    const res = await apiClient.put<OpportunityDetail>(`/opportunities/${id}`, payload);
    return res.data;
  },

  changeStage: async (
    id: string,
    payload: ChangeOpportunityStageRequest
  ): Promise<OpportunityDetail> => {
    const res = await apiClient.patch<OpportunityDetail>(`/opportunities/${id}/stage`, payload);
    return res.data;
  },

  win: async (id: string, payload: WinOpportunityRequest): Promise<OpportunityDetail> => {
    const res = await apiClient.post<OpportunityDetail>(`/opportunities/${id}/win`, payload);
    return res.data;
  },

  lose: async (id: string, payload: LoseOpportunityRequest): Promise<OpportunityDetail> => {
    const res = await apiClient.post<OpportunityDetail>(`/opportunities/${id}/lose`, payload);
    return res.data;
  },

  reopen: async (id: string, payload: ReopenOpportunityRequest): Promise<OpportunityDetail> => {
    const res = await apiClient.post<OpportunityDetail>(`/opportunities/${id}/reopen`, payload);
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/opportunities/${id}`);
  },

  logActivity: async (
    id: string,
    payload: LogRelatedActivityRequest
  ): Promise<RelatedActivityItem> => {
    const res = await apiClient.post<RelatedActivityItem>(`/opportunities/${id}/activities`, payload);
    return res.data;
  },
};
