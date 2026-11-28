import { apiClient } from './api';
import type {
  ApplicablePriceList,
  CurrencyOption,
  PagedPriceLists,
  PagedProducts,
  PriceListDetail,
  PriceListItem,
  PriceListStats,
  ProductDetail,
  ProductOption,
  ProductStats,
  SavePriceListRequest,
  SaveProductRequest,
} from '../types/catalog';

export function formatMoney(amount: number, currency = 'USD'): string {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD',
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export const productService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    unit?: string;
    isActive?: string;
    minPrice?: string;
    maxPrice?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedProducts> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      unit: params.unit || undefined,
      isActive:
        params.isActive === '' || params.isActive === undefined
          ? undefined
          : params.isActive === 'true',
      minPrice: params.minPrice ? Number(params.minPrice) : undefined,
      maxPrice: params.maxPrice ? Number(params.maxPrice) : undefined,
      sortBy: params.sortBy || 'productName',
      sortDirection: params.sortDirection || 'asc',
    };
    const res = await apiClient.get<PagedProducts>('/products', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<ProductStats> => {
    const res = await apiClient.get<ProductStats>('/products/stats');
    return res.data;
  },

  units: async (): Promise<string[]> => {
    const res = await apiClient.get<string[]>('/products/units');
    return res.data;
  },

  options: async (): Promise<ProductOption[]> => {
    const res = await apiClient.get<ProductOption[]>('/products/options');
    return res.data;
  },

  getById: async (id: string): Promise<ProductDetail> => {
    const res = await apiClient.get<ProductDetail>(`/products/${id}`);
    return res.data;
  },

  create: async (payload: SaveProductRequest): Promise<ProductDetail> => {
    const res = await apiClient.post<ProductDetail>('/products', payload);
    return res.data;
  },

  update: async (id: string, payload: SaveProductRequest): Promise<ProductDetail> => {
    const res = await apiClient.put<ProductDetail>(`/products/${id}`, payload);
    return res.data;
  },

  toggleActive: async (id: string): Promise<ProductDetail> => {
    const res = await apiClient.patch<ProductDetail>(`/products/${id}/toggle-active`);
    return res.data;
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/products/${id}`);
  },
};

export const priceListService = {
  list: async (params: {
    page?: number;
    pageSize?: number;
    search?: string;
    currency?: string;
    isActive?: string;
    sortBy?: string;
    sortDirection?: 'asc' | 'desc';
  }): Promise<PagedPriceLists> => {
    const cleanParams = {
      page: params.page ?? 1,
      pageSize: params.pageSize ?? 10,
      search: params.search || undefined,
      currency: params.currency || undefined,
      isActive:
        params.isActive === '' || params.isActive === undefined
          ? undefined
          : params.isActive === 'true',
      sortBy: params.sortBy || 'name',
      sortDirection: params.sortDirection || 'asc',
    };
    const res = await apiClient.get<PagedPriceLists>('/price-lists', { params: cleanParams });
    return res.data;
  },

  stats: async (): Promise<PriceListStats> => {
    const res = await apiClient.get<PriceListStats>('/price-lists/stats');
    return res.data;
  },

  currencies: async (): Promise<CurrencyOption[]> => {
    const res = await apiClient.get<CurrencyOption[]>('/price-lists/currencies');
    return res.data;
  },

  applicableForQuotes: async (currency?: string): Promise<ApplicablePriceList[]> => {
    const res = await apiClient.get<ApplicablePriceList[]>('/price-lists/applicable', {
      params: { currency: currency || undefined },
    });
    return res.data;
  },

  applicableItems: async (id: string): Promise<PriceListItem[]> => {
    const res = await apiClient.get<PriceListItem[]>(`/price-lists/${id}/applicable-items`);
    return res.data;
  },

  getById: async (id: string): Promise<PriceListDetail> => {
    const res = await apiClient.get<PriceListDetail>(`/price-lists/${id}`);
    return res.data;
  },

  create: async (payload: SavePriceListRequest): Promise<PriceListDetail> => {
    const res = await apiClient.post<PriceListDetail>('/price-lists', payload);
    return res.data;
  },

  update: async (id: string, payload: SavePriceListRequest): Promise<PriceListDetail> => {
    const res = await apiClient.put<PriceListDetail>(`/price-lists/${id}`, payload);
    return res.data;
  },

  toggleActive: async (id: string): Promise<PriceListDetail> => {
    const res = await apiClient.patch<PriceListDetail>(`/price-lists/${id}/toggle-active`);
    return res.data;
  },

  addItem: async (
    priceListId: string,
    payload: { productId: string; unitPrice: number }
  ): Promise<PriceListItem> => {
    const res = await apiClient.post<PriceListItem>(`/price-lists/${priceListId}/items`, payload);
    return res.data;
  },

  updateItemPrice: async (
    priceListId: string,
    itemId: string,
    unitPrice: number
  ): Promise<PriceListItem> => {
    const res = await apiClient.put<PriceListItem>(
      `/price-lists/${priceListId}/items/${itemId}`,
      { unitPrice }
    );
    return res.data;
  },

  removeItem: async (priceListId: string, itemId: string): Promise<void> => {
    await apiClient.delete(`/price-lists/${priceListId}/items/${itemId}`);
  },

  remove: async (id: string): Promise<void> => {
    await apiClient.delete(`/price-lists/${id}`);
  },
};
