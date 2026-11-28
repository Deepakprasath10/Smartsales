import type { PagedResult } from './lead';

export interface ProductSummary {
  productId: string;
  productCode: string;
  productName: string;
  description?: string | null;
  unit: string;
  defaultPrice: number;
  isActive: boolean;
  priceListCount: number;
  createdAt: string;
  modifiedAt: string;
}

export interface ProductPriceListEntry {
  priceListItemId: string;
  priceListId: string;
  priceListName: string;
  currency: string;
  isPriceListActive: boolean;
  unitPrice: number;
  modifiedAt: string;
}

export interface ProductDetail {
  productId: string;
  productCode: string;
  productName: string;
  description?: string | null;
  unit: string;
  defaultPrice: number;
  isActive: boolean;
  createdAt: string;
  modifiedAt: string;
  priceLists: ProductPriceListEntry[];
}

export interface ProductStats {
  totalProducts: number;
  activeProducts: number;
  inactiveProducts: number;
  pricedEntriesCount: number;
}

export interface ProductOption {
  productId: string;
  productCode: string;
  productName: string;
  unit: string;
  defaultPrice: number;
}

export interface SaveProductRequest {
  productCode: string;
  productName: string;
  description?: string | null;
  unit: string;
  defaultPrice: number;
  isActive: boolean;
}

export interface PriceListSummary {
  priceListId: string;
  name: string;
  currency: string;
  isActive: boolean;
  itemCount: number;
  activeItemCount: number;
  createdAt: string;
  modifiedAt: string;
}

export interface PriceListItem {
  priceListItemId: string;
  priceListId: string;
  productId: string;
  productCode: string;
  productName: string;
  unit: string;
  defaultPrice: number;
  unitPrice: number;
  isProductActive: boolean;
  modifiedAt: string;
}

export interface PriceListDetail {
  priceListId: string;
  name: string;
  currency: string;
  isActive: boolean;
  createdAt: string;
  modifiedAt: string;
  items: PriceListItem[];
}

export interface PriceListStats {
  totalPriceLists: number;
  activePriceLists: number;
  inactivePriceLists: number;
  currencyCount: number;
}

export interface ApplicablePriceList {
  priceListId: string;
  name: string;
  currency: string;
  applicableItemCount: number;
}

export interface CurrencyOption {
  code: string;
  label: string;
}

export interface SavePriceListRequest {
  name: string;
  currency: string;
  isActive: boolean;
}

export type PagedProducts = PagedResult<ProductSummary>;
export type PagedPriceLists = PagedResult<PriceListSummary>;
