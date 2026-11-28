import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Eye,
  PackageCheck,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney } from '../services/catalogService';
import { orderService } from '../services/orderInvoiceService';
import { useToast } from '../context/ToastContext';
import {
  SALES_ORDER_STATUSES,
  type EligibleQuoteForOrder,
  type SalesOrderStats,
  type SalesOrderStatus,
  type SalesOrderSummary,
} from '../types/orderInvoice';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { FormField, SelectInput, TextAreaInput, TextInput } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchBar } from '../components/ui/SearchBar';
import { ErrorState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

export function OrdersListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [items, setItems] = useState<SalesOrderSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState<SalesOrderStats | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<SalesOrderStatus | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [eligibleQuotes, setEligibleQuotes] = useState<EligibleQuoteForOrder[]>([]);
  const [selectedQuoteId, setSelectedQuoteId] = useState('');
  const [orderDate, setOrderDate] = useState(new Date().toISOString().slice(0, 10));
  const [orderNotes, setOrderNotes] = useState('');
  const [allowDuplicate, setAllowDuplicate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<SalesOrderSummary | null>(null);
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
      const [pagedRes, statsRes] = await Promise.all([
        orderService.list({
          page,
          pageSize,
          search: debouncedSearch,
          status,
          sortBy,
          sortDirection,
        }),
        orderService.stats(),
      ]);
      setItems(pagedRes.items);
      setTotalCount(pagedRes.totalCount);
      setStats(statsRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, status, sortBy, sortDirection]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = useCallback(
    async (preselectQuoteId?: string) => {
      setCreateError(null);
      setAllowDuplicate(false);
      setOrderDate(new Date().toISOString().slice(0, 10));
      setOrderNotes('');
      setCreateOpen(true);
      try {
        const list = await orderService.acceptedQuotes();
        setEligibleQuotes(list);
        const preferred =
          (preselectQuoteId ? list.find((q) => q.quoteId === preselectQuoteId) : null) ??
          list.find((q) => !q.hasExistingOrder) ??
          list[0];
        setSelectedQuoteId(preferred?.quoteId ?? '');
      } catch (err) {
        setCreateError(extractApiError(err));
      }
    },
    []
  );

  useEffect(() => {
    const qParam = searchParams.get('fromQuoteId');
    if (qParam) {
      void openCreateModal(qParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openCreateModal]);

  const handleCreateOrder = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedQuoteId) return;
    setCreateError(null);
    setCreating(true);
    try {
      const created = await orderService.createFromQuote({
        quoteId: selectedQuoteId,
        orderDate: orderDate ? new Date(`${orderDate}T00:00:00Z`).toISOString() : null,
        notes: orderNotes.trim() || null,
        allowDuplicate,
      });
      toast.success('Order created', `${created.orderNumber} created from ${created.quoteNumber}.`);
      setCreateOpen(false);
      navigate(`/orders/${created.salesOrderId}`);
    } catch (err) {
      setCreateError(extractApiError(err));
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await orderService.remove(deleteTarget.salesOrderId);
      toast.success('Order deleted', `${deleteTarget.orderNumber} removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Cannot delete order', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const selectedQuoteMeta = eligibleQuotes.find((q) => q.quoteId === selectedQuoteId);
  const hasActiveFilters = Boolean(search || status);

  const columns: DataTableColumn<SalesOrderSummary>[] = [
    {
      key: 'orderNumber',
      header: 'Order #',
      render: (o) => (
        <div>
          <Link
            to={`/orders/${o.salesOrderId}`}
            className="font-mono font-semibold text-blue-600 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {o.orderNumber}
          </Link>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {new Date(o.orderDate).toLocaleDateString()} · {o.lineCount} item(s)
          </div>
        </div>
      ),
    },
    {
      key: 'quoteNumber',
      header: 'Source Quote',
      render: (o) =>
        o.quoteId && o.quoteNumber ? (
          <Link
            to={`/quotes/${o.quoteId}`}
            className="font-mono text-xs text-slate-700 hover:text-blue-600 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {o.quoteNumber}
          </Link>
        ) : (
          <span className="text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'accountName',
      header: 'Customer',
      render: (o) => (
        <div>
          <Link
            to={`/accounts/${o.accountId}`}
            className="font-semibold text-slate-900 hover:text-blue-600"
            onClick={(e) => e.stopPropagation()}
          >
            {o.accountName}
          </Link>
          {o.contactName && <div className="text-xs text-slate-500 mt-0.5">{o.contactName}</div>}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Order Status',
      render: (o) => <StatusBadge status={o.status} />,
    },
    {
      key: 'invoiceCount',
      header: 'Invoices',
      align: 'center',
      render: (o) => (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
          {o.invoiceCount}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      align: 'right',
      render: (o) => (
        <span className="font-bold text-slate-900 tabular-nums">
          {formatMoney(o.totalAmount, o.currency)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (o) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/orders/${o.salesOrderId}`}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-blue-50"
            title="View order"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setDeleteTarget(o)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
            title="Delete order"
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
        breadcrumb="Sales"
        title="Sales Orders"
        description="Convert accepted quotes into confirmed sales orders, fulfill deliveries, and generate invoices."
        actions={
          <Button onClick={() => void openCreateModal()}>
            <Plus className="h-4 w-4" /> Create Order from Quote
          </Button>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Orders</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {stats.totalOrders}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.draftCount} Draft · {stats.cancelledCount} Cancelled
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
                <ShoppingCart className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Confirmed Orders</div>
                <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                  {stats.confirmedCount}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Ready for fulfillment & billing</div>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <ClipboardCheck className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Fulfilled Revenue</div>
                <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {formatMoney(stats.totalFulfilledValue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.fulfilledCount} fulfilled order(s)
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
                <PackageCheck className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Active Order Value</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {formatMoney(stats.totalActiveOrderValue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">All non-cancelled orders</div>
              </div>
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                <CheckCircle2 className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <FilterPanel
        hasActiveFilters={hasActiveFilters}
        onReset={() => {
          setSearch('');
          setDebouncedSearch('');
          setStatus('');
          setPage(1);
        }}
        searchSlot={
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search order #, quote #, or customer..."
          />
        }
      >
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as SalesOrderStatus | '');
            setPage(1);
          }}
          aria-label="Filter by status"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="">All Statuses</option>
          {SALES_ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={`${sortBy}:${sortDirection}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(':');
            setSortBy(col);
            setSortDirection(dir as 'asc' | 'desc');
            setPage(1);
          }}
          aria-label="Sort orders"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="orderDate:desc">Order Date (Latest)</option>
          <option value="totalAmount:desc">Highest Total</option>
          <option value="orderNumber:asc">Order # (A–Z)</option>
        </select>
      </FilterPanel>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(o) => o.salesOrderId}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        onRowClick={(o) => navigate(`/orders/${o.salesOrderId}`)}
        emptyTitle="No sales orders found"
        emptyDescription="Accept a quote first, then generate a sales order from it."
        emptyAction={
          <Button onClick={() => void openCreateModal()}>
            <Plus className="h-4 w-4" /> Create Order from Quote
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

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl w-full max-w-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Create Order from Accepted Quote</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only Accepted quotes can generate sales orders with frozen transaction pricing.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="p-6 space-y-4">
              {createError && <ErrorState title="Could not create order" message={createError} />}

              <FormField label="Accepted Quote" htmlFor="ord-quote" required>
                <SelectInput
                  id="ord-quote"
                  required
                  value={selectedQuoteId}
                  onChange={(e) => setSelectedQuoteId(e.target.value)}
                >
                  {eligibleQuotes.length === 0 ? (
                    <option value="">No Accepted quotes available</option>
                  ) : (
                    eligibleQuotes.map((q) => (
                      <option key={q.quoteId} value={q.quoteId}>
                        {q.quoteNumber} — {q.accountName} ({formatMoney(q.totalAmount, q.currency)})
                        {q.hasExistingOrder ? ` [Order ${q.existingOrderNumber} exists]` : ''}
                      </option>
                    ))
                  )}
                </SelectInput>
              </FormField>

              {selectedQuoteMeta?.hasExistingOrder && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
                  <div>
                    Order <strong>{selectedQuoteMeta.existingOrderNumber}</strong> already exists for this quote.
                  </div>
                  <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
                    <input
                      type="checkbox"
                      checked={allowDuplicate}
                      onChange={(e) => setAllowDuplicate(e.target.checked)}
                      className="rounded border-amber-400"
                    />
                    Explicitly allow creating another order from this quote
                  </label>
                </div>
              )}

              <FormField label="Order Date" htmlFor="ord-date" required>
                <TextInput
                  id="ord-date"
                  type="date"
                  required
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                />
              </FormField>

              <FormField label="Order Notes" htmlFor="ord-notes">
                <TextAreaInput
                  id="ord-notes"
                  rows={2}
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Optional delivery or fulfillment instructions..."
                />
              </FormField>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-200">
                <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
                  Cancel
                </Button>
                <Button type="submit" disabled={creating || !selectedQuoteId}>
                  {creating ? 'Creating Order...' : 'Create Draft Order'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Sales Order"
        message={
          deleteTarget
            ? `Delete sales order "${deleteTarget.orderNumber}"? Confirmed, fulfilled, or invoiced orders cannot be deleted.`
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
