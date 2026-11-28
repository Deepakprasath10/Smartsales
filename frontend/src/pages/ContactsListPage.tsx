import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpDown, Edit2, Eye, Plus, Power, Trash2, UserCheck, Users, UserX } from 'lucide-react';
import { extractApiError } from '../services/api';
import { accountService, contactService } from '../services/accountContactService';
import { useToast } from '../context/ToastContext';
import type { AccountOption } from '../types/lead';
import type { Contact, ContactStats } from '../types/accountContact';
import { ContactFormModal } from '../components/contacts/ContactFormModal';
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

export function ContactsListPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [stats, setStats] = useState<ContactStats | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [accountFilter, setAccountFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, statsRes, accOptions] = await Promise.all([
        contactService.list({
          page,
          pageSize,
          search,
          accountId: accountFilter,
          isActive: activeFilter,
          sortBy,
          sortDirection,
        }),
        contactService.stats(),
        accountService.options(false),
      ]);
      setContacts(listRes.items);
      setTotalCount(listRes.totalCount);
      setStats(statsRes);
      setAccounts(accOptions);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, accountFilter, activeFilter, sortBy, sortDirection]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleToggleActive = async (c: Contact) => {
    try {
      await contactService.toggleActive(c.contactId);
      toast.success(
        c.isActive ? 'Contact deactivated' : 'Contact reactivated',
        `${c.fullName} is now ${c.isActive ? 'Inactive' : 'Active'}.`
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
      await contactService.remove(deleteTarget.contactId);
      toast.success('Contact deleted', `${deleteTarget.fullName} was removed.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error('Cannot delete contact', extractApiError(err));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<Contact>[] = [
    {
      key: 'name',
      header: 'Full Name',
      render: (c) => (
        <div>
          <Link
            to={`/contacts/${c.contactId}`}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-blue-600 hover:underline"
          >
            {c.fullName}
          </Link>
          {c.jobTitle && <div className="text-xs text-slate-500">{c.jobTitle}</div>}
        </div>
      ),
    },
    {
      key: 'account',
      header: 'Account',
      render: (c) => (
        <Link
          to={`/accounts/${c.accountId}`}
          onClick={(e) => e.stopPropagation()}
          className="text-slate-700 hover:text-blue-600 hover:underline font-medium"
        >
          {c.accountName}
        </Link>
      ),
    },
    { key: 'email', header: 'Email', render: (c) => c.email || '—' },
    { key: 'phone', header: 'Phone', render: (c) => c.phone || '—' },
    { key: 'status', header: 'Status', render: (c) => <StatusBadge status={c.isActive ? 'Active' : 'Inactive'} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/contacts/${c.contactId}`)}
            title="View contact"
            className="p-1.5 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingContact(c);
              setFormOpen(true);
            }}
            title="Edit contact"
            className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
          >
            <Edit2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => void handleToggleActive(c)}
            title={c.isActive ? 'Deactivate contact' : 'Activate contact'}
            className="p-1.5 rounded text-slate-500 hover:text-amber-600 hover:bg-amber-50 cursor-pointer"
          >
            <Power className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(c)}
            title="Delete contact"
            className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(search || accountFilter || activeFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Customers"
        title="Contacts"
        description="Manage individual stakeholders associated with customer Accounts."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditingContact(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Contact
          </Button>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Total Contacts</div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">{stats.totalContacts}</div>
              </div>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600"><Users className="h-4 w-4" /></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Active</div>
                <div className="text-2xl font-bold text-emerald-700 mt-0.5">{stats.activeContacts}</div>
              </div>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600"><UserCheck className="h-4 w-4" /></div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Inactive</div>
                <div className="text-2xl font-bold text-slate-600 mt-0.5">{stats.inactiveContacts}</div>
              </div>
              <div className="p-2 rounded-lg bg-slate-100 text-slate-600"><UserX className="h-4 w-4" /></div>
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
            placeholder="Search name, job title, email, account..."
          />
        }
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setAccountFilter('');
          setActiveFilter('');
          setPage(1);
        }}
      >
        <SelectInput
          value={accountFilter}
          onChange={(e) => {
            setAccountFilter(e.target.value);
            setPage(1);
          }}
          className="py-1.5 text-xs w-44"
          aria-label="Filter by account"
        >
          <option value="">All Accounts</option>
          {accounts.map((a) => (
            <option key={a.accountId} value={a.accountId}>
              {a.accountName}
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
            <option value="lastName">Sort: Last Name</option>
            <option value="firstName">Sort: First Name</option>
            <option value="accountName">Sort: Account</option>
            <option value="jobTitle">Sort: Job Title</option>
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
        data={contacts}
        rowKey={(c) => c.contactId}
        loading={loading}
        error={error}
        onRetry={load}
        onRowClick={(c) => navigate(`/contacts/${c.contactId}`)}
        emptyTitle="No contacts found"
        emptyDescription="Add a Contact or adjust your current search and filters."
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

      <ContactFormModal
        open={formOpen}
        contact={editingContact}
        onClose={() => setFormOpen(false)}
        onSaved={(saved, isEdit) => {
          toast.success(isEdit ? 'Contact updated' : 'Contact created', saved.fullName);
          void load();
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Contact"
        message={`Delete "${deleteTarget?.fullName}"? Contacts referenced by active opportunities or qualified leads cannot be deleted and should be deactivated instead.`}
        confirmLabel="Delete Contact"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
