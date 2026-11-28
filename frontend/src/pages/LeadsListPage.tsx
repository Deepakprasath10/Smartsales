import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpDown, Edit2, Eye, Plus, Trash2, UserCheck, UserPlus, Users, XCircle } from 'lucide-react';
import { extractApiError } from '../services/api';
import { leadService } from '../services/leadService';
import { useToast } from '../context/ToastContext';
import {
  LEAD_SOURCE_LABELS,
  type Lead,
  type LeadRating,
  type LeadSource,
  type LeadStatus,
  type LeadSummary,
} from '../types/lead';
import { LeadFormModal } from '../components/leads/LeadFormModal';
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
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function LeadsListPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [leads, setLeads] = useState<Lead[]>([]);
  const [summary, setSummary] = useState<LeadSummary | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<LeadStatus | ''>('');
  const [sourceFilter, setSourceFilter] = useState<LeadSource | ''>('');
  const [ratingFilter, setRatingFilter] = useState<LeadRating | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<Lead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, summaryRes] = await Promise.all([
        leadService.list({
          page,
          pageSize,
          search,
          status: statusFilter,
          leadSource: sourceFilter,
          rating: ratingFilter,
          sortBy,
          sortDirection,
        }),
        leadService.summary(),
      ]);
      setLeads(listRes.items);
      setTotalCount(listRes.totalCount);
      setSummary(summaryRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search, statusFilter, sourceFilter, ratingFilter, sortBy, sortDirection]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  const handleSaved = (saved: Lead, isEdit: boolean) => {
    toast.success(
      isEdit ? 'Lead updated' : 'Lead created',
      `${saved.fullName} has been ${isEdit ? 'updated' : 'added'}.`
    );
    void loadLeads();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await leadService.remove(deleteTarget.leadId);
      toast.success('Lead deleted', `${deleteTarget.fullName} was removed.`);
      setDeleteTarget(null);
      await loadLeads();
    } catch (err) {
      toast.error('Delete failed', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<Lead>[] = [
    {
      key: 'name',
      header: 'Lead Name',
      render: (lead) => (
        <div>
          <Link
            to={`/leads/${lead.leadId}`}
            onClick={(e) => e.stopPropagation()}
            className="font-semibold text-blue-600 hover:underline"
          >
            {lead.fullName}
          </Link>
          <div className="text-xs text-slate-500">{lead.email || lead.phone || 'No contact info'}</div>
        </div>
      ),
    },
    {
      key: 'company',
      header: 'Company',
      render: (lead) => (
        <div>
          <div className="font-medium text-slate-800">{lead.companyName || '—'}</div>
          {lead.industry && <div className="text-xs text-slate-500">{lead.industry}</div>}
        </div>
      ),
    },
    {
      key: 'source',
      header: 'Source',
      render: (lead) => <span className="text-xs font-medium text-slate-700">{LEAD_SOURCE_LABELS[lead.leadSource]}</span>,
    },
    {
      key: 'rating',
      header: 'Rating',
      render: (lead) => <StatusBadge status={lead.rating} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (lead) => <StatusBadge status={lead.status} />,
    },
    {
      key: 'budget',
      header: 'Est. Budget',
      align: 'right',
      render: (lead) => <span className="font-semibold tabular-nums">{formatCurrency(lead.estimatedBudget)}</span>,
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (lead) => <span className="text-xs text-slate-500">{formatDate(lead.createdAt)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (lead) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => navigate(`/leads/${lead.leadId}`)}
            title="View details"
            className="p-1.5 rounded text-slate-500 hover:text-blue-600 hover:bg-blue-50 cursor-pointer"
          >
            <Eye className="h-4 w-4" />
          </button>
          {lead.status !== 'Qualified' && (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingLead(lead);
                  setFormOpen(true);
                }}
                title="Edit lead"
                className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setDeleteTarget(lead)}
                title="Delete lead"
                className="p-1.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const hasFilters = Boolean(search || statusFilter || sourceFilter || ratingFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        breadcrumb="Customers"
        title="Leads"
        description="Capture prospects, detect duplicates, and qualify into Accounts, Contacts, and Opportunities."
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> New Lead
          </Button>
        }
      />

      {summary && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Total Leads</div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">{summary.totalLeads}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Active Pipeline: {formatCurrency(summary.totalEstimatedBudget)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                <Users className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Open (New / Contacted)</div>
                <div className="text-2xl font-bold text-slate-900 mt-0.5">
                  {summary.newCount + summary.contactedCount}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {summary.newCount} New &bull; {summary.contactedCount} Contacted
                </div>
              </div>
              <div className="p-2 rounded-lg bg-sky-50 text-sky-600">
                <UserPlus className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Qualified</div>
                <div className="text-2xl font-bold text-emerald-700 mt-0.5">{summary.qualifiedCount}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Converted to Opportunities</div>
              </div>
              <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
                <UserCheck className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-500 font-medium">Disqualified</div>
                <div className="text-2xl font-bold text-rose-700 mt-0.5">{summary.disqualifiedCount}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">Closed out with reason</div>
              </div>
              <div className="p-2 rounded-lg bg-rose-50 text-rose-600">
                <XCircle className="h-4 w-4" />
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
            placeholder="Search name, company, email, phone..."
          />
        }
        hasActiveFilters={hasFilters}
        onReset={() => {
          setSearch('');
          setStatusFilter('');
          setSourceFilter('');
          setRatingFilter('');
          setPage(1);
        }}
      >
        <SelectInput
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as LeadStatus | '');
            setPage(1);
          }}
          className="py-1.5 text-xs w-36"
          aria-label="Filter by status"
        >
          <option value="">All Statuses</option>
          <option value="New">New</option>
          <option value="Contacted">Contacted</option>
          <option value="Qualified">Qualified</option>
          <option value="Disqualified">Disqualified</option>
        </SelectInput>

        <SelectInput
          value={sourceFilter}
          onChange={(e) => {
            setSourceFilter(e.target.value as LeadSource | '');
            setPage(1);
          }}
          className="py-1.5 text-xs w-36"
          aria-label="Filter by source"
        >
          <option value="">All Sources</option>
          {(Object.keys(LEAD_SOURCE_LABELS) as LeadSource[]).map((src) => (
            <option key={src} value={src}>
              {LEAD_SOURCE_LABELS[src]}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          value={ratingFilter}
          onChange={(e) => {
            setRatingFilter(e.target.value as LeadRating | '');
            setPage(1);
          }}
          className="py-1.5 text-xs w-32"
          aria-label="Filter by rating"
        >
          <option value="">All Ratings</option>
          <option value="Hot">Hot</option>
          <option value="Warm">Warm</option>
          <option value="Cold">Cold</option>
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
            <option value="modifiedAt">Sort: Modified Date</option>
            <option value="estimatedBudget">Sort: Est. Budget</option>
            <option value="companyName">Sort: Company</option>
            <option value="lastName">Sort: Last Name</option>
            <option value="status">Sort: Status</option>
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
        data={leads}
        rowKey={(l) => l.leadId}
        loading={loading}
        error={error}
        onRetry={loadLeads}
        onRowClick={(lead) => navigate(`/leads/${lead.leadId}`)}
        emptyTitle="No leads match your filters"
        emptyDescription="Create a new Lead or clear your current search and filter criteria."
        emptyAction={
          <Button
            size="sm"
            onClick={() => {
              setEditingLead(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" /> Create First Lead
          </Button>
        }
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

      <LeadFormModal
        open={formOpen}
        lead={editingLead}
        onClose={() => setFormOpen(false)}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Lead"
        message={`Are you sure you want to delete "${deleteTarget?.fullName}"? This soft-deletes the lead record.`}
        confirmLabel="Delete Lead"
        variant="danger"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
