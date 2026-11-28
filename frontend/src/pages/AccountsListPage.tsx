import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpDown, Building2, CheckCircle2, Edit2, Eye, Plus, Power, Trash2, Users } from 'lucide-react';
import { extractApiError } from '../services/api';
import { accountService } from '../services/accountContactService';
import { useToast } from '../context/ToastContext';
import type { AccountStats, AccountSummary } from '../types/accountContact';
import { AccountFormModal } from '../components/accounts/AccountFormModal';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { SelectInput } from '../components/ui/FormField';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchBar } from '../components/ui/SearchBar';
import { StatusBadge } from '../components/ui/StatusBadge';

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(value);
}

export function AccountsListPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [stats, setStats] = useState<AccountStats | null>(null);
  const [industries, setIndustries] = useState<string[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AccountSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, statsRes, indRes] = await Promise.all([
        accountService.list({
          page,
          pageSize,
          search,
          industry: industryFilter,
          isActive: activeFilter,
          sortBy,
          sortDirection,
        }),
        accountService.stats(),
        accountService.industries(),
      ]);
      setAccounts(listRes.items);
      setTotalCount(listRes.totalCount);
      setStats(statsRes);
      setIndustries(indRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, industryFilter, activeFilter, sortBy, sortDirection]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleActive = async (acc: AccountSummary) => {
    try {
      await accountService.toggleActive(acc.accountId);
      toast.success(
        acc.isActive ? 'Account deactivated' : 'Account reactivated',
        `${acc.accountName} is now ${acc.isActive ? 'Inactive' : 'Active'}.`
      );
      await load();
    } catch (err) {
      toast.error('Action failed', extractApiError(err));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await accountService.remove(deleteTarget.accountId);
      toast.success('Account deleted', `${deleteTarget.accountName} was removed.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error('Cannot delete account', extractApiError(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<AccountSummary>[] = [
    {
      key: 'name',
      header: 'Account Name',
      render: (a) => (
        <div>
          <Link
            to={`/accounts/${a.accountId}`}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-blue-600 hover:underline"
          >
            {a.accountName}
          </Link>
          <div className="text-xs text-slate-500">{a.email || a.phone || 'No primary email/phone'}</div>
        </div>
      ),
    },
    {
      key: 'industry',
      header: 'Industry',
      render: (a) => <span className="text-slate-700">{a.industry || '—'}</span>,
    },
    {
      key: 'contacts',
      header: 'Contacts',
      align: 'center',
      render: (a) => <span className="font-medium">{a.contactCount}</span>,
    },
    {
      key: 'opps',
      header: 'Open Opps',
      align: 'center',
      render: (a) => <span className="font-medium">{a.openOpportunityCount}</span>,
    },
    {
      key: 'revenue',
      header: 'Invoiced Sales',
      align: 'right',
      render: (a) => <span className="font-semibold tabular-nums">{formatCurrency(a.totalInvoicedRevenue)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (a) => <StatusBadge status={a.isActive ? 'Active' : 'Inactive'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (a) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/accounts/${a.accountId}`)}
            title="View account"
            className="p-1.5 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingAccount(a);
              setFormOpen(true);
            }}
            title="Edit account"
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleToggleActive(a)}
            title={a.isActive ? 'Deactivate account' : 'Activate account'}
            className="p-1.5 rounded text-slate-500 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
          >
            <Power className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(a)}
            title="Delete account"
            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(search || industryFilter || activeFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Customers"
        title="Accounts"
        description="Manage customer organizations, linked contacts, opportunities, activities, and sales history."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditingAccount(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Account
          </Button>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Total Accounts</div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.totalAccounts}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.activeAccounts} Active &bull; {stats.inactiveAccounts} Inactive
                </div>
              </div>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Building2 className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Linked Contacts</div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.totalLinkedContacts}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Across all customer accounts</div>
              </div>
              <div className="p-2 rounded-lg bg-indigo-50 text-indigo-600">
                <Users className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Open Pipeline</div>
                <div className="text-2xl font-bold text-emerald-700 mt-0.5">{formatCurrency(stats.openPipelineRevenue)}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Active account opportunities</div>
              </div>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <FilterPanel
        searchSlot={
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search account name, industry, email..."
          />
        }
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setIndustryFilter('');
          setActiveFilter('');
          setPage(1);
        }}
      >
        <SelectInput
          value={industryFilter}
          onChange={(e) => {
            setIndustryFilter(e.target.value);
            setPage(1);
          }}
          className="py-1.5 text-xs w-40"
          aria-label="Filter by industry"
        >
          <option value="">All Industries</option>
          {industries.map((ind) => (
            <option key={ind} value={ind}>
              {ind}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={activeFilter}
          onChange={(e) => {
            setActiveFilter(e.target.value);
            setPage(1);
          }}
          className="py-1.5 text-xs w-32"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          <option value="true">Active</option>
          <option value="false">Inactive</option>
        </SelectInput>

        <div className="inline-flex items-center gap-1.5 pl-2 border-l border-slate-200">
          <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
          <SelectInput
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="py-1.5 text-xs w-36"
            aria-label="Sort by"
          >
            <option value="createdAt">Sort: Created Date</option>
            <option value="accountName">Sort: Account Name</option>
            <option value="industry">Sort: Industry</option>
            <option value="contactCount">Sort: Contacts</option>
            <option value="opportunityCount">Sort: Open Opps</option>
          </SelectInput>
          <SelectInput
            value={sortDirection}
            onChange={(e) => setSortDirection(e.target.value as 'asc' | 'desc')}
            className="py-1.5 text-xs w-24"
            aria-label="Sort direction"
          >
            <option value="desc">Desc</option>
            <option value="asc">Asc</option>
          </SelectInput>
        </div>
      </FilterPanel>

      <DataTable
        columns={columns}
        data={accounts}
        rowKey={(a) => a.accountId}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(a) => navigate(`/accounts/${a.accountId}`)}
        emptyTitle="No accounts found"
        emptyDescription="Create a new Account or adjust your search and filters."
      />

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

      <AccountFormModal
        open={formOpen}
        account={editingAccount}
        onClose={() => setFormOpen(false)}
        onSaved={(saved, isEdit) => {
          toast.success(isEdit ? 'Account updated' : 'Account created', saved.accountName);
          void load();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Account"
        message={`Delete "${deleteTarget?.accountName}"? Accounts with linked contacts, opportunities, quotes, orders, or invoices cannot be deleted and should be deactivated instead.`}
        confirmLabel="Delete Account"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
