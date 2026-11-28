import { useCallback, useEffect, useState, type DragEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Columns3,
  DollarSign,
  Edit2,
  Eye,
  List,
  Plus,
  RotateCcw,
  Target,
  Trash2,
  TrendingUp,
  XCircle,
} from 'lucide-react';
import { extractApiError } from '../services/api';
import { accountService } from '../services/accountContactService';
import { opportunityService } from '../services/opportunityService';
import { useToast } from '../context/ToastContext';
import type { AccountOption } from '../types/lead';
import {
  OPPORTUNITY_STAGES,
  OPPORTUNITY_STATUSES,
  type OpportunityStage,
  type OpportunityStats,
  type OpportunityStatus,
  type OpportunitySummary,
} from '../types/opportunity';
import { OpportunityFormModal } from '../components/opportunities/OpportunityFormModal';
import {
  LoseOpportunityModal,
  ReopenOpportunityModal,
  WinOpportunityModal,
} from '../components/opportunities/OpportunityOutcomeModals';
import { Button } from '../components/ui/Button';
import { Card, CardContent } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { DataTable, type DataTableColumn } from '../components/ui/DataTable';
import { FilterPanel } from '../components/ui/FilterPanel';
import { PageHeader } from '../components/ui/PageHeader';
import { Pagination } from '../components/ui/Pagination';
import { SearchBar } from '../components/ui/SearchBar';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { StatusBadge } from '../components/ui/StatusBadge';

type ViewMode = 'kanban' | 'list';

const STAGE_ACCENTS: Record<OpportunityStage, string> = {
  Qualify: 'border-t-sky-500',
  Develop: 'border-t-indigo-500',
  Propose: 'border-t-amber-500',
  Close: 'border-t-purple-600',
};

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function OpportunitiesListPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [viewMode, setViewMode] = useState<ViewMode>('kanban');
  const [items, setItems] = useState<OpportunitySummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [stats, setStats] = useState<OpportunityStats | null>(null);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [salesStage, setSalesStage] = useState<OpportunityStage | ''>('');
  const [status, setStatus] = useState<OpportunityStatus | ''>('');
  const [accountId, setAccountId] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('desc');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [draggedOpp, setDraggedOpp] = useState<OpportunitySummary | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingOpp, setEditingOpp] = useState<OpportunitySummary | null>(null);
  const [winTarget, setWinTarget] = useState<OpportunitySummary | null>(null);
  const [loseTarget, setLoseTarget] = useState<OpportunitySummary | null>(null);
  const [reopenTarget, setReopenTarget] = useState<OpportunitySummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<OpportunitySummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    accountService.options(false).then(setAccounts).catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [pagedRes, statsRes] = await Promise.all([
        opportunityService.list({
          page: viewMode === 'kanban' ? 1 : page,
          pageSize: viewMode === 'kanban' ? 200 : pageSize,
          search: debouncedSearch,
          salesStage: viewMode === 'kanban' ? '' : salesStage,
          status,
          accountId,
          sortBy,
          sortDirection,
        }),
        opportunityService.stats(),
      ]);
      setItems(pagedRes.items);
      setTotalCount(pagedRes.totalCount);
      setStats(statsRes);
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  }, [viewMode, page, pageSize, debouncedSearch, salesStage, status, accountId, sortBy, sortDirection]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const hasActiveFilters = Boolean(search || salesStage || status || accountId);

  const resetFilters = () => {
    setSearch('');
    setDebouncedSearch('');
    setSalesStage('');
    setStatus('');
    setAccountId('');
    setPage(1);
  };

  const handleStageChange = async (opp: OpportunitySummary, targetStage: OpportunityStage) => {
    if (opp.salesStage === targetStage || movingId) return;
    setMovingId(opp.opportunityId);
    try {
      await opportunityService.changeStage(opp.opportunityId, { targetStage });
      toast.success('Stage updated', `${opp.name} moved to ${targetStage}.`);
      await loadData();
    } catch (err) {
      toast.error('Stage change blocked', extractApiError(err));
    } finally {
      setMovingId(null);
    }
  };

  const handleDropOnColumn = async (e: DragEvent<HTMLDivElement>, targetStage: OpportunityStage) => {
    e.preventDefault();
    if (!draggedOpp) return;
    const opp = draggedOpp;
    setDraggedOpp(null);
    if (opp.salesStage !== targetStage) {
      await handleStageChange(opp, targetStage);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await opportunityService.remove(deleteTarget.opportunityId);
      toast.success('Opportunity deleted', `${deleteTarget.name} has been removed.`);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      toast.error('Cannot delete opportunity', extractApiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const columns: DataTableColumn<OpportunitySummary>[] = [
    {
      key: 'name',
      header: 'Opportunity',
      render: (opp) => (
        <div>
          <Link
            to={`/opportunities/${opp.opportunityId}`}
            className="font-semibold text-slate-900 hover:text-blue-600"
            onClick={(e) => e.stopPropagation()}
          >
            {opp.name}
          </Link>
          <div className="text-xs text-slate-500 mt-0.5">
            <Link
              to={`/accounts/${opp.accountId}`}
              className="hover:text-blue-600 hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {opp.accountName}
            </Link>
            {opp.primaryContactName ? ` · ${opp.primaryContactName}` : ''}
          </div>
        </div>
      ),
    },
    {
      key: 'salesStage',
      header: 'Stage',
      render: (opp) => <StatusBadge status={opp.salesStage} />,
    },
    {
      key: 'status',
      header: 'Outcome',
      render: (opp) => <StatusBadge status={opp.status} />,
    },
    {
      key: 'estimatedRevenue',
      header: 'Est. Revenue',
      align: 'right',
      render: (opp) => (
        <span className="font-medium text-slate-900 tabular-nums">
          {formatCurrency(opp.estimatedRevenue)}
        </span>
      ),
    },
    {
      key: 'probability',
      header: 'Probability',
      render: (opp) => (
        <div className="flex items-center gap-2 min-w-[96px]">
          <div className="flex-1 h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                opp.status === 'Won'
                  ? 'bg-emerald-500'
                  : opp.status === 'Lost'
                  ? 'bg-rose-400'
                  : 'bg-blue-600'
              }`}
              style={{ width: `${opp.probability}%` }}
            />
          </div>
          <span className="text-xs font-medium text-slate-700 tabular-nums w-8 text-right">
            {opp.probability}%
          </span>
        </div>
      ),
    },
    {
      key: 'weightedRevenue',
      header: 'Weighted Rev.',
      align: 'right',
      render: (opp) => (
        <span className="font-semibold text-blue-700 tabular-nums">
          {formatCurrency(opp.weightedRevenue)}
        </span>
      ),
    },
    {
      key: 'expectedCloseDate',
      header: 'Expected Close',
      render: (opp) => <span className="text-xs text-slate-600">{formatDate(opp.expectedCloseDate)}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (opp) => (
        <div className="inline-flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Link
            to={`/opportunities/${opp.opportunityId}`}
            className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-blue-50"
            title="View opportunity"
          >
            <Eye className="h-4 w-4" />
          </Link>
          {opp.status === 'Open' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setEditingOpp(opp);
                  setFormOpen(true);
                }}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100 cursor-pointer"
                title="Edit opportunity"
              >
                <Edit2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setWinTarget(opp)}
                className="p-1.5 text-slate-500 hover:text-emerald-600 rounded hover:bg-emerald-50 cursor-pointer"
                title="Mark Won"
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setLoseTarget(opp)}
                className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
                title="Mark Lost"
              >
                <XCircle className="h-4 w-4" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => setReopenTarget(opp)}
              className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-blue-50 cursor-pointer"
              title="Reopen opportunity"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setDeleteTarget(opp)}
            className="p-1.5 text-slate-500 hover:text-rose-600 rounded hover:bg-rose-50 cursor-pointer"
            title="Delete opportunity"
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
        title="Opportunities"
        description="Manage active pipeline deals, advance sales stages, and track weighted forecast revenue."
        actions={
          <>
            <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5 shadow-xs">
              <button
                type="button"
                onClick={() => {
                  setViewMode('kanban');
                  setSalesStage('');
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                  viewMode === 'kanban'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" /> Pipeline
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded cursor-pointer transition-colors ${
                  viewMode === 'list'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="h-3.5 w-3.5" /> List
              </button>
            </div>
            <Button
              onClick={() => {
                setEditingOpp(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" /> New Opportunity
            </Button>
          </>
        }
      />

      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Open Pipeline</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {formatCurrency(stats.totalOpenRevenue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.openOpportunities} open deal(s)
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-blue-50 text-blue-600">
                <Target className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Weighted Forecast</div>
                <div className="text-xl font-bold text-blue-700 mt-1 tabular-nums">
                  {formatCurrency(stats.totalWeightedOpenRevenue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">Probability-adjusted open</div>
              </div>
              <div className="p-2.5 rounded-lg bg-indigo-50 text-indigo-600">
                <TrendingUp className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Closed Won</div>
                <div className="text-xl font-bold text-emerald-700 mt-1 tabular-nums">
                  {formatCurrency(stats.totalWonRevenue)}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.wonOpportunities} won deal(s)
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-600">
                <Award className="h-5 w-5" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <div className="text-xs font-medium text-slate-500">Total Deals</div>
                <div className="text-xl font-bold text-slate-900 mt-1 tabular-nums">
                  {stats.totalOpportunities}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {stats.lostOpportunities} lost deal(s)
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-100 text-slate-700">
                <DollarSign className="h-5 w-5" />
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
            placeholder="Search opportunities, accounts, contacts..."
          />
        }
      >
        {viewMode === 'list' && (
          <select
            value={salesStage}
            onChange={(e) => {
              setSalesStage(e.target.value as OpportunityStage | '');
              setPage(1);
            }}
            aria-label="Filter by stage"
            className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
          >
            <option value="">All Stages</option>
            {OPPORTUNITY_STAGES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        )}

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value as OpportunityStatus | '');
            setPage(1);
          }}
          aria-label="Filter by outcome"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="">All Outcomes</option>
          {OPPORTUNITY_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={accountId}
          onChange={(e) => {
            setAccountId(e.target.value);
            setPage(1);
          }}
          aria-label="Filter by account"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700 max-w-[180px]"
        >
          <option value="">All Accounts</option>
          {accounts.map((acc) => (
            <option key={acc.accountId} value={acc.accountId}>
              {acc.accountName}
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
          aria-label="Sort opportunities"
          className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white text-slate-700"
        >
          <option value="createdAt:desc">Newest First</option>
          <option value="weightedrevenue:desc">Highest Weighted Rev.</option>
          <option value="estimatedrevenue:desc">Highest Est. Rev.</option>
          <option value="expectedclosedate:asc">Soonest Close Date</option>
          <option value="name:asc">Name (A–Z)</option>
        </select>
      </FilterPanel>

      {viewMode === 'kanban' ? (
        loading ? (
          <LoadingState message="Loading sales pipeline..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => void loadData()} />
        ) : items.length === 0 ? (
          <EmptyState
            title="No opportunities in pipeline"
            description="Create a new opportunity or clear your filters to view active deals across stages."
            action={
              <Button
                onClick={() => {
                  setEditingOpp(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> New Opportunity
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
            {OPPORTUNITY_STAGES.map((stage, stageIndex) => {
              const stageItems = items.filter((item) => item.salesStage === stage);
              const stageTotal = stageItems.reduce((sum, item) => sum + item.estimatedRevenue, 0);
              const stageWeighted = stageItems.reduce((sum, item) => sum + item.weightedRevenue, 0);
              const prevStage = stageIndex > 0 ? OPPORTUNITY_STAGES[stageIndex - 1] : null;
              const nextStage =
                stageIndex < OPPORTUNITY_STAGES.length - 1 ? OPPORTUNITY_STAGES[stageIndex + 1] : null;

              return (
                <div
                  key={stage}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => void handleDropOnColumn(e, stage)}
                  className={`bg-slate-100/80 border border-slate-200 border-t-4 ${STAGE_ACCENTS[stage]} rounded-lg p-3 flex flex-col gap-3 min-h-[380px]`}
                >
                  <div className="flex items-start justify-between gap-2 pb-1 border-b border-slate-200/80">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-slate-900">{stage}</h3>
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700">
                          {stageItems.length}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        Est: <span className="font-semibold text-slate-700">{formatCurrency(stageTotal)}</span> · Weighted:{' '}
                        <span className="font-semibold text-blue-700">{formatCurrency(stageWeighted)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    {stageItems.length === 0 ? (
                      <div className="border border-dashed border-slate-300 rounded-md p-4 text-center text-xs text-slate-400">
                        No deals in {stage}
                      </div>
                    ) : (
                      stageItems.map((opp) => {
                        const isOpen = opp.status === 'Open';
                        const isBusy = movingId === opp.opportunityId;

                        return (
                          <div
                            key={opp.opportunityId}
                            draggable={isOpen}
                            onDragStart={() => setDraggedOpp(opp)}
                            onDragEnd={() => setDraggedOpp(null)}
                            className={`bg-white border border-slate-200 rounded-lg p-3 shadow-xs hover:border-blue-300 transition-colors ${
                              isOpen ? 'cursor-grab active:cursor-grabbing' : 'opacity-90'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <Link
                                to={`/opportunities/${opp.opportunityId}`}
                                className="text-sm font-semibold text-slate-900 hover:text-blue-600 leading-snug line-clamp-2"
                              >
                                {opp.name}
                              </Link>
                              {opp.status !== 'Open' && <StatusBadge status={opp.status} />}
                            </div>

                            <div className="text-xs text-slate-500 mt-1 truncate">
                              <Link
                                to={`/accounts/${opp.accountId}`}
                                className="hover:text-blue-600 hover:underline"
                              >
                                {opp.accountName}
                              </Link>
                            </div>

                            <div className="mt-2.5 flex items-baseline justify-between gap-2">
                              <span className="text-sm font-bold text-slate-900 tabular-nums">
                                {formatCurrency(opp.estimatedRevenue)}
                              </span>
                              <span className="text-xs font-medium text-blue-700 tabular-nums">
                                {opp.probability}% ({formatCurrency(opp.weightedRevenue)})
                              </span>
                            </div>

                            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                              <span>Close: {formatDate(opp.expectedCloseDate)}</span>
                              {opp.primaryContactName && (
                                <span className="truncate max-w-[120px]">{opp.primaryContactName}</span>
                              )}
                            </div>

                            <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between gap-1">
                              {isOpen ? (
                                <>
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={!prevStage || isBusy}
                                      onClick={() => prevStage && void handleStageChange(opp, prevStage)}
                                      className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                                      title={prevStage ? `Move back to ${prevStage}` : 'First stage'}
                                    >
                                      <ArrowLeft className="h-3.5 w-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={!nextStage || isBusy}
                                      onClick={() => nextStage && void handleStageChange(opp, nextStage)}
                                      className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                                      title={nextStage ? `Advance to ${nextStage}` : 'Final stage'}
                                    >
                                      <ArrowRight className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => setWinTarget(opp)}
                                      className="px-2 py-0.5 rounded text-[11px] font-medium bg-emerald-50 text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                                    >
                                      Won
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setLoseTarget(opp)}
                                      className="px-2 py-0.5 rounded text-[11px] font-medium bg-rose-50 text-rose-700 hover:bg-rose-100 cursor-pointer"
                                    >
                                      Lost
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <div className="w-full flex items-center justify-between">
                                  <span className="text-[11px] text-slate-500">Closed {opp.status}</span>
                                  <button
                                    type="button"
                                    onClick={() => setReopenTarget(opp)}
                                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                                  >
                                    <RotateCcw className="h-3 w-3" /> Reopen
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <>
          <DataTable
            columns={columns}
            data={items}
            rowKey={(row) => row.opportunityId}
            loading={loading}
            error={error}
            onRetry={() => void loadData()}
            onRowClick={(row) => navigate(`/opportunities/${row.opportunityId}`)}
            emptyTitle="No opportunities found"
            emptyDescription="Create an opportunity or adjust your filters."
            emptyAction={
              <Button
                onClick={() => {
                  setEditingOpp(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" /> New Opportunity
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
        </>
      )}

      <OpportunityFormModal
        open={formOpen}
        opportunity={editingOpp}
        onClose={() => setFormOpen(false)}
        onSaved={async (saved, isEdit) => {
          toast.success(
            isEdit ? 'Opportunity updated' : 'Opportunity created',
            `${saved.name} saved cleanly.`
          );
          await loadData();
        }}
      />

      {winTarget && (
        <WinOpportunityModal
          open={Boolean(winTarget)}
          opportunity={winTarget}
          onClose={() => setWinTarget(null)}
          onCompleted={async (updated) => {
            toast.success('Deal won', `${updated.name} was marked Closed Won.`);
            await loadData();
          }}
        />
      )}

      {loseTarget && (
        <LoseOpportunityModal
          open={Boolean(loseTarget)}
          opportunity={loseTarget}
          onClose={() => setLoseTarget(null)}
          onCompleted={async (updated) => {
            toast.info('Deal marked Lost', `${updated.name} was closed as Lost.`);
            await loadData();
          }}
        />
      )}

      {reopenTarget && (
        <ReopenOpportunityModal
          open={Boolean(reopenTarget)}
          opportunity={reopenTarget}
          onClose={() => setReopenTarget(null)}
          onCompleted={async (updated) => {
            toast.success('Opportunity reopened', `${updated.name} is Open in ${updated.salesStage}.`);
            await loadData();
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Opportunity"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}"? Opportunities with linked quotes, qualified leads, or Won status cannot be deleted.`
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
