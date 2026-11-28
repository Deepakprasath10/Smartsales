import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Coins,
  Edit2,
  Eye,
  Plus,
  Power,
  Tags,
  Trash2,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { priceListService } from '../services/catalogService';
import { useToast } from '../context/ToastContext';
import type { CurrencyOption, PriceListStats, PriceListSummary } from '../types/catalog';
import { PriceListFormModal } from '../components/catalog/PriceListFormModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchBar } from '../components/ui/SearchBar';
import { StatusBadge } from '../components/ui/StatusBadge';

export function PriceListsPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [items, setItems] = useState<PriceListSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState<PriceListStats | null>(null);
  const [currencies, setCurrencies] = useState<CurrencyOption[]>([]);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [currency, setCurrency] = useState('');
  const [isActive, setIsActive] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingPriceList, setEditingPriceList] = useState<PriceListSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PriceListSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    priceListService.currencies().then(setCurrencies).catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pagedRes, statsRes] = await Promise.all([
        priceListService.list({
          page,
          pageSize,
          search: debouncedSearch,
          currency,
          isActive,
          sortBy,
          sortDirection,
        }),
        priceListService.stats(),
      ]);
      setItems(pagedRes.items);
      setTotalCount(pagedRes.totalCount);
      setStats(statsRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, currency, isActive, sortBy, sortDirection]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const hasActiveFilters = Boolean(search || currency || isActive);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setCurrency('');
    setIsActive('');
    setPage(1);
  };

  const handleToggleActive = async (pl: PriceListSummary) => {
    try {
      const updated = await priceListService.toggleActive(pl.priceListId);
      toast.success(
        updated.isActive ? 'Price list activated' : 'Price list deactivated',
        `${updated.name} is now ${updated.isActive ? 'Active' : 'Inactive'}.`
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
      await priceListService.remove(deleteTarget.priceListId);
      toast.success('Price list deleted', `${deleteTarget.name} removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Cannot delete price list', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<PriceListSummary>[] = [
    {
      key: 'name',
      header: 'Price List Name',
      render: (pl) => (
        <Link
          to={`/price-lists/${pl.priceListId}`}
          className="font-semibold text-slate-900 hover:text-blue-600"
          onClick={(e) => e.stopPropagation()}
        >
          {pl.name}
        </Link>
      ),
    },
    {
      key: 'currency',
      header: 'Currency',
      render: (pl) => (
        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-800">
          {pl.currency}
        </span>
      ),
    },
    {
      key: 'itemCount',
      header: 'Priced Products',
      align: 'center',
      render: (pl) => (
        <span className="text-xs font-medium text-slate-700">
          {pl.activeItemCount} active / {pl.itemCount} total
        </span>
      ),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (pl) => <StatusBadge status={pl.isActive ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'modifiedAt',
      header: 'Updated',
      render: (pl) => (
        <span className="text-xs text-slate-500">
          {new Date(pl.modifiedAt).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (pl) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/price-lists/${pl.priceListId}`}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-blue-50"
            title="Manage items & prices"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingPriceList(pl);
              setFormOpen(true);
            }}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
            title="Edit price list"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleToggleActive(pl)}
            className={`p-1.5 rounded cursor-pointer ${
              pl.isActive
                ? 'text-slate-500 hover:text-amber-600 hover:bg-amber-50'
                : 'text-slate-500 hover:text-emerald-600 hover:bg-emerald-50'
            }`}
            title={pl.isActive ? 'Deactivate price list' : 'Activate price list'}
          >
            <Power className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(pl)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
            title="Delete price list"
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
        title="Price Lists"
        description="Configure currency-specific price lists, manage product pricing overrides, and control quote eligibility."
        actions={
          <>
            <Link to="/products">
              <Button variant="secondary">View Products</Button>
            </Link>
            <Button
              onClick={() => {
                setEditingPriceList(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New Price List
            </Button>
          </>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Price Lists</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {stats.totalPriceLists}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
                <Tags className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Active (Applicable)</div>
                <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {stats.activePriceLists}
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
                <div className="text-xs font-medium text-slate-500">Inactive</div>
                <div className="text-xl font-bold text-slate-700 mt-1 tabular-nums">
                  {stats.inactivePriceLists}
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
                <div className="text-xs font-medium text-slate-500">Configured Currencies</div>
                <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                  {stats.currencyCount}
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <Coins className="h-5 w-5" />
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
            placeholder="Search price lists or currency..."
          />
        }
      >
        <select
          value={currency}
          onChange={(e) => {
            setCurrency(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by currency"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="">All Currencies</option>
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code}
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

        <select
          value={`${sortBy}:${sortDirection}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(':');
            setSortBy(col);
            setSortDirection(dir as 'asc' | 'desc');
            setPage(1);
          }}
          aria-label="Sort price lists"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="name:asc">Name (A–Z)</option>
          <option value="currency:asc">Currency (A–Z)</option>
          <option value="itemCount:desc">Most Items</option>
          <option value="createdAt:desc">Newest First</option>
        </select>
      </FilterPanel>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(row) => row.priceListId}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        onRowClick={(row) => navigate(`/price-lists/${row.priceListId}`)}
        emptyTitle="No price lists found"
        emptyDescription="Create a price list or adjust your filters."
        emptyAction={
          <Button
            onClick={() => {
              setEditingPriceList(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Price List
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

      <PriceListFormModal
        open={formOpen}
        priceList={editingPriceList}
        onClose={() => setFormOpen(false)}
        onSaved={async (saved, isEdit) => {
          toast.success(
            isEdit ? 'Price list updated' : 'Price list created',
            `${saved.name} (${saved.currency}) saved.`
          );
          await loadData();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Price List"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? Price lists referenced by existing quotes cannot be deleted.`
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
