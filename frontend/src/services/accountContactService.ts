import { apiClient } from './api';
import type { AccountOption } from '../types/lead';
import type {
  AccountDetail,
  AccountStats,
  ContactDetail,
  ContactStats,
  LogRelatedActivityRequest,
  PagedAccounts,
  PagedContacts,
  RelatedActivityItem,
  SaveAccountRequest,
  SaveContactRequest,
} from '../types/accountContact';

export const accountService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    industry?: string;
    isActive?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedAccounts> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      industry: params.industry || undefined,
      isActive: params.isActive === '' || params.isActive === undefined ? undefined : params.isActive === 'true',
      sortBy: params.sortBy || 'createdAt',
      sortDirection: params.sortDirection || 'desc',
    };
    const res = await apiClient.get<PagedAccounts>('/accounts', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<AccountStats> => {
    const res = await apiClient.get<AccountStats>('/accounts/stats');
    return res.data;
  },

  industries: async (): Promise<string[]> => {
    const res = await apiClient.get<string[]>('/accounts/industries');
    return res.data;
  },

  options: async (activeOnly = true): Promise<AccountOption[]> => {
    const res = await apiClient.get<AccountOption[]>('/accounts/options', { params: { activeOnly } });
    return res.data;
  },

  getById: async (id: string): Promise<AccountDetail> => {
    const res = await apiClient.get<AccountDetail>(`/accounts/${id}`);
    return res.data;
  },

  create: async (payload: SaveAccountRequest): Promise<AccountDetail> => {
    const res = await apiClient.post<AccountDetail>('/accounts', payload);
    return res.data;
  },

  update: async (id: string, payload: SaveAccountRequest): Promise<AccountDetail> => {
    const res = await apiClient.put<AccountDetail>(`/accounts/${id}`, payload);
    return res.data;
  },

  toggleActive: async (id: string): Promise<AccountDetail> => {
    const res = await apiClient.patch<AccountDetail>(`/accounts/${id}/toggle-active`);
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/accounts/${id}`);
  },

  logActivity: async (id: string, payload: LogRelatedActivityRequest): Promise<RelatedActivityItem> => {
    const res = await apiClient.post<RelatedActivityItem>(`/accounts/${id}/activities`, payload);
    return res.data;
  },
};

export const contactService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    accountId?: string;
    isActive?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedContacts> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      accountId: params.accountId || undefined,
      isActive: params.isActive === '' || params.isActive === undefined ? undefined : params.isActive === 'true',
      sortBy: params.sortBy || 'createdAt',
      sortDirection: params.sortDirection || 'desc',
    };
    const res = await apiClient.get<PagedContacts>('/contacts', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<ContactStats> => {
    const res = await apiClient.get<ContactStats>('/contacts/stats');
    return res.data;
  },

  getById: async (id: string): Promise<ContactDetail> => {
    const res = await apiClient.get<ContactDetail>(`/contacts/${id}`);
    return res.data;
  },

  create: async (payload: SaveContactRequest): Promise<ContactDetail> => {
    const res = await apiClient.post<ContactDetail>('/contacts', payload);
    return res.data;
  },

  update: async (id: string, payload: SaveContactRequest): Promise<ContactDetail> => {
    const res = await apiClient.put<ContactDetail>(`/contacts/${id}`, payload);
    return res.data;
  },

  toggleActive: async (id: string): Promise<ContactDetail> => {
    const res = await apiClient.patch<ContactDetail>(`/contacts/${id}/toggle-active`);
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/contacts/${id}`);
  },

  logActivity: async (id: string, payload: LogRelatedActivityRequest): Promise<RelatedActivityItem> => {
    const res = await apiClient.post<RelatedActivityItem>(`/contacts/${id}/activities`, payload);
    return res.data;
  },
};
