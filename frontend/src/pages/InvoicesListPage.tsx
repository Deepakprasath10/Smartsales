import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Eye,
  Plus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney } from '../services/catalogService';
import { invoiceService } from '../services/orderInvoiceService';
import { useToast } from '../context/ToastContext';
import {
  INVOICE_STATUSES,
  type EligibleOrderForInvoice,
  type InvoiceStats,
  type InvoiceStatus,
  type InvoiceSummary,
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

export function InvoicesListPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const toast = useToast();

  const [items, setItems] = useState<InvoiceSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState<InvoiceStats | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<InvoiceStatus | ''>('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [eligibleOrders, setEligibleOrders] = useState<EligibleOrderForInvoice[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  });
  const [invoiceNotes, setInvoiceNotes] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<InvoiceSummary | null>(null);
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
        invoiceService.list({
          page,
          pageSize,
          search: debouncedSearch,
          status,
          overdueOnly,
          sortBy,
          sortDirection,
        }),
        invoiceService.stats(),
      ]);
      setItems(pagedRes.items);
      setTotalCount(pagedRes.totalCount);
      setStats(statsRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, status, overdueOnly, sortBy, sortDirection]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const openCreateModal = useCallback(async (preselectOrderId?: string) => {
    setCreateError(null);
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date();
    due.setDate(due.getDate() + 30);
    setInvoiceDate(today);
    setDueDate(due.toISOString().slice(0, 10));
    setInvoiceNotes('');
    setCreateOpen(true);

    try {
      const list = await invoiceService.eligibleOrders();
      setEligibleOrders(list);
      const preferred =
        (preselectOrderId ? list.find((o) => o.salesOrderId === preselectOrderId) : null) ??
        list.find((o) => !o.hasExistingInvoice) ??
        list[0];
      setSelectedOrderId(preferred?.salesOrderId ?? '');
    } catch (err) {
      setCreateError(extractApiError(err));
    }
  }, []);

  useEffect(() => {
    const orderParam = searchParams.get('fromOrderId');
    if (orderParam) {
      void openCreateModal(orderParam);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams, openCreateModal]);

  const handleCreateInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedOrderId) return;
    setCreateError(null);
    setCreating(true);
    try {
      const created = await invoiceService.createFromOrder({
        salesOrderId: selectedOrderId,
        invoiceDate: invoiceDate ? new Date(`${invoiceDate}T00:00:00Z`).toISOString() : null,
        dueDate: dueDate ? new Date(`${dueDate}T00:00:00Z`).toISOString() : null,
        notes: invoiceNotes.trim() || null,
      });
      toast.success('Invoice created', `${created.invoiceNumber} created from ${created.orderNumber}.`);
      setCreateOpen(false);
      navigate(`/invoices/${created.invoiceId}`);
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
      await invoiceService.remove(deleteTarget.invoiceId);
      toast.success('Invoice deleted', `${deleteTarget.invoiceNumber} removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Cannot delete invoice', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveFilters = Boolean(search || status || overdueOnly);

  const columns: DataTableColumn<InvoiceSummary>[] = [
    {
      key: 'invoiceNumber',
      header: 'Invoice #',
      render: (inv) => (
        <div>
          <Link
            to={`/invoices/${inv.invoiceId}`}
            className="font-mono font-semibold text-blue-600 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {inv.invoiceNumber}
          </Link>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {new Date(inv.invoiceDate).toLocaleDateString()} · {inv.paymentCount} payment(s)
          </div>
        </div>
      ),
    },
    {
      key: 'orderNumber',
      header: 'Sales Order',
      render: (inv) => (
        <Link
          to={`/orders/${inv.salesOrderId}`}
          className="font-mono text-xs text-slate-700 hover:text-blue-600 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {inv.orderNumber}
        </Link>
      ),
    },
    {
      key: 'accountName',
      header: 'Customer',
      render: (inv) => (
        <div>
          <Link
            to={`/accounts/${inv.accountId}`}
            className="font-semibold text-slate-900 hover:text-blue-600"
            onClick={(e) => e.stopPropagation()}
          >
            {inv.accountName}
          </Link>
          {inv.contactName && <div className="text-xs text-slate-500 mt-0.5">{inv.contactName}</div>}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Payment Status',
      render: (inv) => (
        <div className="flex items-center gap-1.5 flex-wrap">
          <StatusBadge status={inv.status} />
          {inv.isPastDue && inv.status !== 'Overdue' && <StatusBadge status="Overdue" />}
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (inv) => (
        <span className={`text-xs ${inv.isPastDue ? 'text-rose-700 font-semibold' : 'text-slate-600'}`}>
          {inv.dueDate ? new Date(inv.dueDate).toLocaleDateString() : '—'}
        </span>
      ),
    },
    {
      key: 'totalAmount',
      header: 'Total',
      align: 'right',
      render: (inv) => (
        <span className="text-slate-700 tabular-nums">
          {formatMoney(inv.totalAmount, inv.currency)}
        </span>
      ),
    },
    {
      key: 'amountPaid',
      header: 'Paid',
      align: 'right',
      render: (inv) => (
        <span className="text-emerald-700 tabular-nums">
          {formatMoney(inv.amountPaid, inv.currency)}
        </span>
      ),
    },
    {
      key: 'balanceDue',
      header: 'Balance Due',
      align: 'right',
      render: (inv) => (
        <span
          className={`font-bold tabular-nums ${
            inv.balanceDue > 0 ? 'text-slate-900' : 'text-emerald-700'
          }`}
        >
          {formatMoney(inv.balanceDue, inv.currency)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (inv) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/invoices/${inv.invoiceId}`}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-blue-50"
            title="View invoice & record payment"
          >
            <Eye className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => setDeleteTarget(inv)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
            title="Delete invoice"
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
        breadcrumb="Billing"
        title="Invoices"
        description="Issue invoices from confirmed/fulfilled orders, record payments transactionally, and export PDF invoices."
        actions={
          <Button onClick={() => void openCreateModal()}>
            <Plus className="h-4 w-4" /> Create Invoice from Order
          </Button>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Billed</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {formatMoney(stats.totalBilledAmount)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.totalInvoices} total · {stats.draftCount} draft
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
                <Receipt className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Collected</div>
                <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {formatMoney(stats.totalCollectedAmount)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.paidCount} paid · {stats.partiallyPaidCount} partial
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
                <div className="text-xs font-medium text-slate-500">Outstanding Balance</div>
                <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                  {formatMoney(stats.totalOutstandingBalance)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.issuedCount} issued awaiting payment
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <DollarSign className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Overdue Invoices</div>
                <div className="text-xl font-bold text-rose-700 mt-1 tabular-nums">
                  {stats.overdueCount}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Past due with balance</div>
              </div>
              <div className="p-2.5 rounded-lg bg-rose-50 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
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
          setOverdueOnly(false);
          setPage(1);
        }}
        searchSlot={
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search invoice #, order #, or customer..."
          />
        }
      >
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as InvoiceStatus | '');
            setPage(1);
          }}
          aria-label="Filter by status"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="">All Statuses</option>
          {INVOICE_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s === 'PartiallyPaid' ? 'Partially Paid' : s}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer px-2">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => {
              setOverdueOnly(e.target.checked);
              setPage(1);
            }}
            className="rounded border-slate-300"
          />
          Overdue Only
        </label>

        <select
          value={`${sortBy}:${sortDirection}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(':');
            setSortBy(col);
            setSortDirection(dir as 'asc' | 'desc');
            setPage(1);
          }}
          aria-label="Sort invoices"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="dueDate:asc">Due Date (Earliest)</option>
          <option value="balanceDue:desc">Highest Balance Due</option>
          <option value="totalAmount:desc">Highest Total</option>
          <option value="invoiceNumber:asc">Invoice # (A–Z)</option>
        </select>
      </FilterPanel>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(i) => i.invoiceId}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        onRowClick={(i) => navigate(`/invoices/${i.invoiceId}`)}
        emptyTitle="No invoices found"
        emptyDescription="Confirm or fulfill a sales order, then create an invoice from it."
        emptyAction={
          <Button onClick={() => void openCreateModal()}>
            <Plus className="h-4 w-4" /> Create Invoice from Order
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
                <h2 className="text-base font-bold text-slate-900">Create Invoice from Sales Order</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Only Confirmed or Fulfilled orders without an active invoice can be billed.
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

            <form onSubmit={handleCreateInvoice} className="p-6 space-y-4">
              {createError && <ErrorState title="Could not create invoice" message={createError} />}

              <FormField label="Sales Order" htmlFor="inv-order" required>
                <SelectInput
                  id="inv-order"
                  required
                  value={selectedOrderId}
                  onChange={(e) => setSelectedOrderId(e.target.value)}
                >
                  {eligibleOrders.length === 0 ? (
                    <option value="">No Confirmed or Fulfilled orders available</option>
                  ) : (
                    eligibleOrders.map((o) => (
                      <option key={o.salesOrderId} value={o.salesOrderId} disabled={o.hasExistingInvoice}>
                        {o.orderNumber} — {o.accountName} ({formatMoney(o.totalAmount, o.currency)} · {o.status})
                        {o.hasExistingInvoice ? ` [Invoiced: ${o.existingInvoiceNumber}]` : ''}
                      </option>
                    ))
                  )}
                </SelectInput>
              </FormField>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FormField label="Invoice Date" htmlFor="inv-date" required>
                  <TextInput
                    id="inv-date"
                    type="date"
                    required
                    value={invoiceDate}
                    onChange={(e) => setInvoiceDate(e.target.value)}
                  />
                </FormField>
                <FormField label="Due Date" htmlFor="inv-due" required>
                  <TextInput
                    id="inv-due"
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </FormField>
              </div>

              <FormField label="Invoice Notes" htmlFor="inv-notes">
                <TextAreaInput
                  id="inv-notes"
                  rows={2}
                  value={invoiceNotes}
                  onChange={(e) => setInvoiceNotes(e.target.value)}
                  placeholder="Optional billing instructions or PO reference..."
                />
              </FormField>

              <div className="pt-2 flex justify-end gap-2 border-t border-slate-200">
                <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)} disabled={creating}>
                  Cancel
                </Button>
                <Button type="submit" disabled={creating || !selectedOrderId}>
                  {creating ? 'Creating Invoice...' : 'Create Draft Invoice'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Invoice"
        message={
          deleteTarget
            ? `Delete invoice "${deleteTarget.invoiceNumber}"? Only Draft or Cancelled invoices with zero payments can be deleted.`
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
