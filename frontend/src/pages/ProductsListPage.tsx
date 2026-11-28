import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Edit2,
  Eye,
  Package,
  Plus,
  Power,
  Tag,
  Trash2,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney, productService } from '../services/catalogService';
import { useToast } from '../context/ToastContext';
import type { ProductStats, ProductSummary } from '../types/catalog';
import { ProductFormModal } from '../components/catalog/ProductFormModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchBar } from '../components/ui/SearchBar';
import { StatusBadge } from '../components/ui/StatusBadge';

export function ProductsListPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [items, setItems] = useState<ProductSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState<ProductStats | null>(null);
  const [units, setUnits] = useState<string[]>([]);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [unit, setUnit] = useState('');
  const [isActive, setIsActive] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState('productName');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ProductSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pagedRes, statsRes, unitsRes] = await Promise.all([
        productService.list({
          page,
          pageSize,
          search: debouncedSearch,
          unit,
          isActive,
          minPrice,
          maxPrice,
          sortBy,
          sortDirection,
        }),
        productService.stats(),
        productService.units(),
      ]);
      setItems(pagedRes.items);
      setTotalCount(pagedRes.totalCount);
      setStats(statsRes);
      setUnits(unitsRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, unit, isActive, minPrice, maxPrice, sortBy, sortDirection]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const hasActiveFilters = Boolean(search || unit || isActive || minPrice || maxPrice);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setUnit('');
    setIsActive('');
    setMinPrice('');
    setMaxPrice('');
    setPage(1);
  };

  const handleToggleActive = async (prod: ProductSummary) => {
    try {
      const updated = await productService.toggleActive(prod.productId);
      toast.success(
        updated.isActive ? 'Product activated' : 'Product deactivated',
        `${updated.productName} is now ${updated.isActive ? 'Active' : 'Inactive'}.`
      );
      await loadData();
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await productService.remove(deleteTarget.productId);
      toast.success('Product deleted', `${deleteTarget.productName} has been removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Cannot delete product', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<ProductSummary>[] = [
    {
      key: 'productCode',
      header: 'Code',
      render: (prod) => (
        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
          {prod.productCode}
        </span>
      ),
    },
    {
      key: 'productName',
      header: 'Product Name',
      render: (prod) => (
        <div>
          <Link
            to={`/products/${prod.productId}`}
            className="font-semibold text-slate-900 hover:text-blue-600"
            onClick={(e) => e.stopPropagation()}
          >
            {prod.productName}
          </Link>
          {prod.description && (
            <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">{prod.description}</div>
          )}
        </div>
      ),
    },
    {
      key: 'unit',
      header: 'Unit',
      render: (prod) => <span className="text-xs font-medium text-slate-700">{prod.unit}</span>,
    },
    {
      key: 'defaultPrice',
      header: 'Default Price',
      align: 'right',
      render: (prod) => (
        <span className="font-semibold text-slate-900 tabular-nums">
          {formatMoney(prod.defaultPrice, 'USD')}
        </span>
      ),
    },
    {
      key: 'priceListCount',
      header: 'Price Lists',
      align: 'center',
      render: (prod) => (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700">
          {prod.priceListCount}
        </span>
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (prod) => <StatusBadge status={prod.isActive ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (prod) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/products/${prod.productId}`}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-blue-50"
            title="View product"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingProduct(prod);
              setFormOpen(true);
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
            title="Edit product"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleToggleActive(prod)}
            className={`p-1.5 rounded cursor-pointer ${
              prod.isActive
                ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
            }`}
            title={prod.isActive ? 'Deactivate product' : 'Activate product'}
          >
            <Power className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(prod)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
            title="Delete product"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Catalog"
        title="Products"
        description="Manage product SKUs, units of measurement, default list pricing, and quote eligibility."
        actions={
          <>
            <Link to="/price-lists">
              <Button variant="secondary">Manage Price Lists</Button>
            </Link>
            <Button
              onClick={() => {
                setEditingProduct(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New Product
            </Button>
          </>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Products</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {stats.totalProducts}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
                <Package className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Active (Quote Eligible)</div>
                <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {stats.activeProducts}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Inactive Products</div>
                <div className="text-xl font-bold text-slate-700 mt-1 tabular-nums">
                  {stats.inactiveProducts}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-600">
                <XCircle className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Price List Entries</div>
                <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                  {stats.pricedEntriesCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <Tag className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <FilterPanel
        hasActiveFilters={hasActiveFilters}
        onReset={resetFilters}
        searchSlot={
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search by code, name, or description..."
          />
        }
      >
        <select
          value={unit}
          onChange={(e) => {
            setUnit(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by unit"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="">All Units</option>
          {units.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>

        <select
          value={isActive}
          onChange={(e) => {
            setIsActive(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by status"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="">All Statuses</option>
          <option value="true">Active Only</option>
          <option value="false">Inactive Only</option>
        </select>

        <input
          type="number"
          min="0"
          step="1"
          value={minPrice}
          onChange={(e) => {
            setMinPrice(e.target.value);
            setPage(1);
          }}
          placeholder="Min $"
          aria-label="Minimum price"
          className="w-24 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        />

        <input
          type="number"
          min="0"
          step="1"
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPage(1);
          }}
          placeholder="Max $"
          aria-label="Maximum price"
          className="w-24 border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        />

        <select
          value={`${sortBy}:${sortDirection}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(':');
            setSortBy(col);
            setSortDirection(dir as 'asc' | 'desc');
            setPage(1);
          }}
          aria-label="Sort products"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="productName:asc">Name (A–Z)</option>
          <option value="productCode:asc">Code (A–Z)</option>
          <option value="defaultPrice:desc">Price (High–Low)</option>
          <option value="defaultPrice:asc">Price (Low–High)</option>
          <option value="createdAt:desc">Newest First</option>
        </select>
      </FilterPanel>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(row) => row.productId}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        onRowClick={(row) => navigate(`/products/${row.productId}`)}
        emptyTitle="No products found"
        emptyDescription="Create a product or adjust your search and filters."
        emptyAction={
          <Button
            onClick={() => {
              setEditingProduct(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Product
          </Button>
        }
      />

      {!loading && !error && totalCount > 0 && (
        <Pagination
          page={page}
          pageSize={pageSize}
          totalCount={totalCount}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
        />
      )}

      <ProductFormModal
        open={formOpen}
        product={editingProduct}
        onClose={() => setFormOpen(false)}
        onSaved={async (saved, isEdit) => {
          toast.success(
            isEdit ? 'Product updated' : 'Product created',
            `${saved.productName} (${saved.productCode}) saved.`
          );
          await loadData();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Product"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.productName}"? Products referenced in price lists, quotes, orders, or invoices cannot be deleted.`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        loading={deleting}
        onConfirm={() => void handleDeleteConfirm()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
