import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Edit2,
  Eye,
  FileCheck,
  FileText,
  Plus,
  Send,
  Trash2,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { formatMoney } from '../services/catalogService';
import { quoteService } from '../services/quoteService';
import { useToast } from '../context/ToastContext';
import { QUOTE_STATUSES, type QuoteStats, type QuoteStatus, type QuoteSummary } from '../types/quote';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchBar } from '../components/ui/SearchBar';
import { StatusBadge } from '../components/ui/StatusBadge';

export function QuotesListPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [items, setItems] = useState<QuoteSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState<QuoteStats | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [status, setStatus] = useState<QuoteStatus | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<QuoteSummary | null>(null);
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
        quoteService.list({
          page,
          pageSize,
          search: debouncedSearch,
          status,
          sortBy,
          sortDirection,
        }),
        quoteService.stats(),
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

  const hasActiveFilters = Boolean(search || status);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setStatus('');
    setPage(1);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await quoteService.remove(deleteTarget.quoteId);
      toast.success('Quote deleted', `${deleteTarget.quoteNumber} removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Cannot delete quote', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<QuoteSummary>[] = [
    {
      key: 'quoteNumber',
      header: 'Quote #',
      render: (q) => (
        <div>
          <Link
            to={`/quotes/${q.quoteId}`}
            className="font-mono font-semibold text-blue-600 hover:underline"
            onClick={(e) => e.stopPropagation()}
          >
            {q.quoteNumber}
          </Link>
          <div className="text-[11px] text-slate-500 mt-0.5">
            {new Date(q.quoteDate).toLocaleDateString()} · {q.lineCount} item(s)
          </div>
        </div>
      ),
    },
    {
      key: 'accountName',
      header: 'Account & Contact',
      render: (q) => (
        <div>
          <Link
            to={`/accounts/${q.accountId}`}
            className="font-semibold text-slate-900 hover:text-blue-600"
            onClick={(e) => e.stopPropagation()}
          >
            {q.accountName}
          </Link>
          {q.contactName && <div className="text-xs text-slate-500 mt-0.5">{q.contactName}</div>}
        </div>
      ),
    },
    {
      key: 'opportunityName',
      header: 'Opportunity',
      render: (q) => (
        <Link
          to={`/opportunities/${q.opportunityId}`}
          className="text-xs font-medium text-slate-700 hover:text-blue-600 hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {q.opportunityName}
        </Link>
      ),
    },
    {
      key: 'priceListName',
      header: 'Price List',
      render: (q) => (
        <div className="text-xs">
          <div className="text-slate-800 font-medium">{q.priceListName ?? 'Default'}</div>
          <div className="text-slate-500 font-mono">{q.currency}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (q) => <StatusBadge status={q.status} />,
    },
    {
      key: 'totalAmount',
      header: 'Total',
      align: 'right',
      render: (q) => (
        <div className="text-right">
          <div className="font-bold text-slate-900 tabular-nums">
            {formatMoney(q.totalAmount, q.currency)}
          </div>
          {q.discount > 0 && (
            <div className="text-[11px] text-slate-500">
              Disc: -{formatMoney(q.discount, q.currency)}
            </div>
          )}
        </div>
      ),
    },
    {
      key: 'expiryDate',
      header: 'Expiry Date',
      render: (q) => (
        <span className="text-xs text-slate-600">
          {q.expiryDate ? new Date(q.expiryDate).toLocaleDateString() : '—'}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (q) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/quotes/${q.quoteId}`}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-blue-50"
            title="View quote"
          >
            <Eye className="h-4 w-4" />
          </Link>
          {q.status === 'Draft' && (
            <Link
              to={`/quotes/${q.quoteId}/edit`}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
              title="Edit draft quote"
            >
              <Edit2 className="h-4 w-4" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setDeleteTarget(q)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
            title="Delete quote"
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
        title="Quotes"
        description="Build multi-line commercial quotations from opportunities with price lists, discounts, taxes, and PDF export."
        actions={
          <Button onClick={() => navigate('/quotes/new')}>
            <Plus className="h-4 w-4" /> New Quote
          </Button>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Quotes</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {stats.totalQuotes}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.draftCount} Draft · {stats.rejectedOrExpiredCount} Closed/Expired
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
                <FileText className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Active Quotes</div>
                <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                  {formatMoney(stats.totalActiveValue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.activeCount} active proposal(s)
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <Send className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Accepted Revenue</div>
                <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {formatMoney(stats.totalAcceptedValue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.acceptedCount} accepted quote(s)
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
                <div className="text-xs font-medium text-slate-500">Drafts Pending</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {stats.draftCount}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Editable before activation</div>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 text-amber-600">
                <FileCheck className="h-5 w-5" />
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
            placeholder="Search quote #, account, opportunity..."
          />
        }
      >
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as QuoteStatus | '');
            setPage(1);
          }}
          aria-label="Filter by status"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="">All Statuses</option>
          {QUOTE_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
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
          aria-label="Sort quotes"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="totalAmount:desc">Highest Total</option>
          <option value="quoteDate:desc">Quote Date (Latest)</option>
          <option value="expiryDate:asc">Expiring Soonest</option>
          <option value="quoteNumber:asc">Quote # (A–Z)</option>
        </select>
      </FilterPanel>

      <DataTable
        columns={columns}
        data={items}
        rowKey={(row) => row.quoteId}
        loading={loading}
        error={error}
        onRetry={() => void loadData()}
        onRowClick={(row) => navigate(`/quotes/${row.quoteId}`)}
        emptyTitle="No quotes found"
        emptyDescription="Create a quote linked to an opportunity, account, and active price list."
        emptyAction={
          <Button onClick={() => navigate('/quotes/new')}>
            <Plus className="h-4 w-4" /> New Quote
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Quote"
        message={
          deleteTarget
            ? `Are you sure you want to delete quote "${deleteTarget.quoteNumber}"? Accepted quotes or quotes linked to sales orders cannot be deleted.`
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
